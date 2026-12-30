import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from '../auth/auth.module';
import { SyncController } from './sync.controller';
import { SyncDeviceController } from './sync-device.controller';
import { SyncAdminController } from './sync-admin.controller';
import { SyncStorageModule } from './sync-storage.module';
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

/** Sync delta and device routes require a database-backed signed device registry. */
@Module({
  imports: databaseUrl
    ? [ConfigModule, ResultsModule, DatabaseModule, AuthModule, SyncStorageModule]
    : [ConfigModule, ResultsModule, SyncStorageModule],
  controllers: databaseUrl
    ? [SyncController, SyncDeviceController, SyncAdminController]
    : [SyncController],
  providers: databaseUrl
    ? [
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
    : [SyncSignatureGuard],
  exports: databaseUrl
    ? [SyncStorageModule, SyncDeviceAdminService, RELEASE_REPOSITORY]
    : [SyncStorageModule],
})
export class SyncModule {}
