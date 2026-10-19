import { Inject, Injectable, Logger } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { SchoolConfigService } from '../../common/config/school-config.service';
import { problem } from '../../common/http/problem';
import {
  META_KEYS,
  META_REPOSITORY,
  type MetaRepository,
} from '../exam/repositories/meta.repository';
import { HttpClient } from './http-client';

/** A backup download may take longer than a normal sync call. */
export const BACKUP_DOWNLOAD_TIMEOUT_MS = 300_000;

/**
 * Identity keys the cloud owns. A restored database carries the *dead* server's
 * values, so the replacement's own identity is handed across the restore in a
 * file next to the data and re-applied on the next start.
 */
const IDENTITY_KEYS: string[] = [
  META_KEYS.cloudUrl,
  META_KEYS.schoolId,
  META_KEYS.schoolName,
  META_KEYS.deviceId,
  META_KEYS.deviceKeyId,
  META_KEYS.cloudPublicKey,
  META_KEYS.syncIntervalSeconds,
  META_KEYS.initialCursor,
];

export interface DownloadedBackup {
  name: string;
  path: string;
  sha256: string;
  bytes: number;
}

/**
 * Fetches the dead server's last backup for a replacement server (API spec
 * 13.9) and keeps the replacement's cloud identity across the restore.
 *
 * The download lands in the pre-restore folder, which is one of the folders the
 * guarded restore accepts as a source, so `POST /console/restore` and the
 * setup wizard share one restore path. The checksum in `X-Backup-Sha256` is
 * verified before anything is written.
 */
@Injectable()
export class CloudRestoreService {
  private readonly logger = new Logger(CloudRestoreService.name);

  constructor(
    private readonly http: HttpClient,
    private readonly config: SchoolConfigService,
    @Inject(META_REPOSITORY) private readonly meta: MetaRepository,
  ) {}

  /** Download the newest backup the cloud holds for this server or its chain. */
  async downloadLatest(): Promise<DownloadedBackup> {
    const base = this.config.cloudSyncUrl?.trim();
    if (!base) throw problem('CONFLICT', 'Cloud sync URL is not configured');

    const url = `${base.replace(/\/+$/, '')}/api/v1/sync/v1/backups/latest`;
    const response = await this.http.getBinary(url, {}, BACKUP_DOWNLOAD_TIMEOUT_MS);
    if (!response.ok) {
      if (response.status === 404) {
        throw problem('NOT_FOUND', 'The cloud has no backup for this school yet');
      }
      throw problem(
        'CONFLICT',
        `Could not download the cloud backup (${response.error ?? 'unknown error'})`,
      );
    }
    if (response.bytes.length === 0) {
      throw problem('CONFLICT', 'The cloud returned an empty backup');
    }

    const sha256 = createHash('sha256').update(response.bytes).digest('hex');
    const declared = response.headers['x-backup-sha256']?.trim().toLowerCase();
    if (declared && declared !== sha256) {
      throw problem('CONFLICT', 'The downloaded backup is corrupt (checksum mismatch)');
    }

    const directory = this.config.preRestoreBackupsDir;
    mkdirSync(directory, { recursive: true });
    const name = backupName(response.headers['content-disposition']) ?? fallbackName();
    const path = join(directory, name);
    writeFileSync(path, response.bytes);

    this.logger.log(`Downloaded cloud backup ${name} (${response.bytes.length} bytes)`);
    return { name, path, sha256, bytes: response.bytes.length };
  }

  /** Save this server's cloud identity before the database is replaced. */
  async rememberIdentity(): Promise<string> {
    const values: Record<string, string> = {};
    for (const key of IDENTITY_KEYS) {
      const value = await this.meta.get(key);
      if (value !== null) values[key] = value;
    }

    const file = this.identityFile();
    writeFileSync(
      file,
      JSON.stringify({ saved_at: new Date().toISOString(), values }, null, 2),
      'utf8',
    );
    return file;
  }

  /**
   * Re-apply the identity saved before a restore. Called on startup: the
   * restored database carries the dead server's device id and key id, which
   * would make every signed call fail. Only the keys above are accepted, so a
   * tampered file cannot, say, change the console PIN.
   */
  async applyRememberedIdentity(): Promise<boolean> {
    const file = this.identityFile();
    if (!existsSync(file)) return false;

    let values: Record<string, unknown> = {};
    try {
      const parsed = JSON.parse(readFileSync(file, 'utf8')) as { values?: unknown };
      if (parsed.values && typeof parsed.values === 'object') {
        values = parsed.values as Record<string, unknown>;
      }
    } catch {
      this.logger.warn(`Ignoring an unreadable restore identity file at ${file}`);
      rmSync(file, { force: true });
      return false;
    }

    let applied = 0;
    for (const key of IDENTITY_KEYS) {
      const value = values[key];
      if (typeof value !== 'string') continue;
      await this.meta.set(key, value);
      applied += 1;
    }

    rmSync(file, { force: true });
    this.logger.log(`Re-applied this server's cloud identity after a restore (${applied} values)`);
    return true;
  }

  private identityFile(): string {
    return join(this.config.dataDir, 'restore-identity.json');
  }
}

/** `school-20261019-220000.db` from `Content-Disposition`, or null. */
function backupName(value: string | undefined): string | null {
  if (!value) return null;
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(value);
  if (!match?.[1]) return null;

  const candidate = basename(match[1].replace(/\\/g, '/'));
  if (candidate.length > 128) return null;
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*\.db$/i.test(candidate)) return null;
  return candidate;
}

/** A name the guarded restore accepts when the cloud sends no file name. */
function fallbackName(): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
  return `school-${stamp}.db`;
}
