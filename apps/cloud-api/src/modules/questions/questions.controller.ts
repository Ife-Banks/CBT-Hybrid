import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  ForbiddenException,
} from '@nestjs/common';
import { AuthGuard } from '../auth/guards/auth.guard';
import { AbilitiesGuard } from '../auth/guards/abilities.guard';
import { CurrentAuth } from '../auth/decorators/current-auth.decorator';
import { CheckAbilities } from '../auth/decorators/check-abilities.decorator';
import type { AuthContext } from '../auth/domain/types';
import { AuditService } from '../auth/audit/audit.service';
import { QuestionsService } from './questions.service';
import {
  createSubjectSchema,
  updateSubjectSchema,
  createLevelSchema,
  updateLevelSchema,
  createQuestionSchema,
  updateQuestionSchema,
  questionSearchParamsSchema,
  createAssetSchema,
  createQuestionAssetSchema,
  createImportJobSchema,
  updateImportJobSchema,
} from './dto/questions.dto';
import type {
  CreateAssetDto,
  CreateQuestionAssetDto,
  CreateImportJobDto,
  UpdateImportJobDto,
  BulkCreateQuestionsDto,
  BulkUpdateQuestionsDto,
  BulkApproveQuestionsDto,
  BulkRetireQuestionsDto,
  BulkTagQuestionsDto,
} from './domain/types';

@Controller('questions')
@UseGuards(AuthGuard, AbilitiesGuard)
@CheckAbilities({ action: 'read', subject: 'Question' })
export class QuestionsController {
  constructor(
    private readonly questionsService: QuestionsService,
    private readonly auditService: AuditService,
  ) {}

  private schoolId(auth: AuthContext): string {
    const schoolId = auth.user.schoolId;
    if (!schoolId) {
      throw new ForbiddenException('A school account is required for this operation');
    }
    return schoolId;
  }

  private async assertSchoolRecord(record: { schoolId: string }, auth: AuthContext): Promise<void> {
    if (record.schoolId !== this.schoolId(auth)) {
      throw new ForbiddenException('This record belongs to another school');
    }
  }

  private async ownedQuestion(id: string, auth: AuthContext) {
    const record = await this.questionsService.getQuestion(id);
    await this.assertSchoolRecord(record, auth);
    return record;
  }

  // Subject endpoints
  @Post('subjects')
  @CheckAbilities({ action: 'manage', subject: 'Question' })
  async createSubject(@Body() body: unknown, @CurrentAuth() auth: AuthContext) {
    const dto = createSubjectSchema.parse(body);
    const schoolId = this.schoolId(auth);
    const result = await this.questionsService.createSubject(dto, schoolId);
    await this.auditService.record({
      action: 'subject.created',
      outcome: 'success',
      actorUserId: auth.user.id,
      schoolId,
      targetType: 'subject',
      targetId: result.id,
    });
    return result;
  }

  @Get('subjects/:id')
  async getSubject(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    const record = await this.questionsService.getSubject(id);
    await this.assertSchoolRecord(record, auth);
    return record;
  }

  @Get('subjects')
  async listSubjects(@CurrentAuth() auth: AuthContext) {
    const schoolId = this.schoolId(auth);
    return await this.questionsService.listSubjects(schoolId);
  }

  @Put('subjects/:id')
  @CheckAbilities({ action: 'manage', subject: 'Question' })
  async updateSubject(@Param('id') id: string, @Body() body: unknown, @CurrentAuth() auth: AuthContext) {
    const dto = updateSubjectSchema.parse(body);
    await this.assertSchoolRecord(await this.questionsService.getSubject(id), auth);
    const result = await this.questionsService.updateSubject(id, dto);
    await this.auditService.record({
      action: 'subject.updated',
      outcome: 'success',
      actorUserId: auth.user.id,
      schoolId: this.schoolId(auth),
      targetType: 'subject',
      targetId: id,
    });
    return result;
  }

  @Delete('subjects/:id')
  @CheckAbilities({ action: 'manage', subject: 'Question' })
  async deleteSubject(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    await this.assertSchoolRecord(await this.questionsService.getSubject(id), auth);
    await this.questionsService.deleteSubject(id);
    await this.auditService.record({
      action: 'subject.deleted',
      outcome: 'success',
      actorUserId: auth.user.id,
      schoolId: this.schoolId(auth),
      targetType: 'subject',
      targetId: id,
    });
  }

  // Level endpoints
  @Post('levels')
  @CheckAbilities({ action: 'manage', subject: 'Question' })
  async createLevel(@Body() body: unknown, @CurrentAuth() auth: AuthContext) {
    const dto = createLevelSchema.parse(body);
    const schoolId = this.schoolId(auth);
    const result = await this.questionsService.createLevel(dto, schoolId);
    await this.auditService.record({
      action: 'level.created',
      outcome: 'success',
      actorUserId: auth.user.id,
      schoolId,
      targetType: 'level',
      targetId: result.id,
    });
    return result;
  }

  @Get('levels/:id')
  async getLevel(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    const record = await this.questionsService.getLevel(id);
    await this.assertSchoolRecord(record, auth);
    return record;
  }

  @Get('levels')
  async listLevels(@CurrentAuth() auth: AuthContext) {
    const schoolId = this.schoolId(auth);
    return await this.questionsService.listLevels(schoolId);
  }

  @Put('levels/:id')
  @CheckAbilities({ action: 'manage', subject: 'Question' })
  async updateLevel(@Param('id') id: string, @Body() body: unknown, @CurrentAuth() auth: AuthContext) {
    const dto = updateLevelSchema.parse(body);
    await this.assertSchoolRecord(await this.questionsService.getLevel(id), auth);
    const result = await this.questionsService.updateLevel(id, dto);
    await this.auditService.record({
      action: 'level.updated',
      outcome: 'success',
      actorUserId: auth.user.id,
      schoolId: this.schoolId(auth),
      targetType: 'level',
      targetId: id,
    });
    return result;
  }

  @Delete('levels/:id')
  @CheckAbilities({ action: 'manage', subject: 'Question' })
  async deleteLevel(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    await this.assertSchoolRecord(await this.questionsService.getLevel(id), auth);
    await this.questionsService.deleteLevel(id);
    await this.auditService.record({
      action: 'level.deleted',
      outcome: 'success',
      actorUserId: auth.user.id,
      schoolId: this.schoolId(auth),
      targetType: 'level',
      targetId: id,
    });
  }

  // Question endpoints
  @Post()
  @CheckAbilities({ action: 'create', subject: 'Question' })
  async createQuestion(@Body() body: unknown, @CurrentAuth() auth: AuthContext) {
    const dto = createQuestionSchema.parse(body);
    const schoolId = this.schoolId(auth);
    await this.assertSchoolRecord(await this.questionsService.getSubject(dto.subjectId), auth);
    if (dto.levelId) await this.assertSchoolRecord(await this.questionsService.getLevel(dto.levelId), auth);
    const result = await this.questionsService.createQuestion(dto, schoolId, auth.user.id);
    await this.auditService.record({
      action: 'question.created',
      outcome: 'success',
      actorUserId: auth.user.id,
      schoolId,
      targetType: 'question',
      targetId: result.id,
    });
    return result;
  }

  @Get(':id')
  async getQuestion(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    return await this.ownedQuestion(id, auth);
  }

  @Get()
  async searchQuestions(@Query() query: unknown, @CurrentAuth() auth: AuthContext) {
    const params = questionSearchParamsSchema.parse(query);
    const schoolId = this.schoolId(auth);
    return await this.questionsService.searchQuestions({
      schoolId,
      filter: params.filter ?? {},
      page: params.page,
      limit: params.limit,
      sortBy: params.sortBy,
      sortOrder: params.sortOrder,
    });
  }

  @Put(':id')
  @CheckAbilities({ action: 'update', subject: 'Question' })
  async updateQuestion(@Param('id') id: string, @Body() body: unknown, @CurrentAuth() auth: AuthContext) {
    const dto = updateQuestionSchema.parse(body);
    await this.ownedQuestion(id, auth);
    const result = await this.questionsService.updateQuestion(id, dto);
    await this.auditService.record({
      action: 'question.updated',
      outcome: 'success',
      actorUserId: auth.user.id,
      schoolId: this.schoolId(auth),
      targetType: 'question',
      targetId: id,
    });
    return result;
  }

  @Delete(':id')
  @CheckAbilities({ action: 'delete', subject: 'Question' })
  async deleteQuestion(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    await this.ownedQuestion(id, auth);
    await this.questionsService.deleteQuestion(id);
    await this.auditService.record({
      action: 'question.deleted',
      outcome: 'success',
      actorUserId: auth.user.id,
      schoolId: this.schoolId(auth),
      targetType: 'question',
      targetId: id,
    });
  }

  // Approval workflow
  @Post(':id/approve')
  @CheckAbilities({ action: 'update', subject: 'Question' })
  async approveQuestion(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    await this.ownedQuestion(id, auth);
    const result = await this.questionsService.approveQuestion(id, auth.user.id);
    await this.auditService.record({
      action: 'question.approved',
      outcome: 'success',
      actorUserId: auth.user.id,
      schoolId: this.schoolId(auth),
      targetType: 'question',
      targetId: id,
    });
    return result;
  }

  @Post(':id/retire')
  @CheckAbilities({ action: 'update', subject: 'Question' })
  async retireQuestion(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    await this.ownedQuestion(id, auth);
    const result = await this.questionsService.retireQuestion(id);
    await this.auditService.record({
      action: 'question.retired',
      outcome: 'success',
      actorUserId: auth.user.id,
      schoolId: this.schoolId(auth),
      targetType: 'question',
      targetId: id,
    });
    return result;
  }

  // Version control
  @Post(':id/version')
  @CheckAbilities({ action: 'create', subject: 'Question' })
  async createQuestionVersion(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    await this.ownedQuestion(id, auth);
    const result = await this.questionsService.createQuestionVersion(id, auth.user.id);
    await this.auditService.record({
      action: 'question.versioned',
      outcome: 'success',
      actorUserId: auth.user.id,
      schoolId: this.schoolId(auth),
      targetType: 'question',
      targetId: id,
      detail: { newVersionId: result.id },
    });
    return result;
  }

  // Phase 5B: Asset Management
  @Post('assets')
  @CheckAbilities({ action: 'create', subject: 'Question' })
  async createAsset(@Body() body: unknown, @CurrentAuth() auth: AuthContext) {
    const dto = createAssetSchema.parse(body) as CreateAssetDto;
    const schoolId = this.schoolId(auth);
    const result = await this.questionsService.createAsset(dto, schoolId, auth.user.id);
    await this.auditService.record({
      action: 'asset.created',
      outcome: 'success',
      actorUserId: auth.user.id,
      schoolId,
      targetType: 'asset',
      targetId: result.id,
    });
    return result;
  }

  @Get('assets/:id')
  async getAsset(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    const record = await this.questionsService.getAsset(id);
    await this.assertSchoolRecord(record, auth);
    return record;
  }

  @Get('assets')
  async listAssets(@CurrentAuth() auth: AuthContext) {
    const schoolId = this.schoolId(auth);
    return await this.questionsService.listAssets(schoolId);
  }

  @Delete('assets/:id')
  @CheckAbilities({ action: 'delete', subject: 'Question' })
  async deleteAsset(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    await this.assertSchoolRecord(await this.questionsService.getAsset(id), auth);
    await this.questionsService.deleteAsset(id);
    await this.auditService.record({
      action: 'asset.deleted',
      outcome: 'success',
      actorUserId: auth.user.id,
      schoolId: this.schoolId(auth),
      targetType: 'asset',
      targetId: id,
    });
  }

  // Phase 5B: Question Asset Linking
  @Post('questions/:questionId/assets')
  @CheckAbilities({ action: 'update', subject: 'Question' })
  async attachAssetToQuestion(@Param('questionId') questionId: string, @Body() body: unknown, @CurrentAuth() auth: AuthContext) {
    const dto = createQuestionAssetSchema.parse(body) as CreateQuestionAssetDto;
    await this.ownedQuestion(questionId, auth);
    await this.assertSchoolRecord(await this.questionsService.getAsset(dto.assetId), auth);
    const result = await this.questionsService.attachAssetToQuestion({ ...dto, questionId });
    await this.auditService.record({
      action: 'question.asset_attached',
      outcome: 'success',
      actorUserId: auth.user.id,
      schoolId: this.schoolId(auth),
      targetType: 'question_asset',
      targetId: questionId,
      detail: { assetId: dto.assetId },
    });
    return result;
  }

  @Get('questions/:questionId/assets')
  async getQuestionAssets(@Param('questionId') questionId: string, @CurrentAuth() auth: AuthContext) {
    await this.ownedQuestion(questionId, auth);
    return await this.questionsService.getQuestionAssets(questionId);
  }

  @Delete('questions/:questionId/assets/:assetId')
  @CheckAbilities({ action: 'update', subject: 'Question' })
  async detachAssetFromQuestion(@Param('questionId') questionId: string, @Param('assetId') assetId: string, @CurrentAuth() auth: AuthContext) {
    await this.ownedQuestion(questionId, auth);
    await this.assertSchoolRecord(await this.questionsService.getAsset(assetId), auth);
    await this.questionsService.detachAssetFromQuestion(questionId, assetId);
    await this.auditService.record({
      action: 'question.asset_detached',
      outcome: 'success',
      actorUserId: auth.user.id,
      schoolId: this.schoolId(auth),
      targetType: 'question_asset',
      targetId: questionId,
      detail: { assetId },
    });
  }

  // Phase 5B: Import Job Management
  @Post('import-jobs')
  @CheckAbilities({ action: 'import', subject: 'Question' })
  async createImportJob(@Body() body: unknown, @CurrentAuth() auth: AuthContext) {
    const dto = createImportJobSchema.parse(body) as CreateImportJobDto;
    const schoolId = this.schoolId(auth);
    const result = await this.questionsService.createImportJob(dto, schoolId, auth.user.id);
    await this.auditService.record({
      action: 'import_job.created',
      outcome: 'success',
      actorUserId: auth.user.id,
      schoolId,
      targetType: 'import_job',
      targetId: result.id,
    });
    return result;
  }

  @Get('import-jobs/:id')
  async getImportJob(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    const record = await this.questionsService.getImportJob(id);
    await this.assertSchoolRecord(record, auth);
    return record;
  }

  @Get('import-jobs')
  async listImportJobs(@CurrentAuth() auth: AuthContext) {
    const schoolId = this.schoolId(auth);
    return await this.questionsService.listImportJobs(schoolId);
  }

  @Put('import-jobs/:id')
  @CheckAbilities({ action: 'update', subject: 'Question' })
  async updateImportJob(@Param('id') id: string, @Body() body: unknown, @CurrentAuth() auth: AuthContext) {
    const dto = updateImportJobSchema.parse(body) as UpdateImportJobDto;
    await this.assertSchoolRecord(await this.questionsService.getImportJob(id), auth);
    const result = await this.questionsService.updateImportJob(id, dto);
    await this.auditService.record({
      action: 'import_job.updated',
      outcome: 'success',
      actorUserId: auth.user.id,
      schoolId: this.schoolId(auth),
      targetType: 'import_job',
      targetId: id,
    });
    return result;
  }

  @Delete('import-jobs/:id')
  @CheckAbilities({ action: 'delete', subject: 'Question' })
  async deleteImportJob(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    await this.assertSchoolRecord(await this.questionsService.getImportJob(id), auth);
    await this.questionsService.deleteImportJob(id);
    await this.auditService.record({
      action: 'import_job.deleted',
      outcome: 'success',
      actorUserId: auth.user.id,
      schoolId: this.schoolId(auth),
      targetType: 'import_job',
      targetId: id,
    });
  }

  // Phase 5B: Bulk Operations
  @Post('bulk/create')
  @CheckAbilities({ action: 'create', subject: 'Question' })
  async bulkCreateQuestions(@Body() body: unknown, @CurrentAuth() auth: AuthContext) {
    const dto = body as BulkCreateQuestionsDto;
    const schoolId = this.schoolId(auth);
    for (const question of dto.questions) {
      await this.assertSchoolRecord(await this.questionsService.getSubject(question.subjectId), auth);
      if (question.levelId) await this.assertSchoolRecord(await this.questionsService.getLevel(question.levelId), auth);
    }
    const results = await this.questionsService.bulkCreateQuestions(dto, schoolId, auth.user.id);
    await this.auditService.record({
      action: 'questions.bulk_created',
      outcome: 'success',
      actorUserId: auth.user.id,
      schoolId,
      targetType: 'question',
      detail: { count: results.length },
    });
    return { count: results.length, results };
  }

  @Post('bulk/update')
  @CheckAbilities({ action: 'update', subject: 'Question' })
  async bulkUpdateQuestions(@Body() body: unknown, @CurrentAuth() auth: AuthContext) {
    const dto = body as BulkUpdateQuestionsDto;
    for (const id of dto.questionIds) await this.ownedQuestion(id, auth);
    const results = await this.questionsService.bulkUpdateQuestions(dto);
    await this.auditService.record({
      action: 'questions.bulk_updated',
      outcome: 'success',
      actorUserId: auth.user.id,
      schoolId: this.schoolId(auth),
      targetType: 'question',
      detail: { count: results.length },
    });
    return { count: results.length, results };
  }

  @Post('bulk/approve')
  @CheckAbilities({ action: 'update', subject: 'Question' })
  async bulkApproveQuestions(@Body() body: unknown, @CurrentAuth() auth: AuthContext) {
    const dto = body as BulkApproveQuestionsDto;
    for (const id of dto.questionIds) await this.ownedQuestion(id, auth);
    const results = await this.questionsService.bulkApproveQuestions(dto);
    await this.auditService.record({
      action: 'questions.bulk_approved',
      outcome: 'success',
      actorUserId: auth.user.id,
      schoolId: this.schoolId(auth),
      targetType: 'question',
      detail: { count: results.length },
    });
    return { count: results.length, results };
  }

  @Post('bulk/retire')
  @CheckAbilities({ action: 'update', subject: 'Question' })
  async bulkRetireQuestions(@Body() body: unknown, @CurrentAuth() auth: AuthContext) {
    const dto = body as BulkRetireQuestionsDto;
    for (const id of dto.questionIds) await this.ownedQuestion(id, auth);
    const results = await this.questionsService.bulkRetireQuestions(dto);
    await this.auditService.record({
      action: 'questions.bulk_retired',
      outcome: 'success',
      actorUserId: auth.user.id,
      schoolId: this.schoolId(auth),
      targetType: 'question',
      detail: { count: results.length },
    });
    return { count: results.length, results };
  }

  @Post('bulk/tags')
  @CheckAbilities({ action: 'update', subject: 'Question' })
  async bulkTagQuestions(@Body() body: unknown, @CurrentAuth() auth: AuthContext) {
    const dto = body as BulkTagQuestionsDto;
    for (const id of dto.questionIds) await this.ownedQuestion(id, auth);
    const results = await this.questionsService.bulkTagQuestions(dto);
    await this.auditService.record({
      action: 'questions.bulk_tagged',
      outcome: 'success',
      actorUserId: auth.user.id,
      schoolId: this.schoolId(auth),
      targetType: 'question',
      detail: { count: results.length, operation: dto.operation },
    });
    return { count: results.length, results };
  }
}
