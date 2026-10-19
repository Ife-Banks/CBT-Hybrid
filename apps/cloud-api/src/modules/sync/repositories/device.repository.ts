import type { CreateSchoolServerInput, HeartbeatInput, SchoolServerRecord } from '../domain/types';

/** DI token for {@link DeviceRepository}. */
export const DEVICE_REPOSITORY = Symbol('DEVICE_REPOSITORY');

/** School servers (devices) known to the cloud (API spec 12.2, 13.3). */
export interface DeviceRepository {
  findById(id: string): Promise<SchoolServerRecord | null>;
  /** Look up the device that owns a signing key id (API spec 13.2). */
  findByKeyId(keyId: string): Promise<SchoolServerRecord | null>;
  create(input: CreateSchoolServerInput): Promise<SchoolServerRecord>;
  /** Merge the latest heartbeat into the device row (API spec 13.8). */
  recordHeartbeat(id: string, input: HeartbeatInput): Promise<void>;
  revoke(id: string, at: Date): Promise<void>;
  setPinResetPending(id: string, pending: boolean): Promise<void>;
  listBySchool(schoolId: string): Promise<SchoolServerRecord[]>;
  listAll(): Promise<SchoolServerRecord[]>;
}
