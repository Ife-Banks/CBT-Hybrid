import {
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { pinResetCode, pinResetValidUntil } from '@cbt/shared-types';
import type { SchoolServerRecord } from './domain/types';
import {
  DEVICE_BACKUP_REPOSITORY,
  DEVICE_REPOSITORY,
  type DeviceBackupRepository,
  type DeviceRepository,
} from './repositories';
import { SyncActivationService } from './sync-activation.service';

/** One row of `GET /sync-devices` (API spec 12.2). */
export interface DeviceStatusView {
  id: string;
  school_id: string;
  name: string;
  status: SchoolServerRecord['status'];
  last_seen_at: string | null;
  last_backup_at: string | null;
  last_backup_ok: boolean | null;
  software_version: string | null;
  os_version: string | null;
  platform: string | null;
  arch: string | null;
  cursor: number | null;
  clock_offset_ms: number | null;
  outbox_pending: number;
  outbox_rejected: number;
  outbox_oldest_pending_at: string | null;
  disk_free_mb: number | null;
  db_size_mb: number | null;
  open_sittings: string[] | null;
  pin_reset_pending: boolean;
  created_at: string;
  revoked_at: string | null;
  replaces_device_id: string | null;
}

/** Body of `POST /sync-devices/activation-codes` (API spec 12.2). */
export interface IssueCodeBody {
  school_id?: unknown;
  device_name?: unknown;
  replaces_device_id?: unknown;
}

export interface IssuedCodeView {
  code: string;
  expires_at: string;
  device_name: string;
}

/** Body of `POST /sync-devices/:id/pin-reset-code` (API spec 12.2). */
export interface PinResetCodeView {
  code: string;
  valid_until: string;
}

/** One row of `GET /sync-devices/:id/backups` (API spec 12.2). */
export interface BackupView {
  id: string;
  name: string;
  sha256: string;
  size_bytes: number;
  uploaded_at: string;
}

/**
 * School-facing administration of sync devices (API spec 12.2). A School Admin
 * is confined to their own school; a Platform Owner passes `school_id` where the
 * route takes a body or query parameter and may otherwise act across schools.
 * Every method treats a device owned by another school as absent, so the API
 * does not leak which ids exist.
 */
@Injectable()
export class SyncDeviceAdminService {
  constructor(
    @Inject(DEVICE_REPOSITORY) private readonly devices: DeviceRepository,
    @Inject(DEVICE_BACKUP_REPOSITORY) private readonly backups: DeviceBackupRepository,
    private readonly activation: SyncActivationService,
  ) {}

  /** `GET /sync-devices`; `schoolId` null means every school (platform owner). */
  async list(schoolId: string | null): Promise<DeviceStatusView[]> {
    const rows = schoolId
      ? await this.devices.listBySchool(schoolId)
      : await this.devices.listAll();
    return rows.map(toStatusView);
  }

  /**
   * One device, for `GET /platform/devices/:id`. A device owned by another
   * school is reported as absent, like every other school-scoped read.
   */
  async status(schoolId: string | null, deviceId: string): Promise<DeviceStatusView> {
    return toStatusView(await this.scopedDevice(deviceId, schoolId));
  }

  /** `POST /sync-devices/activation-codes` (API spec 12.2). */
  async issueActivationCode(
    schoolId: string,
    body: IssueCodeBody,
    createdBy: string | null,
    now: Date = new Date(),
  ): Promise<IssuedCodeView> {
    const deviceName = requireString(body.device_name, 'device_name');
    const replacesDeviceId = optionalString(body.replaces_device_id, 'replaces_device_id');
    if (replacesDeviceId) await this.scopedDevice(replacesDeviceId, schoolId);

    const issued = await this.activation.issueCode(
      { schoolId, deviceName, replacesDeviceId, createdBy },
      now,
    );
    return { code: issued.code, expires_at: issued.expires_at, device_name: issued.device_name };
  }

  /** `POST /sync-devices/:id/revoke`; revoking twice is harmless (US-1.6). */
  async revoke(schoolId: string | null, deviceId: string, now: Date = new Date()): Promise<void> {
    const device = await this.scopedDevice(deviceId, schoolId);
    if (device.status === 'revoked') return;
    await this.devices.revoke(device.id, now);
  }

  /** `POST /sync-devices/:id/pin-reset-code` (API spec 12.2). */
  async pinResetCode(
    schoolId: string | null,
    deviceId: string,
    now: Date = new Date(),
  ): Promise<PinResetCodeView> {
    const device = await this.scopedDevice(deviceId, schoolId);
    return {
      code: pinResetCode(device.secret, now),
      valid_until: pinResetValidUntil(now).toISOString(),
    };
  }

  /** `GET /sync-devices/:id/backups`, newest first (API spec 12.2). */
  async listBackups(schoolId: string | null, deviceId: string): Promise<BackupView[]> {
    await this.scopedDevice(deviceId, schoolId);
    const rows = await this.backups.listByDevice(deviceId);
    return rows.reverse().map((row) => ({
      id: row.id,
      name: row.name,
      sha256: row.sha256,
      size_bytes: row.sizeBytes,
      uploaded_at: row.uploadedAt.toISOString(),
    }));
  }

  private async scopedDevice(
    deviceId: string,
    schoolId: string | null,
  ): Promise<SchoolServerRecord> {
    const device = await this.devices.findById(deviceId);
    if (!device || (schoolId !== null && device.schoolId !== schoolId)) {
      throw new NotFoundException({ code: 'NOT_FOUND', detail: 'Device not found' });
    }
    return device;
  }
}

function toStatusView(device: SchoolServerRecord): DeviceStatusView {
  return {
    id: device.id,
    school_id: device.schoolId,
    name: device.name,
    status: device.status,
    last_seen_at: device.lastSeenAt?.toISOString() ?? null,
    last_backup_at: device.lastBackupAt?.toISOString() ?? null,
    last_backup_ok: device.lastBackupOk,
    software_version: device.softwareVersion,
    os_version: device.osVersion,
    platform: device.platform,
    arch: device.arch,
    cursor: device.cursor,
    clock_offset_ms: device.clockOffsetMs,
    outbox_pending: device.outboxPending,
    outbox_rejected: device.outboxRejected,
    outbox_oldest_pending_at: device.outboxOldestPendingAt?.toISOString() ?? null,
    disk_free_mb: device.diskFreeMb,
    db_size_mb: device.dbSizeMb,
    open_sittings: device.openSittings,
    pin_reset_pending: device.pinResetPending,
    created_at: device.createdAt.toISOString(),
    revoked_at: device.revokedAt?.toISOString() ?? null,
    replaces_device_id: device.replacesDeviceId,
  };
}

function requireString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new UnprocessableEntityException({
      code: 'VALIDATION_FAILED',
      detail: `${field} is required`,
    });
  }
  return value.trim();
}

function optionalString(value: unknown, field: string): string | null {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string') {
    throw new UnprocessableEntityException({
      code: 'VALIDATION_FAILED',
      detail: `${field} must be a string`,
    });
  }
  return value;
}
