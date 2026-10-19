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

  private async send<T>(
    method: 'GET' | 'POST',
    url: string,
    payload: string | null,
  ): Promise<HttpResponse<T>> {
    try {
      this.logger.debug(`${method} ${url}`);
      const headers: Record<string, string> = { ...(await this.signer.headers(method, url, payload)) };
      if (payload !== null) headers['Content-Type'] = 'application/json';

      const response = await fetch(url, {
        method,
        headers,
        ...(payload !== null ? { body: payload } : {}),
      });
      const serverTime = response.headers.get(SYNC_HEADERS.serverTime);
      await this.signer.observeServerTime(serverTime);
      const data = response.ok ? await response.json().catch(() => null) : null;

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
