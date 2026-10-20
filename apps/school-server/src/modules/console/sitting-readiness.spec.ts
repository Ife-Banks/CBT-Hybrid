import { describe, expect, it } from 'vitest';
import {
  LOW_DISK_MB,
  sittingReadiness,
  type ReadinessInput,
  type ReadinessCheck,
} from './sitting-readiness';

const NOW = new Date('2026-10-20T07:00:00.000Z');

function input(overrides: Partial<ReadinessInput> = {}): ReadinessInput {
  return {
    now: NOW,
    windowEnd: '2026-10-20T09:00:00.000Z',
    pack: { version: 1, verified: true, questionCount: 40 },
    roster: { students: 30, withActiveCode: 30 },
    lastSyncAt: '2026-10-20T06:00:00.000Z',
    clockOffsetMs: 500,
    diskFreeMb: 10_240,
    lastBackup: { at: '2026-10-20T05:00:00.000Z', ok: true },
    ...overrides,
  };
}

function check(overrides: Partial<ReadinessInput>, id: string): ReadinessCheck {
  const result = sittingReadiness(input(overrides));
  const found = result.checks.find((candidate) => candidate.id === id);
  if (!found) throw new Error(`Missing check ${id}`);
  return found;
}

describe('sittingReadiness', () => {
  it('is ready when every check passes', () => {
    const result = sittingReadiness(input());
    expect(result.ready).toBe(true);
    expect(result.checks).toHaveLength(6);
    for (const candidate of result.checks) {
      expect(candidate.message.length).toBeGreaterThan(0);
    }
  });

  it('fails when the pack is missing or unverified', () => {
    expect(check({ pack: null }, 'pack_present').ok).toBe(false);
    expect(check({ pack: null }, 'pack_present').action).toBeDefined();
    expect(
      check({ pack: { version: 2, verified: false, questionCount: null } }, 'pack_verified').ok,
    ).toBe(false);
  });

  it('fails when the roster is empty, incomplete or stale', () => {
    expect(check({ roster: { students: 0, withActiveCode: 0 } }, 'roster_current').ok).toBe(false);
    expect(
      check({ roster: { students: 30, withActiveCode: 28 } }, 'roster_current').message,
    ).toContain('2 of 30');
    expect(check({ lastSyncAt: null }, 'roster_current').ok).toBe(false);
    expect(check({ lastSyncAt: '2026-10-01T06:00:00.000Z' }, 'roster_current').ok).toBe(false);
  });

  it('fails when disk space is unknown or below 5 GB', () => {
    expect(check({ diskFreeMb: null }, 'disk_free').ok).toBe(false);
    expect(check({ diskFreeMb: LOW_DISK_MB - 1 }, 'disk_free').ok).toBe(false);
    expect(check({ diskFreeMb: LOW_DISK_MB }, 'disk_free').ok).toBe(true);
  });

  it('fails when the clock is more than two minutes off', () => {
    expect(check({ clockOffsetMs: 120_000 }, 'clock_sane').ok).toBe(true);
    expect(check({ clockOffsetMs: -120_001 }, 'clock_sane').ok).toBe(false);
    expect(check({ clockOffsetMs: -120_001 }, 'clock_sane').action).toBeDefined();
  });

  it('falls back to a recent sync when the offset is unknown', () => {
    expect(check({ clockOffsetMs: null }, 'clock_sane').ok).toBe(true);
    expect(
      check({ clockOffsetMs: null, lastSyncAt: '2026-10-18T06:00:00.000Z' }, 'clock_sane').ok,
    ).toBe(false);
    expect(check({ clockOffsetMs: null, lastSyncAt: null }, 'clock_sane').ok).toBe(false);
  });

  it('fails when the backup is missing, failed or older than two days', () => {
    expect(check({ lastBackup: null }, 'backup_recent').ok).toBe(false);
    expect(
      check({ lastBackup: { at: '2026-10-20T05:00:00.000Z', ok: false } }, 'backup_recent').ok,
    ).toBe(false);
    expect(
      check({ lastBackup: { at: '2026-10-18T06:00:00.000Z', ok: true } }, 'backup_recent').ok,
    ).toBe(false);
  });

  it('fails when the sitting window has closed', () => {
    expect(check({ windowEnd: '2026-10-20T06:59:00.000Z' }, 'window_valid').ok).toBe(false);
    expect(check({ windowEnd: 'not-a-date' }, 'window_valid').ok).toBe(false);
  });

  it('is not ready when any check fails', () => {
    expect(sittingReadiness(input({ diskFreeMb: 100 })).ready).toBe(false);
  });
});
