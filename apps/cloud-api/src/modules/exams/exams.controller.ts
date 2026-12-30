import { Controller, Get, Post, Put, Delete, Body, Param, UseGuards, ForbiddenException } from '@nestjs/common';
import { AuthGuard } from '../auth/guards/auth.guard';
import { AbilitiesGuard } from '../auth/guards/abilities.guard';
import { CurrentAuth } from '../auth/decorators/current-auth.decorator';
import { CheckAbilities } from '../auth/decorators/check-abilities.decorator';
import type { AuthContext } from '../auth/domain/types';
import { ExamsService } from './exams.service';
import { ExamBuilderService } from './exam-builder.service';
import { ExamSchedulerService } from './exam-scheduler.service';
import { ExamPackService } from './exam-pack.service';
import { createClassSchema, createExamSchema, updateExamSchema, createSittingSchema, updateSittingSchema, questionSelectionSchema } from './dto/exams.dto';

@Controller('exams')
@UseGuards(AuthGuard, AbilitiesGuard)
@CheckAbilities({ action: 'read', subject: 'Exam' })
export class ExamsController {
  constructor(
    private readonly examsService: ExamsService,
    private readonly examBuilderService: ExamBuilderService,
    private readonly examSchedulerService: ExamSchedulerService,
    private readonly examPackService: ExamPackService,
  ) {}

  // Class endpoints
  @Post('classes')
  @CheckAbilities({ action: 'manage', subject: 'Exam' })
  async createClass(@Body() body: unknown, @CurrentAuth() auth: AuthContext) {
    const dto = createClassSchema.parse(body);
    return this.examsService.createClass(dto, schoolIdFrom(auth), auth.user.id);
  }

  @Get('classes/:id')
  async getClass(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    return this.examsService.getClass(id, schoolIdFrom(auth));
  }

  @Get('classes')
  async listClasses(@CurrentAuth() auth: AuthContext) {
    return this.examsService.listClasses(schoolIdFrom(auth));
  }

  @Put('classes/:id')
  @CheckAbilities({ action: 'manage', subject: 'Exam' })
  async updateClass(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentAuth() auth: AuthContext,
  ) {
    const dto = createClassSchema.partial().parse(body);
    return this.examsService.updateClass(id, dto, schoolIdFrom(auth), auth.user.id);
  }

  @Delete('classes/:id')
  @CheckAbilities({ action: 'manage', subject: 'Exam' })
  async deleteClass(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    return this.examsService.deleteClass(id, schoolIdFrom(auth), auth.user.id);
  }

  // Exam endpoints
  @Post()
  @CheckAbilities({ action: 'create', subject: 'Exam' })
  async createExam(@Body() body: unknown, @CurrentAuth() auth: AuthContext) {
    const dto = createExamSchema.parse(body);
    return this.examsService.createExam(dto, schoolIdFrom(auth), auth.user.id);
  }

  @Get(':id')
  async getExam(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    return this.examsService.getExam(id, schoolIdFrom(auth));
  }

  @Get()
  async listExams(@CurrentAuth() auth: AuthContext) {
    return this.examsService.listExams(schoolIdFrom(auth));
  }

  @Get('subject/:subjectId')
  async listExamsBySubject(@Param('subjectId') subjectId: string, @CurrentAuth() auth: AuthContext) {
    return this.examsService.listExamsBySubject(subjectId, schoolIdFrom(auth));
  }

  @Put(':id')
  @CheckAbilities({ action: 'update', subject: 'Exam' })
  async updateExam(@Param('id') id: string, @Body() body: unknown, @CurrentAuth() auth: AuthContext) {
    const dto = updateExamSchema.parse(body);
    return this.examsService.updateExam(id, dto, schoolIdFrom(auth), auth.user.id);
  }

  @Delete(':id')
  @CheckAbilities({ action: 'delete', subject: 'Exam' })
  async deleteExam(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    return this.examsService.deleteExam(id, schoolIdFrom(auth), auth.user.id);
  }

  // Exam question endpoints
  @Post(':id/questions')
  @CheckAbilities({ action: 'update', subject: 'Exam' })
  async addQuestionToExam(
    @Param('id') id: string,
    @Body() body: { questionId: string; position: number; marksOverride?: number },
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.examsService.addQuestionToExam(
      id,
      body.questionId,
      body.position,
      body.marksOverride,
      schoolIdFrom(auth),
      auth.user.id,
    );
  }

  @Delete(':id/questions/:questionId')
  @CheckAbilities({ action: 'update', subject: 'Exam' })
  async removeQuestionFromExam(
    @Param('id') id: string,
    @Param('questionId') questionId: string,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.examsService.removeQuestionFromExam(id, questionId, schoolIdFrom(auth), auth.user.id);
  }

  @Get(':id/questions')
  async getExamQuestions(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    return this.examsService.getExamQuestions(id, schoolIdFrom(auth));
  }

  // Exam builder endpoints
  @Post(':id/questions/bulk')
  @CheckAbilities({ action: 'update', subject: 'Exam' })
  async addQuestionsToExam(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentAuth() auth: AuthContext,
  ) {
    const selection = questionSelectionSchema.parse(body);
    return this.examBuilderService.addQuestionsToExam(id, selection, schoolIdFrom(auth), auth.user.id);
  }

  @Put(':id/questions/reorder')
  @CheckAbilities({ action: 'update', subject: 'Exam' })
  async reorderQuestions(
    @Param('id') id: string,
    @Body() body: { questionPositions: Array<{ questionId: string; position: number }> },
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.examBuilderService.reorderQuestions(
      id,
      body.questionPositions,
      schoolIdFrom(auth),
      auth.user.id,
    );
  }

  @Delete(':id/questions')
  @CheckAbilities({ action: 'update', subject: 'Exam' })
  async clearQuestions(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    return this.examBuilderService.clearQuestions(id, schoolIdFrom(auth), auth.user.id);
  }

  @Post(':id/duplicate')
  @CheckAbilities({ action: 'create', subject: 'Exam' })
  async duplicateExam(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    return this.examBuilderService.duplicateExam(id, schoolIdFrom(auth), auth.user.id);
  }

  // Pack endpoints (Phase 6B)
  @Post(':id/publish')
  @CheckAbilities({ action: 'publish', subject: 'Exam' })
  async publishExam(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    return this.examPackService.generatePack(id, schoolIdFrom(auth), auth.user.id);
  }

  @Get(':id/packs')
  async listPacks(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    return this.examPackService.listPacks(id, schoolIdFrom(auth));
  }

  // Sitting endpoints
  @Post('sittings')
  @CheckAbilities({ action: 'create', subject: 'Sitting' })
  async createSitting(@Body() body: unknown, @CurrentAuth() auth: AuthContext) {
    const dto = createSittingSchema.parse(body);
    return this.examsService.createSitting(dto, schoolIdFrom(auth), auth.user.id);
  }

  @Get('sittings/:id')
  async getSitting(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    return this.examsService.getSitting(id, schoolIdFrom(auth));
  }

  @Get('sittings')
  async listSittings(@CurrentAuth() auth: AuthContext) {
    return this.examsService.listSittings(schoolIdFrom(auth));
  }

  @Get(':id/sittings')
  async listSittingsByExam(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    return this.examsService.listSittingsByExam(id, schoolIdFrom(auth));
  }

  @Get('classes/:classId/sittings')
  async listSittingsByClass(@Param('classId') classId: string, @CurrentAuth() auth: AuthContext) {
    return this.examsService.listSittingsByClass(classId, schoolIdFrom(auth));
  }

  @Put('sittings/:id')
  @CheckAbilities({ action: 'update', subject: 'Sitting' })
  async updateSitting(@Param('id') id: string, @Body() body: unknown, @CurrentAuth() auth: AuthContext) {
    const dto = updateSittingSchema.parse(body);
    return this.examsService.updateSitting(id, dto, schoolIdFrom(auth), auth.user.id);
  }

  @Delete('sittings/:id')
  @CheckAbilities({ action: 'delete', subject: 'Sitting' })
  async deleteSitting(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    return this.examsService.deleteSitting(id, schoolIdFrom(auth), auth.user.id);
  }

  // Scheduler endpoints
  @Post('sittings/:id/open')
  @CheckAbilities({ action: 'execute', subject: 'Sitting' })
  async openSitting(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    return this.examSchedulerService.openSitting(id, schoolIdFrom(auth), auth.user.id);
  }

  @Post('sittings/:id/close')
  @CheckAbilities({ action: 'execute', subject: 'Sitting' })
  async closeSitting(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    return this.examSchedulerService.closeSitting(id, schoolIdFrom(auth), auth.user.id);
  }

  @Post('sittings/:id/cancel')
  @CheckAbilities({ action: 'update', subject: 'Sitting' })
  async cancelSitting(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    return this.examSchedulerService.cancelSitting(id, schoolIdFrom(auth), auth.user.id);
  }

  @Post(':id/sittings/bulk')
  @CheckAbilities({ action: 'create', subject: 'Sitting' })
  async scheduleBulkSittings(
    @Param('id') id: string,
    @Body() body: { classIds: string[]; windowStart: Date; windowEnd: Date; extraTimeMin: number },
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.examSchedulerService.scheduleBulkSittings(
      id,
      body.classIds,
      body.windowStart,
      body.windowEnd,
      body.extraTimeMin,
      schoolIdFrom(auth),
      auth.user.id,
    );
  }

  @Get('sittings/upcoming')
  async getUpcomingSittings(@CurrentAuth() auth: AuthContext) {
    return this.examSchedulerService.getUpcomingSittings(schoolIdFrom(auth));
  }

  @Get('sittings/active')
  async getActiveSittings(@CurrentAuth() auth: AuthContext) {
    return this.examSchedulerService.getActiveSittings(schoolIdFrom(auth));
  }

  @Get('sittings/past')
  async getPastSittings(@CurrentAuth() auth: AuthContext) {
    return this.examSchedulerService.getPastSittings(schoolIdFrom(auth));
  }
}

function schoolIdFrom(auth: AuthContext): string {
  if (!auth.user.schoolId) {
    throw new ForbiddenException('A school account is required for this operation');
  }
  return auth.user.schoolId;
}
