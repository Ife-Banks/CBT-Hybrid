import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { SchoolConfigService } from '../../common/config/school-config.service';
import { META_KEYS, type MetaRepository } from '../exam/repositories/meta.repository';
import { CloudRestoreService } from './cloud-restore.service';
import type { BinaryResponse, HttpClient } from './http-client';

class FakeMeta implements MetaRepository {
  readonly values = new Map<string, string>();

  async get(key: string): Promise<string | null> {
    return this.values.get(key) ?? null;
  }

  async set(key: string, value: string): Promise<void> {
    this.values.set(key, value);
  }
}

const BYTES = Buffer.from('SQLite format 3\u0000 restored backup', 'utf8');
const SHA = createHash('sha256').update(BYTES).digest('hex');

describe('CloudRestoreService (API spec 13.9)', () => {
  let scratch: string;
  let meta: FakeMeta;
  let http: { getBinary: ReturnType<typeof vi.fn> };
  let service: CloudRestoreService;

  function reply(overrides: Partial<BinaryResponse> = {}): BinaryResponse {
    return {
      ok: true,
      status: 200,
      bytes: BYTES,
      headers: {
        'content-disposition': 'attachment; filename="school-20261019-220000.db"',
        'x-backup-sha256': SHA,
      },
      ...overrides,
    };
  }

  beforeEach(() => {
    scratch = mkdtempSync(join(tmpdir(), 'cbt-cloud-restore-'));
    meta = new FakeMeta();
    http = { getBinary: vi.fn(async () => reply()) };

    const config = {
      dataDir: scratch,
      cloudSyncUrl: 'https://cloud.test/',
      preRestoreBackupsDir: join(scratch, 'backups', 'pre-restore'),
    } as unknown as SchoolConfigService;

    service = new CloudRestoreService(http as unknown as HttpClient, config, meta);
  });

  afterEach(() => {
    rmSync(scratch, { recursive: true, force: true });
  });

  it('downloads the latest backup into the pre-restore folder', async () => {
    const downloaded = await service.downloadLatest();

    expect(http.getBinary).toHaveBeenCalledWith(
      'https://cloud.test/api/v1/sync/v1/backups/latest',
      {},
      expect.any(Number),
    );
    expect(downloaded).toMatchObject({
      name: 'school-20261019-220000.db',
      sha256: SHA,
      bytes: BYTES.length,
    });
    expect(readFileSync(downloaded.path)).toEqual(BYTES);
  });

  it('rejects a backup whose checksum does not match', async () => {
    http.getBinary.mockResolvedValue(reply({ headers: { 'x-backup-sha256': 'deadbeef' } }));

    await expect(service.downloadLatest()).rejects.toThrow();
    expect(existsSync(join(scratch, 'backups', 'pre-restore'))).toBe(false);
  });

  it('reports a missing cloud backup as not found', async () => {
    http.getBinary.mockResolvedValue(reply({ ok: false, status: 404, bytes: Buffer.alloc(0) }));

    const error = (await service.downloadLatest().catch((thrown: unknown) => thrown)) as {
      getResponse(): { code: string };
    };
    expect(error.getResponse().code).toBe('NOT_FOUND');
  });

  it('accepts a download without a declared checksum', async () => {
    http.getBinary.mockResolvedValue(reply({ headers: { 'content-disposition': '' } }));

    const downloaded = await service.downloadLatest();
    expect(downloaded.sha256).toBe(SHA);
    // No usable name in the header, so a restore-compatible fallback is used.
    expect(downloaded.name).toMatch(/^school-[\d-]+\.db$/);
  });

  it('rejects an unsafe file name from the cloud', async () => {
    http.getBinary.mockResolvedValue(
      reply({ headers: { 'content-disposition': 'attachment; filename="../../evil.db"' } }),
    );

    const downloaded = await service.downloadLatest();
    expect(downloaded.name).toBe('evil.db');
    expect(downloaded.path).toBe(join(scratch, 'backups', 'pre-restore', 'evil.db'));
  });

  it('carries the cloud identity across a restore', async () => {
    meta.values.set(META_KEYS.cloudUrl, 'https://cloud.test');
    meta.values.set(META_KEYS.schoolId, 'sch-1');
    meta.values.set(META_KEYS.deviceId, 'dev-new');
    meta.values.set(META_KEYS.deviceKeyId, 'k_new');
    meta.values.set(META_KEYS.consolePinHash, 'must-not-travel');

    const file = await service.rememberIdentity();
    expect(existsSync(file)).toBe(true);

    // The restore replaces the database, so start again from an empty one.
    meta.values.clear();
    meta.values.set(META_KEYS.schoolId, 'sch-old');

    await expect(service.applyRememberedIdentity()).resolves.toBe(true);
    expect(meta.values.get(META_KEYS.deviceKeyId)).toBe('k_new');
    expect(meta.values.get(META_KEYS.schoolId)).toBe('sch-1');
    expect(meta.values.get(META_KEYS.consolePinHash)).toBeUndefined();
    expect(existsSync(file)).toBe(false);
  });

  it('ignores unknown keys in the identity file', async () => {
    writeFileSync(
      join(scratch, 'restore-identity.json'),
      JSON.stringify({
        values: { [META_KEYS.deviceKeyId]: 'k_new', [META_KEYS.consolePinHash]: 'forged' },
      }),
      'utf8',
    );

    await expect(service.applyRememberedIdentity()).resolves.toBe(true);
    expect(meta.values.get(META_KEYS.deviceKeyId)).toBe('k_new');
    expect(meta.values.get(META_KEYS.consolePinHash)).toBeUndefined();
  });

  it('does nothing when no identity was saved', async () => {
    await expect(service.applyRememberedIdentity()).resolves.toBe(false);
  });

  it('drops an unreadable identity file', async () => {
    const file = join(scratch, 'restore-identity.json');
    writeFileSync(file, 'not json', 'utf8');

    await expect(service.applyRememberedIdentity()).resolves.toBe(false);
    expect(existsSync(file)).toBe(false);
  });
});
