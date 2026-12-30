import type { CreateSchoolInput, SchoolRecord, UpdateSchoolInput } from '../domain/types';

/** DI token for {@link PlatformSchoolRepository}. */
export const PLATFORM_SCHOOL_REPOSITORY = Symbol('PLATFORM_SCHOOL_REPOSITORY');

/**
 * Persistence for the Platform Owner's school administration (API spec 12.1).
 * The API is only mounted with a database configured, so there is no in-memory
 * implementation; tests use their own fake.
 */
export interface PlatformSchoolRepository {
  /** Every school, newest first. */
  list(): Promise<SchoolRecord[]>;
  findById(id: string): Promise<SchoolRecord | null>;
  findByCode(code: string): Promise<SchoolRecord | null>;
  /**
   * Create a school together with its default grade scale (US-1.1), in one
   * transaction, and point the school at that scale.
   */
  create(input: CreateSchoolInput): Promise<SchoolRecord>;
  /** Write the given fields and return the updated row. */
  update(
    id: string,
    patch: UpdateSchoolInput & { settings?: Record<string, unknown> },
  ): Promise<SchoolRecord>;
  /** Active students in the school; decides whether `code` may change. */
  countStudents(id: string): Promise<number>;
  /** Atomically consumes a live one-time claim and marks the registered endpoint ready. */
  claimDataPlaneEndpoint(
    schoolId: string,
    tokenHash: string,
    endpoint: string,
    protocolVersion: number,
    publicKey: string,
    verifiedAt: Date,
  ): Promise<boolean>;
}
