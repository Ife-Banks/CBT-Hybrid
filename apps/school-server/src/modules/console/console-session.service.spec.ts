import { describe, expect, it } from 'vitest';
import { CONSOLE_SESSION_TTL_MS, ConsoleSessionService } from './console-session.service';

describe('ConsoleSessionService (API spec 17.1)', () => {
  it('issues a token that verifies until it expires', () => {
    const sessions = new ConsoleSessionService();
    const now = Date.now();

    const { token, expires_in } = sessions.issue('Front desk', '10.0.0.5', now);

    expect(expires_in).toBe(28800);
    expect(sessions.verify(token, now + 1)).toMatchObject({
      label: 'Front desk',
      ip: '10.0.0.5',
    });
    expect(sessions.verify(token, now + CONSOLE_SESSION_TTL_MS + 1)).toBeNull();
    expect(sessions.size(now + CONSOLE_SESSION_TTL_MS + 1)).toBe(0);
  });

  it('does not accept unknown or revoked tokens', () => {
    const sessions = new ConsoleSessionService();
    const { token } = sessions.issue('Front desk', null);

    expect(sessions.verify('not-a-token')).toBeNull();
    expect(sessions.verify(null)).toBeNull();

    sessions.revoke(token);
    expect(sessions.verify(token)).toBeNull();
  });

  it('keeps at most twenty live sessions', () => {
    const sessions = new ConsoleSessionService();
    const first = sessions.issue('oldest', null).token;

    for (let index = 0; index < 25; index += 1) {
      sessions.issue(`desk-${index}`, null);
    }

    expect(sessions.size()).toBe(20);
    expect(sessions.verify(first)).toBeNull();
  });
});
