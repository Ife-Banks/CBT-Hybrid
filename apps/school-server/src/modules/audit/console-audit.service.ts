import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  CONSOLE_AUDIT_REPOSITORY,
  type ConsoleAuditPage,
  type ConsoleAuditRepository,
} from './console-audit.repository';

/**
 * Writes the local audit trail the console shows under "Recent activity"
 * (API spec 17.4). An audit failure is logged and swallowed: the action it
 * describes has already happened, so turning it into an error would only
 * mislead the invigilator.
 */
@Injectable()
export class ConsoleAuditService {
  private readonly logger = new Logger(ConsoleAuditService.name);

  constructor(@Inject(CONSOLE_AUDIT_REPOSITORY) private readonly repo: ConsoleAuditRepository) {}

  async record(
    action: string,
    actor: string,
    detail: Record<string, unknown> | null = null,
  ): Promise<void> {
    try {
      await this.repo.insert({
        at: new Date().toISOString(),
        actor: actor.length > 0 ? actor : 'unknown',
        action,
        detail,
      });
    } catch (error) {
      this.logger.warn(
        `Could not write audit entry ${action}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  list(limit = 200, cursor: number | null = null): Promise<ConsoleAuditPage> {
    const safeLimit = Number.isFinite(limit) ? Math.min(Math.max(Math.trunc(limit), 1), 500) : 200;
    return this.repo.list(safeLimit, cursor);
  }
}
