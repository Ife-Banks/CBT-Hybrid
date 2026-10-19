import { describe, expect, it } from 'vitest';
import type {
  CreateSchoolServerInput,
  HeartbeatInput,
  SchoolServerRecord,
  SoftwareReleaseRecord,
} from './domain/types';
import type { DeviceRepository, ReleaseRepository } from './repositories';
import { SyncHeartbeatService, isNewer } from './sync-heartbeat.service';

function device(overrides: Partial<SchoolServerRecord> = {}): SchoolServerRecord {
  return {
    id: 'dev-1',
    schoolId: 'sch-1',
    name: 'Lab server',
    keyId: 'k_1',
    secret: 's3cret',
    status: 'active',
    machineIdHash: null,
    softwareVersion: '1.0.3',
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

class RecordingDevices implements DeviceRepository {
  heartbeat: HeartbeatInput | null = null;

  async findById(): Promise<SchoolServerRecord | null> {
    return null;
  }
  async findByKeyId(): Promise<SchoolServerRecord | null> {
    return null;
  }
  async create(input: CreateSchoolServerInput): Promise<SchoolServerRecord> {
    return device({ ...input });
  }
  async recordHeartbeat(_id: string, input: HeartbeatInput): Promise<void> {
    this.heartbeat = input;
  }
  async revoke(): Promise<void> {}
  async setPinResetPending(): Promise<void> {}
  async listBySchool(): Promise<SchoolServerRecord[]> {
    return [];
  }
  async listAll(): Promise<SchoolServerRecord[]> {
    return [];
  }
}

class FakeReleases implements ReleaseRepository {
  constructor(private readonly latestRelease: SoftwareReleaseRecord | null) {}
  async latest(): Promise<SoftwareReleaseRecord | null> {
    return this.latestRelease;
  }
  async publish(): Promise<SoftwareReleaseRecord> {
    throw new Error('not used');
  }
  async list(): Promise<SoftwareReleaseRecord[]> {
    return [];
  }
}

function release(version: string): SoftwareReleaseRecord {
  return {
    id: 'rel-1',
    version,
    channel: 'stable',
    downloadUrl: `https://updates.example/SchoolCBT-Setup-${version}.exe`,
    sha256: 'c'.repeat(64),
    minSupported: '1.0.0',
    notes: 'Fixes',
    publishedAt: new Date('2026-10-01T00:00:00.000Z'),
    publishedBy: null,
  };
}

const now = new Date('2026-10-19T08:15:00.000Z');

describe('SyncHeartbeatService (API spec 13.8)', () => {
  it('records the heartbeat and answers with time and flags', async () => {
    const devices = new RecordingDevices();
    const service = new SyncHeartbeatService(devices, new FakeReleases(null));

    const response = await service.record(
      device({ pinResetPending: true }),
      {
        software_version: '1.0.3',
        cursor: 1842,
        outbox: { pending: 2, rejected: 1, oldest_pending_at: '2026-10-19T07:00:00.000Z' },
        open_sittings: ['sit-1'],
      },
      now,
    );

    expect(response.server_time).toBe('2026-10-19T08:15:00.000Z');
    expect(response.flags).toEqual({ revoke: false });
    expect(response.pin_reset_pending).toBe(true);
    expect(response.update).toBeUndefined();
    expect(devices.heartbeat?.cursor).toBe(1842);
    expect(devices.heartbeat?.outboxPending).toBe(2);
    expect(devices.heartbeat?.outboxRejected).toBe(1);
    expect(devices.heartbeat?.openSittings).toEqual(['sit-1']);
    expect(devices.heartbeat?.seenAt).toBe(now);
  });

  it('offers a strictly newer release', async () => {
    const service = new SyncHeartbeatService(
      new RecordingDevices(),
      new FakeReleases(release('1.0.4')),
    );
    const response = await service.record(device({ softwareVersion: '1.0.3' }), {}, now);
    expect(response.update).toEqual({
      version: '1.0.4',
      download_url: 'https://updates.example/SchoolCBT-Setup-1.0.4.exe',
      sha256: 'c'.repeat(64),
      min_supported: '1.0.0',
      notes: 'Fixes',
    });
  });

  it('does not offer the version the device already runs', async () => {
    const service = new SyncHeartbeatService(
      new RecordingDevices(),
      new FakeReleases(release('1.0.3')),
    );
    const response = await service.record(device({ softwareVersion: '1.0.3' }), {}, now);
    expect(response.update).toBeUndefined();
  });

  it('offers a release when the device version is unknown', async () => {
    const service = new SyncHeartbeatService(
      new RecordingDevices(),
      new FakeReleases(release('1.0.4')),
    );
    const response = await service.record(device({ softwareVersion: null }), {}, now);
    expect(response.update?.version).toBe('1.0.4');
  });

  it('ignores malformed heartbeat fields rather than throwing', async () => {
    const devices = new RecordingDevices();
    const service = new SyncHeartbeatService(devices, new FakeReleases(null));
    await service.record(
      device(),
      { cursor: 'nope', outbox: 'not-an-object', open_sittings: 'nope' },
      now,
    );
    expect(devices.heartbeat?.cursor).toBeUndefined();
    expect(devices.heartbeat?.outboxPending).toBeUndefined();
    expect(devices.heartbeat?.openSittings).toBeUndefined();
  });
});

describe('isNewer', () => {
  it('compares major, minor and patch numerically', () => {
    expect(isNewer('1.0.4', '1.0.3')).toBe(true);
    expect(isNewer('1.10.0', '1.9.0')).toBe(true);
    expect(isNewer('2.0.0', '1.9.9')).toBe(true);
    expect(isNewer('1.0.3', '1.0.3')).toBe(false);
    expect(isNewer('1.0.2', '1.0.3')).toBe(false);
  });

  it('treats a malformed version as not newer', () => {
    expect(isNewer('nightly', '1.0.0')).toBe(false);
    expect(isNewer('1.1', '1.0.0')).toBe(false);
  });
});
