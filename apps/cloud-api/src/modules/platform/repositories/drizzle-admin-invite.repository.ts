import { Inject, Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { invitations, users } from '@cbt/shared-types';
import { DrizzleService, type DrizzleDB } from '../../../shared/database/drizzle.service';
import type {
  AdminInviteInput,
  AdminInviteRepository,
  CreatedAdminInvite,
} from './admin-invite.repository';

/** Invites the first school admin (API spec 12.1, US-1.2). */
@Injectable()
export class DrizzleAdminInviteRepository implements AdminInviteRepository {
  constructor(@Inject(DrizzleService) private readonly drizzle: DrizzleService) {}

  private get db(): DrizzleDB {
    return this.drizzle.getDb();
  }

  async adminExists(schoolId: string, email: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: users.id })
      .from(users)
      .where(
        and(eq(users.schoolId, schoolId), eq(users.email, email), eq(users.role, 'school_admin')),
      )
      .limit(1);
    return Boolean(row);
  }

  async create(input: AdminInviteInput): Promise<CreatedAdminInvite> {
    return this.db.transaction(async (tx) => {
      const [user] = await tx
        .insert(users)
        .values({
          schoolId: input.schoolId,
          role: 'school_admin',
          fullName: input.fullName,
          email: input.email,
          passwordHash: input.passwordHash,
          // The invitation is what grants access; there is no password yet.
          status: 'invited',
          mustChangePassword: true,
        })
        .returning();
      if (!user) throw new Error('Failed to create the invited admin');

      const [invitation] = await tx
        .insert(invitations)
        .values({
          schoolId: input.schoolId,
          kind: 'staff',
          userId: user.id,
          tokenHash: input.tokenHash,
          channel: 'email',
          sentTo: input.email,
          status: 'pending',
          expiresAt: input.expiresAt,
          createdBy: input.createdBy,
        })
        .returning();
      if (!invitation) throw new Error('Failed to create the admin invitation');

      return {
        userId: user.id,
        invitationId: invitation.id,
        email: input.email,
        expiresAt: invitation.expiresAt,
      };
    });
  }
}
