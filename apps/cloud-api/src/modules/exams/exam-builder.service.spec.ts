import { describe, it, expect, beforeEach, vi } from 'vitest';
import { NotFoundException, ConflictException } from '@nestjs/common';
import { ExamBuilderService } from './exam-builder.service';
import type { ExamRepository } from './repositories';
import type { ExamDomainRecord, QuestionSelection } from './domain/types';
import type { QuestionRepository } from '../questions/repositories/question.repository';
import type { QuestionDomainRecord } from '../questions/domain/types';

describe('ExamBuilderService', () => {
  let service: ExamBuilderService;
  let examRepo: ExamRepository;
  let auditService: any;
  let questionRepo: QuestionRepository;

  beforeEach(() => {
    examRepo = {
      create: vi.fn(),
      findById: vi.fn(),
      findBySchoolId: vi.fn(),
      findBySubjectId: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      addQuestion: vi.fn(),
      removeQuestion: vi.fn(),
      getQuestions: vi.fn(),
    } as unknown as ExamRepository;

    auditService = {
      record: vi.fn(),
      list: vi.fn(),
    };

    questionRepo = {
      findById: vi.fn(),
      findBySchoolId: vi.fn(),
      search: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      approve: vi.fn(),
      retire: vi.fn(),
      incrementUsage: vi.fn(),
    } as unknown as QuestionRepository;

    service = new ExamBuilderService(examRepo, auditService, questionRepo);
  });

  describe('addQuestionsToExam', () => {
    it('should add questions to an exam using individual selection', async () => {
      const mockExam: ExamDomainRecord = {
        id: 'exam-1',
        schoolId: 'school-1',
        title: 'Math Test',
        subjectId: 'subject-1',
        kind: 'exam',
        durationMin: 60,
        shuffleQuestions: true,
        shuffleOptions: true,
        negativeMarking: false,
        showScoreToStudent: false,
        status: 'draft',
        createdBy: 'user-1',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      vi.mocked(examRepo.findById).mockResolvedValue(mockExam);
      vi.mocked(examRepo.getQuestions).mockResolvedValue([
        { questionId: 'existing-1', position: 1 },
      ]);
      vi.mocked(examRepo.addQuestion).mockResolvedValue(undefined);
      vi.mocked(questionRepo.findById).mockImplementation(async (id) => selectedQuestion(id));

      const selection: QuestionSelection = {
        method: 'individual',
        questionIds: ['question-1', 'question-2'],
      };

      await service.addQuestionsToExam('exam-1', selection, 'school-1', 'user-1');

      expect(examRepo.addQuestion).toHaveBeenCalledTimes(2);
      expect(vi.mocked(examRepo.addQuestion).mock.calls[0]).toEqual(['exam-1', 'question-1', 2]);
      expect(vi.mocked(examRepo.addQuestion).mock.calls[1]).toEqual(['exam-1', 'question-2', 3]);
      expect(auditService.record).toHaveBeenCalled();
    });

    it('adds all approved questions matching a filter and defaults to the exam subject', async () => {
      vi.mocked(examRepo.findById).mockResolvedValue(draftExam());
      vi.mocked(examRepo.getQuestions).mockResolvedValue([]);
      vi.mocked(questionRepo.search).mockResolvedValue({
        questions: [selectedQuestion('q1'), selectedQuestion('q2')], total: 2,
      });
      vi.mocked(examRepo.addQuestion).mockResolvedValue(undefined);

      await service.addQuestionsToExam('exam-1', { method: 'filter', filter: { difficulty: ['easy'] } }, 'school-1', 'user-1');

      expect(questionRepo.search).toHaveBeenCalledWith(expect.objectContaining({
        schoolId: 'school-1', filter: expect.objectContaining({ subjectId: 'subject-1', difficulty: ['easy'], status: 'approved' }),
      }));
      expect(examRepo.addQuestion).toHaveBeenNthCalledWith(1, 'exam-1', 'q1', 1);
      expect(examRepo.addQuestion).toHaveBeenNthCalledWith(2, 'exam-1', 'q2', 2);
    });

    it('randomly selects the requested number without duplicates', async () => {
      vi.mocked(examRepo.findById).mockResolvedValue(draftExam());
      vi.mocked(examRepo.getQuestions).mockResolvedValue([]);
      vi.mocked(questionRepo.search).mockResolvedValue({
        questions: ['q1', 'q2', 'q3', 'q4'].map(selectedQuestion), total: 4,
      });
      vi.mocked(examRepo.addQuestion).mockResolvedValue(undefined);

      await service.addQuestionsToExam('exam-1', { method: 'random', filter: { count: 2 } }, 'school-1', 'user-1');

      const chosen = vi.mocked(examRepo.addQuestion).mock.calls.map((call) => call[1]);
      expect(chosen).toHaveLength(2);
      expect(new Set(chosen).size).toBe(2);
      expect(chosen.every((id) => ['q1', 'q2', 'q3', 'q4'].includes(id))).toBe(true);
    });

    it('adds imported questions only when they came from an import', async () => {
      vi.mocked(examRepo.findById).mockResolvedValue(draftExam());
      vi.mocked(examRepo.getQuestions).mockResolvedValue([]);
      vi.mocked(questionRepo.findById).mockResolvedValue(selectedQuestion('imported-q', { importRowId: 'row-1' }));
      vi.mocked(examRepo.addQuestion).mockResolvedValue(undefined);

      await service.addQuestionsToExam('exam-1', { method: 'import', questionIds: ['imported-q'] }, 'school-1', 'user-1');

      expect(examRepo.addQuestion).toHaveBeenCalledWith('exam-1', 'imported-q', 1);
    });

    it('rejects cross-school and unapproved questions', async () => {
      vi.mocked(examRepo.findById).mockResolvedValue(draftExam());
      vi.mocked(examRepo.getQuestions).mockResolvedValue([]);
      vi.mocked(questionRepo.findById).mockResolvedValue(selectedQuestion('q1', { schoolId: 'other-school' }));
      await expect(service.addQuestionsToExam('exam-1', { method: 'individual', questionIds: ['q1'] }, 'school-1', 'user-1')).rejects.toThrow(ConflictException);
      vi.mocked(questionRepo.findById).mockResolvedValue(selectedQuestion('q1', { status: 'draft' }));
      await expect(service.addQuestionsToExam('exam-1', { method: 'individual', questionIds: ['q1'] }, 'school-1', 'user-1')).rejects.toThrow(ConflictException);
    });

    it('should throw ConflictException when adding to published exam', async () => {
      const mockExam: ExamDomainRecord = {
        id: 'exam-1',
        schoolId: 'school-1',
        title: 'Math Test',
        subjectId: 'subject-1',
        kind: 'exam',
        durationMin: 60,
        shuffleQuestions: true,
        shuffleOptions: true,
        negativeMarking: false,
        showScoreToStudent: false,
        status: 'published',
        createdBy: 'user-1',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      vi.mocked(examRepo.findById).mockResolvedValue(mockExam);

      const selection: QuestionSelection = {
        method: 'individual',
        questionIds: ['question-1'],
      };

      await expect(service.addQuestionsToExam('exam-1', selection, 'school-1', 'user-1')).rejects.toThrow(ConflictException);
    });
  });

  describe('reorderQuestions', () => {
    it('should reorder questions in an exam', async () => {
      const mockExam: ExamDomainRecord = {
        id: 'exam-1',
        schoolId: 'school-1',
        title: 'Math Test',
        subjectId: 'subject-1',
        kind: 'exam',
        durationMin: 60,
        shuffleQuestions: true,
        shuffleOptions: true,
        negativeMarking: false,
        showScoreToStudent: false,
        status: 'draft',
        createdBy: 'user-1',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      const existingQuestions = [
        { questionId: 'question-1', position: 1 },
        { questionId: 'question-2', position: 2 },
      ];
      vi.mocked(examRepo.findById).mockResolvedValue(mockExam);
      vi.mocked(examRepo.getQuestions).mockResolvedValue(existingQuestions);
      vi.mocked(examRepo.removeQuestion).mockResolvedValue(undefined);
      vi.mocked(examRepo.addQuestion).mockResolvedValue(undefined);

      const questionPositions = [
        { questionId: 'question-2', position: 1 },
        { questionId: 'question-1', position: 2 },
      ];

      await service.reorderQuestions('exam-1', questionPositions, 'school-1', 'user-1');

      expect(examRepo.removeQuestion).toHaveBeenCalledWith('exam-1', 'question-1');
      expect(examRepo.removeQuestion).toHaveBeenCalledWith('exam-1', 'question-2');
      expect(examRepo.addQuestion).toHaveBeenCalledWith('exam-1', 'question-2', 1);
      expect(examRepo.addQuestion).toHaveBeenCalledWith('exam-1', 'question-1', 2);
      expect(auditService.record).toHaveBeenCalled();
    });

    it('should throw ConflictException when reordering published exam', async () => {
      const mockExam: ExamDomainRecord = {
        id: 'exam-1',
        schoolId: 'school-1',
        title: 'Math Test',
        subjectId: 'subject-1',
        kind: 'exam',
        durationMin: 60,
        shuffleQuestions: true,
        shuffleOptions: true,
        negativeMarking: false,
        showScoreToStudent: false,
        status: 'published',
        createdBy: 'user-1',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      vi.mocked(examRepo.findById).mockResolvedValue(mockExam);

      const questionPositions = [
        { questionId: 'question-1', position: 1 },
      ];

      await expect(service.reorderQuestions('exam-1', questionPositions, 'school-1', 'user-1')).rejects.toThrow(ConflictException);
    });
  });

  describe('clearQuestions', () => {
    it('should clear all questions from an exam', async () => {
      const mockExam: ExamDomainRecord = {
        id: 'exam-1',
        schoolId: 'school-1',
        title: 'Math Test',
        subjectId: 'subject-1',
        kind: 'exam',
        durationMin: 60,
        shuffleQuestions: true,
        shuffleOptions: true,
        negativeMarking: false,
        showScoreToStudent: false,
        status: 'draft',
        createdBy: 'user-1',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      const existingQuestions = [
        { questionId: 'question-1', position: 1 },
        { questionId: 'question-2', position: 2 },
      ];
      vi.mocked(examRepo.findById).mockResolvedValue(mockExam);
      vi.mocked(examRepo.getQuestions).mockResolvedValue(existingQuestions);
      vi.mocked(examRepo.removeQuestion).mockResolvedValue(undefined);

      await service.clearQuestions('exam-1', 'school-1', 'user-1');

      expect(examRepo.removeQuestion).toHaveBeenCalledWith('exam-1', 'question-1');
      expect(examRepo.removeQuestion).toHaveBeenCalledWith('exam-1', 'question-2');
      expect(auditService.record).toHaveBeenCalled();
    });

    it('should throw ConflictException when clearing published exam', async () => {
      const mockExam: ExamDomainRecord = {
        id: 'exam-1',
        schoolId: 'school-1',
        title: 'Math Test',
        subjectId: 'subject-1',
        kind: 'exam',
        durationMin: 60,
        shuffleQuestions: true,
        shuffleOptions: true,
        negativeMarking: false,
        showScoreToStudent: false,
        status: 'published',
        createdBy: 'user-1',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      vi.mocked(examRepo.findById).mockResolvedValue(mockExam);

      await expect(service.clearQuestions('exam-1', 'school-1', 'user-1')).rejects.toThrow(ConflictException);
    });
  });

  describe('duplicateExam', () => {
    it('should duplicate an exam', async () => {
      const mockExam: ExamDomainRecord = {
        id: 'exam-1',
        schoolId: 'school-1',
        title: 'Math Test',
        subjectId: 'subject-1',
        kind: 'exam',
        durationMin: 60,
        shuffleQuestions: true,
        shuffleOptions: true,
        negativeMarking: false,
        showScoreToStudent: false,
        status: 'draft',
        createdBy: 'user-1',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      const mockNewExam: ExamDomainRecord = {
        id: 'exam-2',
        schoolId: 'school-1',
        title: 'Math Test (Copy)',
        subjectId: 'subject-1',
        kind: 'exam',
        durationMin: 60,
        shuffleQuestions: true,
        shuffleOptions: true,
        negativeMarking: false,
        showScoreToStudent: false,
        status: 'draft',
        createdBy: 'user-1',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      const existingQuestions = [
        { questionId: 'question-1', position: 1 },
        { questionId: 'question-2', position: 2 },
      ];
      vi.mocked(examRepo.findById).mockResolvedValue(mockExam);
      vi.mocked(examRepo.create).mockResolvedValue(mockNewExam);
      vi.mocked(examRepo.getQuestions).mockResolvedValue(existingQuestions);
      vi.mocked(examRepo.addQuestion).mockResolvedValue(undefined);

      const result = await service.duplicateExam('exam-1', 'school-1', 'user-1');

      expect(result).toEqual(mockNewExam);
      expect(examRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Math Test (Copy)' }),
        'school-1',
        'user-1',
      );
      expect(examRepo.addQuestion).toHaveBeenCalledWith('exam-2', 'question-1', 1, undefined);
      expect(examRepo.addQuestion).toHaveBeenCalledWith('exam-2', 'question-2', 2, undefined);
      expect(auditService.record).toHaveBeenCalled();
    });

    it('should throw NotFoundException when exam not found', async () => {
      vi.mocked(examRepo.findById).mockResolvedValue(null);

      await expect(service.duplicateExam('exam-1', 'school-1', 'user-1')).rejects.toThrow(NotFoundException);
    });
  });
});

function draftExam(): ExamDomainRecord {
  return {
    id: 'exam-1', schoolId: 'school-1', title: 'Math Test', subjectId: 'subject-1', kind: 'exam',
    durationMin: 60, shuffleQuestions: true, shuffleOptions: true, negativeMarking: false,
    showScoreToStudent: false, status: 'draft', createdBy: 'user-1', createdAt: new Date(), updatedAt: new Date(),
  };
}

function selectedQuestion(id: string, overrides: Partial<QuestionDomainRecord> = {}): QuestionDomainRecord {
  return {
    id, schoolId: 'school-1', subjectId: 'subject-1', type: 'single_choice', stem: id, marks: 1,
    tags: [], status: 'approved', version: 1, usageCount: 0, createdBy: 'user-1', createdAt: new Date(),
    updatedAt: new Date(), ...overrides,
  };
}
