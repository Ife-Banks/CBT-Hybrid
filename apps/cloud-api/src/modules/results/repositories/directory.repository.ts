import { Injectable } from '@nestjs/common';
import type {
  ClassInfo,
  ExamInfo,
  ExamQuestionKeyInfo,
  GuardianInfo,
  GuardianshipInfo,
  SittingInfo,
  StudentInfo,
} from '../domain/types';

/** Injection token for {@link DirectoryRepository}. */
export const RESULTS_DIRECTORY = Symbol('RESULTS_DIRECTORY');

/**
 * Read-only view over the identity and exam tables that the results, analytics
 * and parent modules need. Keeping it behind one port means the write-side
 * repositories of other modules stay untouched and the modules are testable
 * without a database.
 */
export interface DirectoryRepository {
  getExam(examId: string): Promise<ExamInfo | null>;
  hasTeacherAssignment(schoolId: string, teacherId: string, classId: string | null, subjectId: string | null): Promise<boolean>;
  /** The exam's questions with `exam_questions.marks_override` already applied. */
  listExamQuestions(examId: string): Promise<ExamQuestionKeyInfo[]>;
  getStudent(studentId: string): Promise<StudentInfo | null>;
  listStudents(ids: string[]): Promise<StudentInfo[]>;
  getClass(classId: string): Promise<ClassInfo | null>;
  getSitting(sittingId: string): Promise<SittingInfo | null>;
  getGuardian(guardianId: string): Promise<GuardianInfo | null>;
  getGuardianByUserId(userId: string): Promise<GuardianInfo | null>;
  getGuardianship(guardianId: string, studentId: string): Promise<GuardianshipInfo | null>;
  listGuardianshipsByGuardian(guardianId: string): Promise<GuardianshipInfo[]>;
  listGuardianshipsByStudent(studentId: string): Promise<GuardianshipInfo[]>;
  // Dashboard aggregates (API spec 11.1).
  listSittings(schoolId: string): Promise<SittingInfo[]>;
  listExams(schoolId: string, options?: { createdBy?: string }): Promise<ExamInfo[]>;
  countPendingInvitations(schoolId: string): Promise<number>;
  countActiveImports(schoolId: string): Promise<number>;
}

interface InvitationStub {
  id: string;
  schoolId: string;
  status: string;
}

interface ImportJobStub {
  id: string;
  schoolId: string;
  status: string;
}

/** Seed helpers exposed by the in-memory directory for tests and local runs. */
@Injectable()
export class InMemoryDirectoryRepository implements DirectoryRepository {
  private readonly exams = new Map<string, ExamInfo>();
  private readonly examQuestions = new Map<string, ExamQuestionKeyInfo[]>();
  private readonly students = new Map<string, StudentInfo>();
  private readonly classes = new Map<string, ClassInfo>();
  private readonly sittings = new Map<string, SittingInfo>();
  private readonly guardians = new Map<string, GuardianInfo>();
  private readonly guardianships: GuardianshipInfo[] = [];
  private readonly invitations = new Map<string, InvitationStub>();
  private readonly importJobs = new Map<string, ImportJobStub>();
  private readonly teacherAssignments = new Set<string>();

  seedTeacherAssignment(schoolId: string, classId: string, subjectId: string, teacherId: string): void {
    this.teacherAssignments.add(`${schoolId}:${classId}:${subjectId}:${teacherId}`);
  }

  async hasTeacherAssignment(schoolId: string, teacherId: string, classId: string | null, subjectId: string | null): Promise<boolean> {
    return classId !== null && subjectId !== null && this.teacherAssignments.has(`${schoolId}:${classId}:${subjectId}:${teacherId}`);
  }

  seedExam(exam: ExamInfo): void {
    this.exams.set(exam.id, { ...exam, classIds: [...exam.classIds] });
  }

  seedExamQuestions(examId: string, questions: ExamQuestionKeyInfo[]): void {
    this.examQuestions.set(examId, questions.map((question) => ({ ...question })));
  }

  seedStudent(student: StudentInfo): void {
    this.students.set(student.id, { ...student });
  }

  seedClass(info: ClassInfo): void {
    this.classes.set(info.id, { ...info });
  }

  seedSitting(sitting: SittingInfo): void {
    this.sittings.set(sitting.id, { ...sitting });
  }

  seedGuardian(guardian: GuardianInfo): void {
    this.guardians.set(guardian.id, { ...guardian });
  }

  seedGuardianship(info: GuardianshipInfo): void {
    this.guardianships.push({ ...info });
  }

  seedInvitation(invitation: InvitationStub): void {
    this.invitations.set(invitation.id, { ...invitation });
  }

  seedImportJob(job: ImportJobStub): void {
    this.importJobs.set(job.id, { ...job });
  }

  async getExam(examId: string): Promise<ExamInfo | null> {
    const found = this.exams.get(examId);
    return found ? { ...found, classIds: [...found.classIds] } : null;
  }

  async listExams(schoolId: string, options: { createdBy?: string } = {}): Promise<ExamInfo[]> {
    return [...this.exams.values()]
      .filter((exam) => exam.schoolId === schoolId)
      .filter((exam) => (options.createdBy ? exam.createdBy === options.createdBy : true))
      .map((exam) => ({ ...exam, classIds: [...exam.classIds] }));
  }

  async listExamQuestions(examId: string): Promise<ExamQuestionKeyInfo[]> {
    return (this.examQuestions.get(examId) ?? []).map((question) => ({ ...question }));
  }

  async getStudent(studentId: string): Promise<StudentInfo | null> {
    const found = this.students.get(studentId);
    return found ? { ...found } : null;
  }

  async listStudents(ids: string[]): Promise<StudentInfo[]> {
    return ids
      .map((id) => this.students.get(id))
      .filter((student): student is StudentInfo => Boolean(student))
      .map((student) => ({ ...student }));
  }

  async getClass(classId: string): Promise<ClassInfo | null> {
    const found = this.classes.get(classId);
    return found ? { ...found } : null;
  }

  async getSitting(sittingId: string): Promise<SittingInfo | null> {
    const found = this.sittings.get(sittingId);
    return found ? { ...found } : null;
  }

  async listSittings(schoolId: string): Promise<SittingInfo[]> {
    return [...this.sittings.values()]
      .filter((sitting) => sitting.schoolId === schoolId)
      .map((sitting) => ({ ...sitting }));
  }

  async countPendingInvitations(schoolId: string): Promise<number> {
    return [...this.invitations.values()].filter(
      (invitation) =>
        invitation.schoolId === schoolId &&
        (invitation.status === 'pending' || invitation.status === 'sent'),
    ).length;
  }

  async countActiveImports(schoolId: string): Promise<number> {
    return [...this.importJobs.values()].filter(
      (job) =>
        job.schoolId === schoolId &&
        (job.status === 'pending' || job.status === 'processing' || job.status === 'running'),
    ).length;
  }

  async getGuardian(guardianId: string): Promise<GuardianInfo | null> {
    const found = this.guardians.get(guardianId);
    return found ? { ...found } : null;
  }

  async getGuardianByUserId(userId: string): Promise<GuardianInfo | null> {
    for (const guardian of this.guardians.values()) {
      if (guardian.userId === userId) return { ...guardian };
    }
    return null;
  }

  async getGuardianship(guardianId: string, studentId: string): Promise<GuardianshipInfo | null> {
    const found = this.guardianships.find(
      (link) => link.guardianId === guardianId && link.studentId === studentId,
    );
    return found ? { ...found } : null;
  }

  async listGuardianshipsByGuardian(guardianId: string): Promise<GuardianshipInfo[]> {
    return this.guardianships.filter((link) => link.guardianId === guardianId).map((link) => ({ ...link }));
  }

  async listGuardianshipsByStudent(studentId: string): Promise<GuardianshipInfo[]> {
    return this.guardianships.filter((link) => link.studentId === studentId).map((link) => ({ ...link }));
  }

  clear(): void {
    this.exams.clear();
    this.examQuestions.clear();
    this.students.clear();
    this.classes.clear();
    this.sittings.clear();
    this.guardians.clear();
    this.guardianships.length = 0;
    this.invitations.clear();
    this.importJobs.clear();
    this.teacherAssignments.clear();
  }
}
