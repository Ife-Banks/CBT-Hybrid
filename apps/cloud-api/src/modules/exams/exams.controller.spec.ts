import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuthGuard } from '../auth/guards/auth.guard';
import { AbilitiesGuard } from '../auth/guards/abilities.guard';
import { ExamsController } from './exams.controller';
import { ExamsService } from './exams.service';
import { ExamBuilderService } from './exam-builder.service';
import { ExamSchedulerService } from './exam-scheduler.service';
import { ExamPackService } from './exam-pack.service';

const auth = {
  user: {
    id: 'user-school-b',
    schoolId: 'school-b',
    role: 'school_admin',
  },
  session: { id: 'session-school-b' },
} as const;

describe('ExamsController authenticated school context (e2e)', () => {
  let app: INestApplication;
  const exams = {
    createClass: vi.fn().mockResolvedValue({ id: 'class-1', schoolId: 'school-b' }),
    listClasses: vi.fn().mockResolvedValue([]),
    getClass: vi.fn().mockResolvedValue({ id: 'class-1', schoolId: 'school-b' }),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ExamsController],
      providers: [
        { provide: ExamsService, useValue: exams },
        { provide: ExamBuilderService, useValue: {} },
        { provide: ExamSchedulerService, useValue: {} },
        { provide: ExamPackService, useValue: {} },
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

  it('creates a class using the authenticated user and school', async () => {
    await request(app.getHttpServer())
      .post('/exams/classes')
      .send({ name: 'Year 7', section: 'secondary' })
      .expect(201);

    expect(exams.createClass).toHaveBeenCalledWith(
      { name: 'Year 7', section: 'secondary' },
      'school-b',
      'user-school-b',
    );
  });

  it('lists only the authenticated school classes', async () => {
    await request(app.getHttpServer()).get('/exams/classes').expect(200);

    expect(exams.listClasses).toHaveBeenCalledWith('school-b');
  });

  it('scopes a class lookup to the authenticated school', async () => {
    await request(app.getHttpServer()).get('/exams/classes/class-1').expect(200);

    expect(exams.getClass).toHaveBeenCalledWith('class-1', 'school-b');
  });
});
