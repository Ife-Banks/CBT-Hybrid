import type { SchoolSummary } from '../domain/types';

/** DI token for {@link SchoolRepository}. */
export const SCHOOL_REPOSITORY = Symbol('SCHOOL_REPOSITORY');

/**
 * Minimal read of the `schools` row an activation response needs (API spec
 * 13.3). The full school administration surface lives elsewhere; sync only
 * needs the identity echoed back to the activating server.
 */
export interface SchoolRepository {
  findSummary(id: string): Promise<SchoolSummary | null>;
}
