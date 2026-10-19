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
import { BackupService } from '../backup/backup.service';
import { DEVICE_SECRET_STORE, type DeviceSecretStore } from '../setup/device-secret.store';
import { problem } from '../../common/http/problem';

@Injectable()
export class ConsoleService {
  private loginAttempts = new Map<string, { count: number; lockedUntil: number }>();
  private readonly logger = new Logger(ConsoleService.name);

  constructor(
    @Inject(META_REPOSITORY) private readonly metaRepo: MetaRepository,
    @Inject(CATALOG_REPOSITORY) private readonly catalogRepo: CatalogRepository,
    private readonly backups: BackupService,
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
