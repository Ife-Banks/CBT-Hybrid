import { BadRequestException, GoneException, Inject, Injectable } from '@nestjs/common';
import { ADMIN_INVITE_REPOSITORY, type AdminInviteRepository } from './repositories';
import { PasswordService } from '../auth/password.service';
import { AuditService } from '../auth/audit/audit.service';

export interface ClaimAdminInvitationInput {
  token: string;
  password: string;
}

@Injectable()
export class AdminInvitationClaimService {
  constructor(
    @Inject(ADMIN_INVITE_REPOSITORY) private readonly invites: AdminInviteRepository,
    private readonly passwords: PasswordService,
    private readonly audit: AuditService,
  ) {}

  async claim(input: ClaimAdminInvitationInput, now = new Date()) {
    const separator = input.token.indexOf('.');
    const invitationId = input.token.slice(0, separator);
    const secret = input.token.slice(separator + 1);
    if (separator <= 0 || !secret || secret.length > 128) throw this.invalidInvitation();

    const invitation = await this.invites.findPending(invitationId);
    if (!invitation || invitation.status !== 'pending' || invitation.expiresAt.getTime() <= now.getTime()) {
      throw this.invalidInvitation();
    }
    if (!(await this.passwords.verify(invitation.tokenHash, secret))) throw this.invalidInvitation();

    const violations = this.passwords.validate(input.password, { email: invitation.email }, 'password');
    if (violations.length) {
      throw new BadRequestException({
        code: 'VALIDATION_FAILED',
        detail: 'Choose a stronger password before activating this account.',
        errors: violations,
      });
    }

    const passwordHash = await this.passwords.hash(input.password);
    const claimed = await this.invites.claim(invitation.id, invitation.userId, passwordHash, now);
    if (!claimed) throw this.invalidInvitation();

    this.audit.record({
      action: 'school.admin_invitation_claimed',
      outcome: 'success',
      actorUserId: invitation.userId,
      actorRole: 'school_admin',
      schoolId: invitation.schoolId,
      targetType: 'Invitation',
      targetId: invitation.id,
    });
    return { user_id: invitation.userId, school_id: invitation.schoolId, email: invitation.email };
  }

  private invalidInvitation() {
    return new GoneException({
      code: 'INVITATION_UNAVAILABLE',
      detail: 'This invitation is invalid, expired, or has already been used.',
    });
  }
}
