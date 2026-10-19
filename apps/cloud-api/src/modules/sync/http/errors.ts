import { ForbiddenException, HttpException, HttpStatus, NotFoundException } from '@nestjs/common';

/**
 * Sync-specific exceptions that carry a stable catalogue code (API spec 13.2,
 * 13.3). The global filter renders them as `application/problem+json` and keeps
 * any extra members (for example `server_time` on `CLOCK_SKEW`).
 */

export function syncProtocolUnsupported(): HttpException {
  return new HttpException(
    {
      code: 'SYNC_PROTOCOL_UNSUPPORTED',
      detail: 'This server speaks an unsupported sync protocol version',
    },
    426,
  );
}

export function signatureInvalid(detail = 'Invalid signature'): HttpException {
  return new HttpException({ code: 'SIGNATURE_INVALID', detail }, HttpStatus.UNAUTHORIZED);
}

/** Clock skew carries `server_time` so the school server can correct its offset. */
export function clockSkew(serverTime: string): HttpException {
  return new HttpException(
    { code: 'CLOCK_SKEW', detail: 'Clock skew too large', server_time: serverTime },
    HttpStatus.UNAUTHORIZED,
  );
}

export function deviceRevoked(): HttpException {
  return new ForbiddenException({
    code: 'DEVICE_REVOKED',
    detail: 'This server has been revoked',
  });
}

export function activationCodeInvalid(): HttpException {
  return new NotFoundException({
    code: 'ACTIVATION_CODE_INVALID',
    detail: 'Activation code is not valid',
  });
}

export function activationCodeExpired(): HttpException {
  return new HttpException(
    { code: 'ACTIVATION_CODE_EXPIRED', detail: 'Activation code has expired' },
    HttpStatus.GONE,
  );
}

export function activationCodeUsed(): HttpException {
  return new HttpException(
    { code: 'ACTIVATION_CODE_USED', detail: 'Activation code has already been used' },
    HttpStatus.GONE,
  );
}
