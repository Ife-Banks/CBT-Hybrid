import { Inject, Injectable } from '@nestjs/common';
import {
  SYNC_CLOCK_SKEW_SECONDS,
  SYNC_NONCE_TTL_SECONDS,
  SYNC_PROTOCOL_VERSION,
  syncBodyHash,
  verifySyncSignature,
  type SyncSignatureParts,
} from '@cbt/shared-types';
import type { SchoolServerRecord } from './domain/types';
import { clockSkew, signatureInvalid, syncProtocolUnsupported } from './http/errors';
import { NONCE_REPOSITORY, type NonceRepository } from './repositories';

/** Everything about a request that the signature check needs (API spec 13.2). */
export interface SignedRequest {
  keyId: string;
  method: string;
  /** Full path including the query string, exactly as sent on the wire. */
  pathAndQuery: string;
  protocol: string | undefined;
  timestamp: string | undefined;
  nonce: string | undefined;
  presented: string | undefined;
  /** Exact body bytes on the wire (null when there is no body). */
  body: Uint8Array | null;
}

/**
 * Verifies signed sync requests (API spec 13.2): protocol version, clock skew,
 * signature and nonce replay. Device lookup and the revoked check happen in
 * {@link SyncSignatureGuard}; this service is pure verification and is easy to
 * unit test.
 */
@Injectable()
export class SyncSignatureService {
  constructor(@Inject(NONCE_REPOSITORY) private readonly nonces: NonceRepository) {}

  /**
   * Validate a request against a device. Throws the catalogue exception for the
   * first check that fails, matching the order in API spec 13.2: clock skew,
   * then a replayed nonce, then the signature itself.
   */
  async verify(device: SchoolServerRecord, request: SignedRequest, now: Date): Promise<void> {
    if (request.protocol !== undefined && request.protocol !== SYNC_PROTOCOL_VERSION) {
      throw syncProtocolUnsupported();
    }

    const timestamp = Number(request.timestamp);
    if (!Number.isInteger(timestamp)) throw signatureInvalid('Missing or malformed X-Timestamp');
    const nowSeconds = Math.floor(now.getTime() / 1000);
    if (Math.abs(nowSeconds - timestamp) > SYNC_CLOCK_SKEW_SECONDS) {
      throw clockSkew(now.toISOString());
    }

    if (!request.nonce) throw signatureInvalid('Missing X-Nonce');
    const fresh = await this.nonces.register(request.keyId, request.nonce, now);
    if (!fresh) throw signatureInvalid('Replayed nonce');

    const parts: SyncSignatureParts = {
      method: request.method,
      pathAndQuery: request.pathAndQuery,
      timestamp: String(timestamp),
      nonce: request.nonce,
      bodySha256Hex: syncBodyHash(request.body),
    };
    if (!request.presented || !verifySyncSignature(device.secret, parts, request.presented)) {
      throw signatureInvalid();
    }
  }

  /** Delete nonces past the replay window. Safe to call fire-and-forget. */
  async prune(now: Date): Promise<void> {
    await this.nonces.purgeBefore(new Date(now.getTime() - SYNC_NONCE_TTL_SECONDS * 1000));
  }
}
