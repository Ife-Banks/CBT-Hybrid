import { Inject, Injectable } from '@nestjs/common';
import { desc, lt } from 'drizzle-orm';
import { DrizzleSqliteService, type SqliteDB } from '../../shared/database/drizzle-sqlite.service';
import { auditLog } from '../../shared/database/schema';
import type {
  ConsoleAuditEntry,
  ConsoleAuditPage,
  ConsoleAuditRepository,
  RecordConsoleAuditInput,
} from './console-audit.repository';

@Injectable()
export class DrizzleConsoleAuditRepository implements ConsoleAuditRepository {
  constructor(@Inject(DrizzleSqliteService) private readonly drizzle: DrizzleSqliteService) {}

  private get db(): SqliteDB {
    return this.drizzle.getDb();
  }

  async insert(input: RecordConsoleAuditInput): Promise<void> {
    await this.db.insert(auditLog).values({
      at: input.at,
      actor: input.actor,
      action: input.action,
      detailJson: input.detail === null ? null : JSON.stringify(input.detail),
    });
  }

  async list(limit: number, beforeId: number | null): Promise<ConsoleAuditPage> {
    const rows = await this.db
      .select()
      .from(auditLog)
      .where(beforeId === null ? undefined : lt(auditLog.id, beforeId))
      .orderBy(desc(auditLog.id))
      .limit(limit + 1);

    const page = rows.slice(0, limit);
    const last = page[page.length - 1];
    return {
      data: page.map(toEntry),
      // Only hand out a cursor while older rows remain.
      next_cursor: rows.length > limit && last ? last.id : null,
    };
  }
}

function toEntry(row: typeof auditLog.$inferSelect): ConsoleAuditEntry {
  return {
    id: row.id,
    at: row.at,
    actor: row.actor,
    action: row.action,
    detail: parseDetail(row.detailJson),
  };
}

function parseDetail(value: string | null): Record<string, unknown> | null {
  if (value === null || value.length === 0) return null;
  try {
    const parsed: unknown = JSON.parse(value);
    return typeof parsed === 'object' && parsed !== null
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}
