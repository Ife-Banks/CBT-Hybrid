import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { schools } from '@cbt/shared-types';
import type { DrizzleDB } from '../../../shared/database/drizzle.service';
import { DrizzleService } from '../../../shared/database/drizzle.service';
import type { SchoolSummary } from '../domain/types';
import type { SchoolRepository } from './school.repository';

@Injectable()
export class DrizzleSchoolRepository implements SchoolRepository {
  constructor(@Inject(DrizzleService) private readonly drizzle: DrizzleService) {}

  private get db(): DrizzleDB {
    return this.drizzle.getDb();
  }

  async findSummary(id: string): Promise<SchoolSummary | null> {
    const [row] = await this.db
      .select({
        id: schools.id,
        code: schools.code,
        name: schools.name,
        timezone: schools.timezone,
      })
      .from(schools)
      .where(eq(schools.id, id))
      .limit(1);
    return row ?? null;
  }
}
