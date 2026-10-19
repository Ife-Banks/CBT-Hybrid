import { BadRequestException, Inject, Injectable, Logger } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ConfigService } from '../../common/config/config.service';
import type { DeviceBackupRecord, SchoolServerRecord } from './domain/types';
import {
  DEVICE_BACKUP_REPOSITORY,
  DEVICE_REPOSITORY,
  type DeviceBackupRepository,
  type DeviceRepository,
} from './repositories';

/** A stored backup, as needed to serve it back on download. */
export interface StoredBackup {
  name: string;
  sha256: string;
  sizeBytes: number;
  path: string;
}

/** How far back a replacement chain is followed, guarding against a loop. */
const MAX_REPLACEMENT_HOPS = 5;

/** Uploads and downloads school-server backups (API spec 13.9). */
@Injectable()
export class SyncBackupService {
  private readonly logger = new Logger(SyncBackupService.name);

  constructor(
    @Inject(DEVICE_BACKUP_REPOSITORY) private readonly backups: DeviceBackupRepository,
    @Inject(DEVICE_REPOSITORY) private readonly devices: DeviceRepository,
    private readonly config: ConfigService,
  ) {}

  /**
   * Persist an uploaded backup and record it. When the school sends
   * `X-Backup-Sha256` the bytes must match it. The newest
   * `SYNC_BACKUP_KEEP` backups are kept per device.
   */
  async store(
    device: SchoolServerRecord,
    name: string,
    bytes: Buffer,
    declaredSha256?: string,
  ): Promise<StoredBackup> {
    assertSafeName(name);
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    if (declaredSha256 && declaredSha256.toLowerCase() !== sha256) {
      throw new BadRequestException({
        code: 'BAD_REQUEST',
        detail: `Backup checksum mismatch: expected ${declaredSha256}, got ${sha256}`,
      });
    }

    const relative = `${device.id}/${name}`;
    const absolute = join(this.config.syncBackupDir, device.id, name);
    mkdirSync(join(this.config.syncBackupDir, device.id), { recursive: true });
    writeFileSync(absolute, bytes);

    await this.backups.upsert({
      deviceId: device.id,
      schoolId: device.schoolId,
      name,
      sha256,
      sizeBytes: bytes.length,
      storagePath: relative,
    });
    await this.prune(device.id);
    this.logger.log(`Stored backup ${name} for device ${device.id} (${bytes.length} bytes)`);
    return { name, sha256, sizeBytes: bytes.length, path: absolute };
  }

  /**
   * The most recent backup for a device, or null when none was uploaded.
   *
   * A replacement server asks for this right after activation, before it has
   * uploaded anything of its own. It follows the `replacesDeviceId` chain so it
   * receives the dead server's last backup (API spec 13.9).
   */
  async latest(deviceId: string): Promise<StoredBackup | null> {
    for (let hop = 0; hop < MAX_REPLACEMENT_HOPS; hop += 1) {
      const record = await this.backups.findLatest(deviceId);
      if (record) return this.toStored(record);
      const device = await this.devices.findById(deviceId);
      const previous = device?.replacesDeviceId ?? null;
      if (!previous || previous === deviceId) return null;
      deviceId = previous;
    }
    return null;
  }

  /** Backups a device has uploaded, newest first (API spec 12.2). */
  async list(deviceId: string): Promise<DeviceBackupRecord[]> {
    const rows = await this.backups.listByDevice(deviceId);
    return rows.reverse();
  }

  private toStored(record: DeviceBackupRecord): StoredBackup | null {
    const path = this.absolutePath(record);
    if (!existsSync(path)) return null;
    return { name: record.name, sha256: record.sha256, sizeBytes: record.sizeBytes, path };
  }

  /** Resolve a stored relative path (POSIX in the database) to local form. */
  private absolutePath(record: DeviceBackupRecord): string {
    return join(this.config.syncBackupDir, ...record.storagePath.split('/'));
  }

  /** Drop the oldest rows (and their files) beyond the retention limit. */
  private async prune(deviceId: string): Promise<void> {
    const keep = this.config.syncBackupKeep;
    const rows = await this.backups.listByDevice(deviceId);
    const excess = rows.length - keep;
    if (excess <= 0) return;
    for (const row of rows.slice(0, excess)) {
      rmSync(this.absolutePath(row), { force: true });
      await this.backups.deleteById(row.id);
    }
  }
}

/**
 * Only a plain file name in the `school-*.db[.gz]` shape is accepted, so an
 * uploaded `:name` can never escape the backup directory.
 */
function assertSafeName(name: string): void {
  const valid = /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name) && /\.db(\.gz)?$/.test(name);
  if (!valid || name.length > 128 || name.includes('..')) {
    throw new BadRequestException({
      code: 'BAD_REQUEST',
      detail: 'Backup name must look like school-YYYYMMDD-HHmmss.db[.gz]',
    });
  }
}
