import type { DeviceBackupRecord, RecordBackupInput } from '../domain/types';

/** DI token for {@link DeviceBackupRepository}. */
export const DEVICE_BACKUP_REPOSITORY = Symbol('DEVICE_BACKUP_REPOSITORY');

/** Backups uploaded by a school server (API spec 12.2, 13.9). */
export interface DeviceBackupRepository {
  /** Insert or replace the row for a given device/name pair. */
  upsert(input: RecordBackupInput): Promise<DeviceBackupRecord>;
  findLatest(deviceId: string): Promise<DeviceBackupRecord | null>;
  findByDeviceAndName(deviceId: string, name: string): Promise<DeviceBackupRecord | null>;
  /** Oldest first, so the pruner can delete the excess. */
  listByDevice(deviceId: string): Promise<DeviceBackupRecord[]>;
  deleteById(id: string): Promise<void>;
}
