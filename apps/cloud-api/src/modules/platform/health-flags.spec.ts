import { describe, expect, it } from 'vitest';
import { healthFlags, isOlderVersion, type HealthInput } from './health-flags';

const NOW = new Date('2026-10-20T12:00:00.000Z');

function input(overrides: Partial<HealthInput> = {}): HealthInput {
  return {
    lastSeenAt: new Date('2026-10-20T11:00:00.000Z'),
    lastBackupAt: new Date('2026-10-20T02:00:00.000Z'),
    lastBackupOk: true,
    diskFreeMb: 20_480,
    clockOffsetMs: 500,
    outboxRejected: 0,
    softwareVersion: '1.2.0',
    latestVersion: '1.2.0',
    ...overrides,
  };
}

describe('healthFlags', () => {
  it('returns no flags for a healthy device', () => {
    expect(healthFlags(input(), NOW)).toEqual([]);
  });

  it('flags a missing or stale heartbeat', () => {
    expect(healthFlags(input({ lastSeenAt: null }), NOW)).toContain('NO_HEARTBEAT_3D');
    expect(healthFlags(input({ lastSeenAt: new Date('2026-10-17T11:59:00.000Z') }), NOW)).toContain(
      'NO_HEARTBEAT_3D',
    );
    expect(
      healthFlags(input({ lastSeenAt: new Date('2026-10-18T12:00:00.000Z') }), NOW),
    ).not.toContain('NO_HEARTBEAT_3D');
  });

  it('flags low disk strictly below 5 GB', () => {
    expect(healthFlags(input({ diskFreeMb: 5120 }), NOW)).not.toContain('LOW_DISK');
    expect(healthFlags(input({ diskFreeMb: 5119 }), NOW)).toContain('LOW_DISK');
  });

  it('flags an old, failed or missing backup', () => {
    expect(healthFlags(input({ lastBackupAt: null }), NOW)).toContain('BACKUP_OLD');
    expect(healthFlags(input({ lastBackupOk: false }), NOW)).toContain('BACKUP_OLD');
    expect(
      healthFlags(input({ lastBackupAt: new Date('2026-10-18T11:00:00.000Z') }), NOW),
    ).toContain('BACKUP_OLD');
    expect(
      healthFlags(input({ lastBackupAt: new Date('2026-10-18T13:00:00.000Z') }), NOW),
    ).not.toContain('BACKUP_OLD');
  });

  it('flags a clock more than two minutes off', () => {
    expect(healthFlags(input({ clockOffsetMs: 120_000 }), NOW)).not.toContain('CLOCK_OFF');
    expect(healthFlags(input({ clockOffsetMs: -120_001 }), NOW)).toContain('CLOCK_OFF');
    expect(healthFlags(input({ clockOffsetMs: null }), NOW)).not.toContain('CLOCK_OFF');
  });

  it('flags rejected results and an old release', () => {
    expect(healthFlags(input({ outboxRejected: 1 }), NOW)).toContain('OUTBOX_REJECTED');
    expect(healthFlags(input({ softwareVersion: '1.0.9', latestVersion: '1.1.0' }), NOW)).toContain(
      'OLD_VERSION',
    );
    expect(
      healthFlags(input({ softwareVersion: '1.10.0', latestVersion: '1.9.0' }), NOW),
    ).not.toContain('OLD_VERSION');
  });

  it('stays quiet for revoked devices', () => {
    expect(healthFlags(input({ revoked: true, lastSeenAt: null, diskFreeMb: 10 }), NOW)).toEqual(
      [],
    );
  });
});

describe('isOlderVersion', () => {
  it('compares dotted integers, not strings', () => {
    expect(isOlderVersion('1.9.0', '1.10.0')).toBe(true);
    expect(isOlderVersion('1.10.0', '1.9.0')).toBe(false);
    expect(isOlderVersion('1.2', '1.2.0')).toBe(false);
    expect(isOlderVersion('1.2.1', '1.2.0')).toBe(false);
  });

  it('treats malformed parts as zero', () => {
    expect(isOlderVersion('1.x.0', '1.0.1')).toBe(true);
    expect(isOlderVersion('abc', '0.0.0')).toBe(false);
  });
});
