import { Module } from '@nestjs/common';
import { DrizzleSqliteService } from './drizzle-sqlite.service';

@Module({
  providers: [DrizzleSqliteService],
  exports: [DrizzleSqliteService],
})
export class DatabaseModule {}
