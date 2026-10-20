/** DI token for the console audit trail. */
export const CONSOLE_AUDIT_REPOSITORY = Symbol('CONSOLE_AUDIT_REPOSITORY');

/** One row of the local `audit_log` table (CBT-Database-Architecture 4.2). */
export interface ConsoleAuditEntry {
  id: number;
  at: string;
  /** Console label, `setup`, `system` or `unknown`. */
  actor: string;
  action: string;
  detail: Record<string, unknown> | null;
}

export interface RecordConsoleAuditInput {
  at: string;
  actor: string;
  action: string;
  detail: Record<string, unknown> | null;
}

/** Newest-first page; `next_cursor` is the id to pass as `cursor`. */
export interface ConsoleAuditPage {
  data: ConsoleAuditEntry[];
  next_cursor: number | null;
}

/**
 * Append-only local audit trail (API spec 17.4). The school server has no
 * users, so `actor` is the console label captured at sign-in; exam-day actions
 * also carry their reason in `detail`.
 */
export interface ConsoleAuditRepository {
  insert(input: RecordConsoleAuditInput): Promise<void>;
  list(limit: number, beforeId: number | null): Promise<ConsoleAuditPage>;
}
