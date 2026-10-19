import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Request signing for the sync API (API and Sync Specification section 13.2).
 *
 * Both sides of the wire share this module so the canonical string can never
 * drift: the school server signs with {@link signSyncRequest} and the cloud
 * verifies with {@link verifySyncSignature}.
 */

/** Prefix that versions the canonical string. */
export const SYNC_SIGNATURE_VERSION = 'v1';

/** Value the school server sends in `X-Sync-Protocol`. */
export const SYNC_PROTOCOL_VERSION = '1';

/** Requests whose clock differs by more than this are rejected (13.2). */
export const SYNC_CLOCK_SKEW_SECONDS = 300;

/** A nonce is remembered for this long, to reject replays (13.2). */
export const SYNC_NONCE_TTL_SECONDS = 600;

/** The header names every signed sync request carries (13.2). */
export const SYNC_HEADERS = {
  keyId: 'x-key-id',
  timestamp: 'x-timestamp',
  nonce: 'x-nonce',
  protocol: 'x-sync-protocol',
  deviceVersion: 'x-device-version',
  signature: 'x-signature',
  serverTime: 'x-server-time',
} as const;

/** The fields that make up the canonical string. */
export interface SyncSignatureParts {
  /** HTTP method; compared case-insensitively. */
  method: string;
  /** Full path including the query string, exactly as sent on the wire. */
  pathAndQuery: string;
  /** Unix time in seconds, as carried by `X-Timestamp`. */
  timestamp: string;
  /** Random nonce, as carried by `X-Nonce`. */
  nonce: string;
  /** Lowercase hex SHA-256 of the body bytes on the wire. */
  bodySha256Hex: string;
}

/**
 * The exact string a school server signs and the cloud verifies (13.2):
 * `"v1\n" + METHOD + "\n" + path_and_query + "\n" + timestamp + "\n" + nonce + "\n" + sha256_hex(body)`.
 */
export function buildSyncStringToSign(parts: SyncSignatureParts): string {
  return [
    SYNC_SIGNATURE_VERSION,
    parts.method.toUpperCase(),
    parts.pathAndQuery,
    parts.timestamp,
    parts.nonce,
    parts.bodySha256Hex,
  ].join('\n');
}

/** Lowercase hex HMAC-SHA256 of the canonical string. */
export function signSyncRequest(secret: string, parts: SyncSignatureParts): string {
  return createHmac('sha256', secret).update(buildSyncStringToSign(parts), 'utf8').digest('hex');
}

/** Constant-time comparison of a presented signature against the expected one. */
export function verifySyncSignature(
  secret: string,
  parts: SyncSignatureParts,
  presented: string,
): boolean {
  if (typeof presented !== 'string' || presented.length === 0) return false;
  const expected = Buffer.from(signSyncRequest(secret, parts), 'hex');
  const actual = Buffer.from(presented.toLowerCase(), 'hex');
  if (expected.length === 0 || expected.length !== actual.length) return false;
  return timingSafeEqual(expected, actual);
}

/** SHA-256 of the body bytes on the wire, as lowercase hex. */
export function syncBodyHash(body: Uint8Array | null | undefined): string {
  return createHash('sha256')
    .update(body ?? new Uint8Array())
    .digest('hex');
}
