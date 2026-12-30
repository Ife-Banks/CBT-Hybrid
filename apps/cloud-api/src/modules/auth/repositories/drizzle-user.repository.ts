import { ConflictException, Injectable } from '@nestjs/common';
import { eq, and, or, sql } from 'drizzle-orm';
import { DrizzleService } from '../../../shared/database/drizzle.service';
import { users, schools } from '@cbt/shared-types';
import type { UserRecord } from '../domain/types';
import { toUserRecord } from '../domain/mappers';
import { UserRepository } from './user.repository';

/**
 * Drizzle-backed implementation of UserRepository.
 * Replaces InMemoryUserRepository when database is configured.
 */
@Injectable()
export class DrizzleUserRepository implements UserRepository {
  constructor(private readonly drizzle: DrizzleService) {}

  async findById(id: string): Promise<UserRecord | null> {
    const db = this.drizzle.getDb();
    const rows = await db
      .select({
        user: users,
        school: schools,
      })
      .from(users)
      .leftJoin(schools, eq(users.schoolId, schools.id))
      .where(eq(users.id, id))
      .limit(1);
    const row = rows[0];
    return row ? toUserRecord(row.user, row.school) : null;
  }

  async findByIdentifier(identifier: string, tenantSlug?: string): Promise<UserRecord | null> {
    const db = this.drizzle.getDb();
    const identifierCondition = or(
      eq(users.email, identifier.trim().toLowerCase()),
      eq(users.phoneE164, identifier),
    );
    const whereCondition = tenantSlug
      ? and(
          identifierCondition,
          sql`(${schools.settings}->>'subdomain' = ${tenantSlug} AND ${schools.settings}->>'subdomain_enabled' = 'true')`,
        )
      : identifierCondition;
    const rows = await db
      .select({
        user: users,
        school: schools,
      })
      .from(users)
      .leftJoin(schools, eq(users.schoolId, schools.id))
      .where(whereCondition)
      .limit(2);
    if (!tenantSlug && rows.length > 1) return null;
    const row = rows[0];
    return row ? toUserRecord(row.user, row.school) : null;
  }

  async getSchoolSubdomain(
    schoolId: string,
  ): Promise<{ subdomain: string | null; enabled: boolean }> {
    const [row] = await this.drizzle
      .getDb()
      .select({ settings: schools.settings })
      .from(schools)
      .where(eq(schools.id, schoolId))
      .limit(1);
    const settings = (row?.settings as Record<string, unknown> | null) ?? {};
    const enabled = settings.subdomain_enabled === true;
    return {
      subdomain: enabled && typeof settings.subdomain === 'string' ? settings.subdomain : null,
      enabled,
    };
  }

  async setSchoolSubdomain(schoolId: string, subdomain: string | null): Promise<void> {
    const value = JSON.stringify({ subdomain, subdomain_enabled: Boolean(subdomain) });
    try {
      const rows = await this.drizzle
        .getDb()
        .update(schools)
        .set({
          settings: sql`coalesce(${schools.settings}, '{}'::jsonb) || ${value}::jsonb`,
          updatedAt: new Date(),
        })
        .where(eq(schools.id, schoolId))
        .returning({ id: schools.id });
      if (!rows[0]) throw new Error(`school ${schoolId} not found`);
    } catch (error) {
      if ((error as { code?: string }).code === '23505') {
        throw new ConflictException('Subdomain is already in use');
      }
      throw error;
    }
  }

  async findSchoolBySubdomain(subdomain: string) {
    const [row] = await this.drizzle
      .getDb()
      .select({
        id: schools.id,
        code: schools.code,
        name: schools.name,
        logoAssetId: schools.logoAssetId,
        settings: schools.settings,
      })
      .from(schools)
      .where(
        sql`${schools.settings}->>'subdomain' = ${subdomain} AND ${schools.settings}->>'subdomain_enabled' = 'true'`,
      )
      .limit(1);
    if (!row) return null;
    const settings = (row.settings as Record<string, unknown> | null) ?? {};
    const branding = (settings.branding as Record<string, unknown> | undefined) ?? {};
    return {
      id: row.id,
      code: row.code,
      name: row.name,
      logoAssetId: row.logoAssetId,
      branding: {
        school_name: typeof branding.school_name === 'string' ? branding.school_name : null,
        logo_url: typeof branding.logo_url === 'string' ? branding.logo_url : null,
        primary_color: typeof branding.primary_color === 'string' ? branding.primary_color : '#2563eb',
        secondary_color: typeof branding.secondary_color === 'string' ? branding.secondary_color : '#0f172a',
      },
    };
  }

  async findByEmail(email: string): Promise<UserRecord | null> {
    const db = this.drizzle.getDb();
    const rows = await db
      .select({
        user: users,
        school: schools,
      })
      .from(users)
      .leftJoin(schools, eq(users.schoolId, schools.id))
      .where(eq(users.email, email))
      .limit(1);
    const row = rows[0];
    return row ? toUserRecord(row.user, row.school) : null;
  }

  async findByPhone(phone: string): Promise<UserRecord | null> {
    const db = this.drizzle.getDb();
    const rows = await db
      .select({
        user: users,
        school: schools,
      })
      .from(users)
      .leftJoin(schools, eq(users.schoolId, schools.id))
      .where(eq(users.phoneE164, phone))
      .limit(1);
    const row = rows[0];
    return row ? toUserRecord(row.user, row.school) : null;
  }

  async save(user: UserRecord): Promise<void> {
    const db = this.drizzle.getDb();
    await db
      .update(users)
      .set({
        passwordHash: user.passwordHash,
        status: user.status === 'suspended' ? 'suspended' : 'active',
        totpSecret: user.totpSecret,
        recoveryCodeHashes: user.recoveryCodeHashes,
        failedLoginAttempts: user.failedLoginAttempts,
        lockedUntil: user.lockedUntil,
        lastLoginAt: user.lastLoginAt,
        mustChangePassword: user.mustChangePassword,
        passwordChangedAt: user.passwordChangedAt,
        preferences: user.preferences,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));
  }

  async create(user: UserRecord): Promise<void> {
    const db = this.drizzle.getDb();
    await db.insert(users).values({
      id: user.id,
      schoolId: user.schoolId,
      role: user.role,
      fullName: user.fullName,
      email: user.email,
      phoneE164: user.phone,
      passwordHash: user.passwordHash,
      status: user.status === 'suspended' ? 'suspended' : 'active',
      totpSecret: user.totpSecret,
      recoveryCodeHashes: user.recoveryCodeHashes,
      failedLoginAttempts: user.failedLoginAttempts,
      lockedUntil: user.lockedUntil,
      lastLoginAt: user.lastLoginAt,
      mustChangePassword: user.mustChangePassword,
      passwordChangedAt: user.passwordChangedAt,
      preferences: user.preferences,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    });
  }

  async listBySchool(schoolId: string): Promise<UserRecord[]> {
    const db = this.drizzle.getDb();
    const rows = await db
      .select({
        user: users,
        school: schools,
      })
      .from(users)
      .leftJoin(schools, eq(users.schoolId, schools.id))
      .where(eq(users.schoolId, schoolId));
    return rows.map((row) => toUserRecord(row.user, row.school));
  }
}
