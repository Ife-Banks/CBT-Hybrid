import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { AuthRequest } from '../auth/http/request';
import { forbidden } from '../auth/http/errors';

/**
 * Restricts a route to the platform owner (API spec 12.1). The abilities guard
 * alone is not enough here: a school admin may manage their own `School`, so
 * that would let them reach fleet-wide routes. Runs after {@link AuthGuard}.
 */
@Injectable()
export class PlatformOwnerGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthRequest>();
    if (request.auth?.user.role !== 'platform_owner') {
      throw forbidden('This action requires a platform owner account');
    }
    return true;
  }
}
