import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, Post, UseGuards } from '@nestjs/common';
import { and, asc, eq } from 'drizzle-orm';
import { classSubjects, classes, subjects, users } from '@cbt/shared-types';
import { z } from 'zod';
import { requireSchool } from '../../common/request-context';
import { DrizzleService } from '../../shared/database/drizzle.service';
import { CheckAbilities } from '../auth/decorators/check-abilities.decorator';
import { AuditService } from '../auth/audit/audit.service';
import { CurrentAuth } from '../auth/decorators/current-auth.decorator';
import type { AuthContext } from '../auth/domain/types';
import { AbilitiesGuard } from '../auth/guards/abilities.guard';
import { AuthGuard } from '../auth/guards/auth.guard';

const assignmentSchema = z.object({
  classId: z.string().uuid(),
  subjectId: z.string().uuid(),
  teacherId: z.string().uuid(),
});

/** School-owned class + subject + teacher assignments used for access scoping. */
@Controller('class-subjects')
@UseGuards(AuthGuard, AbilitiesGuard)
export class ClassSubjectsController {
  constructor(private readonly drizzle: DrizzleService, private readonly audit: AuditService) {}

  @Get()
  @CheckAbilities({ action: 'read', subject: 'ClassSubject' })
  async list(@CurrentAuth() auth: AuthContext) {
    const schoolId = requireSchool(auth);
    const rows = await this.drizzle.getDb()
      .select({ schoolId: classSubjects.schoolId, classId: classSubjects.classId, className: classes.name,
        subjectId: classSubjects.subjectId, subjectName: subjects.name, teacherId: classSubjects.teacherId,
        teacherName: users.fullName, createdAt: classSubjects.createdAt })
      .from(classSubjects)
      .innerJoin(classes, eq(classes.id, classSubjects.classId))
      .innerJoin(subjects, eq(subjects.id, classSubjects.subjectId))
      .innerJoin(users, eq(users.id, classSubjects.teacherId))
      .where(auth.user.role === 'teacher'
        ? and(eq(classSubjects.schoolId, schoolId), eq(classSubjects.teacherId, auth.user.id))
        : eq(classSubjects.schoolId, schoolId))
      .orderBy(asc(classes.name), asc(subjects.name), asc(users.fullName));
    return { data: rows };
  }

  @Get('teachers')
  @CheckAbilities({ action: 'read', subject: 'Teacher' })
  async teachers(@CurrentAuth() auth: AuthContext) {
    const schoolId = requireSchool(auth);
    if (auth.user.role !== 'school_admin') throw new ForbiddenException('Only a School Admin may list teachers for assignment');
    const rows = await this.drizzle.getDb().select({ id: users.id, fullName: users.fullName, status: users.status })
      .from(users).where(and(eq(users.schoolId, schoolId), eq(users.role, 'teacher'))).orderBy(asc(users.fullName));
    return { data: rows };
  }

  @Post()
  @CheckAbilities({ action: 'create', subject: 'ClassSubject' })
  async assign(@CurrentAuth() auth: AuthContext, @Body() body: unknown) {
    const schoolId = requireSchool(auth);
    if (auth.user.role !== 'school_admin') throw new ForbiddenException('Only a School Admin may assign teachers to courses');
    const input = assignmentSchema.parse(body);
    const db = this.drizzle.getDb();
    const [schoolClass] = await db.select({ id: classes.id }).from(classes)
      .where(and(eq(classes.id, input.classId), eq(classes.schoolId, schoolId))).limit(1);
    const [schoolSubject] = await db.select({ id: subjects.id }).from(subjects)
      .where(and(eq(subjects.id, input.subjectId), eq(subjects.schoolId, schoolId))).limit(1);
    const [teacher] = await db.select({ id: users.id }).from(users)
      .where(and(eq(users.id, input.teacherId), eq(users.schoolId, schoolId), eq(users.role, 'teacher'))).limit(1);
    if (!schoolClass || !schoolSubject || !teacher) {
      throw new BadRequestException('Choose a class, subject, and teacher that all belong to this school');
    }
    const [assignment] = await db.insert(classSubjects).values({ schoolId, ...input }).onConflictDoNothing()
      .returning({ classId: classSubjects.classId, subjectId: classSubjects.subjectId, teacherId: classSubjects.teacherId });
    if (assignment) await this.audit.record({ action: 'teacher.assignment.created', outcome: 'success', actorUserId: auth.user.id,
      schoolId, targetType: 'class_subject', targetId: `${input.classId}:${input.subjectId}:${input.teacherId}`, detail: input });
    return { assignment: assignment ?? input, created: Boolean(assignment) };
  }

  @Delete()
  @CheckAbilities({ action: 'delete', subject: 'ClassSubject' })
  async remove(@CurrentAuth() auth: AuthContext, @Body() body: unknown) {
    const schoolId = requireSchool(auth);
    if (auth.user.role !== 'school_admin') throw new ForbiddenException('Only a School Admin may remove course assignments');
    const input = assignmentSchema.parse(body);
    const deleted = await this.drizzle.getDb().delete(classSubjects).where(and(
      eq(classSubjects.schoolId, schoolId), eq(classSubjects.classId, input.classId),
      eq(classSubjects.subjectId, input.subjectId), eq(classSubjects.teacherId, input.teacherId),
    )).returning({ classId: classSubjects.classId });
    if (deleted.length) await this.audit.record({ action: 'teacher.assignment.deleted', outcome: 'success', actorUserId: auth.user.id,
      schoolId, targetType: 'class_subject', targetId: `${input.classId}:${input.subjectId}:${input.teacherId}`, detail: input });
    return { deleted: deleted.length };
  }
}
