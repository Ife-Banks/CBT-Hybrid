import { randomInt } from 'node:crypto';
import { ConflictException, Inject, Injectable, NotFoundException, Optional } from '@nestjs/common';
import type { ExamRepository } from './repositories';
import { DrizzleExamRepository } from './repositories';
import type { ExamDomainRecord, QuestionSelection } from './domain/types';
import { AuditService } from '../auth/audit/audit.service';
import { DrizzleQuestionRepository } from '../questions/repositories/drizzle-question.repository';
import type { QuestionRepository } from '../questions/repositories/question.repository';

@Injectable()
export class ExamBuilderService {
  constructor(
    @Optional() @Inject(DrizzleExamRepository) private readonly examRepo?: ExamRepository,
    @Optional() private readonly auditService?: AuditService,
    @Optional() @Inject(DrizzleQuestionRepository) private readonly questionRepo?: QuestionRepository,
  ) {}

  /**
   * Add questions to an exam using a selection method
   */
  async addQuestionsToExam(
    examId: string,
    selection: QuestionSelection,
    schoolId: string,
    actorUserId: string,
  ): Promise<void> {
    const exam = await this.examRepo!.findById(examId);
    if (!exam) {
      throw new NotFoundException('Exam not found');
    }
    if (exam.schoolId !== schoolId) {
      throw new ConflictException('Exam does not belong to this school');
    }
    if (exam.status === 'published' || exam.status === 'archived') {
      throw new ConflictException('Cannot modify questions in a published or archived exam');
    }

    const existingQuestions = await this.examRepo!.getQuestions(examId);
    if (!this.questionRepo) throw new Error('Question repository is unavailable');
    const existingIds = new Set(existingQuestions.map((item) => item.questionId));
    let selectedIds: string[];

    if (selection.method === 'individual' || selection.method === 'import') {
      const requested = [...new Set(selection.questionIds ?? [])];
      if (!requested.length) throw new ConflictException(`${selection.method} selection requires questionIds`);
      const records = await Promise.all(requested.map((id) => this.questionRepo!.findById(id)));
      const missing = requested.filter((_, index) => !records[index]);
      if (missing.length) throw new NotFoundException(`Question not found: ${missing[0]}`);
      const questions = records.filter((question): question is NonNullable<typeof question> => question !== null);
      if (questions.some((question) => question.schoolId !== schoolId)) {
        throw new ConflictException('All selected questions must belong to this school');
      }
      if (questions.some((question) => question.subjectId !== exam.subjectId)) {
        throw new ConflictException('All selected questions must match the exam subject');
      }
      if (questions.some((question) => question.status !== 'approved')) {
        throw new ConflictException('Only approved questions can be added to an exam');
      }
      if (selection.method === 'import' && questions.some((question) => !question.importRowId)) {
        throw new ConflictException('Import selection only accepts questions created from an import');
      }
      selectedIds = questions.map((question) => question.id);
    } else {
      if (!selection.filter) throw new ConflictException(`${selection.method} selection requires a filter`);
      const filter = { ...selection.filter, subjectId: selection.filter.subjectId ?? exam.subjectId };
      if (filter.subjectId !== exam.subjectId) {
        throw new ConflictException('Question selection must match the exam subject');
      }
      const candidates = await this.findApprovedCandidates(schoolId, filter);
      const available = candidates.filter((question) => !existingIds.has(question.id));
      if (selection.method === 'filter') {
        selectedIds = available.map((question) => question.id);
      } else {
        const count = filter.count ?? 0;
        if (!count) throw new ConflictException('Random selection requires a positive count');
        if (available.length < count) {
          throw new ConflictException(`Random selection requested ${count} questions but only ${available.length} match`);
        }
        selectedIds = sampleWithoutReplacement(available.map((question) => question.id), count);
      }
    }

    selectedIds = selectedIds.filter((id) => !existingIds.has(id));
    if (!selectedIds.length) throw new ConflictException('The selection contains no new questions for this exam');
    const maxPosition = existingQuestions.reduce((max, question) => Math.max(max, question.position), 0);
    for (let i = 0; i < selectedIds.length; i++) {
      await this.examRepo!.addQuestion(examId, selectedIds[i]!, maxPosition + i + 1);
    }

    await this.auditService!.record({
      action: 'exam.questions_added',
      outcome: 'success',
      schoolId,
      actorUserId,
      targetId: examId,
      targetType: 'exam',
      detail: { method: selection.method, count: selectedIds.length },
    });
  }

  private async findApprovedCandidates(
    schoolId: string,
    filter: NonNullable<QuestionSelection['filter']>,
  ) {
    const all = [];
    const pageSize = 250;
    let page = 1;
    let total = 0;
    do {
      const result = await this.questionRepo!.search({
        schoolId,
        filter: {
          subjectId: filter.subjectId,
          levelId: filter.levelId,
          type: filter.type,
          difficulty: filter.difficulty,
          topic: filter.topic,
          tags: filter.tags,
          status: 'approved',
        },
        page,
        limit: pageSize,
        sortBy: 'createdAt',
        sortOrder: 'asc',
      });
      all.push(...result.questions);
      total = result.total;
      page++;
    } while (all.length < total);
    return all;
  }

  /**
   * Reorder questions in an exam
   */
  async reorderQuestions(
    examId: string,
    questionPositions: Array<{ questionId: string; position: number }>,
    schoolId: string,
    actorUserId: string,
  ): Promise<void> {
    const exam = await this.examRepo!.findById(examId);
    if (!exam) {
      throw new NotFoundException('Exam not found');
    }
    if (exam.schoolId !== schoolId) {
      throw new ConflictException('Exam does not belong to this school');
    }
    if (exam.status === 'published' || exam.status === 'archived') {
      throw new ConflictException('Cannot modify questions in a published or archived exam');
    }

    // Remove all existing questions and re-add them in new order
    const existingQuestions = await this.examRepo!.getQuestions(examId);
    for (const existing of existingQuestions) {
      await this.examRepo!.removeQuestion(examId, existing.questionId);
    }

    for (const item of questionPositions) {
      await this.examRepo!.addQuestion(examId, item.questionId, item.position);
    }

    await this.auditService!.record({
      action: 'exam.questions_reordered',
      outcome: 'success',
      schoolId,
      actorUserId,
      targetId: examId,
      targetType: 'exam',
      detail: { count: questionPositions.length },
    });
  }

  /**
   * Remove all questions from an exam
   */
  async clearQuestions(examId: string, schoolId: string, actorUserId: string): Promise<void> {
    const exam = await this.examRepo!.findById(examId);
    if (!exam) {
      throw new NotFoundException('Exam not found');
    }
    if (exam.schoolId !== schoolId) {
      throw new ConflictException('Exam does not belong to this school');
    }
    if (exam.status === 'published' || exam.status === 'archived') {
      throw new ConflictException('Cannot modify questions in a published or archived exam');
    }

    const existingQuestions = await this.examRepo!.getQuestions(examId);
    for (const existing of existingQuestions) {
      await this.examRepo!.removeQuestion(examId, existing.questionId);
    }

    await this.auditService!.record({
      action: 'exam.questions_cleared',
      outcome: 'success',
      schoolId,
      actorUserId,
      targetId: examId,
      targetType: 'exam',
      detail: { count: existingQuestions.length },
    });
  }

  /**
   * Duplicate an exam (creates a new exam with the same questions)
   */
  async duplicateExam(examId: string, schoolId: string, actorUserId: string): Promise<ExamDomainRecord> {
    const exam = await this.examRepo!.findById(examId);
    if (!exam) {
      throw new NotFoundException('Exam not found');
    }
    if (exam.schoolId !== schoolId) {
      throw new ConflictException('Exam does not belong to this school');
    }

    // Create new exam with same settings
    const newExam = await this.examRepo!.create(
      {
        title: `${exam.title} (Copy)`,
        subjectId: exam.subjectId,
        kind: exam.kind,
        durationMin: exam.durationMin,
        shuffleQuestions: exam.shuffleQuestions,
        shuffleOptions: exam.shuffleOptions,
        negativeMarking: exam.negativeMarking,
        showScoreToStudent: exam.showScoreToStudent,
        passMarkPct: exam.passMarkPct,
        instructions: exam.instructions,
      },
      schoolId,
      actorUserId,
    );

    // Copy questions
    const existingQuestions = await this.examRepo!.getQuestions(examId);
    for (const existing of existingQuestions) {
      await this.examRepo!.addQuestion(newExam.id, existing.questionId, existing.position, existing.marksOverride);
    }

    await this.auditService!.record({
      action: 'exam.duplicated',
      outcome: 'success',
      schoolId,
      actorUserId,
      targetId: newExam.id,
      targetType: 'exam',
      detail: { originalExamId: examId, questionCount: existingQuestions.length },
    });

    return newExam;
  }
}

function sampleWithoutReplacement(values: string[], count: number): string[] {
  const pool = [...values];
  for (let index = pool.length - 1; index > 0; index--) {
    const other = randomInt(index + 1);
    [pool[index], pool[other]] = [pool[other]!, pool[index]!];
  }
  return pool.slice(0, count);
}
