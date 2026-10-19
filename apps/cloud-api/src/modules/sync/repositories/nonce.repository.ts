/** DI token for {@link NonceRepository}. */
export const NONCE_REPOSITORY = Symbol('NONCE_REPOSITORY');

/**
 * Replay protection for signed sync requests (API spec 13.2 step 3). The spec
 * suggests Redis with a TTL; this deployment has no Redis, so the cloud keeps a
 * rows table and prunes anything older than the replay window opportunistically.
 */
export interface NonceRepository {
  /**
   * Record a nonce for a key. Returns `false` when the same key/nonce pair was
   * already seen inside the replay window, which the caller treats as a replay.
   */
  register(keyId: string, nonce: string, at: Date): Promise<boolean>;
  /** Delete nonces seen before `cutoff`. */
  purgeBefore(cutoff: Date): Promise<void>;
}
