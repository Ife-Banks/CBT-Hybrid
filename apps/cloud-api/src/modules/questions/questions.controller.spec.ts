import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuthGuard } from '../auth/guards/auth.guard';
import { AbilitiesGuard } from '../auth/guards/abilities.guard';
import { AuditService } from '../auth/audit/audit.service';
import { QuestionsController } from './questions.controller';
import { QuestionsService } from './questions.service';

const auth = {
  user: { id: 'user-school-b', schoolId: 'school-b', role: 'school_admin' },
  session: { id: 'session-school-b' },
} as const;

describe('QuestionsController authenticated school context (e2e)', () => {
  let app: INestApplication;
  const questions = {
    createSubject: vi.fn().mockResolvedValue({ id: 'subject-1', schoolId: 'school-b' }),
    listSubjects: vi.fn().mockResolvedValue([]),
    searchQuestions: vi.fn().mockResolvedValue({ questions: [], total: 0 }),
    getQuestion: vi.fn(),
  };
  const audit = { record: vi.fn().mockResolvedValue(undefined) };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [QuestionsController],
      providers: [
        { provide: QuestionsService, useValue: questions },
        { provide: AuditService, useValue: audit },
      ],
    })
      .overrideGuard(AuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(AbilitiesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleRef.createNestApplication();
    app.use((req: { auth?: typeof auth }, _res: unknown, next: () => void) => {
      req.auth = auth;
      next();
    });
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('creates a subject for the authenticated school and records the authenticated user', async () => {
    await request(app.getHttpServer())
      .post('/questions/subjects')
      .send({ name: 'Mathematics', code: 'MATH', section: 'secondary' })
      .expect(201);

    expect(questions.createSubject).toHaveBeenCalledWith(
      { name: 'Mathematics', code: 'MATH', section: 'secondary' },
      'school-b',
    );
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({
      actorUserId: 'user-school-b',
      schoolId: 'school-b',
    }));
  });

  it('lists subjects for only the authenticated school', async () => {
    await request(app.getHttpServer()).get('/questions/subjects').expect(200);

    expect(questions.listSubjects).toHaveBeenCalledWith('school-b');
  });

  it('searches questions inside the authenticated school', async () => {
    await request(app.getHttpServer()).get('/questions').expect(200);

    expect(questions.searchQuestions).toHaveBeenCalledWith(expect.objectContaining({ schoolId: 'school-b' }));
  });

  it('does not expose a question that belongs to another school', async () => {
    questions.getQuestion.mockResolvedValueOnce({ id: 'question-1', schoolId: 'school-a' });

    await request(app.getHttpServer()).get('/questions/question-1').expect(403);
  });
});
