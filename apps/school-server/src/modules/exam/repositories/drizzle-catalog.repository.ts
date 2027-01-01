import { Inject, Injectable } from '@nestjs/common';
import { and, asc, count, eq, lte, or, sql } from 'drizzle-orm';
import { DrizzleSqliteService } from '../../../shared/database/drizzle-sqlite.service';
import type { SqliteDB } from '../../../shared/database/drizzle-sqlite.service';
import {
  classes,
  examSessions,
  exams,
  seats,
  sittings,
  students,
  subjects,
} from '../../../shared/database/schema';
import { toExamRecord, toSittingRecord, toStudentRecord } from '../domain/mappers';
import type {
  ExamRecord,
  ExamSettings,
  SeatRecord,
  SessionStatus,
  SittingRecord,
  StudentRecord,
  SubjectRecord,
} from '../domain/types';
import type { CatalogRepository } from './catalog.repository';

@Injectable()
export class DrizzleCatalogRepository implements CatalogRepository {
  constructor(@Inject(DrizzleSqliteService) private readonly drizzle: DrizzleSqliteService) {}

  private get db(): SqliteDB {
    return this.drizzle.getDb();
  }

  async findStudentByCode(code: string): Promise<StudentRecord | null> {
    const rows = await this.db.select().from(students).where(eq(students.code, code)).limit(1);
    return rows[0] ? toStudentRecord(rows[0]) : null;
  }

  async findStudentById(id: string): Promise<StudentRecord | null> {
    const rows = await this.db.select().from(students).where(eq(students.id, id)).limit(1);
    return rows[0] ? toStudentRecord(rows[0]) : null;
  }

  async findClassName(classId: string | null): Promise<string | null> {
    if (!classId) return null;
    const rows = await this.db
      .select({ name: classes.name })
      .from(classes)
      .where(eq(classes.id, classId))
      .limit(1);
    return rows[0]?.name ?? null;
  }

  async findSubjectName(subjectId: string | null): Promise<string | null> {
    if (!subjectId) return null;
    const rows = await this.db
      .select({ name: subjects.name })
      .from(subjects)
      .where(eq(subjects.id, subjectId))
      .limit(1);
    return rows[0]?.name ?? null;
  }

  async findExam(examId: string): Promise<ExamRecord | null> {
    const rows = await this.db.select().from(exams).where(eq(exams.id, examId)).limit(1);
    return rows[0] ? toExamRecord(rows[0]) : null;
  }

  async upsertSubject(subject: SubjectRecord): Promise<void> {
    await this.db
      .insert(subjects)
      .values({ id: subject.id, name: subject.name, code: subject.code })
      .onConflictDoUpdate({
        target: subjects.id,
        set: { name: subject.name, code: subject.code },
      });
  }

  async upsertExam(exam: {
    id: string;
    title: string;
    subjectId: string | null;
    durationMin: number;
    settings: ExamSettings;
    syncedAt: string;
  }): Promise<void> {
    const values = {
      id: exam.id,
      title: exam.title,
      subjectId: exam.subjectId,
      durationMin: exam.durationMin,
      settingsJson: JSON.stringify(exam.settings),
      syncedAt: exam.syncedAt,
    };
    await this.db
      .insert(exams)
      .values(values)
      .onConflictDoUpdate({
        target: exams.id,
        set: {
          title: values.title,
          subjectId: values.subjectId,
          durationMin: values.durationMin,
          settingsJson: values.settingsJson,
          syncedAt: values.syncedAt,
        },
      });
  }

  async findSitting(id: string): Promise<SittingRecord | null> {
    const rows = await this.db.select().from(sittings).where(eq(sittings.id, id)).limit(1);
    return rows[0] ? toSittingRecord(rows[0]) : null;
  }

  async listSittings(limit: number): Promise<SittingRecord[]> {
    const rows = await this.db.select().from(sittings).orderBy(asc(sittings.windowStart)).limit(limit);
    return rows.map(toSittingRecord);
  }

  async listOpenSittingsForClass(classId: string): Promise<SittingRecord[]> {
    const rows = await this.db
      .select()
      .from(sittings)
      .where(and(eq(sittings.classId, classId), eq(sittings.status, 'open')));
    return rows.map(toSittingRecord);
  }

  async countOpenSittings(): Promise<number> {
    const rows = await this.db
      .select({ value: count() })
      .from(sittings)
      .where(eq(sittings.status, 'open'));
    return Number(rows[0]?.value ?? 0);
  }

  async findBlockingSitting(dueBefore: string): Promise<SittingRecord | null> {
    const rows = await this.db
      .select()
      .from(sittings)
      .where(
        or(
          eq(sittings.status, 'open'),
          and(eq(sittings.status, 'scheduled'), lte(sittings.windowStart, dueBefore)),
        ),
      )
      .limit(1);
    return rows[0] ? toSittingRecord(rows[0]) : null;
  }

  async countInProgressSessions(): Promise<number> {
    const rows = await this.db
      .select({ value: count() })
      .from(examSessions)
      .where(eq(examSessions.status, 'in_progress'));
    return Number(rows[0]?.value ?? 0);
  }

  async countSubmittedSessions(): Promise<number> {
    const rows = await this.db
      .select({ value: count() })
      .from(examSessions)
      .where(eq(examSessions.status, 'submitted'));
    return Number(rows[0]?.value ?? 0);
  }

  async countSessionsByStatus(sittingId: string): Promise<Record<SessionStatus, number>> {
    const rows = await this.db
      .select({ status: examSessions.status, value: count() })
      .from(examSessions)
      .where(eq(examSessions.sittingId, sittingId))
      .groupBy(examSessions.status);
    const result: Record<SessionStatus, number> = {
      in_progress: 0,
      submitted: 0,
      expired: 0,
      reset: 0,
    };
    for (const row of rows) {
      if (row.status in result) {
        result[row.status as SessionStatus] = Number(row.value);
      }
    }
    return result;
  }

  async countClassRoster(classId: string): Promise<{ students: number; withActiveCode: number }> {
    const [total] = await this.db
      .select({ value: count() })
      .from(students)
      .where(eq(students.classId, classId));
    const [active] = await this.db
      .select({ value: count() })
      .from(students)
      .where(and(eq(students.classId, classId), eq(students.codeStatus, 'active')));
    return {
      students: Number(total?.value ?? 0),
      withActiveCode: Number(active?.value ?? 0),
    };
  }

  async openSitting(sittingId: string): Promise<void> {
    await this.db
      .update(sittings)
      .set({ status: 'open', openedAt: new Date().toISOString() })
      .where(eq(sittings.id, sittingId));
  }

  async closeSitting(sittingId: string): Promise<void> {
    await this.db
      .update(sittings)
      .set({ status: 'closed', closedAt: new Date().toISOString() })
      .where(eq(sittings.id, sittingId));
  }

  async addSittingExtraTime(sittingId: string, minutes: number): Promise<void> {
    await this.db.update(sittings)
      .set({ extraTimeMin: sql`${sittings.extraTimeMin} + ${minutes}` })
      .where(eq(sittings.id, sittingId));
  }

  async findSeatByIp(ip: string): Promise<SeatRecord | null> {
    const rows = await this.db.select().from(seats).where(eq(seats.lastIp, ip)).limit(1);
    const row = rows[0];
    return row
      ? { code: row.code, label: row.label, lastSeenAt: row.lastSeenAt, lastIp: row.lastIp }
      : null;
  }

  async touchSeat(code: string, at: string, ip: string | null): Promise<void> {
    await this.db
      .insert(seats)
      .values({ code, lastSeenAt: at, lastIp: ip })
      .onConflictDoUpdate({ target: seats.code, set: { lastSeenAt: at, lastIp: ip } });
  }
}
