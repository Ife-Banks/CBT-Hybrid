import { Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';

/** Console sessions last 8 hours (API spec 17.1). */
export const CONSOLE_SESSION_TTL_MS = 8 * 60 * 60 * 1000;

/** At most a handful of tablets or laptops may stay signed in at once. */
const MAX_SESSIONS = 20;

/** What the guard attaches to an authenticated console request. */
export interface ConsolePrincipal {
  /** Optional invigilator name captured at sign-in and written to the audit log. */
  label: string;
  expiresAt: number;
  ip: string | null;
}

interface StoredSession extends ConsolePrincipal {
  createdAt: number;
}

/**
 * Bearer tokens for the invigilator console (API spec 17.1).
 *
 * Sessions live in memory: they are worth at most the eight hours of an exam
 * day, and a restart should force a fresh PIN sign-in on the machine in the
 * room rather than keep a stolen token alive. Only the SHA-256 of each token is
 * held, so a heap dump or debug log does not hand out a working token.
 */
@Injectable()
export class ConsoleSessionService {
  private readonly sessions = new Map<string, StoredSession>();

  /** Issue a token for a signed-in console. */
  issue(
    label: string,
    ip: string | null,
    now: number = Date.now(),
  ): { token: string; expires_in: number } {
    this.prune(now);
    const token = randomBytes(32).toString('base64url');
    this.sessions.set(hashToken(token), {
      label,
      ip,
      createdAt: now,
      expiresAt: now + CONSOLE_SESSION_TTL_MS,
    });

    // Drop the oldest sessions rather than let an open console accumulate them.
    while (this.sessions.size > MAX_SESSIONS) {
      const oldest = this.sessions.keys().next().value;
      if (oldest === undefined) break;
      this.sessions.delete(oldest);
    }

    return { token, expires_in: CONSOLE_SESSION_TTL_MS / 1000 };
  }

  /** The session behind a token, or null when it is unknown or expired. */
  verify(token: string | null | undefined, now: number = Date.now()): ConsolePrincipal | null {
    if (!token) return null;
    const key = hashToken(token);
    const session = this.sessions.get(key);
    if (!session) return null;
    if (session.expiresAt <= now) {
      this.sessions.delete(key);
      return null;
    }
    return { label: session.label, expiresAt: session.expiresAt, ip: session.ip };
  }

  /** Sign one token out; unknown tokens are ignored. */
  revoke(token: string | null | undefined): void {
    if (!token) return;
    this.sessions.delete(hashToken(token));
  }

  /** Count of live sessions, for tests and diagnostics. */
  size(now: number = Date.now()): number {
    this.prune(now);
    return this.sessions.size;
  }

  private prune(now: number): void {
    for (const [key, session] of this.sessions) {
      if (session.expiresAt <= now) this.sessions.delete(key);
    }
  }
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
