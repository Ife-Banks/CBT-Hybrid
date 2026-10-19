import { describe, expect, it } from 'vitest';
import {
  SYNC_SIGNATURE_VERSION,
  buildSyncStringToSign,
  signSyncRequest,
  syncBodyHash,
  verifySyncSignature,
  type SyncSignatureParts,
} from './signing';

const parts: SyncSignatureParts = {
  method: 'POST',
  pathAndQuery: '/api/v1/sync/v1/heartbeat',
  timestamp: '1776000000',
  nonce: 'bm9uY2U',
  bodySha256Hex: syncBodyHash(Buffer.from('{"cursor":1}')),
};

describe('sync request signing (API spec 13.2)', () => {
  it('builds the documented canonical string', () => {
    expect(buildSyncStringToSign(parts)).toBe(
      [
        SYNC_SIGNATURE_VERSION,
        'POST',
        '/api/v1/sync/v1/heartbeat',
        '1776000000',
        'bm9uY2U',
        parts.bodySha256Hex,
      ].join('\n'),
    );
  });

  it('upper-cases the method so casing cannot change the signature', () => {
    expect(buildSyncStringToSign({ ...parts, method: 'post' })).toBe(buildSyncStringToSign(parts));
  });

  it('hashes the empty body to the SHA-256 of the empty string', () => {
    expect(syncBodyHash(null)).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    );
  });

  it('verifies a signature it produced', () => {
    const signature = signSyncRequest('s3cret', parts);
    expect(signature).toMatch(/^[0-9a-f]{64}$/);
    expect(verifySyncSignature('s3cret', parts, signature)).toBe(true);
  });

  it('accepts an upper-case signature from the wire', () => {
    const signature = signSyncRequest('s3cret', parts);
    expect(verifySyncSignature('s3cret', parts, signature.toUpperCase())).toBe(true);
  });

  it('rejects a different secret, a tampered path and a tampered body', () => {
    const signature = signSyncRequest('s3cret', parts);
    expect(verifySyncSignature('other', parts, signature)).toBe(false);
    expect(
      verifySyncSignature(
        's3cret',
        { ...parts, pathAndQuery: '/api/v1/sync/v1/results' },
        signature,
      ),
    ).toBe(false);
    expect(verifySyncSignature('s3cret', { ...parts, bodySha256Hex: 'deadbeef' }, signature)).toBe(
      false,
    );
  });

  it('rejects a malformed or empty signature without throwing', () => {
    expect(verifySyncSignature('s3cret', parts, '')).toBe(false);
    expect(verifySyncSignature('s3cret', parts, 'not-hex')).toBe(false);
    expect(verifySyncSignature('s3cret', parts, 'ab')).toBe(false);
  });
});
