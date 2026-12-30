import { ConflictException, Inject, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { StudentCodeGenerator, isValidCodeBody } from '@cbt/exam-core';
import * as argon2 from 'argon2';
import crypto from 'node:crypto';
import type {
  StudentRepository,
  StudentCodeRepository,
  GuardianRepository,
  GuardianshipRepository,
  InvitationRepository,
} from './repositories';
import {
  DrizzleGuardianRepository,
  DrizzleGuardianshipRepository,
  DrizzleInvitationRepository,
  DrizzleStudentCodeRepository,
  DrizzleStudentRepository,
} from './repositories';
import type {
  CreateStudentDto,
  UpdateStudentDto,
  CreateGuardianDto,
  UpdateGuardianDto,
  CreateInvitationDto,
  StudentRecord,
  StudentCodeRecord,
  GuardianRecord,
  InvitationRecord,
} from './domain/types';
import { CloudSyncStore } from '../sync/sync.store';

@Injectable()
export class UsersService {
  private readonly codeGenerator = new StudentCodeGenerator();

  constructor(
    @Optional() @Inject(DrizzleStudentRepository) private readonly studentRepo?: StudentRepository,
    @Optional() @Inject(DrizzleStudentCodeRepository)
    private readonly studentCodeRepo?: StudentCodeRepository,
    @Optional() @Inject(DrizzleGuardianRepository) private readonly guardianRepo?: GuardianRepository,
    @Optional() @Inject(DrizzleGuardianshipRepository)
    private readonly guardianshipRepo?: GuardianshipRepository,
    @Optional() @Inject(DrizzleInvitationRepository) private readonly invitationRepo?: InvitationRepository,
    @Optional() @Inject(CloudSyncStore) private readonly syncStore?: CloudSyncStore,
  ) {}

  // Student Management
  async createStudent(dto: CreateStudentDto, schoolId: string): Promise<StudentRecord> {
    // Check for duplicate admission number
    const existing = await this.studentRepo!.findByAdmissionNo(schoolId, dto.admissionNo);
    if (existing) {
      throw new ConflictException(`Student with admission number ${dto.admissionNo} already exists`);
    }

    const student = await this.studentRepo!.create(dto, schoolId);
    await this.publishStudent(student);
    return student;
  }

  async getStudent(id: string, schoolId: string): Promise<StudentRecord> {
    const student = await this.studentRepo!.findById(id);
    if (!student || student.schoolId !== schoolId) {
      throw new NotFoundException(`Student with ID ${id} not found`);
    }
    return student;
  }

  async listStudents(schoolId: string): Promise<StudentRecord[]> {
    return await this.studentRepo!.findBySchoolId(schoolId);
  }

  async updateStudent(id: string, dto: UpdateStudentDto, schoolId: string): Promise<StudentRecord> {
    await this.getStudent(id, schoolId);
    const student = await this.studentRepo!.update(id, dto);
    await this.publishStudent(student);
    return student;
  }

  async deleteStudent(id: string, schoolId: string): Promise<void> {
    const student = await this.getStudent(id, schoolId);
      // The school-server roster is a credential-bearing projection. A revoked
      // tombstone makes the student unusable there without inventing a status
      // the local schema cannot represent.
      await this.publishStudent(student, { codeStatus: 'revoked' });
    await this.studentRepo!.delete(id);
  }

  // Student Code Management
  async generateStudentCode(
    studentId: string,
    schoolId: string,
    schoolCode: string,
    issuedBy: string,
  ): Promise<StudentCodeRecord> {
    await this.getStudent(studentId, schoolId);

    // Generate unique code body
    let codeBody: string;
    let attempts = 0;
    const maxAttempts = 10;

    do {
      codeBody = this.codeGenerator.generateCodeBody();
      attempts++;
      if (attempts > maxAttempts) {
        throw new Error('Failed to generate unique student code after multiple attempts');
      }
    } while (!isValidCodeBody(codeBody));

    const fullCode = this.codeGenerator.formatFullCode(schoolCode, codeBody);

    const code = await this.studentCodeRepo!.create(studentId, fullCode, issuedBy);
    const student = await this.getStudent(studentId, schoolId);
    await this.publishStudent(student, { code: code.code, codeStatus: code.status });
    return code;
  }

  async getStudentCode(studentId: string, schoolId: string): Promise<StudentCodeRecord | null> {
    await this.getStudent(studentId, schoolId);
    return await this.studentCodeRepo!.findActiveByStudentId(studentId);
  }

  async getStudentCodeHistory(studentId: string, schoolId: string): Promise<StudentCodeRecord[]> {
    await this.getStudent(studentId, schoolId);
    return await this.studentCodeRepo!.findByStudentId(studentId);
  }

  async revokeStudentCode(id: string, reason: string, schoolId: string): Promise<StudentCodeRecord> {
    const code = await this.studentCodeRepo!.findById(id);
    if (!code) throw new NotFoundException(`Student code with ID ${id} not found`);
    await this.getStudent(code.studentId, schoolId);
    const revoked = await this.studentCodeRepo!.revoke(id, reason);
    const student = await this.getStudent(revoked.studentId, schoolId);
    await this.publishStudent(student, { code: revoked.code, codeStatus: revoked.status });
    return revoked;
  }

  private async publishStudent(
    student: StudentRecord,
    codeOverride?: { code?: string; codeStatus?: string },
  ): Promise<void> {
    if (!this.syncStore) return;
    const code = codeOverride?.code !== undefined || codeOverride?.codeStatus !== undefined
      ? null
      : await this.studentCodeRepo?.findActiveByStudentId(student.id);
    const sectionValue = student.metadata['section'];
    const section = sectionValue === 'primary' || sectionValue === 'secondary' ? sectionValue : 'secondary';
    await this.syncStore.upsertRoster(student.schoolId, {
      id: student.id,
      code: codeOverride?.code ?? code?.code ?? '',
      codeStatus: student.status === 'active' ? codeOverride?.codeStatus ?? code?.status ?? 'revoked' : 'revoked',
      fullName: [student.firstName, student.otherNames, student.lastName].filter(Boolean).join(' '),
      classId: typeof student.metadata['classId'] === 'string' ? student.metadata['classId'] : null,
      section,
      photoPath: typeof student.metadata['photoPath'] === 'string' ? student.metadata['photoPath'] : null,
    });
  }

  // Guardian Management
  async createGuardian(dto: CreateGuardianDto, schoolId: string): Promise<GuardianRecord> {
    // Check for duplicate phone within school
    if (dto.phoneE164) {
      const existing = await this.guardianRepo!.findByPhone(schoolId, dto.phoneE164);
      if (existing) {
        throw new ConflictException(`Guardian with phone ${dto.phoneE164} already exists`);
      }
    }

    return await this.guardianRepo!.create(dto, schoolId);
  }

  async getGuardian(id: string, schoolId: string): Promise<GuardianRecord> {
    const guardian = await this.guardianRepo!.findById(id);
    if (!guardian || guardian.schoolId !== schoolId) {
      throw new NotFoundException(`Guardian with ID ${id} not found`);
    }
    return guardian;
  }

  async listGuardians(schoolId: string): Promise<GuardianRecord[]> {
    return await this.guardianRepo!.findBySchoolId(schoolId);
  }

  async updateGuardian(id: string, dto: UpdateGuardianDto, schoolId: string): Promise<GuardianRecord> {
    await this.getGuardian(id, schoolId);
    return await this.guardianRepo!.update(id, dto);
  }

  async deleteGuardian(id: string, schoolId: string): Promise<void> {
    await this.getGuardian(id, schoolId);
    await this.guardianRepo!.delete(id);
  }

  // Guardianship Management
  async linkGuardianToStudent(
    schoolId: string,
    guardianId: string,
    studentId: string,
    relationship?: string,
    canViewResults = true,
    canPayFees = true,
  ): Promise<void> {
    await this.getGuardian(guardianId, schoolId);
    await this.getStudent(studentId, schoolId);
    const existing = await this.guardianshipRepo!.find(guardianId, studentId);
    if (existing) {
      throw new ConflictException('Guardianship already exists');
    }

    await this.guardianshipRepo!.create({
      guardianId,
      studentId,
      relationship,
      canViewResults,
      canPayFees,
    });
  }

  async unlinkGuardianFromStudent(guardianId: string, studentId: string, schoolId: string): Promise<void> {
    await this.getGuardian(guardianId, schoolId);
    await this.getStudent(studentId, schoolId);
    await this.guardianshipRepo!.delete(guardianId, studentId);
  }

  async getStudentGuardians(studentId: string, schoolId: string): Promise<GuardianRecord[]> {
    await this.getStudent(studentId, schoolId);
    const guardianships = await this.guardianshipRepo!.findByStudentId(studentId);
    const guardians: GuardianRecord[] = [];

    for (const gs of guardianships) {
      const guardian = await this.guardianRepo!.findById(gs.guardianId);
      if (guardian?.schoolId === schoolId) {
        guardians.push(guardian);
      }
    }

    return guardians;
  }

  async getGuardianStudents(guardianId: string, schoolId: string): Promise<StudentRecord[]> {
    await this.getGuardian(guardianId, schoolId);
    const guardianships = await this.guardianshipRepo!.findByGuardianId(guardianId);
    const students: StudentRecord[] = [];

    for (const gs of guardianships) {
      const student = await this.studentRepo!.findById(gs.studentId);
      if (student?.schoolId === schoolId) {
        students.push(student);
      }
    }

    return students;
  }

  // Invitation Management
  async createInvitation(dto: CreateInvitationDto, schoolId: string, createdBy: string): Promise<InvitationRecord> {
    // Generate secure token
    const token = crypto.randomBytes(32).toString('hex');
    const tokenHash = await argon2.hash(token, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });

    const invitation = await this.invitationRepo!.create(dto, schoolId, tokenHash, createdBy);

    // In a real implementation, this would trigger email/SMS sending
    // For now, we return the token for testing purposes
    return Object.assign(invitation, { token });
  }

  async getInvitation(id: string, schoolId: string): Promise<InvitationRecord> {
    const invitation = await this.invitationRepo!.findById(id);
    if (!invitation || invitation.schoolId !== schoolId) {
      throw new NotFoundException(`Invitation with ID ${id} not found`);
    }
    return invitation;
  }

  async listInvitations(schoolId: string): Promise<InvitationRecord[]> {
    return await this.invitationRepo!.findBySchoolId(schoolId);
  }

  async useInvitation(id: string, schoolId: string): Promise<InvitationRecord> {
    const invitation = await this.getInvitation(id, schoolId);

    if (invitation.status !== 'pending' && invitation.status !== 'sent') {
      throw new ConflictException(`Invitation has already been ${invitation.status}`);
    }

    if (new Date() > invitation.expiresAt) {
      await this.invitationRepo!.markAsExpired(id);
      throw new ConflictException('Invitation has expired');
    }

    return await this.invitationRepo!.markAsUsed(id);
  }

  async revokeInvitation(id: string, schoolId: string): Promise<InvitationRecord> {
    await this.getInvitation(id, schoolId);
    return await this.invitationRepo!.revoke(id);
  }
}
