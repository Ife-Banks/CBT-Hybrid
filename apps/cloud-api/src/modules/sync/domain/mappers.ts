import type {
  activationCodes,
  deviceBackups,
  schoolServers,
  softwareReleases,
} from '@cbt/shared-types';
import type {
  ActivationCodeRecord,
  DeviceBackupRecord,
  SchoolServerRecord,
  SoftwareReleaseRecord,
} from './types';

type SchoolServerRow = typeof schoolServers.$inferSelect;
type ActivationCodeRow = typeof activationCodes.$inferSelect;
type SoftwareReleaseRow = typeof softwareReleases.$inferSelect;
type DeviceBackupRow = typeof deviceBackups.$inferSelect;

/** jsonb columns are `unknown` at the type level; narrow to the shape we write. */
function stringArray(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  return value.filter((item): item is string => typeof item === 'string');
}

export function mapSchoolServer(row: SchoolServerRow): SchoolServerRecord {
  return {
    id: row.id,
    schoolId: row.schoolId,
    name: row.name,
    keyId: row.keyId,
    secret: row.secret,
    status: row.status,
    machineIdHash: row.machineIdHash,
    softwareVersion: row.softwareVersion,
    osVersion: row.osVersion,
    platform: row.platform,
    arch: row.arch,
    lastSeenAt: row.lastSeenAt,
    cursor: row.cursor,
    lastBackupAt: row.lastBackupAt,
    lastBackupOk: row.lastBackupOk,
    diskFreeMb: row.diskFreeMb,
    dbSizeMb: row.dbSizeMb,
    clockOffsetMs: row.clockOffsetMs,
    outboxPending: row.outboxPending,
    outboxRejected: row.outboxRejected,
    outboxOldestPendingAt: row.outboxOldestPendingAt,
    openSittings: stringArray(row.openSittings),
    pinResetPending: row.pinResetPending,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    revokedAt: row.revokedAt,
    replacesDeviceId: row.replacesDeviceId,
  };
}

export function mapActivationCode(row: ActivationCodeRow): ActivationCodeRecord {
  return {
    id: row.id,
    codeHash: row.codeHash,
    schoolId: row.schoolId,
    deviceName: row.deviceName,
    replacesDeviceId: row.replacesDeviceId,
    createdBy: row.createdBy,
    expiresAt: row.expiresAt,
    usedAt: row.usedAt,
    usedByDeviceId: row.usedByDeviceId,
    createdAt: row.createdAt,
  };
}

export function mapSoftwareRelease(row: SoftwareReleaseRow): SoftwareReleaseRecord {
  return {
    id: row.id,
    version: row.version,
    channel: row.channel,
    downloadUrl: row.downloadUrl,
    sha256: row.sha256,
    minSupported: row.minSupported,
    notes: row.notes,
    publishedAt: row.publishedAt,
    publishedBy: row.publishedBy,
  };
}

export function mapDeviceBackup(row: DeviceBackupRow): DeviceBackupRecord {
  return {
    id: row.id,
    deviceId: row.deviceId,
    schoolId: row.schoolId,
    name: row.name,
    sha256: row.sha256,
    sizeBytes: row.sizeBytes,
    storagePath: row.storagePath,
    uploadedAt: row.uploadedAt,
  };
}
