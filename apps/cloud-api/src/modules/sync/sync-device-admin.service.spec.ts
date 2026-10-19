import { describe, expect, it, vi } from 'vitest';
import { pinResetCode, pinResetValidUntil } from '@cbt/shared-types';
import type {
  CreateSchoolServerInput,
  DeviceBackupRecord,
  RecordBackupInput,
  SchoolServerRecord,
} from './domain/types';
import type { DeviceBackupRepository, DeviceRepository } from './repositories';
import { SyncDeviceAdminService, type IssueCodeBody } from './sync-device-admin.service';
import type { SyncActivationService } from './sync-activation.service';

function device(overrides: Partial<SchoolServerRecord> = {}): SchoolServerRecord {
  return {
    id: 'dev-1',
    schoolId: 'sch-1',
    name: 'Lab server',
    keyId: 'k_1',
    secret: 'device-secret',
    status: 'active',
    machineIdHash: null,
    softwareVersion: '1.0.3',
    osVersion: '10.0.19045',
    platform: 'windows',
    arch: 'x64',
    lastSeenAt: new Date('2026-10-19T08:00:00.000Z'),
    cursor: 1842,
    lastBackupAt: new Date('2026-10-18T22:00:00.000Z'),
    lastBackupOk: true,
    diskFreeMb: 1024,
    dbSizeMb: 64,
    clockOffsetMs: 120,
    outboxPending: 2,
    outboxRejected: 0,
    outboxOldestPendingAt: null,
    openSittings: ['sit-1'],
    pinResetPending: false,
    createdAt: new Date('2026-10-01T00:00:00.000Z'),
    updatedAt: new Date('2026-10-19T08:00:00.000Z'),
    revokedAt: null,
    replacesDeviceId: null,
    ...overrides,
  };
}

class FakeDevices implements DeviceRepository {
  readonly rows: SchoolServerRecord[] = [];

  async findById(id: string): Promise<SchoolServerRecord | null> {
    return this.rows.find((row) => row.id === id) ?? null;
  }
  async findByKeyId(keyId: string): Promise<SchoolServerRecord | null> {
    return this.rows.find((row) => row.keyId === keyId) ?? null;
  }
  async create(input: CreateSchoolServerInput): Promise<SchoolServerRecord> {
    return device({ ...input });
  }
  async recordHeartbeat(): Promise<void> {}
  async revoke(id: string, at: Date): Promise<void> {
    const row = this.rows.find((candidate) => candidate.id === id);
    if (row) {
      row.status = 'revoked';
      row.revokedAt = at;
    }
  }
  async setPinResetPending(): Promise<void> {}
  async listBySchool(schoolId: string): Promise<SchoolServerRecord[]> {
    return this.rows.filter((row) => row.schoolId === schoolId);
  }
  async listAll(): Promise<SchoolServerRecord[]> {
    return [...this.rows];
  }
}

class FakeBackups implements DeviceBackupRepository {
  rows: DeviceBackupRecord[] = [];

  async upsert(input: RecordBackupInput): Promise<DeviceBackupRecord> {
    const row = { id: `b-${this.rows.length + 1}`, uploadedAt: new Date(0), ...input };
    this.rows.push(row);
    return row;
  }
  async findLatest(deviceId: string): Promise<DeviceBackupRecord | null> {
    return this.rows.filter((row) => row.deviceId === deviceId).at(-1) ?? null;
  }
  async findByDeviceAndName(): Promise<DeviceBackupRecord | null> {
    return null;
  }
  async listByDevice(deviceId: string): Promise<DeviceBackupRecord[]> {
    return this.rows.filter((row) => row.deviceId === deviceId);
  }
  async deleteById(): Promise<void> {}
}

const now = new Date('2026-10-19T08:30:00.000Z');

function build() {
  const devices = new FakeDevices();
  const backups = new FakeBackups();
  const issueCode = vi.fn(async (input: { schoolId: string; deviceName?: string | null }) => ({
    code: 'K7M2-9QXD-4TWH',
    expires_at: '2026-10-22T08:30:00.000Z',
    device_name: input.deviceName ?? 'School server',
  }));
  const service = new SyncDeviceAdminService(devices, backups, {
    issueCode,
  } as unknown as SyncActivationService);
  return { devices, backups, issueCode, service };
}

describe('SyncDeviceAdminService (API spec 12.2)', () => {
  it('lists the servers of one school, or all of them for the platform owner', async () => {
    const { devices, service } = build();
    devices.rows.push(device(), device({ id: 'dev-2', schoolId: 'sch-2', keyId: 'k_2' }));

    expect(await service.list('sch-1')).toHaveLength(1);
    expect(await service.list(null)).toHaveLength(2);
  });

  it('maps a device to the documented status view', async () => {
    const { devices, service } = build();
    devices.rows.push(device());

    const [view] = await service.list('sch-1');
    expect(view).toMatchObject({
      id: 'dev-1',
      name: 'Lab server',
      status: 'active',
      last_seen_at: '2026-10-19T08:00:00.000Z',
      last_backup_at: '2026-10-18T22:00:00.000Z',
      last_backup_ok: true,
      software_version: '1.0.3',
      cursor: 1842,
      outbox_pending: 2,
      open_sittings: ['sit-1'],
    });
    expect(view).not.toHaveProperty('secret');
  });

  it('issues an activation code for the caller’s school', async () => {
    const { issueCode, service } = build();
    const issued = await service.issueActivationCode(
      'sch-1',
      { device_name: 'Lab server 2' },
      'user-1',
      now,
    );

    expect(issued).toEqual({
      code: 'K7M2-9QXD-4TWH',
      expires_at: '2026-10-22T08:30:00.000Z',
      device_name: 'Lab server 2',
    });
    expect(issueCode).toHaveBeenCalledWith(
      {
        schoolId: 'sch-1',
        deviceName: 'Lab server 2',
        replacesDeviceId: null,
        createdBy: 'user-1',
      },
      now,
    );
  });

  it('rejects a missing device_name', async () => {
    const { service } = build();
    await expect(
      service.issueActivationCode('sch-1', {} as IssueCodeBody, null, now),
    ).rejects.toThrow();
  });

  it('rejects a replacement device from another school', async () => {
    const { devices, service } = build();
    devices.rows.push(device({ id: 'dev-other', schoolId: 'sch-2', keyId: 'k_2' }));

    await expect(
      service.issueActivationCode(
        'sch-1',
        { device_name: 'Replacement', replaces_device_id: 'dev-other' },
        null,
        now,
      ),
    ).rejects.toThrow();
  });

  it('revokes a device and is idempotent', async () => {
    const { devices, service } = build();
    devices.rows.push(device());

    await service.revoke('sch-1', 'dev-1', now);
    await service.revoke('sch-1', 'dev-1', now);
    expect(devices.rows[0]?.status).toBe('revoked');
    expect(devices.rows[0]?.revokedAt).toBe(now);
  });

  it('hides a device owned by another school', async () => {
    const { devices, service } = build();
    devices.rows.push(device({ schoolId: 'sch-2' }));

    const error = await service
      .revoke('sch-1', 'dev-1', now)
      .catch((thrown: { getStatus(): number }) => thrown);
    expect(error.getStatus()).toBe(404);
    expect(devices.rows[0]?.status).toBe('active');
  });

  it('derives the PIN reset code from the device secret', async () => {
    const { devices, service } = build();
    devices.rows.push(device());

    const result = await service.pinResetCode('sch-1', 'dev-1', now);
    expect(result.code).toBe(pinResetCode('device-secret', now));
    expect(result.code).toMatch(/^\d{8}$/);
    expect(result.valid_until).toBe(pinResetValidUntil(now).toISOString());
  });

  it('lists backups newest first', async () => {
    const { devices, backups, service } = build();
    devices.rows.push(device());
    backups.rows.push(
      {
        id: 'b-1',
        deviceId: 'dev-1',
        schoolId: 'sch-1',
        name: 'school-20261018-220000.db',
        sha256: 'a'.repeat(64),
        sizeBytes: 10,
        storagePath: 'dev-1/school-20261018-220000.db',
        uploadedAt: new Date('2026-10-18T22:00:00.000Z'),
      },
      {
        id: 'b-2',
        deviceId: 'dev-1',
        schoolId: 'sch-1',
        name: 'school-20261019-220000.db',
        sha256: 'b'.repeat(64),
        sizeBytes: 11,
        storagePath: 'dev-1/school-20261019-220000.db',
        uploadedAt: new Date('2026-10-19T22:00:00.000Z'),
      },
    );

    const rows = await service.listBackups('sch-1', 'dev-1');
    expect(rows.map((row) => row.name)).toEqual([
      'school-20261019-220000.db',
      'school-20261018-220000.db',
    ]);
  });
});
