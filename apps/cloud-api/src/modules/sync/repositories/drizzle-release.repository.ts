import { Inject, Injectable } from '@nestjs/common';
import { desc, eq } from 'drizzle-orm';
import { softwareReleases } from '@cbt/shared-types';
import type { DrizzleDB } from '../../../shared/database/drizzle.service';
import { DrizzleService } from '../../../shared/database/drizzle.service';
import { mapSoftwareRelease } from '../domain/mappers';
import type { PublishReleaseInput, ReleaseChannel, SoftwareReleaseRecord } from '../domain/types';
import type { ReleaseRepository } from './release.repository';

@Injectable()
export class DrizzleReleaseRepository implements ReleaseRepository {
  constructor(@Inject(DrizzleService) private readonly drizzle: DrizzleService) {}

  private get db(): DrizzleDB {
    return this.drizzle.getDb();
  }

  async latest(channel: ReleaseChannel): Promise<SoftwareReleaseRecord | null> {
    const [row] = await this.db
      .select()
      .from(softwareReleases)
      .where(eq(softwareReleases.channel, channel))
      .orderBy(desc(softwareReleases.publishedAt))
      .limit(1);
    return row ? mapSoftwareRelease(row) : null;
  }

  async publish(input: PublishReleaseInput): Promise<SoftwareReleaseRecord> {
    const rows = await this.db
      .insert(softwareReleases)
      .values({
        version: input.version,
        channel: input.channel,
        downloadUrl: input.downloadUrl,
        sha256: input.sha256,
        minSupported: input.minSupported,
        notes: input.notes,
        publishedBy: input.publishedBy,
      })
      .onConflictDoUpdate({
        target: [softwareReleases.version, softwareReleases.channel],
        set: {
          downloadUrl: input.downloadUrl,
          sha256: input.sha256,
          minSupported: input.minSupported,
          notes: input.notes,
          publishedAt: new Date(),
          publishedBy: input.publishedBy,
        },
      })
      .returning();
    const row = rows[0];
    if (!row) throw new Error('Failed to publish release');
    return mapSoftwareRelease(row);
  }

  async list(): Promise<SoftwareReleaseRecord[]> {
    const rows = await this.db
      .select()
      .from(softwareReleases)
      .orderBy(desc(softwareReleases.publishedAt));
    return rows.map(mapSoftwareRelease);
  }
}
