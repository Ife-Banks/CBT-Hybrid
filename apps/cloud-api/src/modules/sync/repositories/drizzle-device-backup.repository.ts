import { Inject, Injectable } from '@nestjs/common';
import { and, asc, desc, eq } from 'drizzle-orm';
import { deviceBackups } from '@cbt/shared-types';
import type { DrizzleDB } from '../../../shared/database/drizzle.service';
import { DrizzleService } from '../../../shared/database/drizzle.service';
import { mapDeviceBackup } from '../domain/mappers';
import type { DeviceBackupRecord, RecordBackupInput } from '../domain/types';
import type { DeviceBackupRepository } from './device-backup.repository';

@Injectable()
export class DrizzleDeviceBackupRepository implements DeviceBackupRepository {
  constructor(@Inject(DrizzleService) private readonly drizzle: DrizzleService) {}

  private get db(): DrizzleDB {
    return this.drizzle.getDb();
  }

  async upsert(input: RecordBackupInput): Promise<DeviceBackupRecord> {
    const rows = await this.db
      .insert(deviceBackups)
      .values({
        deviceId: input.deviceId,
        schoolId: input.schoolId,
        name: input.name,
        sha256: input.sha256,
        sizeBytes: input.sizeBytes,
        storagePath: input.storagePath,
      })
      .onConflictDoUpdate({
        target: [deviceBackups.deviceId, deviceBackups.name],
        set: {
          sha256: input.sha256,
          sizeBytes: input.sizeBytes,
          storagePath: input.storagePath,
          uploadedAt: new Date(),
        },
      })
      .returning();
    const row = rows[0];
    if (!row) throw new Error('Failed to record device backup');
    return mapDeviceBackup(row);
  }

  async findLatest(deviceId: string): Promise<DeviceBackupRecord | null> {
    const [row] = await this.db
      .select()
      .from(deviceBackups)
      .where(eq(deviceBackups.deviceId, deviceId))
      .orderBy(desc(deviceBackups.uploadedAt))
      .limit(1);
    return row ? mapDeviceBackup(row) : null;
  }

  async findByDeviceAndName(deviceId: string, name: string): Promise<DeviceBackupRecord | null> {
    const [row] = await this.db
      .select()
      .from(deviceBackups)
      .where(and(eq(deviceBackups.deviceId, deviceId), eq(deviceBackups.name, name)))
      .limit(1);
    return row ? mapDeviceBackup(row) : null;
  }

  async listByDevice(deviceId: string): Promise<DeviceBackupRecord[]> {
    const rows = await this.db
      .select()
      .from(deviceBackups)
      .where(eq(deviceBackups.deviceId, deviceId))
      .orderBy(asc(deviceBackups.uploadedAt));
    return rows.map(mapDeviceBackup);
  }

  async deleteById(id: string): Promise<void> {
    await this.db.delete(deviceBackups).where(eq(deviceBackups.id, id));
  }
}
