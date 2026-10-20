import { Module } from '@nestjs/common';
import { ConsoleAuthGuard } from './console-auth.guard';
import { ConsoleSessionService } from './console-session.service';

/**
 * Console bearer-token sessions shared by the console, backup and update APIs.
 */
@Module({
  providers: [ConsoleSessionService, ConsoleAuthGuard],
  exports: [ConsoleSessionService, ConsoleAuthGuard],
})
export class ConsoleAuthModule {}
