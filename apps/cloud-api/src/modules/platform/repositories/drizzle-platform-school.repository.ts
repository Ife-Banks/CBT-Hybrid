import { Inject, Injectable } from '@nestjs/common';
import { and, eq, count, desc, sql } from 'drizzle-orm';
import { gradeScales, schools, students } from '@cbt/shared-types';
import { DrizzleService, type DrizzleDB } from '../../../shared/database/drizzle.service';
import {
  DEFAULT_GRADE_BANDS,
  type CreateSchoolInput,
  type SchoolRecord,
  type UpdateSchoolInput,
} from '../domain/types';
import type { PlatformSchoolRepository } from './platform-school.repository';

/** School administration for the platform owner (API spec 12.1). */
@Injectable()
export class DrizzlePlatformSchoolRepository implements PlatformSchoolRepository {
  constructor(@Inject(DrizzleService) private readonly drizzle: DrizzleService) {}

  private get db(): DrizzleDB {
    return this.drizzle.getDb();
  }

  async list(): Promise<SchoolRecord[]> {
    const rows = await this.db.select().from(schools).orderBy(desc(schools.createdAt));
    return rows.map(mapSchool);
  }

  async findById(id: string): Promise<SchoolRecord | null> {
    const [row] = await this.db.select().from(schools).where(eq(schools.id, id)).limit(1);
    return row ? mapSchool(row) : null;
  }

  async findByCode(code: string): Promise<SchoolRecord | null> {
    const [row] = await this.db.select().from(schools).where(eq(schools.code, code)).limit(1);
    return row ? mapSchool(row) : null;
  }

  async create(input: CreateSchoolInput): Promise<SchoolRecord> {
    return this.db.transaction(async (tx) => {
      const [created] = await tx
        .insert(schools)
        .values({
          code: input.code,
          name: input.name,
          timezone: input.timezone,
          status: 'active',
          maxStudents: input.studentCap ?? 1000,
          licenceExpires: dateOrNull(input.licenceExpiresOn),
          settings: {
            plan: input.plan,
            state: input.state,
            contact_email: input.contactEmail,
            hosting_mode: input.hostingMode,
            // This is deliberately a status, not an assertion that the data plane
            // already exists. Provisioning is completed by a later workflow.
            hosting_setup_status:
              input.hostingMode === 'vendor_hosted_isolated'
                ? 'provisioning_required'
                : 'awaiting_school_endpoint',
          },
        })
        .returning();
      if (!created) throw new Error('Failed to create school');

      // A new school gets the default grade scale (US-1.1).
      const [scale] = await tx
        .insert(gradeScales)
        .values({
          schoolId: created.id,
          name: 'Default',
          bands: DEFAULT_GRADE_BANDS,
          isDefault: true,
        })
        .returning();

      const [updated] = await tx
        .update(schools)
        .set({ gradeScaleId: scale?.id ?? null })
        .where(eq(schools.id, created.id))
        .returning();

      return mapSchool(updated ?? created);
    });
  }

  async update(
    id: string,
    patch: UpdateSchoolInput & { settings?: Record<string, unknown> },
  ): Promise<SchoolRecord> {
    const values: Partial<typeof schools.$inferInsert> = { updatedAt: new Date() };
    if (patch.name !== undefined) values.name = patch.name;
    if (patch.code !== undefined) values.code = patch.code;
    if (patch.timezone !== undefined) values.timezone = patch.timezone;
    if (patch.studentCap !== undefined) values.maxStudents = patch.studentCap;
    if (patch.licenceExpiresOn !== undefined) {
      values.licenceExpires = dateOrNull(patch.licenceExpiresOn);
    }
    if (patch.status !== undefined) values.status = patch.status;
    if (patch.settings !== undefined) values.settings = patch.settings;

    const [row] = await this.db.update(schools).set(values).where(eq(schools.id, id)).returning();
    if (!row) throw new Error(`School ${id} disappeared during update`);
    return mapSchool(row);
  }

  async countStudents(id: string): Promise<number> {
    const [row] = await this.db
      .select({ value: count() })
      .from(students)
      .where(and(eq(students.schoolId, id), eq(students.status, 'active')));
    return Number(row?.value ?? 0);
  }

  async claimDataPlaneEndpoint(
    schoolId: string,
    tokenHash: string,
    endpoint: string,
    protocolVersion: number,
    publicKey: string,
    verifiedAt: Date,
  ): Promise<boolean> {
    const rows = await this.db
      .update(schools)
      .set({
        settings: sql`settings || jsonb_build_object(
          'hosting_setup_status', 'ready',
          'data_plane_claim_token_hash', NULL,
          'data_plane_claim_expires_at', NULL,
          'data_plane_protocol_version', ${protocolVersion},
          'data_plane_public_key', ${publicKey},
          'data_plane_verified_at', ${verifiedAt.toISOString()}
        )`,
        updatedAt: verifiedAt,
      })
      .where(
        and(
          eq(schools.id, schoolId),
          sql`settings->>'hosting_mode' IN ('school_managed', 'vendor_hosted_isolated')`,
          sql`settings->>'data_plane_endpoint' = ${endpoint}`,
          sql`settings->>'data_plane_claim_token_hash' = ${tokenHash}`,
          sql`(settings->>'data_plane_claim_expires_at')::timestamptz > ${verifiedAt.toISOString()}::timestamptz`,
        ),
      )
      .returning({ id: schools.id });
    return rows.length === 1;
  }
}

function mapSchool(row: typeof schools.$inferSelect): SchoolRecord {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    status: row.status,
    timezone: row.timezone,
    gradeScaleId: row.gradeScaleId,
    maxStudents: row.maxStudents,
    licenceExpires: row.licenceExpires,
    settings: (row.settings as Record<string, unknown> | null) ?? {},
    hostingMode: hostingModeFromSettings(row.settings),
    hostingSetupStatus: hostingSetupStatusFromSettings(row.settings),
    dataPlaneEndpoint: stringFromSettings(row.settings, 'data_plane_endpoint'),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function hostingModeFromSettings(settings: unknown) {
  const value = (settings as Record<string, unknown> | null)?.hosting_mode;
  return value === 'vendor_hosted_isolated' || value === 'school_managed'
    ? value
    : 'legacy_shared';
}

function hostingSetupStatusFromSettings(settings: unknown) {
  const value = (settings as Record<string, unknown> | null)?.hosting_setup_status;
  return value === 'provisioning_required' ||
    value === 'awaiting_school_endpoint' ||
    value === 'endpoint_verification_required' ||
    value === 'challenge_issued' ||
    value === 'ready'
    ? value
    : 'legacy_shared';
}

function stringFromSettings(settings: unknown, key: string): string | undefined {
  const value = (settings as Record<string, unknown> | null)?.[key];
  return typeof value === 'string' ? value : undefined;
}

function dateOrNull(value: string | null): Date | null {
  return value ? new Date(`${value}T00:00:00.000Z`) : null;
}
