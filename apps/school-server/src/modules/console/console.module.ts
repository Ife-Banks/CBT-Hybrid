import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../shared/database/database.module';
import { AuditModule } from '../audit/audit.module';
import { BackupModule } from '../backup/backup.module';
import { SetupModule } from '../setup/setup.module';
import { SyncModule } from '../sync/sync.module';
import { ConsoleAuthModule } from './console-auth.module';
import { ConsoleController } from './console.controller';
import { ConsoleService } from './console.service';
import { ExamModule } from '../exam/exam.module';
import {
  CATALOG_REPOSITORY,
  DrizzleCatalogRepository,
  DrizzleMetaRepository,
  DrizzlePackRepository,
  META_REPOSITORY,
  PACK_REPOSITORY,
} from '../exam/repositories';

/**
 * Invigilator Console API (API spec section 17).
 * Provides PIN sign-in, overview/readiness dashboard, and sitting management.
 */
@Module({
  imports: [DatabaseModule, BackupModule, SetupModule, SyncModule, ExamModule, AuditModule, ConsoleAuthModule],
  controllers: [ConsoleController],
  providers: [
    ConsoleService,
    { provide: CATALOG_REPOSITORY, useClass: DrizzleCatalogRepository },
    { provide: META_REPOSITORY, useClass: DrizzleMetaRepository },
    { provide: PACK_REPOSITORY, useClass: DrizzlePackRepository },
  ],
  exports: [ConsoleService],
})
export class ConsoleModule {}
