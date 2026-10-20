import { Inject, Injectable, Logger } from '@nestjs/common';
import * as argon2 from 'argon2';
import { randomBytes } from 'node:crypto';
import { verifyPinResetCode } from '@cbt/shared-types';
import {
  META_KEYS,
  META_REPOSITORY,
  type MetaRepository,
} from '../exam/repositories/meta.repository';
import {
  CATALOG_REPOSITORY,
  type CatalogRepository,
} from '../exam/repositories/catalog.repository';
import { PACK_REPOSITORY, type PackRepository } from '../exam/repositories/pack.repository';
import { BackupService } from '../backup/backup.service';
import { SyncService } from '../sync/sync.service';
import { SchoolConfigService } from '../../common/config/school-config.service';
import { DEVICE_SECRET_STORE, type DeviceSecretStore } from '../setup/device-secret.store';
import { problem } from '../../common/http/problem';
import { diskFreeMb, sittingReadiness } from './sitting-readiness';

@Injectable()
export class ConsoleService {
  private loginAttempts = new Map<string, { count: number; lockedUntil: number }>();
  private readonly logger = new Logger(ConsoleService.name);

  constructor(
    @Inject(META_REPOSITORY) private readonly metaRepo: MetaRepository,
    @Inject(CATALOG_REPOSITORY) private readonly catalogRepo: CatalogRepository,
    @Inject(PACK_REPOSITORY) private readonly packRepo: PackRepository,
    private readonly backups: BackupService,
    private readonly sync: SyncService,
    private readonly config: SchoolConfigService,
    @Inject(DEVICE_SECRET_STORE) private readonly deviceSecrets: DeviceSecretStore,
  ) {}

  async login(pin: string, label?: string) {
    const pinHash = await this.metaRepo.get(META_KEYS.consolePinHash);
    if (!pinHash) {
      throw problem('CONFLICT', 'Console PIN is not configured');
    }

    const attempts = this.loginAttempts.get('console') ?? { count: 0, lockedUntil: 0 };
    const now = Date.now();
    if (attempts.lockedUntil > now) {
      const retryAfter = Math.ceil((attempts.lockedUntil - now) / 1000);
      throw problem(
        'CONSOLE_LOCKED',
        `Too many failed PIN attempts. Retry after ${retryAfter} seconds`,
      );
    }

    const valid = await argon2.verify(pinHash, pin);
    if (!valid) {
      attempts.count += 1;
      if (attempts.count >= 5) {
        attempts.lockedUntil = now + 5 * 60 * 1000; // 5 minutes
        attempts.count = 0;
      }
      this.loginAttempts.set('console', attempts);
      throw problem('INVALID_CREDENTIALS', 'Invalid PIN');
    }

    this.loginAttempts.delete('console');
    const token = randomBytes(32).toString('base64url');
    return { token, expires_in: 28800 }; // 8 hours
  }

  async changePin(oldPin: string, newPin: string) {
    const pinHash = await this.metaRepo.get(META_KEYS.consolePinHash);
    if (!pinHash) {
      throw problem('CONFLICT', 'Console PIN is not configured');
    }

    const valid = await argon2.verify(pinHash, oldPin);
    if (!valid) {
      throw problem('INVALID_CREDENTIALS', 'Invalid current PIN');
    }

    const newHash = await argon2.hash(newPin);
    await this.metaRepo.set(META_KEYS.consolePinHash, newHash);
    return { success: true };
  }

  async resetPin(resetCode: string, newPin: string) {
    const secret = await this.deviceSecrets.load();
    if (!secret) {
      throw problem('CONFLICT', 'This server is not activated, so a reset code cannot be verified');
    }

    // The code is derived from the device secret and accepted for the current
    // and previous hour (API spec 12.2); verification is entirely offline.
    if (!verifyPinResetCode(secret, resetCode, new Date())) {
      throw problem('INVALID_CREDENTIALS', 'Reset code is not valid');
    }

    const newHash = await argon2.hash(newPin);
    await this.metaRepo.set(META_KEYS.consolePinHash, newHash);
    this.logger.log('Console PIN reset with a cloud-issued code');
    return { success: true };
  }

  async getOverview() {
    const [schoolName, openSittings] = await Promise.all([
      this.metaRepo.get(META_KEYS.schoolName),
      this.catalogRepo.countOpenSittings(),
    ]);

    const inProgressSessions = await this.catalogRepo.countInProgressSessions();
    const submittedSessions = await this.catalogRepo.countSubmittedSessions();

    return {
      school_name: schoolName ?? '',
      open_sittings: openSittings,
      in_progress_sessions: inProgressSessions,
      submitted_sessions: submittedSessions,
    };
  }

  async openSitting(sittingId: string) {
    await this.catalogRepo.openSitting(sittingId);
    return { success: true };
  }

  /**
   * `GET /sittings/:id` - everything the console needs before opening a
   * sitting (API spec 17.3): the exam, class and window, the pack and key
   * state, per-status session counts, and the readiness checks.
   */
  async getSitting(sittingId: string, now: Date = new Date()) {
    const sitting = await this.catalogRepo.findSitting(sittingId);
    if (!sitting) {
      throw problem('NOT_FOUND', 'Sitting not found');
    }

    const [exam, className, pack, roster, sessionCounts, lastBackup, syncState, offsetRaw] =
      await Promise.all([
        this.catalogRepo.findExam(sitting.examId),
        this.catalogRepo.findClassName(sitting.classId),
        this.packRepo.findById(sitting.packId),
        this.catalogRepo.countClassRoster(sitting.classId),
        this.catalogRepo.countSessionsByStatus(sittingId),
        this.backups.lastBackup(),
        this.sync.getSyncStateDetails(),
        this.metaRepo.get(META_KEYS.clockOffsetMs),
      ]);
    const subjectName = exam ? await this.catalogRepo.findSubjectName(exam.subjectId) : null;

    const readiness = sittingReadiness({
      now,
      windowEnd: sitting.windowEnd,
      pack,
      roster,
      lastSyncAt: syncStamp(syncState.lastSyncAt),
      clockOffsetMs: parseOffset(offsetRaw),
      diskFreeMb: diskFreeMb(this.config.dataDir),
      lastBackup,
    });

    const finished = sessionCounts.in_progress + sessionCounts.submitted + sessionCounts.expired;

    return {
      id: sitting.id,
      exam: {
        id: sitting.examId,
        title: exam?.title ?? null,
        subject: subjectName,
        duration_min: exam?.durationMin ?? null,
        pass_mark: exam?.settings.pass_mark ?? null,
      },
      class: { id: sitting.classId, name: className },
      window: { start: sitting.windowStart, end: sitting.windowEnd },
      status: sitting.status,
      extra_time_min: sitting.extraTimeMin,
      opened_at: sitting.openedAt,
      closed_at: sitting.closedAt,
      pack: pack
        ? {
            id: pack.id,
            version: pack.version,
            verified: pack.verified,
            question_count: pack.questionCount,
            total_marks: pack.totalMarks,
            sha256: pack.sha256,
          }
        : null,
      // Only the hash is stored, so the key can be confirmed but not shown.
      key: { set: sitting.examKeyHash !== null },
      counts: {
        students: roster.students,
        in_progress: sessionCounts.in_progress,
        submitted: sessionCounts.submitted,
        expired: sessionCounts.expired,
        reset: sessionCounts.reset,
        not_started: Math.max(0, roster.students - finished),
      },
      readiness,
    };
  }

  async closeSitting(sittingId: string) {
    await this.catalogRepo.closeSitting(sittingId);
    // Results are safest on disk right after a sitting, so a backup runs here
    // too (US-15.4). A failed backup must not fail closing the sitting.
    try {
      await this.backups.createBackup('sitting');
    } catch (error) {
      this.logger.warn(
        `Backup after closing sitting ${sittingId} failed: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
    return { success: true };
  }
}

/** The sync state stores `never` rather than an empty value. */
function syncStamp(value: string): string | null {
  return value === 'never' || value.length === 0 ? null : value;
}

/** `clock_offset_ms` is a numeric string; anything else means "not known". */
function parseOffset(value: string | null): number | null {
  if (value === null) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}
