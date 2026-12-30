import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  UseGuards,
  ForbiddenException,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { CreateStudentDto } from './dto/create-student.dto';
import { UpdateStudentDto } from './dto/update-student.dto';
import { CreateInvitationDto } from './dto/create-invitation.dto';
import { CreateGuardianDto } from './dto/create-guardian.dto';
import { AuthGuard } from '../auth/guards/auth.guard';
import { AbilitiesGuard } from '../auth/guards/abilities.guard';
import { CurrentAuth } from '../auth/decorators/current-auth.decorator';
import { CheckAbilities } from '../auth/decorators/check-abilities.decorator';
import type { AuthContext } from '../auth/domain/types';
import { AuditService } from '../auth/audit/audit.service';

@Controller('users')
@UseGuards(AuthGuard, AbilitiesGuard)
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly auditService: AuditService,
  ) {}

  private schoolId(auth: AuthContext): string {
    if (!auth.user.schoolId || !['school_admin', 'teacher'].includes(auth.user.role)) {
      throw new ForbiddenException('A school staff account is required for this operation');
    }
    return auth.user.schoolId;
  }

  private schoolCode(auth: AuthContext): string {
    if (!auth.user.school?.code) throw new ForbiddenException('A school account is required for this operation');
    return auth.user.school.code;
  }

  // Student endpoints
  @Post('students')
  @CheckAbilities({ action: 'create', subject: 'Student' })
  async createStudent(@Body() dto: CreateStudentDto, @CurrentAuth() auth: AuthContext) {
    const student = await this.usersService.createStudent(dto, this.schoolId(auth));
    this.auditService.record({
      action: 'student.created',
      outcome: 'success',
      actorUserId: auth.user.id,
      actorRole: auth.user.role,
      schoolId: this.schoolId(auth),
      targetId: student.id,
    });
    return student;
  }

  @Get('students/:id')
  @CheckAbilities({ action: 'read', subject: 'Student' })
  async getStudent(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    return await this.usersService.getStudent(id, this.schoolId(auth));
  }

  @Get('students')
  @CheckAbilities({ action: 'read', subject: 'Student' })
  async listStudents(@CurrentAuth() auth: AuthContext) {
    return await this.usersService.listStudents(this.schoolId(auth));
  }

  @Put('students/:id')
  @CheckAbilities({ action: 'update', subject: 'Student' })
  async updateStudent(@Param('id') id: string, @Body() dto: UpdateStudentDto, @CurrentAuth() auth: AuthContext) {
    const student = await this.usersService.updateStudent(id, dto, this.schoolId(auth));
    this.auditService.record({
      action: 'student.updated',
      outcome: 'success',
      actorUserId: auth.user.id,
      actorRole: auth.user.role,
      schoolId: this.schoolId(auth),
      targetId: id,
    });
    return student;
  }

  @Delete('students/:id')
  @CheckAbilities({ action: 'delete', subject: 'Student' })
  async deleteStudent(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    await this.usersService.deleteStudent(id, this.schoolId(auth));
    this.auditService.record({
      action: 'student.deleted',
      outcome: 'success',
      actorUserId: auth.user.id,
      actorRole: auth.user.role,
      schoolId: this.schoolId(auth),
      targetId: id,
    });
  }

  // Student code endpoints
  @Post('students/:id/code')
  @CheckAbilities({ action: 'create', subject: 'StudentCode' })
  async generateStudentCode(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    const code = await this.usersService.generateStudentCode(id, this.schoolId(auth), this.schoolCode(auth), auth.user.id);
    this.auditService.record({
      action: 'studentCode.generated',
      outcome: 'success',
      actorUserId: auth.user.id,
      actorRole: auth.user.role,
      schoolId: this.schoolId(auth),
      targetId: id,
    });
    return code;
  }

  @Get('students/:id/code')
  @CheckAbilities({ action: 'read', subject: 'StudentCode' })
  async getStudentCode(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    return await this.usersService.getStudentCode(id, this.schoolId(auth));
  }

  @Get('students/:id/code/history')
  @CheckAbilities({ action: 'read', subject: 'StudentCode' })
  async getStudentCodeHistory(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    return await this.usersService.getStudentCodeHistory(id, this.schoolId(auth));
  }

  @Delete('student-codes/:id')
  @CheckAbilities({ action: 'delete', subject: 'StudentCode' })
  async revokeStudentCode(@Param('id') id: string, @Body('reason') reason: string, @CurrentAuth() auth: AuthContext) {
    const code = await this.usersService.revokeStudentCode(id, reason, this.schoolId(auth));
    this.auditService.record({
      action: 'studentCode.revoked',
      outcome: 'success',
      actorUserId: auth.user.id,
      actorRole: auth.user.role,
      schoolId: this.schoolId(auth),
      targetId: id,
      detail: { reason },
    });
    return code;
  }

  // Guardian endpoints
  @Post('guardians')
  @CheckAbilities({ action: 'create', subject: 'Guardian' })
  async createGuardian(@Body() dto: CreateGuardianDto, @CurrentAuth() auth: AuthContext) {
    const guardian = await this.usersService.createGuardian(dto, this.schoolId(auth));
    this.auditService.record({
      action: 'guardian.created',
      outcome: 'success',
      actorUserId: auth.user.id,
      actorRole: auth.user.role,
      schoolId: this.schoolId(auth),
      targetId: guardian.id,
    });
    return guardian;
  }

  @Get('guardians/:id')
  @CheckAbilities({ action: 'read', subject: 'Guardian' })
  async getGuardian(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    return await this.usersService.getGuardian(id, this.schoolId(auth));
  }

  @Get('guardians')
  @CheckAbilities({ action: 'read', subject: 'Guardian' })
  async listGuardians(@CurrentAuth() auth: AuthContext) {
    return await this.usersService.listGuardians(this.schoolId(auth));
  }

  @Delete('guardians/:id')
  @CheckAbilities({ action: 'delete', subject: 'Guardian' })
  async deleteGuardian(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    await this.usersService.deleteGuardian(id, this.schoolId(auth));
    this.auditService.record({
      action: 'guardian.deleted',
      outcome: 'success',
      actorUserId: auth.user.id,
      actorRole: auth.user.role,
      schoolId: this.schoolId(auth),
      targetId: id,
    });
  }

  // Guardianship endpoints
  @Post('guardians/:guardianId/students/:studentId')
  @CheckAbilities({ action: 'create', subject: 'Guardianship' })
  async linkGuardianToStudent(
    @Param('guardianId') guardianId: string,
    @Param('studentId') studentId: string,
    @CurrentAuth() auth: AuthContext,
    @Body('relationship') relationship?: string,
    @Body('canViewResults') canViewResults = true,
    @Body('canPayFees') canPayFees = true,
  ) {
    await this.usersService.linkGuardianToStudent(
      this.schoolId(auth),
      guardianId,
      studentId,
      relationship,
      canViewResults,
      canPayFees,
    );
    this.auditService.record({
      action: 'guardianship.created',
      outcome: 'success',
      actorUserId: auth.user.id,
      actorRole: auth.user.role,
      schoolId: this.schoolId(auth),
      detail: { guardianId, studentId },
    });
  }

  @Delete('guardians/:guardianId/students/:studentId')
  @CheckAbilities({ action: 'delete', subject: 'Guardianship' })
  async unlinkGuardianFromStudent(
    @Param('guardianId') guardianId: string,
    @Param('studentId') studentId: string,
    @CurrentAuth() auth: AuthContext,
  ) {
    await this.usersService.unlinkGuardianFromStudent(guardianId, studentId, this.schoolId(auth));
    this.auditService.record({
      action: 'guardianship.deleted',
      outcome: 'success',
      actorUserId: auth.user.id,
      actorRole: auth.user.role,
      schoolId: this.schoolId(auth),
      detail: { guardianId, studentId },
    });
  }

  @Get('students/:studentId/guardians')
  @CheckAbilities({ action: 'read', subject: 'Guardianship' })
  async getStudentGuardians(@Param('studentId') studentId: string, @CurrentAuth() auth: AuthContext) {
    return await this.usersService.getStudentGuardians(studentId, this.schoolId(auth));
  }

  @Get('guardians/:guardianId/students')
  @CheckAbilities({ action: 'read', subject: 'Guardianship' })
  async getGuardianStudents(@Param('guardianId') guardianId: string, @CurrentAuth() auth: AuthContext) {
    return await this.usersService.getGuardianStudents(guardianId, this.schoolId(auth));
  }

  // Invitation endpoints
  @Post('invitations')
  @CheckAbilities({ action: 'create', subject: 'Invitation' })
  async createInvitation(@Body() dto: CreateInvitationDto, @CurrentAuth() auth: AuthContext) {
    const invitation = await this.usersService.createInvitation(dto, this.schoolId(auth), auth.user.id);
    this.auditService.record({
      action: 'invitation.created',
      outcome: 'success',
      actorUserId: auth.user.id,
      actorRole: auth.user.role,
      schoolId: this.schoolId(auth),
      targetId: invitation.id,
    });
    return invitation;
  }

  @Get('invitations/:id')
  @CheckAbilities({ action: 'read', subject: 'Invitation' })
  async getInvitation(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    return await this.usersService.getInvitation(id, this.schoolId(auth));
  }

  @Get('invitations')
  @CheckAbilities({ action: 'read', subject: 'Invitation' })
  async listInvitations(@CurrentAuth() auth: AuthContext) {
    return await this.usersService.listInvitations(this.schoolId(auth));
  }

  @Post('invitations/:id/use')
  @CheckAbilities({ action: 'update', subject: 'Invitation' })
  async useInvitation(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    const invitation = await this.usersService.useInvitation(id, this.schoolId(auth));
    this.auditService.record({
      action: 'invitation.used',
      outcome: 'success',
      actorUserId: auth.user.id,
      actorRole: auth.user.role,
      schoolId: this.schoolId(auth),
      targetId: id,
    });
    return invitation;
  }

  @Delete('invitations/:id')
  @CheckAbilities({ action: 'delete', subject: 'Invitation' })
  async revokeInvitation(@Param('id') id: string, @CurrentAuth() auth: AuthContext) {
    const invitation = await this.usersService.revokeInvitation(id, this.schoolId(auth));
    this.auditService.record({
      action: 'invitation.revoked',
      outcome: 'success',
      actorUserId: auth.user.id,
      actorRole: auth.user.role,
      schoolId: this.schoolId(auth),
      targetId: id,
    });
    return invitation;
  }
}
