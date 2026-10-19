import { Inject, Injectable, Logger } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import {
  SYNC_HEADERS,
  SYNC_PROTOCOL_VERSION,
  VERSION,
  signSyncRequest,
  syncBodyHash,
} from '@cbt/shared-types';
import {
  META_KEYS,
  META_REPOSITORY,
  type MetaRepository,
} from '../exam/repositories/meta.repository';
import { DEVICE_SECRET_STORE, type DeviceSecretStore } from '../setup/device-secret.store';

/** Header set a signed sync request carries (API spec 13.2). */
export type SyncRequestHeaders = Record<string, string>;

/**
 * Signs outbound sync requests with the device secret issued at activation
 * (API spec 13.2). Activation itself is unsigned; every other sync call goes
 * through here. When the server has not been activated yet there is no key, so
 * {@link headers} returns an empty set and the call proceeds unauthenticated —
 * the cloud rejects it and the sync cycle reports a normal failure rather than
 * crashing.
 */
@Injectable()
export class SyncSigner {
  private readonly logger = new Logger(SyncSigner.name);

  constructor(
    @Inject(META_REPOSITORY) private readonly meta: MetaRepository,
    @Inject(DEVICE_SECRET_STORE) private readonly secrets: DeviceSecretStore,
  ) {}

  /** Signature headers for one request, or `{}` before activation. */
  async headers(
    method: string,
    url: string,
    body?: string | Buffer | null,
  ): Promise<SyncRequestHeaders> {
    const keyId = await this.meta.get(META_KEYS.deviceKeyId);
    const secret = await this.secrets.load();
    if (!keyId || !secret) return {};

    const { pathname, search } = new URL(url);
    const timestamp = String(Math.floor(Date.now() / 1000));
    const nonce = randomBytes(16).toString('base64url');
    const bytes = typeof body === 'string' ? Buffer.from(body, 'utf8') : (body ?? null);
    const signature = signSyncRequest(secret, {
      method,
      pathAndQuery: `${pathname}${search}`,
      timestamp,
      nonce,
      bodySha256Hex: syncBodyHash(bytes),
    });

    return {
      [SYNC_HEADERS.keyId]: keyId,
      [SYNC_HEADERS.timestamp]: timestamp,
      [SYNC_HEADERS.nonce]: nonce,
      [SYNC_HEADERS.protocol]: SYNC_PROTOCOL_VERSION,
      [SYNC_HEADERS.deviceVersion]: VERSION,
      [SYNC_HEADERS.signature]: signature,
    };
  }

  /** Whether this server holds the identity needed to sign requests. */
  async isActivated(): Promise<boolean> {
    return Boolean((await this.meta.get(META_KEYS.deviceKeyId)) && (await this.secrets.load()));
  }

  /**
   * Record the offset between this server's clock and the cloud's, measured
   * from the `X-Server-Time` response header (API spec 13.2). Reported in the
   * heartbeat so the console can warn when it exceeds two minutes.
   */
  async observeServerTime(headerValue: string | null | undefined): Promise<void> {
    if (!headerValue) return;
    const seconds = Number(headerValue);
    if (!Number.isFinite(seconds)) return;
    const offsetMs = Math.round(Date.now() - seconds * 1000);
    await this.meta.set(META_KEYS.clockOffsetMs, String(offsetMs));
    if (Math.abs(offsetMs) > 2 * 60 * 1000) {
      this.logger.warn(`Clock is ${Math.round(offsetMs / 1000)}s out from the cloud`);
    }
  }

  /** Last measured clock offset in milliseconds, or null when never measured. */
  async clockOffsetMs(): Promise<number | null> {
    const raw = await this.meta.get(META_KEYS.clockOffsetMs);
    if (!raw) return null;
    const value = Number(raw);
    return Number.isFinite(value) ? value : null;
  }
}
