import { describe, expect, it } from 'vitest';
import { ConfigService } from '../../common/config/config.service';
import type {
  ActivationCodeRecord,
  CreateActivationCodeInput,
  CreateSchoolServerInput,
  DeviceBackupRecord,
  RecordBackupInput,
  SchoolServerRecord,
  SchoolSummary,
} from './domain/types';
import type {
  ActivationCodeRepository,
  DeviceBackupRepository,
  DeviceRepository,
  SchoolRepository,
} from './repositories';
import {
  SyncActivationService,
  hashCode,
  normaliseCode,
  type ActivateBody,
} from './sync-activation.service';

const SCHOOL: SchoolSummary = {
  id: 'sch-1',
  code: 'GRA',
  name: 'Graceland College',
  timezone: 'Africa/Lagos',
};

function device(overrides: Partial<SchoolServerRecord> = {}): SchoolServerRecord {
  return {
    id: 'dev-1',
    schoolId: 'sch-1',
    name: 'Lab server',
    keyId: 'k_1',
    secret: 's3cret',
    status: 'active',
    machineIdHash: null,
    softwareVersion: '1.0.0',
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
    replacesDeviceId: null,
    ...overrides,
  };
}

class FakeCodes implements ActivationCodeRepository {
  readonly rows: ActivationCodeRecord[] = [];
  private seq = 0;

  async issue(input: CreateActivationCodeInput): Promise<ActivationCodeRecord> {
    const row: ActivationCodeRecord = {
      id: `code-${(this.seq += 1)}`,
      ...input,
      usedAt: null,
      usedByDeviceId: null,
      createdAt: new Date(0),
    };
    this.rows.push(row);
    return row;
  }

  async findByHash(codeHash: string): Promise<ActivationCodeRecord | null> {
    return this.rows.find((row) => row.codeHash === codeHash) ?? null;
  }

  async markUsed(id: string, deviceId: string, at: Date): Promise<void> {
    const row = this.rows.find((candidate) => candidate.id === id);
    if (row) {
      row.usedAt = at;
      row.usedByDeviceId = deviceId;
    }
  }
}

class FakeDevices implements DeviceRepository {
  readonly rows: SchoolServerRecord[] = [];
  private seq = 0;

  async create(input: CreateSchoolServerInput): Promise<SchoolServerRecord> {
    const row = device({ id: `dev-${(this.seq += 1)}`, ...input });
    this.rows.push(row);
    return row;
  }

  async findById(id: string): Promise<SchoolServerRecord | null> {
    return this.rows.find((row) => row.id === id) ?? null;
  }

  async findByKeyId(keyId: string): Promise<SchoolServerRecord | null> {
    return this.rows.find((row) => row.keyId === keyId) ?? null;
  }

  async recordHeartbeat(): Promise<void> {}

  async revoke(id: string, at: Date): Promise<void> {
    const row = this.rows.find((candidate) => candidate.id === id);
    if (row) {
      row.status = 'revoked';
      row.revokedAt = at;
    }
  }

  async setPinResetPending(id: string, pending: boolean): Promise<void> {
    const row = this.rows.find((candidate) => candidate.id === id);
    if (row) row.pinResetPending = pending;
  }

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
    const row: DeviceBackupRecord = {
      id: `b-${this.rows.length + 1}`,
      uploadedAt: new Date(0),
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

class FakeSchools implements SchoolRepository {
  constructor(private readonly schools: SchoolSummary[]) {}
  async findSummary(id: string): Promise<SchoolSummary | null> {
    return this.schools.find((school) => school.id === id) ?? null;
  }
}

const config = {
  activationCodeTtlSeconds: 72 * 60 * 60,
  syncIntervalSeconds: 300,
} as unknown as ConfigService;

function build(backups: FakeBackups = new FakeBackups()) {
  const codes = new FakeCodes();
  const devices = new FakeDevices();
  const service = new SyncActivationService(
    codes,
    devices,
    backups,
    new FakeSchools([SCHOOL]),
    config,
  );
  return { codes, devices, backups, service };
}

const now = new Date('2026-10-19T08:00:00.000Z');

describe('SyncActivationService (API spec 12.2, 13.3)', () => {
  it('issues a formatted code and stores only its hash', async () => {
    const { codes, service } = build();
    const issued = await service.issueCode({ schoolId: 'sch-1', deviceName: 'Lab server' }, now);

    expect(issued.code).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    expect(issued.expires_at).toBe('2026-10-22T08:00:00.000Z');
    expect(codes.rows).toHaveLength(1);
    expect(codes.rows[0]?.codeHash).toBe(hashCode(issued.code));
    expect(JSON.stringify(codes.rows)).not.toContain(issued.code);
  });

  it('activates a device and returns the school identity', async () => {
    const { codes, devices, service } = build();
    const issued = await service.issueCode({ schoolId: 'sch-1', deviceName: 'Lab server' }, now);

    const result = await service.activate(
      {
        activation_code: issued.code,
        device_name: 'Lab server',
        software_version: '1.0.0',
        platform: { os: 'windows', os_version: '10.0.19045', arch: 'x64' },
      },
      now,
    );

    expect(result.device_id).toBeTruthy();
    expect(result.key_id).toMatch(/^k_/);
    expect(result.secret.length).toBeGreaterThan(20);
    expect(result.school).toEqual(SCHOOL);
    expect(result.sync_interval_seconds).toBe(300);
    expect(result.restore_available).toBe(false);
    expect(codes.rows[0]?.usedByDeviceId).toBe(result.device_id);
    expect(devices.rows[0]?.osVersion).toBe('10.0.19045');
    expect(devices.rows[0]?.arch).toBe('x64');
  });

  it('accepts a code typed in lower case without separators', async () => {
    const { service } = build();
    const issued = await service.issueCode({ schoolId: 'sch-1' }, now);
    const typed = issued.code.replace(/-/g, '').toLowerCase();
    await expect(service.activate({ activation_code: typed }, now)).resolves.toBeTruthy();
  });

  it('rejects an unknown code with 404', async () => {
    const { service } = build();
    const error = await service
      .activate({ activation_code: 'AAAA-BBBB-CCCC' }, now)
      .catch((thrown: { getStatus(): number; getResponse(): { code: string } }) => thrown);
    expect(error.getStatus()).toBe(404);
    expect(error.getResponse().code).toBe('ACTIVATION_CODE_INVALID');
  });

  it('rejects a used code with 410', async () => {
    const { service } = build();
    const issued = await service.issueCode({ schoolId: 'sch-1' }, now);
    await service.activate({ activation_code: issued.code }, now);
    const error = await service
      .activate({ activation_code: issued.code }, now)
      .catch((thrown: { getStatus(): number; getResponse(): { code: string } }) => thrown);
    expect(error.getStatus()).toBe(410);
    expect(error.getResponse().code).toBe('ACTIVATION_CODE_USED');
  });

  it('rejects an expired code with 410', async () => {
    const { service } = build();
    const issued = await service.issueCode({ schoolId: 'sch-1' }, now);
    const later = new Date(now.getTime() + 73 * 60 * 60 * 1000);
    const error = await service
      .activate({ activation_code: issued.code }, later)
      .catch((thrown: { getStatus(): number; getResponse(): { code: string } }) => thrown);
    expect(error.getStatus()).toBe(410);
    expect(error.getResponse().code).toBe('ACTIVATION_CODE_EXPIRED');
  });

  it('revokes the replaced device and reports a restorable backup', async () => {
    const backups = new FakeBackups();
    const { codes, devices, service } = build(backups);
    devices.rows.push(device({ id: 'dev-old', keyId: 'k_old' }));
    backups.rows.push({
      id: 'b-old',
      deviceId: 'dev-old',
      schoolId: 'sch-1',
      name: 'school-20261018-220000.db',
      sha256: 'a'.repeat(64),
      sizeBytes: 10,
      storagePath: 'dev-old/school-20261018-220000.db',
      uploadedAt: new Date(0),
    });

    const issued = await service.issueCode({ schoolId: 'sch-1', replacesDeviceId: 'dev-old' }, now);
    expect(codes.rows[0]?.replacesDeviceId).toBe('dev-old');

    const result = await service.activate({ activation_code: issued.code }, now);
    expect(result.restore_available).toBe(true);
    expect(devices.rows.find((row) => row.id === 'dev-old')?.status).toBe('revoked');
    // The link must survive so 13.9 can serve the old server's last backup.
    expect(devices.rows.find((row) => row.id === result.device_id)?.replacesDeviceId).toBe('dev-old');
  });

  it('reports no restore when the replaced device has no backup', async () => {
    const { devices, service } = build();
    devices.rows.push(device({ id: 'dev-old' }));
    const issued = await service.issueCode({ schoolId: 'sch-1', replacesDeviceId: 'dev-old' }, now);
    const result = await service.activate({ activation_code: issued.code }, now);
    expect(result.restore_available).toBe(false);
  });

  it('rejects a malformed code shape', async () => {
    const { service } = build();
    const error = await service
      .activate({ activation_code: 'too-short' } as ActivateBody, now)
      .catch((thrown: { getResponse(): { code: string } }) => thrown);
    expect(error.getResponse().code).toBe('ACTIVATION_CODE_INVALID');
  });
});

describe('normaliseCode', () => {
  it('canonicalises case, spaces and dashes', () => {
    expect(normaliseCode('k7m2-9qxd-4twh')).toBe('K7M2-9QXD-4TWH');
    expect(normaliseCode('K7M2 9QXD 4TWH')).toBe('K7M2-9QXD-4TWH');
  });

  it('rejects the wrong length or ambiguous characters', () => {
    expect(normaliseCode('ABC')).toBeNull();
    expect(normaliseCode('K7M2-9QXD-4TWI')).toBeNull();
    expect(normaliseCode(42)).toBeNull();
  });
});
