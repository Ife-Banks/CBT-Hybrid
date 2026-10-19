import { describe, expect, it } from 'vitest';
import { signSyncRequest, syncBodyHash, type SyncSignatureParts } from '@cbt/shared-types';
import type { SchoolServerRecord } from './domain/types';
import type { NonceRepository } from './repositories';
import { SyncSignatureService, type SignedRequest } from './sync-signature.service';

class InMemoryNonces implements NonceRepository {
  private readonly seen = new Set<string>();

  async register(keyId: string, nonce: string): Promise<boolean> {
    const key = `${keyId}|${nonce}`;
    if (this.seen.has(key)) return false;
    this.seen.add(key);
    return true;
  }

  async purgeBefore(): Promise<void> {}
}

function device(overrides: Partial<SchoolServerRecord> = {}): SchoolServerRecord {
  return {
    id: 'dev-1',
    schoolId: 'sch-1',
    name: 'Lab server',
    keyId: 'k_1',
    secret: 's3cret',
    status: 'active',
    machineIdHash: null,
    softwareVersion: '1.0.0',
    osVersion: null,
    platform: null,
    arch: null,
    lastSeenAt: null,
    cursor: null,
    lastBackupAt: null,
    lastBackupOk: null,
    diskFreeMb: null,
    dbSizeMb: null,
    clockOffsetMs: null,
    outboxPending: 0,
    outboxRejected: 0,
    outboxOldestPendingAt: null,
    openSittings: null,
    pinResetPending: false,
    createdAt: new Date(0),
    updatedAt: new Date(0),
    revokedAt: null,
    replacesDeviceId: null,
    ...overrides,
  };
}

const now = new Date('2026-10-19T08:00:00.000Z');
const timestamp = String(Math.floor(now.getTime() / 1000));
const body = Buffer.from('{"cursor":1842}');

function request(overrides: Partial<SignedRequest> = {}): SignedRequest {
  const parts: SyncSignatureParts = {
    method: 'POST',
    pathAndQuery: '/api/v1/sync/v1/heartbeat',
    timestamp,
    nonce: 'nonce-1',
    bodySha256Hex: syncBodyHash(body),
  };
  return {
    keyId: 'k_1',
    method: parts.method,
    pathAndQuery: parts.pathAndQuery,
    protocol: '1',
    timestamp,
    nonce: 'nonce-1',
    presented: signSyncRequest('s3cret', parts),
    body,
    ...overrides,
  };
}

describe('SyncSignatureService (API spec 13.2)', () => {
  function service(): SyncSignatureService {
    return new SyncSignatureService(new InMemoryNonces());
  }

  it('accepts a correctly signed request', async () => {
    await expect(service().verify(device(), request(), now)).resolves.toBeUndefined();
  });

  it('rejects a wrong signature with SIGNATURE_INVALID', async () => {
    const error = await service()
      .verify(device(), request({ presented: 'a'.repeat(64) }), now)
      .catch((thrown: { getResponse(): { code: string }; getStatus(): number }) => thrown);
    expect(error.getStatus()).toBe(401);
    expect(error.getResponse().code).toBe('SIGNATURE_INVALID');
  });

  it('rejects a tampered path', async () => {
    await expect(
      service().verify(device(), request({ pathAndQuery: '/api/v1/sync/v1/results' }), now),
    ).rejects.toThrow();
  });

  it('rejects a nonce it has already seen', async () => {
    const signatures = service();
    await signatures.verify(device(), request(), now);
    const replay = await signatures
      .verify(device(), request(), now)
      .catch((thrown: { getResponse(): { code: string } }) => thrown);
    expect(replay.getResponse().code).toBe('SIGNATURE_INVALID');
  });

  it('rejects clock skew with server_time in the body', async () => {
    const skewed = new Date(now.getTime() + 400_000);
    const error = await service()
      .verify(device(), request(), skewed)
      .catch((thrown: { getResponse(): { code: string; server_time: string } }) => thrown);
    expect(error.getResponse().code).toBe('CLOCK_SKEW');
    expect(error.getResponse().server_time).toBe(skewed.toISOString());
  });

  it('rejects a missing timestamp or nonce', async () => {
    await expect(
      service().verify(device(), request({ timestamp: undefined }), now),
    ).rejects.toThrow();
    await expect(service().verify(device(), request({ nonce: undefined }), now)).rejects.toThrow();
  });

  it('rejects an unsupported sync protocol with 426', async () => {
    const error = await service()
      .verify(device(), request({ protocol: '2' }), now)
      .catch((thrown: { getStatus(): number }) => thrown);
    expect(error.getStatus()).toBe(426);
  });

  it('does not consume a nonce when the protocol is unsupported', async () => {
    const nonces = new InMemoryNonces();
    const signatures = new SyncSignatureService(nonces);
    await expect(signatures.verify(device(), request({ protocol: '2' }), now)).rejects.toThrow();
    await expect(signatures.verify(device(), request(), now)).resolves.toBeUndefined();
  });
});
