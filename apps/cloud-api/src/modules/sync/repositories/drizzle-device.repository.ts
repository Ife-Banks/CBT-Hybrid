import { Inject, Injectable } from '@nestjs/common';
import { desc, eq } from 'drizzle-orm';
import { schoolServers } from '@cbt/shared-types';
import type { DrizzleDB } from '../../../shared/database/drizzle.service';
import { DrizzleService } from '../../../shared/database/drizzle.service';
import { mapSchoolServer } from '../domain/mappers';
import type { CreateSchoolServerInput, HeartbeatInput, SchoolServerRecord } from '../domain/types';
import type { DeviceRepository } from './device.repository';

@Injectable()
export class DrizzleDeviceRepository implements DeviceRepository {
  constructor(@Inject(DrizzleService) private readonly drizzle: DrizzleService) {}

  private get db(): DrizzleDB {
    return this.drizzle.getDb();
  }

  async findById(id: string): Promise<SchoolServerRecord | null> {
    const [row] = await this.db
      .select()
      .from(schoolServers)
      .where(eq(schoolServers.id, id))
      .limit(1);
    return row ? mapSchoolServer(row) : null;
  }

  async findByKeyId(keyId: string): Promise<SchoolServerRecord | null> {
    const [row] = await this.db
      .select()
      .from(schoolServers)
      .where(eq(schoolServers.keyId, keyId))
      .limit(1);
    return row ? mapSchoolServer(row) : null;
  }

  async create(input: CreateSchoolServerInput): Promise<SchoolServerRecord> {
    const rows = await this.db
      .insert(schoolServers)
      .values({
        schoolId: input.schoolId,
        name: input.name,
        keyId: input.keyId,
        secret: input.secret,
        machineIdHash: input.machineIdHash,
        softwareVersion: input.softwareVersion,
        osVersion: input.osVersion,
        platform: input.platform,
        arch: input.arch,
        replacesDeviceId: input.replacesDeviceId ?? null,
        lastSeenAt: new Date(),
      })
      .returning();
    const row = rows[0];
    if (!row) throw new Error('Failed to create school server');
    return mapSchoolServer(row);
  }

  async recordHeartbeat(id: string, input: HeartbeatInput): Promise<void> {
    await this.db
      .update(schoolServers)
      .set({
        lastSeenAt: input.seenAt,
        updatedAt: input.seenAt,
        ...(input.softwareVersion !== undefined && { softwareVersion: input.softwareVersion }),
        ...(input.osVersion !== undefined && { osVersion: input.osVersion }),
        ...(input.platform !== undefined && { platform: input.platform }),
        ...(input.arch !== undefined && { arch: input.arch }),
        ...(input.cursor !== undefined && { cursor: input.cursor }),
        ...(input.lastBackupAt !== undefined && { lastBackupAt: input.lastBackupAt }),
        ...(input.lastBackupOk !== undefined && { lastBackupOk: input.lastBackupOk }),
        ...(input.diskFreeMb !== undefined && { diskFreeMb: input.diskFreeMb }),
        ...(input.dbSizeMb !== undefined && { dbSizeMb: input.dbSizeMb }),
        ...(input.clockOffsetMs !== undefined && { clockOffsetMs: input.clockOffsetMs }),
        ...(input.outboxPending !== undefined && { outboxPending: input.outboxPending }),
        ...(input.outboxRejected !== undefined && { outboxRejected: input.outboxRejected }),
        ...(input.outboxOldestPendingAt !== undefined && {
          outboxOldestPendingAt: input.outboxOldestPendingAt,
        }),
        ...(input.openSittings !== undefined && { openSittings: input.openSittings }),
      })
      .where(eq(schoolServers.id, id));
  }

  async revoke(id: string, at: Date): Promise<void> {
    await this.db
      .update(schoolServers)
      .set({ status: 'revoked', revokedAt: at, updatedAt: at })
      .where(eq(schoolServers.id, id));
  }

  async setPinResetPending(id: string, pending: boolean): Promise<void> {
    await this.db
      .update(schoolServers)
      .set({ pinResetPending: pending, updatedAt: new Date() })
      .where(eq(schoolServers.id, id));
  }

  async listBySchool(schoolId: string): Promise<SchoolServerRecord[]> {
    const rows = await this.db
      .select()
      .from(schoolServers)
      .where(eq(schoolServers.schoolId, schoolId))
      .orderBy(desc(schoolServers.createdAt));
    return rows.map(mapSchoolServer);
  }

  async listAll(): Promise<SchoolServerRecord[]> {
    const rows = await this.db.select().from(schoolServers).orderBy(desc(schoolServers.lastSeenAt));
    return rows.map(mapSchoolServer);
  }
}
