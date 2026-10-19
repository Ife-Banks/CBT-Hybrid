import type { PublishReleaseInput, ReleaseChannel, SoftwareReleaseRecord } from '../domain/types';

/** DI token for {@link ReleaseRepository}. */
export const RELEASE_REPOSITORY = Symbol('RELEASE_REPOSITORY');

/** Software releases that heartbeats offer (API spec 12.1, 13.8). */
export interface ReleaseRepository {
  /** Newest release on a channel, or null when none has been published. */
  latest(channel: ReleaseChannel): Promise<SoftwareReleaseRecord | null>;
  publish(input: PublishReleaseInput): Promise<SoftwareReleaseRecord>;
  list(): Promise<SoftwareReleaseRecord[]>;
}
