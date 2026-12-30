import { describe, expect, it, vi } from 'vitest';
import { GoneException } from '@nestjs/common';
import { AdminInvitationClaimService } from './admin-invitation-claim.service';
import type { AdminInviteRepository } from './repositories';

describe('AdminInvitationClaimService', () => {
  const now = new Date('2026-12-27T12:00:00.000Z');
  const invitation = {
    id: 'invite-1', userId: 'user-1', schoolId: 'school-1', email: 'admin@example.test',
    fullName: 'School Admin', tokenHash: 'hash', status: 'pending' as const,
    expiresAt: new Date('2026-12-28T12:00:00.000Z'),
  };

  function setup() {
    const invites = {
      findPending: vi.fn().mockResolvedValue(invitation),
      claim: vi.fn().mockResolvedValue(true),
    } as unknown as AdminInviteRepository;
    const passwords = {
      verify: vi.fn().mockResolvedValue(true),
      validate: vi.fn().mockReturnValue([]),
      hash: vi.fn().mockResolvedValue('new-password-hash'),
    };
    const audit = { record: vi.fn() };
    const service = new AdminInvitationClaimService(invites, passwords as never, audit as never);
    return { service, invites, passwords, audit };
  }

  it('activates the invited admin, stores only a password hash, and audits the claim', async () => {
    const { service, invites, passwords, audit } = setup();
    const result = await service.claim({ token: 'invite-1.secret-value', password: 'a strong password 456' }, now);

    expect(passwords.verify).toHaveBeenCalledWith('hash', 'secret-value');
    expect(invites.claim).toHaveBeenCalledWith('invite-1', 'user-1', 'new-password-hash', now);
    expect(result).toEqual({ user_id: 'user-1', school_id: 'school-1', email: 'admin@example.test' });
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'school.admin_invitation_claimed' }));
  });

  it.each([
    ['malformed token', { token: 'bad', password: 'a strong password 456' }],
    ['unknown token', { token: 'invite-1.secret-value', password: 'a strong password 456' }],
    ['expired token', { token: 'invite-1.secret-value', password: 'a strong password 456' }],
    ['used token', { token: 'invite-1.secret-value', password: 'a strong password 456' }],
  ])('rejects an unavailable invitation (%s)', async (label, input) => {
    const { service, invites } = setup();
    if (label === 'unknown token') vi.mocked(invites.findPending).mockResolvedValue(null);
    if (label === 'expired token') vi.mocked(invites.findPending).mockResolvedValue({ ...invitation, expiresAt: now });
    if (label === 'used token') vi.mocked(invites.findPending).mockResolvedValue({ ...invitation, status: 'used' });
    await expect(service.claim(input, now)).rejects.toBeInstanceOf(GoneException);
  });

  it('rejects a token that loses the atomic single-use claim race', async () => {
    const { service, invites } = setup();
    vi.mocked(invites.claim).mockResolvedValue(false);
    await expect(service.claim({ token: 'invite-1.secret-value', password: 'a strong password 456' }, now)).rejects.toBeInstanceOf(GoneException);
  });
});
