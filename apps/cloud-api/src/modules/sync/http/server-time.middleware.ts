import { SYNC_HEADERS } from '@cbt/shared-types';
import type { HttpRequest, HttpResponse } from '../../../common/http/http-types';

/**
 * Adds `X-Server-Time` (Unix seconds) to every sync response so the school
 * server can measure its clock offset (API spec 13.2). Applied to the whole
 * `/api/v1/sync/v1` prefix in `main.ts`, so it covers error responses too.
 */
export function serverTimeMiddleware() {
  return (_request: HttpRequest, response: HttpResponse, next: () => void): void => {
    response.setHeader(SYNC_HEADERS.serverTime, String(Math.floor(Date.now() / 1000)));
    next();
  };
}
