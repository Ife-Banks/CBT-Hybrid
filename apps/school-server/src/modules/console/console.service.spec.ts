import { describe, expect, it } from 'vitest';
import type { HttpException } from '@nestjs/common';
import * as argon2 from 'argon2';
import { PIN_RESET_HOUR_MS, pinResetCode } from '@cbt/shared-types';
import type { BackupService } from '../backup/backup.service';
import type { CatalogRepository } from '../exam/repositories/catalog.repository';
import type { PackRepository } from '../exam/repositories/pack.repository';
import { META_KEYS, type MetaRepository } from '../exam/repositories/meta.repository';
import type { SyncService } from '../sync/sync.service';
import type { SchoolConfigService } from '../../common/config/school-config.service';
import type { ExamRecord, PackRecord, SittingRecord } from '../exam/domain/types';
import type { ExamSessionService } from '../exam/exam-session.service';
import { InMemoryDeviceSecretStore } from '../setup/device-secret.store';
import type { ConsoleAuditService } from '../audit/console-audit.service';
import { ConsoleService } from './console.service';
import { ConsoleSessionService } from './console-session.service';

class FakeMeta implements MetaRepository {
  readonly values = new Map<string, string>();

  async get(key: string): Promise<string | null> {
    return this.values.get(key) ?? null;
  }

  async set(key: string, value: string): Promise<void> {
    this.values.set(key, value);
  }
}

/** Captures what the service would write to the audit trail. */
class FakeAudit {
  readonly entries: Array<{ action: string; actor: string; detail: unknown }> = [];

  async record(
    action: string,
    actor: string,
    detail: Record<string, unknown> | null = null,
  ): Promise<void> {
    this.entries.push({ action, actor, detail });
  }

  async list() {
    return { data: [], next_cursor: null };
  }
}

const SECRET = 'device-secret';

/** The console only needs the data folder for its disk check. */
function config(): SchoolConfigService {
  return { dataDir: process.cwd() } as SchoolConfigService;
}

async function build(secret: string | null = SECRET) {
  const meta = new FakeMeta();
  await meta.set(META_KEYS.consolePinHash, await argon2.hash('111111'));
  const secrets = new InMemoryDeviceSecretStore();
  if (secret !== null) await secrets.save(secret);
  const sessions = new ConsoleSessionService();
  const audit = new FakeAudit();
  const service = new ConsoleService(
    meta,
    {} as CatalogRepository,
    {} as PackRepository,
    {} as BackupService,
    {} as SyncService,
    config(),
    secrets,
    sessions,
    audit as unknown as ConsoleAuditService,
    {} as ExamSessionService,
  );
  return { meta, secrets, service, sessions, audit };
}

/** The catalogue code and HTTP status carried by a rejected call. */
async function rejection(promise: Promise<unknown>): Promise<{ status: number; code: string }> {
  const error = (await promise.catch((thrown: unknown) => thrown)) as HttpException;
  return {
    status: error.getStatus(),
    code: (error.getResponse() as { code: string }).code,
  };
}

describe('ConsoleService.resetPin (API spec 12.2)', () => {
  it('accepts the code for the current hour and replaces the PIN', async () => {
    const { meta, service } = await build();
    const code = pinResetCode(SECRET, new Date());

    await expect(service.resetPin(code, '222222')).resolves.toEqual({ success: true });

    const hash = meta.values.get(META_KEYS.consolePinHash) as string;
    expect(await argon2.verify(hash, '222222')).toBe(true);
  });

  it('accepts the code for the previous hour', async () => {
    const { service } = await build();
    const previous = new Date(Date.now() - PIN_RESET_HOUR_MS);
    const code = pinResetCode(SECRET, previous);

    await expect(service.resetPin(code, '222222')).resolves.toEqual({ success: true });
  });

  it('rejects an invalid code without changing the PIN', async () => {
    const { meta, service } = await build();
    const before = meta.values.get(META_KEYS.consolePinHash);

    const error = await rejection(service.resetPin('00000000', '222222'));

    expect(error.status).toBe(401);
    expect(error.code).toBe('INVALID_CREDENTIALS');
    expect(meta.values.get(META_KEYS.consolePinHash)).toBe(before);
  });

  it('rejects a code from two hours ago', async () => {
    const { service } = await build();
    const stale = new Date(Date.now() - 2 * PIN_RESET_HOUR_MS);
    const code = pinResetCode(SECRET, stale);

    await expect(service.resetPin(code, '222222')).rejects.toThrow();
  });

  it('rejects any code when the server has not been activated', async () => {
    const { meta, service } = await build(null);
    const before = meta.values.get(META_KEYS.consolePinHash);

    const error = await rejection(service.resetPin('12345678', '222222'));

    expect(error.status).toBe(409);
    expect(error.code).toBe('CONFLICT');
    expect(meta.values.get(META_KEYS.consolePinHash)).toBe(before);
  });
});

describe('ConsoleService.login (API spec 17.1)', () => {
  it('issues an eight-hour session and audits the sign-in', async () => {
    const { service, sessions, audit } = await build();

    const session = await service.login('111111', 'Front desk', '10.0.0.5');

    expect(session.expires_in).toBe(28800);
    expect(sessions.verify(session.token)).toMatchObject({
      label: 'Front desk',
      ip: '10.0.0.5',
    });
    expect(audit.entries).toContainEqual({
      action: 'console.login',
      actor: 'Front desk',
      detail: { ip: '10.0.0.5' },
    });
  });

  it('locks one client for five minutes after five wrong PINs', async () => {
    const { service, audit } = await build();
    const start = Date.now();

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const error = await rejection(service.login('000000', 'Front desk', '10.0.0.5', start));
      expect(error).toEqual({ status: 401, code: 'INVALID_CREDENTIALS' });
    }

    const locked = (await service
      .login('111111', 'Front desk', '10.0.0.5', start + 1_000)
      .catch((thrown: unknown) => thrown)) as HttpException;
    expect(locked.getStatus()).toBe(423);
    expect(locked.getResponse()).toMatchObject({
      code: 'CONSOLE_LOCKED',
      retry_after: 299,
    });

    // A different machine on the network is not locked out.
    await expect(
      service.login('111111', 'Second desk', '10.0.0.6', start + 1_000),
    ).resolves.toHaveProperty('token');
    // The lock lifts after five minutes.
    await expect(
      service.login('111111', 'Front desk', '10.0.0.5', start + 5 * 60 * 1000 + 1),
    ).resolves.toHaveProperty('token');

    expect(audit.entries.filter((entry) => entry.action === 'console.login_failed')).toHaveLength(
      5,
    );
  });

  it('forgets earlier failures after a correct PIN', async () => {
    const { service } = await build();
    const start = Date.now();

    await rejection(service.login('000000', 'Front desk', '10.0.0.5', start));
    await service.login('111111', 'Front desk', '10.0.0.5', start + 1_000);

    // Four more failures must not lock the client, because the count restarted.
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const error = await rejection(
        service.login('000000', 'Front desk', '10.0.0.5', start + 2_000 + attempt),
      );
      expect(error.status).toBe(401);
    }
    await expect(
      service.login('111111', 'Front desk', '10.0.0.5', start + 3_000),
    ).resolves.toHaveProperty('token');
  });
});

function sittingRecord(overrides: Partial<SittingRecord> = {}): SittingRecord {
  return {
    id: 'sit-1',
    examId: 'exam-1',
    classId: 'cls-1',
    packId: 'pack-1',
    windowStart: '2026-10-20T08:00:00.000Z',
    windowEnd: '2026-10-20T10:00:00.000Z',
    extraTimeMin: 0,
    examKeyHash: 'exam-key-hash',
    status: 'scheduled',
    openedAt: null,
    closedAt: null,
    ...overrides,
  };
}

const EXAM: ExamRecord = {
  id: 'exam-1',
  title: 'Mathematics Mid-Term',
  subjectId: 'sub-1',
  durationMin: 60,
  settings: {
    shuffle_questions: true,
    shuffle_options: false,
    show_score_to_student: false,
    instructions_html: '',
    pass_mark: 40,
  },
};

const PACK: PackRecord = {
  id: 'pack-1',
  examId: 'exam-1',
  version: 2,
  keyVersion: 1,
  dirPath: 'packs/pack-1',
  sha256: 'a'.repeat(64),
  verified: true,
  questionCount: 40,
  totalMarks: 40,
  downloadedAt: '2026-10-19T12:00:00.000Z',
};

async function buildDetail(
  options: {
    sitting?: SittingRecord | null;
    pack?: PackRecord | null;
    lastSyncAt?: string;
    clockOffsetMs?: string | null;
  } = {},
) {
  const meta = new FakeMeta();
  if (options.clockOffsetMs !== null) {
    await meta.set(META_KEYS.clockOffsetMs, options.clockOffsetMs ?? '500');
  }
  const sitting = options.sitting === undefined ? sittingRecord() : options.sitting;
  const catalog = {
    findSitting: async () => sitting,
    openSitting: async () => {},
    closeSitting: async () => {},
    findExam: async () => EXAM,
    findClassName: async () => 'JSS 2 Gold',
    findSubjectName: async () => 'Mathematics',
    countClassRoster: async () => ({ students: 30, withActiveCode: 30 }),
    countSessionsByStatus: async () => ({
      in_progress: 2,
      submitted: 5,
      expired: 0,
      reset: 0,
    }),
  } as unknown as CatalogRepository;
  const pack = options.pack === undefined ? PACK : options.pack;
  const packs = { findById: async () => pack } as unknown as PackRepository;
  const backups = {
    lastBackup: async () => ({ at: '2026-10-20T05:00:00.000Z', ok: true }),
  } as unknown as BackupService;
  const sync = {
    getSyncStateDetails: async () => ({
      rosterCursor: 'cursor-1',
      packCursor: 'cursor-2',
      lastSyncAt: options.lastSyncAt ?? '2026-10-20T06:00:00.000Z',
    }),
  } as unknown as SyncService;
  const audit = new FakeAudit();
  const examSessions = {
    closeSittingSessions: async () => 0,
    listConsoleSessions: async () => [],
    addConsoleExtraTime: async () => ({ sessions_updated: 2, extra_seconds: 600 }),
    releaseConsoleSeat: async (sessionId: string) => ({ success: true, session_id: sessionId }),
    resetConsoleSession: async (sessionId: string, keepAnswers: boolean) => ({ success: true, session_id: sessionId, keep_answers: keepAnswers }),
  };
  const service = new ConsoleService(
    meta,
    catalog,
    packs,
    backups,
    sync,
    config(),
    new InMemoryDeviceSecretStore(),
    new ConsoleSessionService(),
    audit as unknown as ConsoleAuditService,
    examSessions as unknown as ExamSessionService,
  );
  return { service, meta, audit };
}

describe('ConsoleService.getSitting (API spec 17.3)', () => {
  it('returns the exam, pack, counts and readiness for one sitting', async () => {
    const { service } = await buildDetail();
    const detail = await service.getSitting('sit-1', new Date('2026-10-20T07:00:00.000Z'));

    expect(detail.exam).toMatchObject({
      id: 'exam-1',
      title: 'Mathematics Mid-Term',
      subject: 'Mathematics',
      duration_min: 60,
      pass_mark: 40,
    });
    expect(detail.class).toEqual({ id: 'cls-1', name: 'JSS 2 Gold' });
    expect(detail.window).toEqual({
      start: '2026-10-20T08:00:00.000Z',
      end: '2026-10-20T10:00:00.000Z',
    });
    expect(detail.pack).toMatchObject({ version: 2, verified: true, question_count: 40 });
    expect(detail.key).toEqual({ set: true });
    expect(detail.counts).toEqual({
      students: 30,
      in_progress: 2,
      submitted: 5,
      expired: 0,
      reset: 0,
      not_started: 23,
    });
    expect(detail.readiness.checks.map((check) => check.id)).toEqual([
      'pack_verified',
      'roster_current',
      'disk_free',
      'clock_sane',
      'backup_recent',
      'window_valid',
    ]);
    expect(detail.readiness.checks.find((check) => check.id === 'pack_verified')?.ok).toBe(true);
    expect(detail.readiness.checks.find((check) => check.id === 'window_valid')?.ok).toBe(true);
  });

  it('reports a missing sitting as 404', async () => {
    const { service } = await buildDetail({ sitting: null });
    const error = await rejection(service.getSitting('nope'));
    expect(error.status).toBe(404);
    expect(error.code).toBe('NOT_FOUND');
  });

  it('shows an unverified, missing pack and an unset key as not ready', async () => {
    const { service } = await buildDetail({
      sitting: sittingRecord({ examKeyHash: null, packId: 'missing' }),
      pack: null,
    });
    const detail = await service.getSitting('sit-1', new Date('2026-10-20T07:00:00.000Z'));

    expect(detail.key).toEqual({ set: false });
    expect(detail.pack).toBeNull();
    const packCheck = detail.readiness.checks.find((check) => check.id === 'pack_present');
    expect(packCheck?.ok).toBe(false);
    expect(packCheck?.action).toBeDefined();
    expect(detail.readiness.ready).toBe(false);
  });
});

describe('ConsoleService.openSitting readiness override', () => {
  it('requires an override reason when readiness checks fail and audits the reason', async () => {
    const { service, audit } = await buildDetail();
    await expect(service.openSitting('sit-1')).rejects.toThrow('Sitting is not ready');
    await expect(service.openSitting('sit-1', 'Front desk', 'Principal approved opening')).resolves.toEqual({ success: true });
    expect(audit.entries.at(-1)).toMatchObject({
      action: 'sitting.opened',
      actor: 'Front desk',
      detail: { sitting_id: 'sit-1', override_reason: 'Principal approved opening' },
    });
  });
});

describe('ConsoleService extra-time actions', () => {
  it('requires an open sitting, applies whole-room time and records the operator reason', async () => {
    const { service, audit } = await buildDetail({ sitting: sittingRecord({ status: 'open' }) });
    await expect(service.addSittingExtraTime('sit-1', 10, 'Power interruption', 'Invigilator')).resolves.toMatchObject({
      success: true,
      sessions_updated: 2,
      extra_seconds: 600,
    });
    expect(audit.entries.at(-1)).toMatchObject({ action: 'sitting.extra_time_added', actor: 'Invigilator' });
  });

  it('rejects room-wide time for a sitting that is not open', async () => {
    const { service } = await buildDetail();
    await expect(service.addSittingExtraTime('sit-1', 5, 'Started late')).rejects.toThrow('only be added while a sitting is open');
  });

  it('audits seat release with the invigilator reason', async () => {
    const { service, audit } = await buildDetail();
    await expect(service.releaseSessionSeat('session-1', 'Student moved PCs', 'Invigilator')).resolves.toEqual({
      success: true,
      session_id: 'session-1',
    });
    expect(audit.entries.at(-1)).toMatchObject({
      action: 'session.seat_released',
      actor: 'Invigilator',
      detail: { session_id: 'session-1', reason: 'Student moved PCs' },
    });
  });

  it('audits a reset and whether saved answers are retained', async () => {
    const { service, audit } = await buildDetail();
    await expect(service.resetSession('session-1', true, 'Student restarted', 'Invigilator')).resolves.toEqual({
      success: true,
      session_id: 'session-1',
      keep_answers: true,
    });
    expect(audit.entries.at(-1)).toMatchObject({
      action: 'session.reset',
      actor: 'Invigilator',
      detail: { session_id: 'session-1', keep_answers: true, reason: 'Student restarted' },
    });
  });
});
