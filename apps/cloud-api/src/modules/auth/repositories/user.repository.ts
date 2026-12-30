import { Injectable } from '@nestjs/common';
import { ConflictException } from '@nestjs/common';
import { normalisePhone } from '@cbt/exam-core';
import type { UserRecord } from '../domain/types';

/** Injection token for {@link UserRepository}. */
export const USER_REPOSITORY = Symbol('USER_REPOSITORY');

export interface PublicSchoolTenant {
  id: string;
  code: string;
  name: string;
  logoAssetId: string | null;
  branding: {
    school_name: string | null;
    logo_url: string | null;
    primary_color: string;
    secondary_color: string;
  };
}

/**
 * Persistence port for users. Phase 2 ships an in-memory implementation; the
 * Drizzle implementation replaces it in Phase 3 without changing callers.
 */
export interface UserRepository {
  findById(id: string): Promise<UserRecord | null>;
  /** Look up by email (case-insensitive) or phone (E.164). */
  findByIdentifier(identifier: string, tenantSlug?: string): Promise<UserRecord | null>;
  getSchoolSubdomain(schoolId: string): Promise<{ subdomain: string | null; enabled: boolean }>;
  setSchoolSubdomain(schoolId: string, subdomain: string | null): Promise<void>;
  findSchoolBySubdomain(subdomain: string): Promise<PublicSchoolTenant | null>;
  findByEmail(email: string): Promise<UserRecord | null>;
  findByPhone(phone: string): Promise<UserRecord | null>;
  create(user: UserRecord): Promise<void>;
  save(user: UserRecord): Promise<void>;
  listBySchool(schoolId: string): Promise<UserRecord[]>;
}

/** Normalise an identifier to an email (lower-cased) or E.164 phone. */
export function normaliseIdentifier(identifier: string): { email: string } | { phone: string } {
  const trimmed = identifier.trim();
  if (trimmed.includes('@')) {
    return { email: trimmed.toLowerCase() };
  }
  // `normalisePhone` accepts local (NG) and international forms. An invalid
  // number is returned as-is so the lookup simply finds nothing.
  return { phone: normalisePhone(trimmed) ?? trimmed };
}

@Injectable()
export class InMemoryUserRepository implements UserRepository {
  private readonly users = new Map<string, UserRecord>();
  private readonly subdomains = new Map<string, string>();

  async findById(id: string): Promise<UserRecord | null> {
    return this.users.get(id) ?? null;
  }

  async findByIdentifier(identifier: string, tenantSlug?: string): Promise<UserRecord | null> {
    const normalised = normaliseIdentifier(identifier);
    const matches = [...this.users.values()].filter((user) => {
      const registeredSlug = [...this.subdomains].find(([, schoolId]) => schoolId === user.schoolId)?.[0];
      if (tenantSlug && registeredSlug !== tenantSlug.toLowerCase())
        return false;
      return 'email' in normalised
        ? user.email?.toLowerCase() === normalised.email
        : user.phone === normalised.phone;
    });
    // Never pick an arbitrary account when an identifier is shared by schools.
    return matches.length === 1 ? cloneUser(matches[0]!) : null;
  }

  async getSchoolSubdomain(
    schoolId: string,
  ): Promise<{ subdomain: string | null; enabled: boolean }> {
    const subdomain = [...this.subdomains].find(([, id]) => id === schoolId)?.[0] ?? null;
    return { subdomain, enabled: subdomain !== null };
  }

  async setSchoolSubdomain(schoolId: string, subdomain: string | null): Promise<void> {
    for (const [slug, id] of this.subdomains) {
      if (id === schoolId || slug !== subdomain) continue;
      throw new ConflictException('Subdomain is already in use');
    }
    for (const [slug, id] of this.subdomains) if (id === schoolId) this.subdomains.delete(slug);
    if (subdomain) this.subdomains.set(subdomain, schoolId);
  }

  async findSchoolBySubdomain(subdomain: string): Promise<PublicSchoolTenant | null> {
    const schoolId = [...this.subdomains].find(([slug]) => slug === subdomain)?.[1];
    if (!schoolId) return null;
    const user = [...this.users.values()].find(
      (candidate) => candidate.schoolId === schoolId && candidate.school,
    );
    if (!user?.school) return null;
    return {
      id: schoolId,
      code: user.school.code,
      name: user.school.name,
      logoAssetId: null,
      branding: { school_name: null, logo_url: null, primary_color: '#2563eb', secondary_color: '#0f172a' },
    };
  }

  async findByEmail(email: string): Promise<UserRecord | null> {
    const wanted = email.trim().toLowerCase();
    for (const user of this.users.values()) {
      if (user.email && user.email.toLowerCase() === wanted) return user;
    }
    return null;
  }

  async findByPhone(phone: string): Promise<UserRecord | null> {
    for (const user of this.users.values()) {
      if (user.phone && user.phone === phone) return user;
    }
    return null;
  }

  async create(user: UserRecord): Promise<void> {
    if (this.users.has(user.id)) {
      throw new Error(`user ${user.id} already exists`);
    }
    this.users.set(user.id, cloneUser(user));
  }

  async save(user: UserRecord): Promise<void> {
    this.users.set(user.id, cloneUser(user));
  }

  async listBySchool(schoolId: string): Promise<UserRecord[]> {
    return [...this.users.values()].filter((user) => user.schoolId === schoolId).map(cloneUser);
  }

  /** Drop every user. Test and local-development helper. */
  clear(): void {
    this.users.clear();
    this.subdomains.clear();
  }
}

/** Defensive copy so callers cannot mutate stored state by reference. */
function cloneUser(user: UserRecord): UserRecord {
  return {
    ...user,
    school: user.school ? { ...user.school } : null,
    recoveryCodeHashes: [...user.recoveryCodeHashes],
    lockedUntil: user.lockedUntil ? new Date(user.lockedUntil) : null,
    passwordChangedAt: user.passwordChangedAt ? new Date(user.passwordChangedAt) : null,
    createdAt: new Date(user.createdAt),
    updatedAt: new Date(user.updatedAt),
  };
}
