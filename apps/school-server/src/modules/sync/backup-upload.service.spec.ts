import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { syncBodyHash, verifySyncSignature } from '@cbt/shared-types';
import type { SchoolConfigService } from '../../common/config/school-config.service';
import { META_KEYS, type MetaRepository } from '../exam/repositories/meta.repository';
import { InMemoryDeviceSecretStore } from '../setup/device-secret.store';
import { BackupUploadService, MAX_BACKUP_UPLOAD_BYTES } from './backup-upload.service';
import { HttpClient } from './http-client';
import { SyncSigner } from './sync-signer';

class FakeMeta implements MetaRepository {
  readonly values = new Map<string, string>();

  async get(key: string): Promise<string | null> {
    return this.values.get(key) ?? null;
  }

  async set(key: string, value: string): Promise<void> {
    this.values.set(key, value);
  }
}

const SECRET = 'device-secret';
const NAME = 'school-20261019-220000.db';
const BODY = Buffer.from('SQLite format 3\u0000 backup bytes', 'utf8');

const scratch = mkdtempSync(join(tmpdir(), 'cbt-upload-'));
const file = join(scratch, NAME);
writeFileSync(file, BODY);

afterEach(() => {
  vi.unstubAllGlobals();
});

afterAll(() => {
  rmSync(scratch, { recursive: true, force: true });
});

function build(overrides: { cloudSyncUrl?: string; activated?: boolean } = {}) {
  const meta = new FakeMeta();
  if (overrides.activated !== false) meta.values.set(META_KEYS.deviceKeyId, 'k_test');
  const secrets = new InMemoryDeviceSecretStore();
  void secrets.save(SECRET);

  const config = {
    cloudSyncUrl: overrides.cloudSyncUrl ?? 'https://cloud.test/',
  } as unknown as SchoolConfigService;

  const signer = new SyncSigner(meta, secrets);
  const service = new BackupUploadService(new HttpClient(signer), config, meta);
  return { service, meta, signer };
}

function entry(overrides: Record<string, unknown> = {}) {
  return {
    name: NAME,
    path: file,
    sha256: createHash('sha256').update(BODY).digest('hex'),
    location: 'local',
    ...overrides,
  };
}

describe('BackupUploadService (API spec 13.9)', () => {
  it('PUTs the file to the signed backup route with its checksum', async () => {
    const calls: Array<{ url: string; init: RequestInit }> = [];
    vi.stubGlobal('fetch', (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return Promise.resolve({
        ok: true,
        status: 204,
        headers: new Headers({ 'x-server-time': String(Math.floor(Date.now() / 1000)) }),
        json: async () => null,
      } as Response);
    });

    const { service } = build();
    await expect(service.upload(entry())).resolves.toEqual({ uploaded: true });

    expect(calls).toHaveLength(1);
    const [call] = calls;
    expect(call?.url).toBe(`https://cloud.test/api/v1/sync/v1/backups/${NAME}`);

    const headers = new Headers(call?.init.headers as Record<string, string>);
    expect(headers.get('content-type')).toBe('application/octet-stream');
    expect(headers.get('x-backup-sha256')).toBe(createHash('sha256').update(BODY).digest('hex'));

    // The signature must cover the exact bytes on the wire (13.2).
    expect(
      verifySyncSignature(
        SECRET,
        {
          method: 'PUT',
          pathAndQuery: `/api/v1/sync/v1/backups/${NAME}`,
          timestamp: headers.get('x-timestamp') as string,
          nonce: headers.get('x-nonce') as string,
          bodySha256Hex: syncBodyHash(BODY),
        },
        headers.get('x-signature') as string,
      ),
    ).toBe(true);
  });

  it('computes the checksum when the log has none', async () => {
    vi.stubGlobal('fetch', () =>
      Promise.resolve({ ok: true, status: 204, headers: new Headers() } as Response),
    );

    const { service } = build();
    await expect(service.upload(entry({ sha256: null }))).resolves.toEqual({ uploaded: true });
  });

  it('reports a rejected upload instead of throwing', async () => {
    vi.stubGlobal('fetch', () =>
      Promise.resolve({ ok: false, status: 400, headers: new Headers() } as Response),
    );

    const { service } = build();
    expect(await service.upload(entry())).toEqual({
      uploaded: false,
      detail: 'HTTP 400',
    });
  });

  it('skips when the cloud is not configured', async () => {
    const { service } = build({ cloudSyncUrl: '' });
    const outcome = await service.upload(entry());

    expect(outcome.uploaded).toBe(false);
    expect(outcome.skipped).toBe(true);
  });

  it('skips before activation', async () => {
    const { service } = build({ activated: false });
    const outcome = await service.upload(entry());

    expect(outcome.uploaded).toBe(false);
    expect(outcome.skipped).toBe(true);
    expect(outcome.detail).toContain('not been activated');
  });

  it('never uploads the operator safety copies', async () => {
    const { service } = build();
    const outcome = await service.upload(entry({ location: 'pre_update' }));

    expect(outcome.skipped).toBe(true);
  });

  it('refuses a file above the upload limit', async () => {
    const big = join(scratch, 'school-20261019-230000.db');
    writeFileSync(big, Buffer.alloc(MAX_BACKUP_UPLOAD_BYTES + 1));

    const { service } = build();
    const outcome = await service.upload(entry({ path: big, name: 'school-20261019-230000.db' }));

    expect(outcome.uploaded).toBe(false);
    expect(outcome.detail).toContain('larger than the upload limit');
    rmSync(big, { force: true });
  });
});
