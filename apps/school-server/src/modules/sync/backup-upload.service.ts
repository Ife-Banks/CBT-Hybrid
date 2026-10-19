import { Inject, Injectable, Logger } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { SchoolConfigService } from '../../common/config/school-config.service';
import {
  META_KEYS,
  META_REPOSITORY,
  type MetaRepository,
} from '../exam/repositories/meta.repository';
import { HttpClient } from './http-client';

/** A backup bigger than this is not uploaded; the cloud caps uploads too. */
export const MAX_BACKUP_UPLOAD_BYTES = 512 * 1024 * 1024;

/** How long one backup upload may take before it is abandoned. */
export const BACKUP_UPLOAD_TIMEOUT_MS = 120_000;

/** What happened to one upload attempt. */
export interface BackupUploadOutcome {
  uploaded: boolean;
  /** True when there was nothing to do (no cloud configured, not activated). */
  skipped?: boolean;
  /** Why nothing was uploaded, for the log. */
  detail?: string;
}

/** The parts of a backup the uploader needs. */
export interface UploadableBackup {
  name: string;
  path: string;
  sha256: string | null;
  location: string;
}

/**
 * Sends finished database backups to the cloud (API spec 13.9). The cloud copy
 * is what lets a replacement server restore after the old one dies, so it is
 * worth uploading often - but it is only ever a convenience: an offline or
 * misconfigured cloud must never fail or delay a local backup (US-15.4).
 */
@Injectable()
export class BackupUploadService {
  private readonly logger = new Logger(BackupUploadService.name);

  constructor(
    private readonly http: HttpClient,
    private readonly config: SchoolConfigService,
    @Inject(META_REPOSITORY) private readonly meta: MetaRepository,
  ) {}

  /** Upload one backup file. Never throws; the outcome explains a skip. */
  async upload(entry: UploadableBackup): Promise<BackupUploadOutcome> {
    // Only the live backup folder is uploaded: pre-update, pre-migration and
    // pre-restore copies are operator safety nets, not the school's backup.
    if (entry.location !== 'local') {
      return { uploaded: false, skipped: true, detail: 'Not a school backup' };
    }

    const base = this.config.cloudSyncUrl?.trim();
    if (!base) {
      return { uploaded: false, skipped: true, detail: 'Cloud sync URL is not configured' };
    }
    if (!(await this.meta.get(META_KEYS.deviceKeyId))) {
      return { uploaded: false, skipped: true, detail: 'This server has not been activated' };
    }

    let bytes: Buffer;
    try {
      bytes = readFileSync(entry.path);
    } catch (error) {
      return {
        uploaded: false,
        detail: `Could not read ${entry.name}: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
    if (bytes.length > MAX_BACKUP_UPLOAD_BYTES) {
      return { uploaded: false, detail: `${entry.name} is larger than the upload limit` };
    }

    const sha256 = entry.sha256 ?? createHash('sha256').update(bytes).digest('hex');
    const url = `${trimSlash(base)}/api/v1/sync/v1/backups/${encodeURIComponent(entry.name)}`;
    const response = await this.http.put(
      url,
      bytes,
      { 'X-Backup-Sha256': sha256 },
      BACKUP_UPLOAD_TIMEOUT_MS,
    );
    if (!response.ok) {
      return { uploaded: false, detail: response.error ?? `HTTP ${response.status ?? 'error'}` };
    }

    this.logger.log(`Backup ${entry.name} uploaded (${bytes.length} bytes)`);
    return { uploaded: true };
  }
}

function trimSlash(url: string): string {
  return url.replace(/\/+$/, '');
}
