import { describe, expect, it, vi } from 'vitest';
import { generateKeyPairSync, sign } from 'node:crypto';
import type { AuthContext } from '../auth/domain/types';
import { AuditService } from '../auth/audit/audit.service';
import { PasswordService } from '../auth/password.service';
import { LoggerService } from '../../shared/logger/logger.service';
import type { SoftwareReleaseRecord } from '../sync/domain/types';
import type { DeviceStatusView, SyncDeviceAdminService } from '../sync/sync-device-admin.service';
import type { CreateSchoolInput, SchoolRecord, UpdateSchoolInput } from './domain/types';
import type {
  AdminInviteInput,
  AdminInviteRepository,
  CreatedAdminInvite,
  PlatformSchoolRepository,
} from './repositories';
import { PlatformService } from './platform.service';
import type { ReleaseRepository } from '../sync/repositories';

function school(overrides: Partial<SchoolRecord> = {}): SchoolRecord {
  return {
    id: 'sch-1',
    code: 'LAG001',
    name: 'Lagos Model College',
    status: 'active',
    timezone: 'Africa/Lagos',
    gradeScaleId: 'scale-1',
    maxStudents: 900,
    licenceExpires: new Date('2027-08-31T00:00:00.000Z'),
    settings: { plan: 'standard', state: 'Lagos', contact_email: 'admin@lagos.example' },
    createdAt: new Date('2026-08-01T09:00:00.000Z'),
    updatedAt: new Date('2026-08-01T09:00:00.000Z'),
    ...overrides,
  };
}

function device(overrides: Partial<DeviceStatusView> = {}): DeviceStatusView {
  return {
    id: 'dev-1',
    school_id: 'sch-1',
    name: 'Lab server',
    status: 'active',
    last_seen_at: '2026-10-19T08:00:00.000Z',
    last_backup_at: '2026-10-19T06:00:00.000Z',
    last_backup_ok: true,
    software_version: '1.2.0',
    os_version: '10.0.19045',
    platform: 'windows',
    arch: 'x64',
    cursor: 12,
    clock_offset_ms: 120,
    outbox_pending: 0,
    outbox_rejected: 0,
    outbox_oldest_pending_at: null,
    disk_free_mb: 20_480,
    db_size_mb: 64,
    open_sittings: null,
    pin_reset_pending: false,
    created_at: '2026-10-01T00:00:00.000Z',
    revoked_at: null,
    replaces_device_id: null,
    ...overrides,
  };
}

class FakeSchools implements PlatformSchoolRepository {
  rows: SchoolRecord[] = [school()];
  students = 0;

  async list(): Promise<SchoolRecord[]> {
    return this.rows;
  }
  async findById(id: string): Promise<SchoolRecord | null> {
    return this.rows.find((row) => row.id === id) ?? null;
  }
  async findByCode(code: string): Promise<SchoolRecord | null> {
    return this.rows.find((row) => row.code === code) ?? null;
  }
  async create(input: CreateSchoolInput): Promise<SchoolRecord> {
    const created = school({
      id: 'sch-new',
      code: input.code,
      name: input.name,
      timezone: input.timezone,
      maxStudents: input.studentCap,
      licenceExpires: input.licenceExpiresOn
        ? new Date(`${input.licenceExpiresOn}T00:00:00.000Z`)
        : null,
      settings: {
        plan: input.plan,
        state: input.state,
        contact_email: input.contactEmail,
        hosting_mode: input.hostingMode,
        hosting_setup_status:
          input.hostingMode === 'vendor_hosted_isolated'
            ? 'provisioning_required'
            : 'awaiting_school_endpoint',
      },
      hostingMode: input.hostingMode,
      hostingSetupStatus:
        input.hostingMode === 'vendor_hosted_isolated'
          ? 'provisioning_required'
          : 'awaiting_school_endpoint',
    });
    this.rows.push(created);
    return created;
  }
  async update(
    id: string,
    patch: UpdateSchoolInput & { settings?: Record<string, unknown> },
  ): Promise<SchoolRecord> {
    const index = this.rows.findIndex((row) => row.id === id);
    const current = this.rows[index]!;
    const next: SchoolRecord = {
      ...current,
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.code !== undefined ? { code: patch.code } : {}),
      ...(patch.timezone !== undefined ? { timezone: patch.timezone } : {}),
      ...(patch.studentCap !== undefined ? { maxStudents: patch.studentCap } : {}),
      ...(patch.licenceExpiresOn !== undefined
        ? {
            licenceExpires: patch.licenceExpiresOn
              ? new Date(`${patch.licenceExpiresOn}T00:00:00.000Z`)
              : null,
          }
        : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.settings !== undefined ? { settings: patch.settings } : {}),
    };
    this.rows[index] = next;
    return next;
  }
  async countStudents(): Promise<number> {
    return this.students;
  }

  async claimDataPlaneEndpoint(
    schoolId: string,
    tokenHash: string,
    endpoint: string,
    protocolVersion: number,
    publicKey: string,
    verifiedAt: Date,
  ): Promise<boolean> {
    const row = await this.findById(schoolId);
    if (
      !row ||
      row.settings.hosting_mode !== 'school_managed' ||
      row.settings.data_plane_endpoint !== endpoint ||
      row.settings.data_plane_claim_token_hash !== tokenHash ||
      Date.parse(String(row.settings.data_plane_claim_expires_at)) <= verifiedAt.getTime()
    ) return false;
    await this.update(schoolId, {
      settings: {
        ...row.settings,
        hosting_setup_status: 'ready',
        data_plane_claim_token_hash: null,
        data_plane_claim_expires_at: null,
        data_plane_protocol_version: protocolVersion,
        data_plane_public_key: publicKey,
        data_plane_verified_at: verifiedAt.toISOString(),
      },
    });
    return true;
  }
}

class FakeInvites implements AdminInviteRepository {
  readonly created: AdminInviteInput[] = [];
  existing = false;

  async adminExists(): Promise<boolean> {
    return this.existing;
  }
  async create(input: AdminInviteInput): Promise<CreatedAdminInvite> {
    this.created.push(input);
    return {
      userId: 'user-1',
      invitationId: input.invitationId,
      email: input.email,
      expiresAt: input.expiresAt,
    };
  }
  async findPending() { return null; }
  async claim() { return false; }
}

class FakeReleases implements ReleaseRepository {
  rows: SoftwareReleaseRecord[] = [];

  async latest(): Promise<SoftwareReleaseRecord | null> {
    return this.rows.find((row) => row.channel === 'stable') ?? null;
  }
  async list(): Promise<SoftwareReleaseRecord[]> {
    return this.rows;
  }
  async publish(input: {
    version: string;
    channel: 'stable' | 'beta';
    downloadUrl: string;
    sha256: string;
    minSupported: string | null;
    notes: string | null;
    publishedBy: string | null;
  }): Promise<SoftwareReleaseRecord> {
    const row: SoftwareReleaseRecord = {
      id: `rel-${this.rows.length + 1}`,
      version: input.version,
      channel: input.channel,
      downloadUrl: input.downloadUrl,
      sha256: input.sha256,
      minSupported: input.minSupported,
      notes: input.notes,
      publishedAt: new Date('2026-10-19T10:00:00.000Z'),
      publishedBy: input.publishedBy,
    };
    this.rows.unshift(row);
    return row;
  }
}

function auth(): AuthContext {
  return {
    user: { id: 'owner-1', role: 'platform_owner', schoolId: null },
    session: { id: 'ses-1' },
  } as unknown as AuthContext;
}

function build() {
  const schools = new FakeSchools();
  const invites = new FakeInvites();
  const releases = new FakeReleases();
  const fakeDevices = {
    list: vi.fn(async () => [device()]),
    status: vi.fn(async () => device()),
    revoke: vi.fn(async () => undefined),
  };
  const devices = fakeDevices as unknown as SyncDeviceAdminService;
  const audit = new AuditService(new LoggerService());
  const service = new PlatformService(
    schools,
    invites,
    releases,
    devices,
    new PasswordService(),
    audit,
  );
  return { service, schools, invites, releases, fakeDevices, audit };
}

describe('PlatformService schools', () => {
  it('creates a school, returns its licence view, and audits it', async () => {
    const { service, schools, audit } = build();

    const created = await service.createSchool(
      {
        name: 'Ikeja High',
        code: 'IKJ001',
        state: 'Lagos',
        contact_email: 'head@ikeja.example',
        timezone: 'Africa/Lagos',
        hosting_mode: 'vendor_hosted_isolated',
        plan: 'premium',
        student_cap: 1200,
        licence_expires_on: '2027-07-31',
      },
      auth(),
    );

    expect(created.code).toBe('IKJ001');
    expect(created.state).toBe('Lagos');
    expect(created.plan).toBe('premium');
    expect(created.hosting_mode).toBe('vendor_hosted_isolated');
    expect(created.hosting_setup_status).toBe('provisioning_required');
    expect(created.student_cap).toBe(1200);
    expect(created.licence_expires_on).toBe('2027-07-31');
    expect(schools.rows).toHaveLength(2);
    expect(audit.list().at(-1)?.action).toBe('school.created');
  });

  it('refuses a duplicate school code', async () => {
    const { service } = build();
    await expect(
      service.createSchool(
        {
          name: 'Copy',
          code: 'LAG001',
          state: null,
          contact_email: null,
          timezone: 'Africa/Lagos',
          hosting_mode: 'school_managed',
          plan: null,
          student_cap: null,
          licence_expires_on: null,
        },
        auth(),
      ),
    ).rejects.toMatchObject({ response: { code: 'CONFLICT' } });
  });

  it('merges licence fields into settings on update', async () => {
    const { service, schools } = build();

    const updated = await service.updateSchool(
      'sch-1',
      { plan: 'premium', student_cap: 1500, status: 'suspended' },
      auth(),
    );

    expect(updated.plan).toBe('premium');
    expect(updated.state).toBe('Lagos');
    expect(updated.contact_email).toBe('admin@lagos.example');
    expect(updated.student_cap).toBe(1500);
    expect(updated.status).toBe('suspended');
    expect(schools.rows[0]?.settings.state).toBe('Lagos');
  });

  it('blocks a code change once the school has students', async () => {
    const { service, schools } = build();
    schools.students = 12;

    await expect(service.updateSchool('sch-1', { code: 'NEW001' }, auth())).rejects.toMatchObject({
      response: { code: 'CONFLICT' },
    });
  });

  it('allows a code change while the school is empty', async () => {
    const { service } = build();
    const updated = await service.updateSchool('sch-1', { code: 'NEW001' }, auth());
    expect(updated.code).toBe('NEW001');
  });

  it('registers a school-managed endpoint but leaves routing pending verification', async () => {
    const { service, schools, audit } = build();
    const created = await service.createSchool(
      {
        name: 'North School',
        code: 'NTH001',
        state: null,
        contact_email: null,
        timezone: 'Africa/Lagos',
        hosting_mode: 'school_managed',
        plan: null,
        student_cap: null,
        licence_expires_on: null,
      },
      auth(),
    );

    const saved = await service.registerSchoolEndpoint(
      created.id,
      { endpoint: 'https://api.north.example.edu' },
      auth(),
    );

    expect(saved.data_plane_endpoint).toBe('https://api.north.example.edu');
    expect(saved.hosting_setup_status).toBe('endpoint_verification_required');
    expect(schools.rows.at(-1)?.settings).not.toHaveProperty('database_url');
    expect(audit.list().at(-1)?.action).toBe('school.data_plane_endpoint_registered');
  });

  it('allows a manually provisioned vendor data plane to register its API origin', async () => {
    const { service } = build();
    const created = await service.createSchool(
      {
        name: 'Vendor School',
        code: 'VND001',
        state: null,
        contact_email: null,
        timezone: 'Africa/Lagos',
        hosting_mode: 'vendor_hosted_isolated',
        plan: null,
        student_cap: null,
        licence_expires_on: null,
      },
      auth(),
    );

    const saved = await service.registerSchoolEndpoint(
      created.id,
      { endpoint: 'https://api.vendor-school.example.edu' },
      auth(),
    );
    expect(saved.hosting_setup_status).toBe('endpoint_verification_required');
    expect(saved.data_plane_endpoint).toBe('https://api.vendor-school.example.edu');
  });

  it('issues a short-lived one-use challenge and marks the endpoint ready only after claim', async () => {
    const { service, schools } = build();
    const created = await service.createSchool(
      {
        name: 'North School',
        code: 'NTH002',
        state: null,
        contact_email: null,
        timezone: 'Africa/Lagos',
        hosting_mode: 'school_managed',
        plan: null,
        student_cap: null,
        licence_expires_on: null,
      },
      auth(),
    );
    await service.registerSchoolEndpoint(created.id, { endpoint: 'https://api.north.example.edu' }, auth());
    const now = new Date('2026-12-30T12:00:00.000Z');
    const challenge = await service.issueSchoolEndpointChallenge(created.id, auth(), now);
    expect(Date.parse(challenge.expires_at) - now.getTime()).toBe(15 * 60 * 1000);
    const pair = generateKeyPairSync('ed25519');
    const publicKey = pair.publicKey.export({ format: 'der', type: 'spki' }).subarray(-32).toString('base64url');
    const endpoint = 'https://api.north.example.edu';
    const message = `${challenge.token}\n${endpoint}\n1`;
    const signature = sign(null, Buffer.from(message), pair.privateKey).toString('base64url');

    const claimed = await service.claimSchoolEndpoint(
      {
        token: challenge.token,
        endpoint,
        protocol_version: 1,
        public_key: publicKey,
        signature,
      },
      new Date('2026-12-30T12:01:00.000Z'),
    );
    expect(claimed).toEqual({ status: 'verified', protocol_version: 1 });
    expect((await service.getSchool(created.id)).hosting_setup_status).toBe('ready');
    await expect(service.claimSchoolEndpoint({
      token: challenge.token,
      endpoint,
      protocol_version: 1,
      public_key: publicKey,
      signature,
    })).rejects.toMatchObject({ response: { code: 'DATA_PLANE_CLAIM_INVALID' } });
  });

  it('reports a missing school as 404', async () => {
    const { service } = build();
    await expect(service.getSchool('nope')).rejects.toMatchObject({
      response: { code: 'NOT_FOUND' },
    });
  });

  it('only exposes a claimed active data plane in public school-code lookup', async () => {
    const { service, schools } = build();
    const existing = schools.rows[0]!;
    existing.hostingMode = 'school_managed';
    existing.hostingSetupStatus = 'endpoint_verification_required';
    existing.dataPlaneEndpoint = 'https://unverified.example.edu';
    expect(await service.resolveSchoolDataPlane(existing.code)).toMatchObject({
      available: false,
      data_plane_endpoint: null,
    });

    existing.hostingSetupStatus = 'ready';
    expect(await service.resolveSchoolDataPlane(existing.code)).toMatchObject({
      available: true,
      data_plane_endpoint: 'https://unverified.example.edu',
    });
    existing.status = 'suspended';
    expect(await service.resolveSchoolDataPlane(existing.code)).toMatchObject({
      available: false,
      data_plane_endpoint: null,
    });
  });
});

describe('PlatformService admin invitations', () => {
  it('creates an invited admin with a hashed token and returns the token once', async () => {
    const { service, invites, audit } = build();

    const invitation = await service.inviteAdmin(
      'sch-1',
      { full_name: 'Bola Ade', email: 'bola@lagos.example' },
      auth(),
      new Date('2026-10-20T10:00:00.000Z'),
    );

    expect(invitation.email).toBe('bola@lagos.example');
    expect(invitation.token.length).toBeGreaterThan(20);
    expect(invitation.expires_at).toBe('2026-10-27T10:00:00.000Z');
    expect(invites.created[0]?.tokenHash).not.toBe(invitation.token);
    expect(invites.created[0]?.passwordHash.startsWith('$argon2id$')).toBe(true);
    expect(audit.list().at(-1)?.action).toBe('school.admin_invited');
  });

  it('refuses a second admin with the same email', async () => {
    const { service, invites } = build();
    invites.existing = true;
    await expect(
      service.inviteAdmin('sch-1', { full_name: 'Bola Ade', email: 'bola@lagos.example' }, auth()),
    ).rejects.toMatchObject({ response: { code: 'CONFLICT' } });
  });
});

describe('PlatformService devices', () => {
  it('adds the school and health flags to each device', async () => {
    const { service } = build();
    const rows = await service.listDevices(new Date('2026-10-19T12:00:00.000Z'));
    expect(rows[0]).toMatchObject({
      school_name: 'Lagos Model College',
      school_code: 'LAG001',
      health_flags: [],
    });
  });

  it('flags a silent, out-of-date device', async () => {
    const { service, fakeDevices } = build();
    fakeDevices.list.mockResolvedValueOnce([
      device({
        last_seen_at: '2026-10-10T08:00:00.000Z',
        outbox_rejected: 3,
        disk_free_mb: 512,
        clock_offset_ms: 600_000,
      }),
    ]);
    const rows = await service.listDevices(new Date('2026-10-19T12:00:00.000Z'));
    expect(rows[0]?.health_flags).toEqual(
      expect.arrayContaining(['NO_HEARTBEAT_3D', 'LOW_DISK', 'CLOCK_OFF', 'OUTBOX_REJECTED']),
    );
  });

  it('returns one device and revokes it', async () => {
    const { service, fakeDevices, audit } = build();
    const one = await service.getDevice('dev-1');
    expect(one.id).toBe('dev-1');

    await service.revokeDevice('dev-1', auth());
    expect(fakeDevices.revoke).toHaveBeenCalledWith(null, 'dev-1', expect.any(Date));
    expect(audit.list().at(-1)?.action).toBe('device.revoked');
  });
});

describe('PlatformService releases', () => {
  it('publishes a release and lists it', async () => {
    const { service, audit } = build();
    const published = await service.publishRelease(
      {
        version: '1.3.0',
        channel: 'stable',
        download_url: 'https://downloads.example/SchoolCBT-Setup-1.3.0.exe',
        sha256: 'a'.repeat(64),
        min_supported: '1.0.0',
        notes: 'Term rollover fixes',
      },
      auth(),
    );

    expect(published.version).toBe('1.3.0');
    expect(published.published_by).toBe('owner-1');
    expect(audit.list().at(-1)?.action).toBe('release.published');

    const list = await service.listReleases();
    expect(list).toHaveLength(1);
  });
});
