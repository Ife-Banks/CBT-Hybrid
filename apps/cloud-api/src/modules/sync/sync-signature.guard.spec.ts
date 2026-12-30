import { describe, expect, it } from 'vitest';
import type { ExecutionContext } from '@nestjs/common';
import { SyncSignatureGuard } from './sync-signature.guard';

describe('SyncSignatureGuard without the device registry', () => {
  it('fails closed when database-backed sync authentication is unavailable', async () => {
    const guard = new SyncSignatureGuard(undefined, undefined);
    const context = {
      switchToHttp: () => ({ getRequest: () => ({ headers: {} }) }),
    } as unknown as ExecutionContext;

    await expect(guard.canActivate(context)).rejects.toMatchObject({
      status: 401,
      response: expect.objectContaining({ code: 'SIGNATURE_INVALID' }),
    });
  });
});
