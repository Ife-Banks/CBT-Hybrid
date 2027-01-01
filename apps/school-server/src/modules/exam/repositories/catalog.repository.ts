import type {
  ExamRecord,
  ExamSettings,
  SeatRecord,
  SessionStatus,
  SittingRecord,
  StudentRecord,
  SubjectRecord,
} from '../domain/types';

/** Injection token for the reference-data repository. */
export const CATALOG_REPOSITORY = Symbol('CATALOG_REPOSITORY');

/** Reference data the exam API reads, and the writes pack import needs. */
export interface CatalogRepository {
  findStudentByCode(code: string): Promise<StudentRecord | null>;
  findStudentById(id: string): Promise<StudentRecord | null>;

  findClassName(classId: string | null): Promise<string | null>;
  findSubjectName(subjectId: string | null): Promise<string | null>;

  findExam(examId: string): Promise<ExamRecord | null>;
  upsertSubject(subject: SubjectRecord): Promise<void>;
  upsertExam(exam: {
    id: string;
    title: string;
    subjectId: string | null;
    durationMin: number;
    settings: ExamSettings;
    syncedAt: string;
  }): Promise<void>;

  findSitting(id: string): Promise<SittingRecord | null>;
  listSittings(limit: number): Promise<SittingRecord[]>;
  /** Open sittings for one class, newest window first. */
  listOpenSittingsForClass(classId: string): Promise<SittingRecord[]>;
  countOpenSittings(): Promise<number>;

  /**
   * The sitting that blocks an update: one that is `open`, or `scheduled` with a
   * window starting at or before `dueBefore` (ISO). Used by the update guard
   * (CBT-04 section 6.4, API spec 17.5).
   */
  findBlockingSitting(dueBefore: string): Promise<SittingRecord | null>;

  countInProgressSessions(): Promise<number>;
  countSubmittedSessions(): Promise<number>;
  /** Sessions of one sitting per status, for the console detail (API spec 17.3). */
  countSessionsByStatus(sittingId: string): Promise<Record<SessionStatus, number>>;
  /** Students in a class and how many have an active exam code (17.2 readiness). */
  countClassRoster(classId: string): Promise<{ students: number; withActiveCode: number }>;
  openSitting(sittingId: string): Promise<void>;
  closeSitting(sittingId: string): Promise<void>;
  addSittingExtraTime(sittingId: string, minutes: number): Promise<void>;

  findSeatByIp(ip: string): Promise<SeatRecord | null>;
  touchSeat(code: string, at: string, ip: string | null): Promise<void>;
}
