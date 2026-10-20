import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../shared/database/database.module';
import { CONSOLE_AUDIT_REPOSITORY } from './console-audit.repository';
import { ConsoleAuditService } from './console-audit.service';
import { DrizzleConsoleAuditRepository } from './drizzle-console-audit.repository';

/**
 * Local audit trail. Kept apart from the console module so backups and updates
 * can record their actions without importing the whole console API.
 */
@Module({
  imports: [DatabaseModule],
  providers: [
    ConsoleAuditService,
    { provide: CONSOLE_AUDIT_REPOSITORY, useClass: DrizzleConsoleAuditRepository },
  ],
  exports: [ConsoleAuditService],
})
export class AuditModule {}
