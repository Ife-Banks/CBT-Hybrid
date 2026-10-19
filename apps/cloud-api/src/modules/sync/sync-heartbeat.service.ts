import { Inject, Injectable } from '@nestjs/common';
import type { HeartbeatInput, SchoolServerRecord } from './domain/types';
import {
  DEVICE_REPOSITORY,
  RELEASE_REPOSITORY,
  type DeviceRepository,
  type ReleaseRepository,
} from './repositories';
import type { SoftwareReleaseRecord } from './domain/types';

/** Body of `POST /sync/v1/heartbeat` (API spec 13.8). */
export interface HeartbeatBody {
  software_version?: unknown;
  os_version?: unknown;
  platform?: unknown;
  uptime_seconds?: unknown;
  cursor?: unknown;
  packs?: unknown;
  outbox?: unknown;
  last_backup_at?: unknown;
  last_backup_ok?: unknown;
  disk_free_mb?: unknown;
  db_size_mb?: unknown;
  clock_offset_ms?: unknown;
  open_sittings?: unknown;
}

/** The release offered in a heartbeat response (API spec 13.8). */
export interface UpdateOfferBody {
  version: string;
  download_url: string;
  sha256: string;
  min_supported?: string;
  notes?: string;
}

/** The 200 body of `POST /sync/v1/heartbeat` (API spec 13.8). */
export interface HeartbeatResponseBody {
  server_time: string;
  update?: UpdateOfferBody;
  flags: { revoke: boolean };
  pin_reset_pending: boolean;
}

/**
 * Records heartbeats and answers with time, an update offer and flags (API spec
 * 13.8). The school server sends this every few minutes; it is also how the
 * in-app updater learns that a newer release exists.
 */
@Injectable()
export class SyncHeartbeatService {
  constructor(
    @Inject(DEVICE_REPOSITORY) private readonly devices: DeviceRepository,
    @Inject(RELEASE_REPOSITORY) private readonly releases: ReleaseRepository,
  ) {}

  async record(
    device: SchoolServerRecord,
    body: HeartbeatBody,
    now: Date = new Date(),
  ): Promise<HeartbeatResponseBody> {
    await this.devices.recordHeartbeat(device.id, toHeartbeatInput(body, now));

    const offer = await this.offerFor(device);
    return {
      server_time: now.toISOString(),
      ...(offer ? { update: toOffer(offer) } : {}),
      // A revoked device is refused by the guard with `DEVICE_REVOKED`, so a
      // heartbeat that reaches here always answers `revoke: false`.
      flags: { revoke: false },
      pin_reset_pending: device.pinResetPending,
    };
  }

  /** The newest release on the device's channel that it does not already run. */
  private async offerFor(device: SchoolServerRecord): Promise<SoftwareReleaseRecord | null> {
    const latest = await this.releases.latest('stable');
    if (!latest) return null;
    if (device.softwareVersion && !isNewer(latest.version, device.softwareVersion)) return null;
    return latest;
  }
}

function toOffer(release: SoftwareReleaseRecord): UpdateOfferBody {
  return {
    version: release.version,
    download_url: release.downloadUrl,
    sha256: release.sha256,
    ...(release.minSupported ? { min_supported: release.minSupported } : {}),
    ...(release.notes ? { notes: release.notes } : {}),
  };
}

function toHeartbeatInput(body: HeartbeatBody, now: Date): HeartbeatInput {
  const outbox = asRecord(body.outbox);
  const platform = asRecord(body.platform);
  const input: HeartbeatInput = { seenAt: now };

  const softwareVersion = str(body.software_version);
  if (softwareVersion) input.softwareVersion = softwareVersion;
  const osVersion = str(body.os_version);
  if (osVersion) input.osVersion = osVersion;
  if (platform) {
    const os = str(platform.os);
    if (os) input.platform = os;
    const arch = str(platform.arch);
    if (arch) input.arch = arch;
  }

  const cursor = num(body.cursor);
  if (cursor !== null) input.cursor = cursor;
  const diskFree = num(body.disk_free_mb);
  if (diskFree !== null) input.diskFreeMb = diskFree;
  const dbSize = num(body.db_size_mb);
  if (dbSize !== null) input.dbSizeMb = dbSize;
  const clockOffset = num(body.clock_offset_ms);
  if (clockOffset !== null) input.clockOffsetMs = clockOffset;

  const lastBackupAt = date(body.last_backup_at);
  if (lastBackupAt) input.lastBackupAt = lastBackupAt;
  if (typeof body.last_backup_ok === 'boolean') input.lastBackupOk = body.last_backup_ok;

  const openSittings = stringArray(body.open_sittings);
  if (openSittings) input.openSittings = openSittings;

  if (outbox) {
    const pending = num(outbox.pending);
    if (pending !== null) input.outboxPending = pending;
    const rejected = num(outbox.rejected);
    if (rejected !== null) input.outboxRejected = rejected;
    const oldest = date(outbox.oldest_pending_at);
    if (oldest) input.outboxOldestPendingAt = oldest;
  }

  return input;
}

/**
 * True when `candidate` is a strictly newer `major.minor.patch` version than
 * `current`. A malformed version is treated as "not newer" so the cloud never
 * offers a downgrade.
 */
export function isNewer(candidate: string, current: string): boolean {
  const left = parseVersion(candidate);
  const right = parseVersion(current);
  if (!left || !right) return false;
  for (let index = 0; index < 3; index += 1) {
    const candidate = left[index] ?? 0;
    const current = right[index] ?? 0;
    if (candidate !== current) return candidate > current;
  }
  return false;
}

function parseVersion(version: string): [number, number, number] | null {
  const match = /^(\d+)\.(\d+)\.(\d+)/.exec(version.trim());
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function str(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

function num(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.trunc(value);
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return Math.trunc(parsed);
  }
  return null;
}

function date(value: unknown): Date | null {
  if (typeof value !== 'string' || value.trim() === '') return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function stringArray(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  return value.filter((item): item is string => typeof item === 'string');
}
