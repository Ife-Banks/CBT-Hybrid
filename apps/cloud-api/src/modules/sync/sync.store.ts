import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { and, desc, eq, gt, max } from 'drizzle-orm';
import { syncChanges } from '@cbt/shared-types';
import { DrizzleService, type DrizzleDB } from '../../shared/database/drizzle.service';

/**
 * A cloud-side roster record as the school server sees it (API spec 13.4 / 15).
 * `version` and `updated_at` let the school detect and merge conflicts.
 */
export interface CloudRosterRecord {
  id: string;
  code: string;
  codeStatus: string;
  fullName: string;
  classId: string | null;
  section: string;
  photoPath: string | null;
  syncedAt: string;
  version: number;
  updated_at: string;
}

export interface CloudPackRecord {
  pack_id: string;
  pack_key: string;
  pack_bytes: string;
  version: number;
  updated_at: string;
}

export interface ReceiveEventsResult {
  status: 'ok';
  accepted: string[];
  rejected: string[];
}

interface Versioned {
  seq: number;
}

/**
 * School-scoped monotonic store backing the cloud sync endpoints. It uses the
 * durable change log when a database is available and a local adapter in tests.
 *
 * Every write bumps a global sequence number that acts as the delta cursor, so
 * a school can ask "what changed since cursor N" and receive exactly the
 * records it has not seen. Every persistent row is keyed by its school.
 */
@Injectable()
export class CloudSyncStore {
  private readonly logger = new Logger(CloudSyncStore.name);
  private readonly seq = new Map<string, number>();
  private readonly roster = new Map<string, CloudRosterRecord & Versioned>();
  private readonly packs = new Map<string, CloudPackRecord & Versioned>();

  constructor(@Optional() @Inject(DrizzleService) private readonly drizzle?: DrizzleService) {}

  private get db(): DrizzleDB | null {
    return this.drizzle?.db ? this.drizzle.getDb() : null;
  }

  private nextSeq(schoolId: string): number {
    const next = (this.seq.get(schoolId) ?? 0) + 1;
    this.seq.set(schoolId, next);
    return next;
  }

  /** Insert or update a roster record, bumping its version. */
  async upsertRoster(
    schoolId: string,
    input: Partial<CloudRosterRecord> & { id: string },
    now = new Date().toISOString(),
  ): Promise<CloudRosterRecord> {
    if (this.db) {
      const [previous] = await this.db.select().from(syncChanges)
        .where(and(eq(syncChanges.schoolId, schoolId), eq(syncChanges.entityType, 'roster'), eq(syncChanges.entityId, input.id)))
        .orderBy(desc(syncChanges.id)).limit(1);
      const old = previous?.payload as CloudRosterRecord | undefined;
      const record: CloudRosterRecord = {
        id: input.id,
        code: input.code ?? old?.code ?? '',
        codeStatus: input.codeStatus ?? old?.codeStatus ?? 'active',
        fullName: input.fullName ?? old?.fullName ?? '',
        classId: input.classId ?? old?.classId ?? null,
        section: input.section ?? old?.section ?? 'secondary',
        photoPath: input.photoPath ?? old?.photoPath ?? null,
        syncedAt: now,
        version: (old?.version ?? 0) + 1,
        updated_at: now,
      };
      await this.db.insert(syncChanges).values({
        schoolId, entityType: 'roster', entityId: input.id, version: record.version, payload: record,
      });
      return record;
    }
    const key = `${schoolId}:${input.id}`;
    const existing = this.roster.get(key);
    const record: CloudRosterRecord & Versioned = {
      id: input.id,
      code: input.code ?? existing?.code ?? '',
      codeStatus: input.codeStatus ?? existing?.codeStatus ?? 'active',
      fullName: input.fullName ?? existing?.fullName ?? '',
      classId: input.classId ?? existing?.classId ?? null,
      section: input.section ?? existing?.section ?? 'secondary',
      photoPath: input.photoPath ?? existing?.photoPath ?? null,
      syncedAt: now,
      version: (existing?.version ?? 0) + 1,
      updated_at: now,
      seq: this.nextSeq(schoolId),
    };
    this.roster.set(key, record);
    return CloudSyncStore.toPublic(record);
  }

  /** Roster records changed after `since` (a cursor value), plus the new cursor. */
  async rosterSince(schoolId: string, since?: string): Promise<{ students: CloudRosterRecord[]; cursor: string; count: number }> {
    const from = this.parseCursor(since);
    if (this.db) {
      const rows = await this.db.select().from(syncChanges).where(and(
        eq(syncChanges.schoolId, schoolId), eq(syncChanges.entityType, 'roster'), gt(syncChanges.id, from),
      )).orderBy(syncChanges.id);
      const [cursorRow] = await this.db.select({ cursor: max(syncChanges.id) }).from(syncChanges).where(and(
        eq(syncChanges.schoolId, schoolId), eq(syncChanges.entityType, 'roster'),
      ));
      const cursor = Number(cursorRow?.cursor ?? from);
      return { students: rows.map((row) => row.payload as CloudRosterRecord), cursor: String(cursor), count: rows.length };
    }
    const students = [...this.roster.values()]
      .filter((record) => record.seq > from && this.roster.get(`${schoolId}:${record.id}`) === record)
      .sort((a, b) => a.seq - b.seq)
      .map(({ seq: _seq, ...record }) => record);
    return { students, cursor: String(this.seq.get(schoolId) ?? 0), count: students.length };
  }

  /** Insert or update a pack, bumping its version. */
  async upsertPack(
    schoolId: string,
    input: Partial<CloudPackRecord> & { pack_id: string },
    now = new Date().toISOString(),
  ): Promise<CloudPackRecord> {
    if (this.db) {
      const [previous] = await this.db.select().from(syncChanges)
        .where(and(eq(syncChanges.schoolId, schoolId), eq(syncChanges.entityType, 'pack'), eq(syncChanges.entityId, input.pack_id)))
        .orderBy(desc(syncChanges.id)).limit(1);
      const old = previous?.payload ? this.decodeStoredPack(previous.payload as Record<string, unknown>) : undefined;
      const record: CloudPackRecord = {
        pack_id: input.pack_id,
        pack_key: input.pack_key ?? old?.pack_key ?? '',
        pack_bytes: input.pack_bytes ?? old?.pack_bytes ?? '',
        version: (old?.version ?? 0) + 1,
        updated_at: now,
      };
      const { pack_key: _packKey, ...publicRecord } = record;
      void _packKey;
      await this.db.insert(syncChanges).values({
        schoolId,
        entityType: 'pack',
        entityId: input.pack_id,
        version: record.version,
        payload: { ...publicRecord, pack_key_enc: this.encryptPackKey(record.pack_key) },
      });
      return record;
    }
    const key = `${schoolId}:${input.pack_id}`;
    const existing = this.packs.get(key);
    const record: CloudPackRecord & Versioned = {
      pack_id: input.pack_id,
      pack_key: input.pack_key ?? existing?.pack_key ?? '',
      pack_bytes: input.pack_bytes ?? existing?.pack_bytes ?? '',
      version: (existing?.version ?? 0) + 1,
      updated_at: now,
      seq: this.nextSeq(schoolId),
    };
    this.packs.set(key, record);
    return CloudSyncStore.toPublic(record);
  }

  /** Packs changed after `since`, plus the new cursor. */
  async packsSince(schoolId: string, since?: string): Promise<{ packs: CloudPackRecord[]; cursor: string }> {
    const from = this.parseCursor(since);
    if (this.db) {
      const rows = await this.db.select().from(syncChanges).where(and(
        eq(syncChanges.schoolId, schoolId), eq(syncChanges.entityType, 'pack'), gt(syncChanges.id, from),
      )).orderBy(syncChanges.id);
      const [cursorRow] = await this.db.select({ cursor: max(syncChanges.id) }).from(syncChanges).where(and(
        eq(syncChanges.schoolId, schoolId), eq(syncChanges.entityType, 'pack'),
      ));
      return {
        packs: rows.map((row) => this.decodeStoredPack(row.payload as Record<string, unknown>)),
        cursor: String(cursorRow?.cursor ?? from),
      };
    }
    const packs = [...this.packs.values()]
      .filter((record) => record.seq > from && this.packs.get(`${schoolId}:${record.pack_id}`) === record)
      .sort((a, b) => a.seq - b.seq)
      .map(({ seq: _seq, ...record }) => record);
    return { packs, cursor: String(this.seq.get(schoolId) ?? 0) };
  }

  /**
   * Accept a batch of outbox events. Events without an `event_id` are rejected
   * so a school knows exactly which rows to retry.
   */
  receiveEvents(type: string, events: unknown[]): ReceiveEventsResult {
    const accepted: string[] = [];
    const rejected: string[] = [];
    for (const raw of events) {
      const event = raw as { event_id?: unknown };
      if (typeof event?.event_id === 'string' && event.event_id.length > 0) {
        accepted.push(event.event_id);
      } else {
        rejected.push('(missing event_id)');
      }
    }
    this.logger.debug(`Received ${accepted.length} ${type} events (${rejected.length} rejected)`);
    return { status: 'ok', accepted, rejected };
  }

  private static toPublic<T extends Versioned>(record: T): Omit<T, 'seq'> {
    const { seq: _seq, ...rest } = record;
    void _seq;
    return rest;
  }

  private parseCursor(since?: string): number {
    if (!since) return 0;
    const parsed = Number(since);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }

  private encryptionKey(): Uint8Array {
    const raw = process.env.PACK_KEY_ENCRYPTION_KEY;
    if (!raw) throw new Error('PACK_KEY_ENCRYPTION_KEY must be configured to persist exam pack keys');
    const key = /^[0-9a-f]{64}$/i.test(raw) ? Buffer.from(raw, 'hex') : Buffer.from(raw, 'base64');
    if (key.length !== 32) throw new Error('PACK_KEY_ENCRYPTION_KEY must encode exactly 32 bytes');
    return key;
  }

  private encryptPackKey(packKey: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.encryptionKey(), iv);
    const ciphertext = Buffer.concat([cipher.update(packKey, 'utf8'), cipher.final()]);
    return `v1.${iv.toString('base64')}.${cipher.getAuthTag().toString('base64')}.${ciphertext.toString('base64')}`;
  }

  private decodeStoredPack(payload: Record<string, unknown>): CloudPackRecord {
    const encrypted = payload['pack_key_enc'];
    let packKey = typeof payload['pack_key'] === 'string' ? payload['pack_key'] : '';
    if (typeof encrypted === 'string') {
      const [version, ivText, tagText, ciphertextText] = encrypted.split('.');
      if (version !== 'v1' || !ivText || !tagText || !ciphertextText) {
        throw new Error('Stored exam pack key has an invalid encrypted format');
      }
      const decipher = createDecipheriv('aes-256-gcm', this.encryptionKey(), Buffer.from(ivText, 'base64'));
      decipher.setAuthTag(Buffer.from(tagText, 'base64'));
      packKey = Buffer.concat([
        decipher.update(Buffer.from(ciphertextText, 'base64')),
        decipher.final(),
      ]).toString('utf8');
    }
    return {
      pack_id: String(payload['pack_id'] ?? ''),
      pack_key: packKey,
      pack_bytes: String(payload['pack_bytes'] ?? ''),
      version: Number(payload['version'] ?? 0),
      updated_at: String(payload['updated_at'] ?? ''),
    };
  }

  /** Clear all state (tests / demo reset). */
  reset(): void {
    this.seq.clear();
    this.roster.clear();
    this.packs.clear();
  }
}
