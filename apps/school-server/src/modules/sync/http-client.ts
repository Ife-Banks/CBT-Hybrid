import { Injectable, Logger } from '@nestjs/common';
import { SYNC_HEADERS } from '@cbt/shared-types';
import { SyncSigner } from './sync-signer';

export interface HttpResponse<T = unknown> {
  ok: boolean;
  data?: T | null;
  error?: string;
  status?: number;
  /** `X-Server-Time` from the cloud response, used to measure clock offset. */
  serverTime?: string | null;
}

/**
 * HTTP client for the sync API. Every request is signed with the device secret
 * (API spec 13.2) and the cloud's `X-Server-Time` is fed to the signer so the
 * clock offset can be reported in the next heartbeat.
 */
@Injectable()
export class HttpClient {
  private readonly logger = new Logger(HttpClient.name);

  constructor(private readonly signer: SyncSigner) {}

  async get<T = unknown>(url: string): Promise<HttpResponse<T>> {
    return this.send<T>('GET', url, null);
  }

  async post<T = unknown>(url: string, body: unknown): Promise<HttpResponse<T>> {
    return this.send<T>('POST', url, JSON.stringify(body));
  }

  /**
   * Upload raw bytes. Backups go up as `application/octet-stream` so the cloud
   * can hash the exact bytes it received (API spec 13.9); the signature covers
   * the same bytes as `body_bytes_on_the_wire`.
   */
  async put(
    url: string,
    bytes: Buffer,
    headers: Record<string, string> = {},
    timeoutMs = 0,
  ): Promise<HttpResponse<null>> {
    return this.send<null>('PUT', url, bytes, headers, timeoutMs);
  }

  private async send<T>(
    method: 'GET' | 'POST' | 'PUT',
    url: string,
    payload: string | Buffer | null,
    extraHeaders: Record<string, string> = {},
    timeoutMs = 0,
  ): Promise<HttpResponse<T>> {
    try {
      this.logger.debug(`${method} ${url}`);
      const headers: Record<string, string> = {
        ...(await this.signer.headers(method, url, payload)),
        ...extraHeaders,
      };
      if (typeof payload === 'string') headers['Content-Type'] = 'application/json';
      if (Buffer.isBuffer(payload)) headers['Content-Type'] = 'application/octet-stream';

      const response = await fetch(url, {
        method,
        headers,
        ...(payload !== null ? { body: payload } : {}),
        ...(timeoutMs > 0 ? { signal: AbortSignal.timeout(timeoutMs) } : {}),
      });
      const serverTime = response.headers.get(SYNC_HEADERS.serverTime);
      await this.signer.observeServerTime(serverTime);
      const data =
        response.ok && response.status !== 204 ? await response.json().catch(() => null) : null;

      if (!response.ok) {
        return { ok: false, error: `HTTP ${response.status}`, status: response.status, serverTime };
      }

      return { ok: true, data: data as T, serverTime };
    } catch (error) {
      this.logger.error(`${method} ${url} failed`, error);
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
  }
}
