import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { SyncModule } from '../sync/sync.module';
import { PlatformController } from './platform.controller';
import { PlatformOwnerGuard } from './platform-owner.guard';
import { PlatformService } from './platform.service';
import { AdminInvitationClaimService } from './admin-invitation-claim.service';
import { AdminInvitationController } from './admin-invitation.controller';
import { DataPlaneClaimController } from './data-plane-claim.controller';
import { DataPlaneDirectoryController } from './data-plane-directory.controller';
import {
  ADMIN_INVITE_REPOSITORY,
  DrizzleAdminInviteRepository,
  DrizzlePlatformSchoolRepository,
  PLATFORM_SCHOOL_REPOSITORY,
} from './repositories';

const databaseUrl = process.env.DATABASE_URL;

/**
 * Platform Owner API (API spec 12.1). Needs the database, so like the device
 * lifecycle routes it is only mounted when `DATABASE_URL` is configured.
 */
@Module({
  imports: databaseUrl ? [AuthModule, SyncModule] : [],
  controllers: databaseUrl
    ? [PlatformController, AdminInvitationController, DataPlaneClaimController, DataPlaneDirectoryController]
    : [],
  providers: databaseUrl
    ? [
        PlatformService,
        AdminInvitationClaimService,
        PlatformOwnerGuard,
        { provide: PLATFORM_SCHOOL_REPOSITORY, useClass: DrizzlePlatformSchoolRepository },
        { provide: ADMIN_INVITE_REPOSITORY, useClass: DrizzleAdminInviteRepository },
      ]
    : [],
})
export class PlatformModule {}
