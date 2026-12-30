import { Inject, Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { eq, and, desc, asc, sql, inArray } from 'drizzle-orm';
import type { DrizzleDB } from '../../../shared/database/drizzle.service';
import { DrizzleService } from '../../../shared/database/drizzle.service';
import { questions, questionOptions } from '@cbt/shared-types';
import type { QuestionDomainRecord, CreateQuestionDto, UpdateQuestionDto, QuestionSearchParams } from '../domain/types';
import { mapQuestionFromDb, mapQuestionOptionFromDb } from '../domain/mappers';
import type { QuestionRepository } from './question.repository';

@Injectable()
export class DrizzleQuestionRepository implements QuestionRepository {
  constructor(@Inject(DrizzleService) private readonly drizzle: DrizzleService) {}

  private get db(): DrizzleDB {
    return this.drizzle.getDb();
  }

  async findById(id: string): Promise<QuestionDomainRecord | null> {
    const row = await this.db.query.questions.findFirst({
      where: eq(questions.id, id),
    });
    if (!row) return null;
    const options = await this.db.query.questionOptions.findMany({
      where: eq(questionOptions.questionId, id),
      orderBy: [asc(questionOptions.sortOrder)],
    });
    return { ...mapQuestionFromDb(row), options: options.map(mapQuestionOptionFromDb) };
  }

  async findBySchoolId(schoolId: string): Promise<QuestionDomainRecord[]> {
    const rows = await this.db.query.questions.findMany({
      where: eq(questions.schoolId, schoolId),
      orderBy: [desc(questions.createdAt)],
    });
    if (!rows.length) return [];
    const options = await this.db.query.questionOptions.findMany({
      where: inArray(questionOptions.questionId, rows.map((row) => row.id)),
      orderBy: [asc(questionOptions.sortOrder)],
    });
    const optionsByQuestion = new Map<string, typeof options>();
    for (const option of options) optionsByQuestion.set(option.questionId, [...(optionsByQuestion.get(option.questionId) ?? []), option]);
    return rows.map((row) => ({ ...mapQuestionFromDb(row), options: (optionsByQuestion.get(row.id) ?? []).map(mapQuestionOptionFromDb) }));
  }

  async search(params: QuestionSearchParams): Promise<{ questions: QuestionDomainRecord[]; total: number }> {
    const { schoolId, filter, page = 1, limit = 20, sortBy = 'createdAt', sortOrder = 'desc' } = params;
    const offset = (page - 1) * limit;

    // Build where conditions
    const conditions = [eq(questions.schoolId, schoolId)];

    if (filter.subjectId) {
      conditions.push(eq(questions.subjectId, filter.subjectId));
    }
    if (filter.levelId) {
      conditions.push(eq(questions.levelId, filter.levelId));
    }
    if (filter.type) {
      conditions.push(Array.isArray(filter.type)
        ? inArray(questions.type, filter.type as typeof questions.$inferSelect.type[])
        : eq(questions.type, filter.type as typeof questions.$inferSelect.type));
    }
    if (filter.difficulty) {
      conditions.push(Array.isArray(filter.difficulty)
        ? inArray(questions.difficulty, filter.difficulty as NonNullable<typeof questions.$inferSelect.difficulty>[])
        : eq(questions.difficulty, filter.difficulty as NonNullable<typeof questions.$inferSelect.difficulty>));
    }
    if (filter.topic) conditions.push(eq(questions.topic, filter.topic));
    if (filter.status) {
      conditions.push(eq(questions.status, filter.status as any));
    }
    if (filter.createdBy) {
      conditions.push(eq(questions.createdBy, filter.createdBy));
    }
    if (filter.tags && filter.tags.length > 0) {
      conditions.push(sql`${questions.tags} @> ${filter.tags}`);
    }

    // Full-text search
    if (filter.search) {
      conditions.push(sql`to_tsvector('english', ${questions.stem}) @@ plainto_tsquery(${filter.search})`);
    }

    // Build order by
    const orderByColumn = sortBy === 'createdAt' ? questions.createdAt :
                         sortBy === 'updatedAt' ? questions.updatedAt :
                         sortBy === 'marks' ? questions.marks :
                         questions.usageCount;
    const order = sortOrder === 'asc' ? asc(orderByColumn) : desc(orderByColumn);

    // Get total count
    const result = await this.db
      .select({ count: sql<number>`count(*)` })
      .from(questions)
      .where(and(...conditions));
    const count = result[0]?.count ?? 0;

    // Get paginated results
    const rows = await this.db.query.questions.findMany({
      where: and(...conditions),
      orderBy: [order],
      limit,
      offset,
    });

    const options = rows.length ? await this.db.query.questionOptions.findMany({
      where: inArray(questionOptions.questionId, rows.map((row) => row.id)),
      orderBy: [asc(questionOptions.sortOrder)],
    }) : [];
    const optionsByQuestion = new Map<string, typeof options>();
    for (const option of options) optionsByQuestion.set(option.questionId, [...(optionsByQuestion.get(option.questionId) ?? []), option]);

    return {
      questions: rows.map((row) => ({ ...mapQuestionFromDb(row), options: (optionsByQuestion.get(row.id) ?? []).map(mapQuestionOptionFromDb) })),
      total: count,
    };
  }

  async create(dto: CreateQuestionDto, schoolId: string, createdBy: string): Promise<QuestionDomainRecord> {
    const row = await this.db.transaction(async (tx) => {
      const rows = await tx.insert(questions).values({
        schoolId,
        subjectId: dto.subjectId,
        levelId: dto.levelId ?? null,
        type: dto.type,
        stem: dto.stem,
        explanation: dto.explanation ?? null,
        marks: String(dto.marks),
        difficulty: dto.difficulty ?? null,
        topic: dto.topic ?? null,
        tags: dto.tags ?? [],
        fillAnswers: dto.fillAnswers ? (dto.fillAnswers as any) : null,
        matchingPairs: dto.matchingPairs ? (dto.matchingPairs as any) : null,
        correctOrder: dto.correctOrder ? (dto.correctOrder as any) : null,
        status: 'draft',
        version: 1,
        usageCount: 0,
        createdBy,
      }).returning();

      const created = rows[0];
      if (!created) throw new Error('Failed to create question');
      if (dto.options?.length) await tx.insert(questionOptions).values(dto.options.map((option) => ({ questionId: created.id, ...option })));
      return created;
    });

    return (await this.findById(row.id))!;
  }

  async update(id: string, dto: UpdateQuestionDto): Promise<QuestionDomainRecord> {
    const existing = await this.findById(id);
    if (!existing) {
      throw new NotFoundException(`Question with ID ${id} not found`);
    }

    // Approved questions cannot be modified
    if (existing.status === 'approved') {
      throw new ConflictException('Cannot modify approved questions. Create a new version instead.');
    }

    const rows = await this.db
      .update(questions)
      .set({
        subjectId: dto.subjectId,
        levelId: dto.levelId ?? null,
        stem: dto.stem,
        explanation: dto.explanation ?? null,
        marks: dto.marks !== undefined ? String(dto.marks) : undefined,
        difficulty: dto.difficulty ?? null,
        topic: dto.topic ?? null,
        tags: dto.tags ?? [],
        fillAnswers: dto.fillAnswers ? (dto.fillAnswers as any) : null,
        matchingPairs: dto.matchingPairs ? (dto.matchingPairs as any) : null,
        correctOrder: dto.correctOrder ? (dto.correctOrder as any) : null,
        status: dto.status,
        updatedAt: new Date(),
      })
      .where(eq(questions.id, id))
      .returning();

    if (!rows[0]) {
      throw new NotFoundException(`Question with ID ${id} not found after update`);
    }

    if (dto.options) {
      await this.db.transaction(async (tx) => {
        await tx.delete(questionOptions).where(eq(questionOptions.questionId, id));
        if (dto.options!.length) await tx.insert(questionOptions).values(dto.options!.map((option) => ({ questionId: id, ...option })));
      });
    }

    return (await this.findById(id))!;
  }

  async delete(id: string): Promise<void> {
    const existing = await this.findById(id);
    if (!existing) {
      throw new NotFoundException(`Question with ID ${id} not found`);
    }

    // Approved questions cannot be deleted, only retired
    if (existing.status === 'approved') {
      throw new ConflictException('Cannot delete approved questions. Retire them instead.');
    }

    await this.db.delete(questions).where(eq(questions.id, id));
  }

  async approve(id: string, approvedBy: string): Promise<QuestionDomainRecord> {
    const existing = await this.findById(id);
    if (!existing) {
      throw new NotFoundException(`Question with ID ${id} not found`);
    }

    if (existing.status !== 'draft') {
      throw new ConflictException('Only draft questions can be approved');
    }

    const rows = await this.db
      .update(questions)
      .set({
        status: 'approved',
        approvedBy,
        approvedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(questions.id, id))
      .returning();

    if (!rows[0]) {
      throw new NotFoundException(`Question with ID ${id} not found after update`);
    }

    return mapQuestionFromDb(rows[0]);
  }

  async retire(id: string): Promise<QuestionDomainRecord> {
    const existing = await this.findById(id);
    if (!existing) {
      throw new NotFoundException(`Question with ID ${id} not found`);
    }

    const rows = await this.db
      .update(questions)
      .set({
        status: 'retired',
        updatedAt: new Date(),
      })
      .where(eq(questions.id, id))
      .returning();

    if (!rows[0]) {
      throw new NotFoundException(`Question with ID ${id} not found after update`);
    }

    return mapQuestionFromDb(rows[0]);
  }

  async incrementUsage(id: string): Promise<void> {
    await this.db
      .update(questions)
      .set({
        usageCount: sql`${questions.usageCount} + 1`,
      })
      .where(eq(questions.id, id));
  }
}
