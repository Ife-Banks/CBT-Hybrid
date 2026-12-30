import { Module } from '@nestjs/common';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';
import {
  DrizzleStudentRepository,
  DrizzleStudentCodeRepository,
  DrizzleGuardianRepository,
  DrizzleGuardianshipRepository,
  DrizzleInvitationRepository,
} from './repositories';
import { DatabaseModule } from '../../shared/database/database.module';
import { AuthModule } from '../auth/auth.module';
import { SyncStorageModule } from '../sync/sync-storage.module';
import { ClassSubjectsController } from './class-subjects.controller';

@Module({
  imports: [
    ...(process.env.DATABASE_URL ? [DatabaseModule] : []),
    AuthModule,
    ...(process.env.DATABASE_URL ? [SyncStorageModule] : []),
  ],
  controllers: process.env.DATABASE_URL ? [UsersController, ClassSubjectsController] : [],
  providers: [
    ...(process.env.DATABASE_URL ? [UsersService] : []),
    ...(process.env.DATABASE_URL
      ? [
          DrizzleStudentRepository,
          DrizzleStudentCodeRepository,
          DrizzleGuardianRepository,
          DrizzleGuardianshipRepository,
          DrizzleInvitationRepository,
        ]
      : []),
  ],
  exports: process.env.DATABASE_URL ? [UsersService] : [],
})
export class UsersModule {}
