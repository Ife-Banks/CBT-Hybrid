/** DI token for {@link AdminInviteRepository}. */
export const ADMIN_INVITE_REPOSITORY = Symbol('ADMIN_INVITE_REPOSITORY');

/** Everything needed to create an invited school admin in one transaction. */
export interface AdminInviteInput {
  schoolId: string;
  fullName: string;
  /** Lower-cased. */
  email: string;
  /** Argon2id hash of a random throwaway password; the invitation sets the real one. */
  passwordHash: string;
  /** Argon2id hash of the invitation token. Only the hash is stored. */
  tokenHash: string;
  expiresAt: Date;
  createdBy: string | null;
}

export interface CreatedAdminInvite {
  userId: string;
  invitationId: string;
  email: string;
  expiresAt: Date;
}

/**
 * The first school admin is invited by the platform owner (API spec 12.1,
 * US-1.2): a `users` row in `invited` state plus a `staff` invitation. Both
 * writes belong together, so implementations do them in one transaction.
 */
export interface AdminInviteRepository {
  /** True when this school already has a school_admin with that email. */
  adminExists(schoolId: string, email: string): Promise<boolean>;
  create(input: AdminInviteInput): Promise<CreatedAdminInvite>;
}
