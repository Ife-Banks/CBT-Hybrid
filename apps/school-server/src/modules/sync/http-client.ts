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

/** A response read as bytes, for backup downloads (API spec 13.9). */
export interface BinaryResponse {
  ok: boolean;
  status?: number;
  error?: string;
  bytes: Buffer;
  /** Lower-case response headers. */
  headers: Record<string, string>;
  serverTime?: string | null;
}

/** One completed HTTP exchange, before the body is interpreted. */
interface Dispatched {
  response?: Response;
  serverTime?: string | null;
  error?: string;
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

  /** Fetch a response as bytes, keeping the headers (e.g. `X-Backup-Sha256`). */
  async getBinary(
    url: string,
    headers: Record<string, string> = {},
    timeoutMs = 0,
  ): Promise<BinaryResponse> {
    const dispatched = await this.dispatch('GET', url, null, headers, timeoutMs);
    if (!dispatched.response) {
      return { ok: false, error: dispatched.error, bytes: Buffer.alloc(0), headers: {} };
    }

    const { response, serverTime } = dispatched;
    const responseHeaders = headerRecord(response.headers);
    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        error: `HTTP ${response.status}`,
        bytes: Buffer.alloc(0),
        headers: responseHeaders,
        serverTime,
      };
    }

    const bytes = Buffer.from(await response.arrayBuffer());
    return { ok: true, status: response.status, bytes, headers: responseHeaders, serverTime };
  }

  private async send<T>(
    method: 'GET' | 'POST' | 'PUT',
    url: string,
    payload: string | Buffer | null,
    extraHeaders: Record<string, string> = {},
    timeoutMs = 0,
  ): Promise<HttpResponse<T>> {
    const dispatched = await this.dispatch(method, url, payload, extraHeaders, timeoutMs);
    if (!dispatched.response) {
      return { ok: false, error: dispatched.error };
    }

    const { response, serverTime } = dispatched;
    const data =
      response.ok && response.status !== 204 ? await response.json().catch(() => null) : null;
    if (!response.ok) {
      return { ok: false, error: `HTTP ${response.status}`, status: response.status, serverTime };
    }
    return { ok: true, data: data as T, serverTime };
  }

  private async dispatch(
    method: 'GET' | 'POST' | 'PUT',
    url: string,
    payload: string | Buffer | null,
    extraHeaders: Record<string, string>,
    timeoutMs: number,
  ): Promise<Dispatched> {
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
      return { response, serverTime };
    } catch (error) {
      this.logger.error(`${method} ${url} failed`, error);
      return { error: error instanceof Error ? error.message : String(error) };
    }
  }
}

function headerRecord(headers: Headers): Record<string, string> {
  const record: Record<string, string> = {};
  headers.forEach((value, key) => {
    record[key.toLowerCase()] = value;
  });
  return record;
}
