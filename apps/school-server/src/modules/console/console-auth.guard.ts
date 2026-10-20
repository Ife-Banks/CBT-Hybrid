import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../../common/decorators/public.decorator';
import { problem } from '../../common/http/problem';
import { ConsoleSessionService, type ConsolePrincipal } from './console-session.service';

/** The slice of the HTTP request the console guard reads and annotates. */
export interface ConsoleRequest {
  headers: Record<string, string | string[] | undefined>;
  /** Express client address, used for the per-address PIN lockout. */
  ip?: string;
  console?: ConsolePrincipal;
}

/**
 * Requires the bearer token from `POST /api/v1/console/login` on every console
 * route (API spec 17.1). Routes marked `@Public()` (sign-in and offline PIN
 * recovery) pass through. Keeps the console, backup and update APIs closed to
 * every other device on the school network.
 */
@Injectable()
export class ConsoleAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: ConsoleSessionService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<ConsoleRequest>();
    const principal = this.sessions.verify(consoleTokenFrom(request.headers));
    if (!principal) {
      // The catalogue's AUTH_REQUIRED is a 401 problem response.
      throw problem('AUTH_REQUIRED', 'Sign in to the console first');
    }
    request.console = principal;
    return true;
  }
}

/** The label to write in the audit log for an authenticated request. */
export function consoleActor(request: ConsoleRequest): string {
  return request.console?.label ?? 'console';
}

/** `Authorization: Bearer <token>`, else `X-Console-Token: <token>`. */
export function consoleTokenFrom(headers: ConsoleRequest['headers']): string | null {
  const authorization = first(headers.authorization);
  if (authorization) {
    const match = /^Bearer\s+(.+)$/i.exec(authorization.trim());
    if (match?.[1]) return match[1].trim();
  }
  return first(headers['x-console-token'])?.trim() ?? null;
}

function first(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}
