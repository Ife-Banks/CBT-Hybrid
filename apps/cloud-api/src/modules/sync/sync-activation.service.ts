import { Inject, Injectable, Logger } from '@nestjs/common';
import { createHash, randomBytes, randomInt } from 'node:crypto';
import { ConfigService } from '../../common/config/config.service';
import type { SchoolServerRecord } from './domain/types';
import { activationCodeExpired, activationCodeInvalid, activationCodeUsed } from './http/errors';
import {
  ACTIVATION_CODE_REPOSITORY,
  DEVICE_BACKUP_REPOSITORY,
  DEVICE_REPOSITORY,
  SCHOOL_REPOSITORY,
  type ActivationCodeRepository,
  type DeviceBackupRepository,
  type DeviceRepository,
  type SchoolRepository,
} from './repositories';

/** Unambiguous alphabet: no I, L, O, 0 or 1. Codes read aloud must not confuse. */
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_GROUPS = 3;
const CODE_GROUP_LENGTH = 4;

/** Body the setup wizard posts to `POST /sync/v1/activate` (API spec 13.3). */
export interface ActivateBody {
  activation_code?: unknown;
  device_name?: unknown;
  software_version?: unknown;
  platform?: unknown;
  machine_id_hash?: unknown;
}

export interface IssueCodeInput {
  schoolId: string;
  deviceName?: string | null;
  replacesDeviceId?: string | null;
  createdBy?: string | null;
}

/** A freshly minted code, shown once (API spec 12.2). */
export interface IssuedCode {
  code: string;
  expires_at: string;
  device_name: string;
}

/** The 200 body of `POST /sync/v1/activate` (API spec 13.3). */
export interface ActivationResponseBody {
  device_id: string;
  key_id: string;
  secret: string;
  school: { id: string; code: string; name: string; timezone: string };
  initial_cursor: number;
  sync_interval_seconds: number;
  restore_available: boolean;
}

/**
 * Issues one-time activation codes and exchanges them for a device identity
 * (API spec 12.2 and 13.3). Activation is the only unsigned sync call, because
 * the device secret does not exist until it succeeds.
 */
@Injectable()
export class SyncActivationService {
  private readonly logger = new Logger(SyncActivationService.name);

  constructor(
    @Inject(ACTIVATION_CODE_REPOSITORY) private readonly codes: ActivationCodeRepository,
    @Inject(DEVICE_REPOSITORY) private readonly devices: DeviceRepository,
    @Inject(DEVICE_BACKUP_REPOSITORY) private readonly backups: DeviceBackupRepository,
    @Inject(SCHOOL_REPOSITORY) private readonly schools: SchoolRepository,
    private readonly config: ConfigService,
  ) {}

  /** Create a one-time code for a school server (API spec 12.2). */
  async issueCode(input: IssueCodeInput, now: Date = new Date()): Promise<IssuedCode> {
    const deviceName = (input.deviceName ?? '').trim() || 'School server';
    const code = generateCode();
    const expiresAt = new Date(now.getTime() + this.config.activationCodeTtlSeconds * 1000);

    await this.codes.issue({
      codeHash: hashCode(code),
      schoolId: input.schoolId,
      deviceName,
      replacesDeviceId: input.replacesDeviceId ?? null,
      createdBy: input.createdBy ?? null,
      expiresAt,
    });

    return { code, expires_at: expiresAt.toISOString(), device_name: deviceName };
  }

  /** Exchange a code for a device identity (API spec 13.3). */
  async activate(body: ActivateBody, now: Date = new Date()): Promise<ActivationResponseBody> {
    const normalised = normaliseCode(body.activation_code);
    if (!normalised) throw activationCodeInvalid();

    const record = await this.codes.findByHash(hashCode(normalised));
    if (!record) throw activationCodeInvalid();
    if (record.usedAt) throw activationCodeUsed();
    if (record.expiresAt.getTime() <= now.getTime()) throw activationCodeExpired();

    const school = await this.schools.findSummary(record.schoolId);
    if (!school) throw activationCodeInvalid();

    const platform = asRecord(body.platform);
    const device = await this.devices.create({
      schoolId: record.schoolId,
      name: str(body.device_name) ?? record.deviceName,
      keyId: generateKeyId(),
      secret: randomBytes(32).toString('base64url'),
      machineIdHash: str(body.machine_id_hash),
      softwareVersion: str(body.software_version),
      osVersion: str(platform?.os_version),
      platform: str(platform?.os),
      arch: str(platform?.arch),
      replacesDeviceId: record.replacesDeviceId,
    });

    await this.codes.markUsed(record.id, device.id, now);

    const restoreAvailable = await this.retireReplaced(record.replacesDeviceId, now, device.id);
    this.logger.log(`Activated device ${device.id} (${device.name}) for school ${school.code}`);

    return {
      device_id: device.id,
      key_id: device.keyId,
      secret: device.secret,
      school: {
        id: school.id,
        code: school.code,
        name: school.name,
        timezone: school.timezone,
      },
      initial_cursor: 0,
      sync_interval_seconds: this.config.syncIntervalSeconds,
      restore_available: restoreAvailable,
    };
  }

  /**
   * When a code replaces a dead server, revoke the old device and report whether
   * a cloud backup is available to restore from (API spec 13.3, 13.9).
   */
  private async retireReplaced(
    replacesDeviceId: string | null,
    now: Date,
    activatingDeviceId: string,
  ): Promise<boolean> {
    if (!replacesDeviceId || replacesDeviceId === activatingDeviceId) return false;
    const previous: SchoolServerRecord | null = await this.devices.findById(replacesDeviceId);
    if (!previous) return false;
    if (previous.status !== 'revoked') await this.devices.revoke(previous.id, now);
    const latest = await this.backups.findLatest(previous.id);
    return latest !== null;
  }
}

/** A code in the canonical `XXXX-XXXX-XXXX` shape. */
export function generateCode(): string {
  const groups: string[] = [];
  for (let group = 0; group < CODE_GROUPS; group += 1) {
    let chunk = '';
    for (let index = 0; index < CODE_GROUP_LENGTH; index += 1) {
      chunk += CODE_ALPHABET[randomInt(0, CODE_ALPHABET.length)];
    }
    groups.push(chunk);
  }
  return groups.join('-');
}

/** Accept a code typed with any spacing or case; return the canonical form. */
export function normaliseCode(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const cleaned = value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (cleaned.length !== CODE_GROUPS * CODE_GROUP_LENGTH) return null;
  if ([...cleaned].some((character) => !CODE_ALPHABET.includes(character))) return null;
  return cleaned.match(new RegExp(`.{1,${CODE_GROUP_LENGTH}}`, 'g'))!.join('-');
}

/** SHA-256 of the canonical code, lowercase hex. */
export function hashCode(code: string): string {
  return createHash('sha256').update(code, 'utf8').digest('hex');
}

/** A key id like `k_ab12...` that identifies the device on the wire. */
function generateKeyId(): string {
  return `k_${randomBytes(13).toString('base64url')}`;
}

function str(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : null;
}
