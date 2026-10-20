import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from '../auth/auth.module';
import { SyncController } from './sync.controller';
import { SyncDeviceController } from './sync-device.controller';
import { SyncAdminController } from './sync-admin.controller';
import { CloudSyncStore } from './sync.store';
import { ResultsModule } from '../results/results.module';
import { DatabaseModule } from '../../shared/database/database.module';
import {
  ACTIVATION_CODE_REPOSITORY,
  DEVICE_BACKUP_REPOSITORY,
  DEVICE_REPOSITORY,
  DrizzleActivationCodeRepository,
  DrizzleDeviceBackupRepository,
  DrizzleDeviceRepository,
  DrizzleNonceRepository,
  DrizzleReleaseRepository,
  DrizzleSchoolRepository,
  NONCE_REPOSITORY,
  RELEASE_REPOSITORY,
  SCHOOL_REPOSITORY,
} from './repositories';
import { SyncSignatureService } from './sync-signature.service';
import { SyncSignatureGuard } from './sync-signature.guard';
import { SyncActivationService } from './sync-activation.service';
import { SyncHeartbeatService } from './sync-heartbeat.service';
import { SyncBackupService } from './sync-backup.service';
import { SyncDeviceAdminService } from './sync-device-admin.service';

const databaseUrl = process.env.DATABASE_URL;

/**
 * Sync API (API spec section 13). The delta/intake routes run from an in-memory
 * store so they are available without a database; the device lifecycle routes
 * (activate, heartbeat, backups) need the database and are only mounted when
 * `DATABASE_URL` is configured.
 */
@Module({
  imports: databaseUrl
    ? [ConfigModule, ResultsModule, DatabaseModule, AuthModule]
    : [ConfigModule, ResultsModule],
  controllers: databaseUrl
    ? [SyncController, SyncDeviceController, SyncAdminController]
    : [SyncController],
  providers: databaseUrl
    ? [
        CloudSyncStore,
        { provide: DEVICE_REPOSITORY, useClass: DrizzleDeviceRepository },
        { provide: ACTIVATION_CODE_REPOSITORY, useClass: DrizzleActivationCodeRepository },
        { provide: RELEASE_REPOSITORY, useClass: DrizzleReleaseRepository },
        { provide: DEVICE_BACKUP_REPOSITORY, useClass: DrizzleDeviceBackupRepository },
        { provide: NONCE_REPOSITORY, useClass: DrizzleNonceRepository },
        { provide: SCHOOL_REPOSITORY, useClass: DrizzleSchoolRepository },
        SyncSignatureService,
        SyncSignatureGuard,
        SyncActivationService,
        SyncHeartbeatService,
        SyncBackupService,
        SyncDeviceAdminService,
      ]
    : [CloudSyncStore],
  exports: databaseUrl
    ? [CloudSyncStore, SyncDeviceAdminService, RELEASE_REPOSITORY]
    : [CloudSyncStore],
})
export class SyncModule {}
