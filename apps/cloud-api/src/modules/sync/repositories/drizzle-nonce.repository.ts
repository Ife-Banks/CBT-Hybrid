import { Inject, Injectable } from '@nestjs/common';
import { lt } from 'drizzle-orm';
import { deviceNonces } from '@cbt/shared-types';
import type { DrizzleDB } from '../../../shared/database/drizzle.service';
import { DrizzleService } from '../../../shared/database/drizzle.service';
import type { NonceRepository } from './nonce.repository';

@Injectable()
export class DrizzleNonceRepository implements NonceRepository {
  constructor(@Inject(DrizzleService) private readonly drizzle: DrizzleService) {}

  private get db(): DrizzleDB {
    return this.drizzle.getDb();
  }

  async register(keyId: string, nonce: string, at: Date): Promise<boolean> {
    const rows = await this.db
      .insert(deviceNonces)
      .values({ keyId, nonce, seenAt: at })
      .onConflictDoNothing({ target: [deviceNonces.keyId, deviceNonces.nonce] })
      .returning({ id: deviceNonces.id });
    return rows.length > 0;
  }

  async purgeBefore(cutoff: Date): Promise<void> {
    await this.db.delete(deviceNonces).where(lt(deviceNonces.seenAt, cutoff));
  }
}
