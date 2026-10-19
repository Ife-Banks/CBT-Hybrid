import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../shared/database/database.module';
import { BackupModule } from '../backup/backup.module';
import { SyncModule } from '../sync/sync.module';
import { DrizzleMetaRepository } from '../exam/repositories/drizzle-meta.repository';
import { META_REPOSITORY } from '../exam/repositories/meta.repository';
import { ACTIVATION_HTTP, ActivationService } from './activation.service';
import { DeviceSecretModule } from './device-secret.module';
import { MACHINE_ID_HASH, machineIdHash } from './machine-identity';
import { SetupController } from './setup.controller';
import { SetupService } from './setup.service';
import { WebController } from './web.controller';

/**
 * First-run setup (spec 6.3 step 8): the `/setup` page, the console/activating
 * endpoints behind it, and the two HTML pages the operator opens by hand.
 *
 * It also owns the replacement-server restore: activation reports that the
 * cloud holds the dead server's last backup, and `POST /setup/restore-from-cloud`
 * downloads it and hands it to the guarded restore (API spec 13.9).
 */
@Module({
  imports: [DatabaseModule, DeviceSecretModule, BackupModule, SyncModule],
  controllers: [SetupController, WebController],
  providers: [
    SetupService,
    ActivationService,
    { provide: META_REPOSITORY, useClass: DrizzleMetaRepository },
    { provide: ACTIVATION_HTTP, useValue: globalThis.fetch.bind(globalThis) },
    { provide: MACHINE_ID_HASH, useValue: machineIdHash },
  ],
  exports: [SetupService, ActivationService, DeviceSecretModule],
})
export class SetupModule {}
