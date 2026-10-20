import { accessSync, constants, statfsSync } from 'node:fs';

/**
 * Pre-exam readiness for one sitting (API spec 17.2, CBT-01 US-15.4).
 *
 * The console shows this list before a sitting is opened: every check is
 * something the invigilator can fix on the machine, and each failure carries a
 * short action. Checks are advisory; opening a sitting stays possible so a
 * school is never locked out of an exam by a stale warning.
 */

export const LOW_DISK_MB = 5 * 1024;
const BACKUP_STALE_MS = 48 * 60 * 60 * 1000;
const CLOCK_TOLERANCE_MS = 2 * 60 * 1000;
const CLOCK_CHECK_FRESH_MS = 24 * 60 * 60 * 1000;
const ROSTER_STALE_MS = 7 * 24 * 60 * 60 * 1000;

export interface ReadinessCheck {
  id: string;
  ok: boolean;
  message: string;
  /** What the invigilator should do when the check fails. */
  action?: string;
}

export interface SittingReadiness {
  ready: boolean;
  checks: ReadinessCheck[];
}

export interface ReadinessInput {
  now: Date;
  windowEnd: string;
  pack: { version: number; verified: boolean; questionCount: number | null } | null;
  roster: { students: number; withActiveCode: number };
  /** `last_sync_at` from the sync state, or null when the server never synced. */
  lastSyncAt: string | null;
  /** `clock_offset_ms` recorded at the last sync, or null when unknown. */
  clockOffsetMs: number | null;
  diskFreeMb: number | null;
  lastBackup: { at: string; ok: boolean } | null;
}

export function sittingReadiness(input: ReadinessInput): SittingReadiness {
  const checks: ReadinessCheck[] = [
    packCheck(input.pack),
    rosterCheck(input),
    diskCheck(input.diskFreeMb),
    clockCheck(input),
    backupCheck(input),
    windowCheck(input),
  ];
  return { ready: checks.every((check) => check.ok), checks };
}

function packCheck(pack: ReadinessInput['pack']): ReadinessCheck {
  if (!pack) {
    return {
      id: 'pack_present',
      ok: false,
      message: 'The exam pack is not on this server.',
      action: 'Connect to the internet and press Sync now.',
    };
  }
  if (!pack.verified) {
    return {
      id: 'pack_verified',
      ok: false,
      message: `Exam pack version ${pack.version} has not been verified.`,
      action: 'Connect to the internet and press Sync now to download it again.',
    };
  }
  const questions =
    pack.questionCount === null ? 'all questions' : `${pack.questionCount} questions`;
  return {
    id: 'pack_verified',
    ok: true,
    message: `Exam pack version ${pack.version} is verified (${questions}).`,
  };
}

function rosterCheck(input: ReadinessInput): ReadinessCheck {
  const { students, withActiveCode } = input.roster;
  if (students === 0) {
    return {
      id: 'roster_current',
      ok: false,
      message: 'No students have been synced for this class.',
      action: 'Connect to the internet and press Sync now.',
    };
  }
  if (withActiveCode < students) {
    return {
      id: 'roster_current',
      ok: false,
      message: `${students - withActiveCode} of ${students} students have no active exam code.`,
      action: 'Connect to the internet and press Sync now.',
    };
  }
  const syncedAt = parseIso(input.lastSyncAt);
  if (!syncedAt || input.now.getTime() - syncedAt.getTime() > ROSTER_STALE_MS) {
    return {
      id: 'roster_current',
      ok: false,
      message: 'The roster has not been synced in the last 7 days.',
      action: 'Connect to the internet and press Sync now.',
    };
  }
  return {
    id: 'roster_current',
    ok: true,
    message: `All ${students} students in this class have an active exam code.`,
  };
}

function diskCheck(diskFreeMb: number | null): ReadinessCheck {
  if (diskFreeMb === null) {
    return {
      id: 'disk_free',
      ok: false,
      message: 'The free disk space could not be read.',
      action: 'Check that the data folder is on a working drive.',
    };
  }
  if (diskFreeMb < LOW_DISK_MB) {
    return {
      id: 'disk_free',
      ok: false,
      message: `Only ${diskFreeMb} MB of disk space is free.`,
      action: 'Free at least 5 GB before the exam.',
    };
  }
  return {
    id: 'disk_free',
    ok: true,
    message: `${(diskFreeMb / 1024).toFixed(1)} GB of disk space is free.`,
  };
}

function clockCheck(input: ReadinessInput): ReadinessCheck {
  if (input.clockOffsetMs === null) {
    const syncedAt = parseIso(input.lastSyncAt);
    if (syncedAt && input.now.getTime() - syncedAt.getTime() <= CLOCK_CHECK_FRESH_MS) {
      return {
        id: 'clock_sane',
        ok: true,
        message: 'The clock was checked against the cloud at the last sync.',
      };
    }
    return {
      id: 'clock_sane',
      ok: false,
      message: 'The clock has not been checked against the cloud.',
      action: 'Connect to the internet and press Sync now.',
    };
  }

  const seconds = Math.round(Math.abs(input.clockOffsetMs) / 1000);
  if (Math.abs(input.clockOffsetMs) > CLOCK_TOLERANCE_MS) {
    return {
      id: 'clock_sane',
      ok: false,
      message: `The computer clock differs from the cloud by ${seconds} seconds.`,
      action: 'Set the computer clock to the correct time.',
    };
  }
  return {
    id: 'clock_sane',
    ok: true,
    message: 'The computer clock matches the cloud.',
  };
}

function backupCheck(input: ReadinessInput): ReadinessCheck {
  if (!input.lastBackup) {
    return {
      id: 'backup_recent',
      ok: false,
      message: 'No backup has been taken yet.',
      action: 'Run a backup now.',
    };
  }
  if (!input.lastBackup.ok) {
    return {
      id: 'backup_recent',
      ok: false,
      message: 'The last backup failed.',
      action: 'Run a backup now and check the backup folder.',
    };
  }
  const at = parseIso(input.lastBackup.at);
  if (!at || input.now.getTime() - at.getTime() > BACKUP_STALE_MS) {
    return {
      id: 'backup_recent',
      ok: false,
      message: `The last backup is from ${formatWhen(input.lastBackup.at)}.`,
      action: 'Run a backup now.',
    };
  }
  return {
    id: 'backup_recent',
    ok: true,
    message: `The last backup is from ${formatWhen(input.lastBackup.at)}.`,
  };
}

function windowCheck(input: ReadinessInput): ReadinessCheck {
  const end = parseIso(input.windowEnd);
  if (!end) {
    return {
      id: 'window_valid',
      ok: false,
      message: 'The sitting window is not valid.',
      action: 'Sync the sitting again from the cloud.',
    };
  }
  if (end.getTime() <= input.now.getTime()) {
    return {
      id: 'window_valid',
      ok: false,
      message: `The sitting window closed at ${formatWhen(input.windowEnd)}.`,
    };
  }
  return {
    id: 'window_valid',
    ok: true,
    message: `The sitting window is open until ${formatWhen(input.windowEnd)}.`,
  };
}

/** Free megabytes on the volume that holds `dir`, or null when it cannot be read. */
export function diskFreeMb(dir: string): number | null {
  try {
    accessSync(dir, constants.R_OK);
    const stats = statfsSync(dir);
    return Math.round((Number(stats.bavail) * Number(stats.bsize)) / 1024 / 1024);
  } catch {
    return null;
  }
}

function parseIso(value: string | null): Date | null {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** Stable UTC rendering: `2026-10-20 09:30 UTC`. */
function formatWhen(iso: string): string {
  const parsed = parseIso(iso);
  if (!parsed) return iso;
  return `${parsed.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
}
