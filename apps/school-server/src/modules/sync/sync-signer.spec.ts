import { describe, expect, it } from 'vitest';
import { SYNC_PROTOCOL_VERSION, syncBodyHash, verifySyncSignature } from '@cbt/shared-types';
import { META_KEYS, type MetaRepository } from '../exam/repositories/meta.repository';
import { InMemoryDeviceSecretStore } from '../setup/device-secret.store';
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

async function activated(): Promise<{
  signer: SyncSigner;
  meta: FakeMeta;
  secrets: InMemoryDeviceSecretStore;
}> {
  const meta = new FakeMeta();
  const secrets = new InMemoryDeviceSecretStore();
  const signer = new SyncSigner(meta, secrets);
  await meta.set(META_KEYS.deviceKeyId, 'k_test');
  await secrets.save('s3cret');
  return { signer, meta, secrets };
}

describe('SyncSigner (API spec 13.2)', () => {
  it('sends no headers before the server has been activated', async () => {
    const meta = new FakeMeta();
    const signer = new SyncSigner(meta, new InMemoryDeviceSecretStore());

    expect(await signer.headers('GET', 'https://cloud.test/api/v1/sync/v1/roster')).toEqual({});
    expect(await signer.isActivated()).toBe(false);
  });

  it('signs a request so the cloud can verify it', async () => {
    const { signer } = await activated();
    const body = JSON.stringify({ cursor: 1842 });
    const headers = await signer.headers(
      'POST',
      'https://cloud.test/api/v1/sync/v1/results?trace=1',
      body,
    );

    expect(headers['x-key-id']).toBe('k_test');
    expect(headers['x-sync-protocol']).toBe(SYNC_PROTOCOL_VERSION);
    expect(headers['x-nonce']).toBeTruthy();

    const verifiable = verifySyncSignature(
      's3cret',
      {
        method: 'POST',
        pathAndQuery: '/api/v1/sync/v1/results?trace=1',
        timestamp: headers['x-timestamp'] as string,
        nonce: headers['x-nonce'] as string,
        bodySha256Hex: syncBodyHash(Buffer.from(body)),
      },
      headers['x-signature'] as string,
    );
    expect(verifiable).toBe(true);
  });

  it('binds the signature to the method and path', async () => {
    const { signer } = await activated();
    const headers = await signer.headers('GET', 'https://cloud.test/api/v1/sync/v1/roster');
    const signature = headers['x-signature'] as string;

    expect(
      verifySyncSignature(
        's3cret',
        {
          method: 'GET',
          pathAndQuery: '/api/v1/sync/v1/roster',
          timestamp: headers['x-timestamp'] as string,
          nonce: headers['x-nonce'] as string,
          bodySha256Hex: syncBodyHash(null),
        },
        signature,
      ),
    ).toBe(true);

    expect(
      verifySyncSignature(
        's3cret',
        {
          method: 'GET',
          pathAndQuery: '/api/v1/sync/v1/packs',
          timestamp: headers['x-timestamp'] as string,
          nonce: headers['x-nonce'] as string,
          bodySha256Hex: syncBodyHash(null),
        },
        signature,
      ),
    ).toBe(false);
  });

  it('measures clock offset from X-Server-Time', async () => {
    const { signer } = await activated();
    const serverSeconds = Math.floor(Date.now() / 1000) - 90;

    await signer.observeServerTime(String(serverSeconds));

    const offset = await signer.clockOffsetMs();
    expect(offset).not.toBeNull();
    expect(offset as number).toBeGreaterThan(85_000);
    expect(offset as number).toBeLessThan(95_000);
  });

  it('ignores a missing or malformed X-Server-Time', async () => {
    const { signer } = await activated();
    await signer.observeServerTime(null);
    await signer.observeServerTime('not-a-number');
    expect(await signer.clockOffsetMs()).toBeNull();
  });
});
