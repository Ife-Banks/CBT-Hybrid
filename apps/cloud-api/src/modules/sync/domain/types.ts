/**
 * Domain records for the sync device lifecycle (API spec 12.2, 13.3, 13.8).
 * These are the cloud's view of a school server, the one-time codes that
 * activate one, the releases heartbeats offer, the backups a server uploads and
 * the nonces used to reject replayed requests.
 */

export type SchoolServerStatus = 'active' | 'revoked';
export type ReleaseChannel = 'stable' | 'beta';

export interface SchoolServerRecord {
  id: string;
  schoolId: string;
  name: string;
  keyId: string;
  /** Device secret issued at activation; used to verify signatures (13.2). */
  secret: string;
  status: SchoolServerStatus;
  machineIdHash: string | null;
  softwareVersion: string | null;
  osVersion: string | null;
  platform: string | null;
  arch: string | null;
  lastSeenAt: Date | null;
  cursor: number | null;
  lastBackupAt: Date | null;
  lastBackupOk: boolean | null;
  diskFreeMb: number | null;
  dbSizeMb: number | null;
  clockOffsetMs: number | null;
  outboxPending: number;
  outboxRejected: number;
  outboxOldestPendingAt: Date | null;
  openSittings: string[] | null;
  pinResetPending: boolean;
  createdAt: Date;
  updatedAt: Date;
  revokedAt: Date | null;
  /** The dead server this one replaced, if any (API spec 13.9). */
  replacesDeviceId: string | null;
}

export interface CreateSchoolServerInput {
  schoolId: string;
  name: string;
  keyId: string;
  secret: string;
  machineIdHash: string | null;
  softwareVersion: string | null;
  osVersion: string | null;
  platform: string | null;
  arch: string | null;
  replacesDeviceId?: string | null;
}

/** Normalised heartbeat fields; every field is optional (API spec 13.8). */
export interface HeartbeatInput {
  seenAt: Date;
  softwareVersion?: string | null;
  osVersion?: string | null;
  platform?: string | null;
  arch?: string | null;
  cursor?: number | null;
  lastBackupAt?: Date | null;
  lastBackupOk?: boolean | null;
  diskFreeMb?: number | null;
  dbSizeMb?: number | null;
  clockOffsetMs?: number | null;
  outboxPending?: number;
  outboxRejected?: number;
  outboxOldestPendingAt?: Date | null;
  openSittings?: string[] | null;
}

export interface ActivationCodeRecord {
  id: string;
  codeHash: string;
  schoolId: string;
  deviceName: string;
  replacesDeviceId: string | null;
  createdBy: string | null;
  expiresAt: Date;
  usedAt: Date | null;
  usedByDeviceId: string | null;
  createdAt: Date;
}

export interface CreateActivationCodeInput {
  codeHash: string;
  schoolId: string;
  deviceName: string;
  replacesDeviceId: string | null;
  createdBy: string | null;
  expiresAt: Date;
}

export interface SoftwareReleaseRecord {
  id: string;
  version: string;
  channel: ReleaseChannel;
  downloadUrl: string;
  sha256: string;
  minSupported: string | null;
  notes: string | null;
  publishedAt: Date;
  publishedBy: string | null;
}

export interface PublishReleaseInput {
  version: string;
  channel: ReleaseChannel;
  downloadUrl: string;
  sha256: string;
  minSupported: string | null;
  notes: string | null;
  publishedBy: string | null;
}

export interface DeviceBackupRecord {
  id: string;
  deviceId: string;
  schoolId: string;
  name: string;
  sha256: string;
  sizeBytes: number;
  storagePath: string;
  uploadedAt: Date;
}

export interface RecordBackupInput {
  deviceId: string;
  schoolId: string;
  name: string;
  sha256: string;
  sizeBytes: number;
  storagePath: string;
}

/** The slice of a school row the sync API echoes back (API spec 13.3). */
export interface SchoolSummary {
  id: string;
  code: string;
  name: string;
  timezone: string;
}
