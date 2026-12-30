import { CanActivate, ExecutionContext, Inject, Injectable, Optional } from '@nestjs/common';
import { SYNC_HEADERS } from '@cbt/shared-types';
import type { HttpRequest } from '../../common/http/http-types';
import type { SchoolServerRecord } from './domain/types';
import { deviceRevoked, signatureInvalid } from './http/errors';
import { DEVICE_REPOSITORY, type DeviceRepository } from './repositories';
import { SyncSignatureService } from './sync-signature.service';

/** The request as the sync guard sees it: signed headers plus the device. */
export interface SignedHttpRequest extends HttpRequest {
  device?: SchoolServerRecord;
}

/** Read a single header value, collapsing any array form Express may produce. */
function header(request: HttpRequest, name: string): string | undefined {
  const value = request.headers[name] ?? request.headers[name.toLowerCase()];
  if (Array.isArray(value)) return value[0];
  return value;
}

/**
 * Authenticates a school server on every signed sync call (API spec 13.2).
 * Activation is the only sync route that does not use this guard. On success the
 * resolved {@link SchoolServerRecord} is attached to the request as `device`.
 */
@Injectable()
export class SyncSignatureGuard implements CanActivate {
  constructor(
    @Optional() @Inject(DEVICE_REPOSITORY) private readonly devices?: DeviceRepository,
    @Optional() private readonly signatures?: SyncSignatureService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const request = http.getRequest<SignedHttpRequest>();

    // Sync is fail-closed when the database-backed device registry is absent.
    if (!this.devices || !this.signatures) throw signatureInvalid('Sync authentication is unavailable');

    const keyId = header(request, SYNC_HEADERS.keyId);
    if (!keyId) throw signatureInvalid('Missing X-Key-Id');

    const device = await this.devices.findByKeyId(keyId);
    if (!device) throw signatureInvalid('Unknown key id');
    if (device.status === 'revoked') throw deviceRevoked();

    const now = new Date();
    await this.signatures.verify(
      device,
      {
        keyId,
        method: request.method,
        pathAndQuery: request.originalUrl,
        protocol: header(request, SYNC_HEADERS.protocol),
        timestamp: header(request, SYNC_HEADERS.timestamp),
        nonce: header(request, SYNC_HEADERS.nonce),
        presented: header(request, SYNC_HEADERS.signature),
        body: request.rawBody ?? null,
      },
      now,
    );

    request.device = device;
    // Housekeeping: drop nonces that fell out of the replay window. Failure here
    // must never fail a valid request.
    void this.signatures.prune(now).catch(() => undefined);
    return true;
  }
}
