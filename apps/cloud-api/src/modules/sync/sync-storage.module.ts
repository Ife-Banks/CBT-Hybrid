import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../shared/database/database.module';
import { CloudSyncStore } from './sync.store';

const databaseUrl = process.env.DATABASE_URL;

@Module({
  imports: databaseUrl ? [DatabaseModule] : [],
  providers: [CloudSyncStore],
  exports: [CloudSyncStore],
})
export class SyncStorageModule {}
