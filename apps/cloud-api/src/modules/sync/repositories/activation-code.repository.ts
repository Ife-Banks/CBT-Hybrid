import type { ActivationCodeRecord, CreateActivationCodeInput } from '../domain/types';

/** DI token for {@link ActivationCodeRepository}. */
export const ACTIVATION_CODE_REPOSITORY = Symbol('ACTIVATION_CODE_REPOSITORY');

/**
 * One-time activation codes (API spec 12.2, 13.3). Only the SHA-256 of a code
 * is stored, so a read of the table cannot reveal a usable credential.
 */
export interface ActivationCodeRepository {
  issue(input: CreateActivationCodeInput): Promise<ActivationCodeRecord>;
  findByHash(codeHash: string): Promise<ActivationCodeRecord | null>;
  markUsed(id: string, deviceId: string, at: Date): Promise<void>;
}
