import { describe, expect, it } from 'vitest';
import type {
  ConsoleAuditPage,
  ConsoleAuditRepository,
  RecordConsoleAuditInput,
} from './console-audit.repository';
import { ConsoleAuditService } from './console-audit.service';

class FakeRepository {
  readonly rows: RecordConsoleAuditInput[] = [];
  fail = false;
  listArgs: Array<{ limit: number; beforeId: number | null }> = [];

  async insert(input: RecordConsoleAuditInput): Promise<void> {
    if (this.fail) throw new Error('database is read-only');
    this.rows.push(input);
  }

  async list(limit: number, beforeId: number | null): Promise<ConsoleAuditPage> {
    this.listArgs.push({ limit, beforeId });
    return { data: [], next_cursor: null };
  }
}

function build() {
  const repo = new FakeRepository();
  const service = new ConsoleAuditService(repo as unknown as ConsoleAuditRepository);
  return { repo, service };
}

describe('ConsoleAuditService (API spec 17.4)', () => {
  it('records the action, actor and detail with a timestamp', async () => {
    const { repo, service } = build();

    await service.record('sitting.opened', 'Front desk', { sitting_id: 'sit-1' });

    expect(repo.rows).toHaveLength(1);
    expect(repo.rows[0]).toMatchObject({
      actor: 'Front desk',
      action: 'sitting.opened',
      detail: { sitting_id: 'sit-1' },
    });
    expect(new Date(repo.rows[0]?.at ?? '').toISOString()).toBe(repo.rows[0]?.at);
  });

  it('never fails the action it records when the write fails', async () => {
    const { repo, service } = build();
    repo.fail = true;

    await expect(service.record('backup.created', 'Front desk')).resolves.toBeUndefined();
  });

  it('defaults the actor when the label is empty', async () => {
    const { repo, service } = build();

    await service.record('console.login', '');

    expect(repo.rows[0]?.actor).toBe('unknown');
    expect(repo.rows[0]?.detail).toBeNull();
  });

  it('caps the page size at 500 and keeps it at least 1', async () => {
    const { repo, service } = build();

    await service.list(10_000, 7);
    await service.list(0);
    await service.list(Number.NaN);

    expect(repo.listArgs).toEqual([
      { limit: 500, beforeId: 7 },
      { limit: 1, beforeId: null },
      { limit: 200, beforeId: null },
    ]);
  });
});
