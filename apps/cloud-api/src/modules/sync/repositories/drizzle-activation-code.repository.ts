import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { activationCodes } from '@cbt/shared-types';
import type { DrizzleDB } from '../../../shared/database/drizzle.service';
import { DrizzleService } from '../../../shared/database/drizzle.service';
import { mapActivationCode } from '../domain/mappers';
import type { ActivationCodeRecord, CreateActivationCodeInput } from '../domain/types';
import type { ActivationCodeRepository } from './activation-code.repository';

@Injectable()
export class DrizzleActivationCodeRepository implements ActivationCodeRepository {
  constructor(@Inject(DrizzleService) private readonly drizzle: DrizzleService) {}

  private get db(): DrizzleDB {
    return this.drizzle.getDb();
  }

  async issue(input: CreateActivationCodeInput): Promise<ActivationCodeRecord> {
    const rows = await this.db
      .insert(activationCodes)
      .values({
        codeHash: input.codeHash,
        schoolId: input.schoolId,
        deviceName: input.deviceName,
        replacesDeviceId: input.replacesDeviceId,
        createdBy: input.createdBy,
        expiresAt: input.expiresAt,
      })
      .returning();
    const row = rows[0];
    if (!row) throw new Error('Failed to issue activation code');
    return mapActivationCode(row);
  }

  async findByHash(codeHash: string): Promise<ActivationCodeRecord | null> {
    const [row] = await this.db
      .select()
      .from(activationCodes)
      .where(eq(activationCodes.codeHash, codeHash))
      .limit(1);
    return row ? mapActivationCode(row) : null;
  }

  async markUsed(id: string, deviceId: string, at: Date): Promise<void> {
    await this.db
      .update(activationCodes)
      .set({ usedAt: at, usedByDeviceId: deviceId })
      .where(eq(activationCodes.id, id));
  }
}
