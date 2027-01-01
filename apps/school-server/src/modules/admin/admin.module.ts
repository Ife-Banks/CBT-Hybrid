import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { SyncModule } from '../sync/sync.module';
import { ConsoleAuthModule } from '../console/console-auth.module';

@Module({
  imports: [SyncModule, ConsoleAuthModule],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
