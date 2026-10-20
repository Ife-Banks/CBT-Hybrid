/**
 * Fleet health flags for `GET /platform/devices` (API spec 12.1, 17.2).
 *
 * The cloud only knows what the last heartbeat reported, so every flag is
 * computed from stored state plus `now`. Flags are advisory: they tell the
 * platform owner which schools to look at, and the console readiness check
 * tells the invigilator what to fix on the machine itself.
 */

export type HealthFlag =
  'NO_HEARTBEAT_3D' | 'LOW_DISK' | 'BACKUP_OLD' | 'CLOCK_OFF' | 'OUTBOX_REJECTED' | 'OLD_VERSION';

/** Plain-English explanation shown next to each flag. */
export const HEALTH_FLAG_MESSAGES: Record<HealthFlag, string> = {
  NO_HEARTBEAT_3D: 'No heartbeat for more than 3 days',
  LOW_DISK: 'Less than 5 GB of disk space free',
  BACKUP_OLD: 'No successful backup for more than 2 days',
  CLOCK_OFF: 'The server clock is more than 2 minutes off',
  OUTBOX_REJECTED: 'Some results were rejected during sync',
  OLD_VERSION: 'Running an older release than the current one',
};

const HEARTBEAT_STALE_MS = 3 * 24 * 60 * 60 * 1000;
const BACKUP_STALE_MS = 2 * 24 * 60 * 60 * 1000;
const CLOCK_TOLERANCE_MS = 2 * 60 * 1000;
const LOW_DISK_MB = 5 * 1024;

/** Everything a heartbeat, or the release table, told us about a device. */
export interface HealthInput {
  lastSeenAt: Date | null;
  lastBackupAt: Date | null;
  lastBackupOk: boolean | null;
  diskFreeMb: number | null;
  clockOffsetMs: number | null;
  outboxRejected: number;
  softwareVersion: string | null;
  /** Newest published stable release, if any. */
  latestVersion: string | null;
  /** Revoked devices are not flagged; they are expected to be silent. */
  revoked?: boolean;
}

/** Compute the flags for one device at `now`, in a stable order. */
export function healthFlags(input: HealthInput, now: Date): HealthFlag[] {
  if (input.revoked) return [];
  const flags: HealthFlag[] = [];

  if (
    input.lastSeenAt === null ||
    now.getTime() - input.lastSeenAt.getTime() > HEARTBEAT_STALE_MS
  ) {
    flags.push('NO_HEARTBEAT_3D');
  }
  if (input.diskFreeMb !== null && input.diskFreeMb < LOW_DISK_MB) {
    flags.push('LOW_DISK');
  }
  if (
    input.lastBackupOk !== true ||
    input.lastBackupAt === null ||
    now.getTime() - input.lastBackupAt.getTime() > BACKUP_STALE_MS
  ) {
    flags.push('BACKUP_OLD');
  }
  if (input.clockOffsetMs !== null && Math.abs(input.clockOffsetMs) > CLOCK_TOLERANCE_MS) {
    flags.push('CLOCK_OFF');
  }
  if (input.outboxRejected > 0) {
    flags.push('OUTBOX_REJECTED');
  }
  if (
    input.softwareVersion !== null &&
    input.latestVersion !== null &&
    isOlderVersion(input.softwareVersion, input.latestVersion)
  ) {
    flags.push('OLD_VERSION');
  }

  return flags;
}

/**
 * True when `current` is strictly older than `latest`. Versions are dotted
 * integers (`1.10.2`); missing or non-numeric parts count as zero, so a
 * malformed version is treated as old rather than crashing the dashboard.
 */
export function isOlderVersion(current: string, latest: string): boolean {
  const left = versionParts(current);
  const right = versionParts(latest);
  const length = Math.max(left.length, right.length);
  for (let i = 0; i < length; i += 1) {
    const a = left[i] ?? 0;
    const b = right[i] ?? 0;
    if (a !== b) return a < b;
  }
  return false;
}

function versionParts(version: string): number[] {
  return version
    .split('.')
    .map((part) => Number.parseInt(part, 10))
    .map((part) => (Number.isFinite(part) ? part : 0));
}
