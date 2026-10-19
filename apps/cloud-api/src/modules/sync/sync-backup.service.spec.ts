import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ConfigService } from '../../common/config/config.service';
import type { DeviceBackupRecord, RecordBackupInput, SchoolServerRecord } from './domain/types';
import type { DeviceBackupRepository } from './repositories';
import { SyncBackupService } from './sync-backup.service';

class FakeBackups implements DeviceBackupRepository {
  rows: DeviceBackupRecord[] = [];
  private seq = 0;

  async upsert(input: RecordBackupInput): Promise<DeviceBackupRecord> {
    const existing = this.rows.find(
      (row) => row.deviceId === input.deviceId && row.name === input.name,
    );
    if (existing) {
      Object.assign(existing, input);
      return existing;
    }
    const row: DeviceBackupRecord = {
      id: `b-${(this.seq += 1)}`,
      uploadedAt: new Date(1000 + this.seq),
      ...input,
    };
    this.rows.push(row);
    return row;
  }

  async findLatest(deviceId: string): Promise<DeviceBackupRecord | null> {
    return this.rows.filter((row) => row.deviceId === deviceId).at(-1) ?? null;
  }

  async findByDeviceAndName(deviceId: string, name: string): Promise<DeviceBackupRecord | null> {
    return this.rows.find((row) => row.deviceId === deviceId && row.name === name) ?? null;
  }

  async listByDevice(deviceId: string): Promise<DeviceBackupRecord[]> {
    return this.rows.filter((row) => row.deviceId === deviceId);
  }

  async deleteById(id: string): Promise<void> {
    this.rows = this.rows.filter((row) => row.id !== id);
  }
}

function device(): SchoolServerRecord {
  return {
    id: 'dev-1',
    schoolId: 'sch-1',
    name: 'Lab server',
    keyId: 'k_1',
    secret: 's3cret',
    status: 'active',
    machineIdHash: null,
    softwareVersion: null,
    osVersion: null,
    platform: null,
    arch: null,
    lastSeenAt: null,
    cursor: null,
    lastBackupAt: null,
    lastBackupOk: null,
    diskFreeMb: null,
    dbSizeMb: null,
    clockOffsetMs: null,
    outboxPending: 0,
    outboxRejected: 0,
    outboxOldestPendingAt: null,
    openSittings: null,
    pinResetPending: false,
    createdAt: new Date(0),
    updatedAt: new Date(0),
    revokedAt: null,
  };
}

describe('SyncBackupService (API spec 13.9)', () => {
  let root: string;
  let backups: FakeBackups;
  let service: SyncBackupService;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'cbt-sync-backups-'));
    backups = new FakeBackups();
    const config = { syncBackupDir: root, syncBackupKeep: 2 } as unknown as ConfigService;
    service = new SyncBackupService(backups, config);
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('stores the bytes and records their checksum', async () => {
    const bytes = Buffer.from('sqlite-bytes');
    const stored = await service.store(device(), 'school-20261019-220000.db', bytes);

    expect(stored.sha256).toBe(createHash('sha256').update(bytes).digest('hex'));
    expect(stored.sizeBytes).toBe(bytes.length);
    expect(existsSync(stored.path)).toBe(true);
    expect(readFileSync(stored.path).toString()).toBe('sqlite-bytes');
    expect(backups.rows[0]?.storagePath).toBe('dev-1/school-20261019-220000.db');
  });

  it('verifies a declared checksum when one is supplied', async () => {
    const bytes = Buffer.from('sqlite-bytes');
    const correct = createHash('sha256').update(bytes).digest('hex');
    await expect(
      service.store(device(), 'school-20261019-220000.db', bytes, correct.toUpperCase()),
    ).resolves.toBeTruthy();

    const error = await service
      .store(device(), 'school-20261019-220001.db', bytes, 'deadbeef')
      .catch((thrown: { getStatus(): number; getResponse(): { code: string } }) => thrown);
    expect(error.getStatus()).toBe(400);
    expect(error.getResponse().code).toBe('BAD_REQUEST');
    expect(backups.rows).toHaveLength(1);
  });

  it('rejects a name that could escape the backup directory', async () => {
    for (const name of ['../../evil.db', 'nested/evil.db', 'evil.txt']) {
      await expect(service.store(device(), name, Buffer.from('x'))).rejects.toThrow();
    }
  });

  it('returns the newest backup for download', async () => {
    await service.store(device(), 'school-20261019-220000.db', Buffer.from('one'));
    await service.store(device(), 'school-20261019-230000.db', Buffer.from('two'));
    const latest = await service.latest('dev-1');
    expect(latest?.name).toBe('school-20261019-230000.db');
    expect(latest?.sizeBytes).toBe(3);
  });

  it('keeps only the configured number of backups, deleting the oldest file', async () => {
    const first = await service.store(device(), 'school-20261019-220000.db', Buffer.from('one'));
    await service.store(device(), 'school-20261019-230000.db', Buffer.from('two'));
    await service.store(device(), 'school-20261019-235959.db', Buffer.from('three'));

    expect(backups.rows).toHaveLength(2);
    expect(existsSync(first.path)).toBe(false);
    const names = (await service.list('dev-1')).map((row) => row.name);
    expect(names).toEqual(['school-20261019-235959.db', 'school-20261019-230000.db']);
  });
});
