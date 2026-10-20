import { randomBytes } from 'node:crypto';
import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthContext } from '../auth/domain/types';
import { AuditService } from '../auth/audit/audit.service';
import { PasswordService } from '../auth/password.service';
import { RELEASE_REPOSITORY, type ReleaseRepository } from '../sync/repositories';
import { SyncDeviceAdminService, type DeviceStatusView } from '../sync/sync-device-admin.service';
import type { SoftwareReleaseRecord } from '../sync/domain/types';
import type {
  CreateSchoolInput,
  SchoolRecord,
  SchoolView,
  UpdateSchoolInput,
} from './domain/types';
import { healthFlags, type HealthFlag } from './health-flags';
import {
  ADMIN_INVITE_REPOSITORY,
  PLATFORM_SCHOOL_REPOSITORY,
  type AdminInviteRepository,
  type PlatformSchoolRepository,
} from './repositories';
import type {
  CreateSchoolDto,
  InviteAdminDto,
  PublishReleaseDto,
  UpdateSchoolDto,
} from './platform.dto';

/** How long a first-admin invitation stays valid. */
const INVITE_TTL_DAYS = 7;

/** A device row plus the school it belongs to and its health flags. */
export interface PlatformDeviceView extends DeviceStatusView {
  school_name: string | null;
  school_code: string | null;
  health_flags: HealthFlag[];
}

/** A published release as `GET /platform/releases` returns it. */
export interface ReleaseView {
  id: string;
  version: string;
  channel: string;
  download_url: string;
  sha256: string;
  min_supported: string | null;
  notes: string | null;
  published_at: string;
  published_by: string | null;
}

/** A first-admin invitation; the token is shown once because email is not wired yet. */
export interface AdminInvitationView {
  id: string;
  user_id: string;
  email: string;
  expires_at: string;
  token: string;
}

/**
 * Platform Owner API (API spec 12.1): schools and licences, fleet devices and
 * releases. Every route is platform-owner only; see `PlatformOwnerGuard`.
 */
@Injectable()
export class PlatformService {
  constructor(
    @Inject(PLATFORM_SCHOOL_REPOSITORY)
    private readonly schools: PlatformSchoolRepository,
    @Inject(ADMIN_INVITE_REPOSITORY)
    private readonly invites: AdminInviteRepository,
    @Inject(RELEASE_REPOSITORY)
    private readonly releases: ReleaseRepository,
    private readonly devices: SyncDeviceAdminService,
    private readonly passwords: PasswordService,
    private readonly audit: AuditService,
  ) {}

  /** `GET /platform/schools` (US-1.1). */
  async listSchools(): Promise<SchoolView[]> {
    const rows = await this.schools.list();
    return Promise.all(rows.map((row) => this.schoolView(row)));
  }

  /** `POST /platform/schools` (US-1.1): the school, default grade scale and licence. */
  async createSchool(dto: CreateSchoolDto, auth: AuthContext): Promise<SchoolView> {
    if (await this.schools.findByCode(dto.code)) {
      throw new ConflictException({
        code: 'CONFLICT',
        detail: `School code ${dto.code} is already in use`,
      });
    }

    const input: CreateSchoolInput = {
      name: dto.name,
      code: dto.code,
      state: dto.state,
      contactEmail: dto.contact_email,
      timezone: dto.timezone,
      plan: dto.plan,
      studentCap: dto.student_cap,
      licenceExpiresOn: dto.licence_expires_on,
    };
    const created = await this.schools.create(input);

    this.audit.record({
      action: 'school.created',
      outcome: 'success',
      actorUserId: auth.user.id,
      actorRole: auth.user.role,
      schoolId: created.id,
      targetType: 'School',
      targetId: created.id,
      detail: { code: created.code, name: created.name },
    });
    return this.schoolView(created);
  }

  /** `GET /platform/schools/:id`. */
  async getSchool(id: string): Promise<SchoolView> {
    return this.schoolView(await this.requireSchool(id));
  }

  /**
   * `PATCH /platform/schools/:id` (US-1.1): rename, licence, plan, state,
   * contact email, cap, expiry and status. The code may only change while the
   * school has no students, because codes are printed on student cards.
   */
  async updateSchool(id: string, dto: UpdateSchoolDto, auth: AuthContext): Promise<SchoolView> {
    const existing = await this.requireSchool(id);

    if (dto.code !== undefined && dto.code !== existing.code) {
      const students = await this.schools.countStudents(id);
      if (students > 0) {
        throw new ConflictException({
          code: 'CONFLICT',
          detail: 'The school code cannot change while the school has students',
        });
      }
      const clash = await this.schools.findByCode(dto.code);
      if (clash && clash.id !== id) {
        throw new ConflictException({
          code: 'CONFLICT',
          detail: `School code ${dto.code} is already in use`,
        });
      }
    }

    const patch: UpdateSchoolInput & { settings?: Record<string, unknown> } = {};
    if (dto.name !== undefined) patch.name = dto.name;
    if (dto.code !== undefined) patch.code = dto.code;
    if (dto.timezone !== undefined) patch.timezone = dto.timezone;
    if (dto.student_cap !== undefined) patch.studentCap = dto.student_cap;
    if (dto.licence_expires_on !== undefined) {
      patch.licenceExpiresOn = dto.licence_expires_on;
    }
    if (dto.status !== undefined) patch.status = dto.status;

    const settingsChanged =
      dto.plan !== undefined || dto.state !== undefined || dto.contact_email !== undefined;
    if (settingsChanged) {
      patch.settings = {
        ...existing.settings,
        ...(dto.plan !== undefined ? { plan: dto.plan } : {}),
        ...(dto.state !== undefined ? { state: dto.state } : {}),
        ...(dto.contact_email !== undefined ? { contact_email: dto.contact_email } : {}),
      };
    }

    const updated = await this.schools.update(id, patch);
    this.audit.record({
      action: 'school.updated',
      outcome: 'success',
      actorUserId: auth.user.id,
      actorRole: auth.user.role,
      schoolId: id,
      targetType: 'School',
      targetId: id,
      detail: { fields: Object.keys(patch) },
    });
    return this.schoolView(updated);
  }

  /** `POST /platform/schools/:id/admins` (US-1.2): invite the first School Admin. */
  async inviteAdmin(
    schoolId: string,
    dto: InviteAdminDto,
    auth: AuthContext,
    now: Date = new Date(),
  ): Promise<AdminInvitationView> {
    await this.requireSchool(schoolId);
    if (await this.invites.adminExists(schoolId, dto.email)) {
      throw new ConflictException({
        code: 'CONFLICT',
        detail: 'That email already belongs to a School Admin of this school',
      });
    }

    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(now.getTime() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000);
    const created = await this.invites.create({
      schoolId,
      fullName: dto.full_name,
      email: dto.email,
      // A throwaway password: the invitation claim sets the real one.
      passwordHash: await this.passwords.hash(randomBytes(32).toString('hex')),
      tokenHash: await this.passwords.hash(token),
      expiresAt,
      createdBy: auth.user.id,
    });

    this.audit.record({
      action: 'school.admin_invited',
      outcome: 'success',
      actorUserId: auth.user.id,
      actorRole: auth.user.role,
      schoolId,
      targetType: 'Invitation',
      targetId: created.invitationId,
      detail: { email: created.email },
    });

    return {
      id: created.invitationId,
      user_id: created.userId,
      email: created.email,
      expires_at: created.expiresAt.toISOString(),
      token,
    };
  }

  /** `GET /platform/devices` (US-1.5): every school server, with health flags. */
  async listDevices(now: Date = new Date()): Promise<PlatformDeviceView[]> {
    const [deviceRows, schools, latest] = await Promise.all([
      this.devices.list(null),
      this.schools.list(),
      this.releases.latest('stable'),
    ]);
    const byId = new Map(schools.map((school) => [school.id, school]));
    return deviceRows.map((device) =>
      toDeviceView(device, byId.get(device.school_id) ?? null, latest?.version ?? null, now),
    );
  }

  /** `GET /platform/devices/:id` (US-1.5). */
  async getDevice(id: string, now: Date = new Date()): Promise<PlatformDeviceView> {
    const device = await this.devices.status(null, id);
    const [school, latest] = await Promise.all([
      this.schools.findById(device.school_id),
      this.releases.latest('stable'),
    ]);
    return toDeviceView(device, school, latest?.version ?? null, now);
  }

  /** `POST /platform/devices/:id/revoke` (US-1.6). Revoking twice is harmless. */
  async revokeDevice(id: string, auth: AuthContext, now: Date = new Date()): Promise<void> {
    await this.devices.revoke(null, id, now);
    this.audit.record({
      action: 'device.revoked',
      outcome: 'success',
      actorUserId: auth.user.id,
      actorRole: auth.user.role,
      targetType: 'Device',
      targetId: id,
    });
  }

  /** `GET /platform/releases` (US-5.4): every published build, newest first. */
  async listReleases(): Promise<ReleaseView[]> {
    const rows = await this.releases.list();
    return rows.map(toReleaseView);
  }

  /** `POST /platform/releases` (US-5.4): publish a build for upgrade offers. */
  async publishRelease(dto: PublishReleaseDto, auth: AuthContext): Promise<ReleaseView> {
    const published = await this.releases.publish({
      version: dto.version,
      channel: dto.channel,
      downloadUrl: dto.download_url,
      sha256: dto.sha256,
      minSupported: dto.min_supported,
      notes: dto.notes,
      publishedBy: auth.user.id,
    });
    this.audit.record({
      action: 'release.published',
      outcome: 'success',
      actorUserId: auth.user.id,
      actorRole: auth.user.role,
      targetType: 'Release',
      targetId: published.id,
      detail: { version: published.version, channel: published.channel },
    });
    return toReleaseView(published);
  }

  private async schoolView(row: SchoolRecord): Promise<SchoolView> {
    const students = await this.schools.countStudents(row.id);
    return {
      id: row.id,
      code: row.code,
      name: row.name,
      status: row.status,
      timezone: row.timezone,
      state: stringSetting(row.settings.state),
      contact_email: stringSetting(row.settings.contact_email),
      plan: stringSetting(row.settings.plan),
      student_cap: row.maxStudents,
      licence_expires_on: row.licenceExpires ? row.licenceExpires.toISOString().slice(0, 10) : null,
      students,
      created_at: row.createdAt.toISOString(),
      updated_at: row.updatedAt.toISOString(),
    };
  }

  private async requireSchool(id: string): Promise<SchoolRecord> {
    const school = await this.schools.findById(id);
    if (!school) {
      throw new NotFoundException({ code: 'NOT_FOUND', detail: 'School not found' });
    }
    return school;
  }
}

function stringSetting(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function toDeviceView(
  device: DeviceStatusView,
  school: Pick<SchoolRecord, 'name' | 'code'> | null,
  latestVersion: string | null,
  now: Date,
): PlatformDeviceView {
  return {
    ...device,
    school_name: school?.name ?? null,
    school_code: school?.code ?? null,
    health_flags: healthFlags(
      {
        lastSeenAt: device.last_seen_at ? new Date(device.last_seen_at) : null,
        lastBackupAt: device.last_backup_at ? new Date(device.last_backup_at) : null,
        lastBackupOk: device.last_backup_ok,
        diskFreeMb: device.disk_free_mb,
        clockOffsetMs: device.clock_offset_ms,
        outboxRejected: device.outbox_rejected,
        softwareVersion: device.software_version,
        latestVersion,
        revoked: device.status === 'revoked',
      },
      now,
    ),
  };
}

function toReleaseView(row: SoftwareReleaseRecord): ReleaseView {
  return {
    id: row.id,
    version: row.version,
    channel: row.channel,
    download_url: row.downloadUrl,
    sha256: row.sha256,
    min_supported: row.minSupported,
    notes: row.notes,
    published_at: row.publishedAt.toISOString(),
    published_by: row.publishedBy,
  };
}
