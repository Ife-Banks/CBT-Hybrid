import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CheckAbilities } from '../auth/decorators/check-abilities.decorator';
import { CurrentAuth } from '../auth/decorators/current-auth.decorator';
import type { AuthContext } from '../auth/domain/types';
import { AbilitiesGuard } from '../auth/guards/abilities.guard';
import { AuthGuard } from '../auth/guards/auth.guard';
import { PlatformOwnerGuard } from './platform-owner.guard';
import {
  createSchoolSchema,
  inviteAdminSchema,
  publishReleaseSchema,
  registerSchoolEndpointSchema,
  updateSchoolSchema,
} from './platform.dto';
import { PlatformService } from './platform.service';

/**
 * Platform Owner API (API spec 12.1). Fleet-wide school, device and release
 * administration. The platform owner has no school, so none of these routes
 * call `requireSchool`; `PlatformOwnerGuard` keeps school users out.
 */
@Controller('platform')
@UseGuards(AuthGuard, PlatformOwnerGuard, AbilitiesGuard)
export class PlatformController {
  constructor(private readonly platform: PlatformService) {}

  /** GET /platform/schools - every school and its licence. */
  @Get('schools')
  @CheckAbilities({ action: 'manage', subject: 'School' })
  async listSchools() {
    return this.platform.listSchools();
  }

  /** POST /platform/schools - create a school with its default grade scale. */
  @Post('schools')
  @HttpCode(HttpStatus.CREATED)
  @CheckAbilities({ action: 'manage', subject: 'School' })
  async createSchool(@CurrentAuth() auth: AuthContext, @Body() body: unknown) {
    return this.platform.createSchool(createSchoolSchema.parse(body), auth);
  }

  /** GET /platform/schools/:id - one school, with its student count. */
  @Get('schools/:id')
  @CheckAbilities({ action: 'manage', subject: 'School' })
  async getSchool(@Param('id') id: string) {
    return this.platform.getSchool(id);
  }

  /** PATCH /platform/schools/:id - licence, plan, state, cap, expiry, status. */
  @Patch('schools/:id')
  @CheckAbilities({ action: 'manage', subject: 'Licence' })
  async updateSchool(
    @CurrentAuth() auth: AuthContext,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.platform.updateSchool(id, updateSchoolSchema.parse(body), auth);
  }

  /** Register a school-managed API origin; routing stays disabled pending verification. */
  @Post('schools/:id/data-plane/endpoint')
  @HttpCode(HttpStatus.OK)
  @CheckAbilities({ action: 'manage', subject: 'School' })
  async registerSchoolEndpoint(
    @CurrentAuth() auth: AuthContext,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.platform.registerSchoolEndpoint(id, registerSchoolEndpointSchema.parse(body), auth);
  }

  /** Issue a one-time token for the school API to claim the registered origin. */
  @Post('schools/:id/data-plane/challenge')
  @HttpCode(HttpStatus.OK)
  @CheckAbilities({ action: 'manage', subject: 'School' })
  async issueSchoolEndpointChallenge(
    @CurrentAuth() auth: AuthContext,
    @Param('id') id: string,
  ) {
    return this.platform.issueSchoolEndpointChallenge(id, auth);
  }

  /** POST /platform/schools/:id/admins - invite the first School Admin. */
  @Post('schools/:id/admins')
  @HttpCode(HttpStatus.CREATED)
  @CheckAbilities({ action: 'create', subject: 'Invitation' })
  async inviteAdmin(
    @CurrentAuth() auth: AuthContext,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.platform.inviteAdmin(id, inviteAdminSchema.parse(body), auth);
  }

  /** GET /platform/devices - every school server, with health flags. */
  @Get('devices')
  @CheckAbilities({ action: 'manage', subject: 'Device' })
  async listDevices() {
    return this.platform.listDevices();
  }

  /** GET /platform/devices/:id - one server, its heartbeat and outbox state. */
  @Get('devices/:id')
  @CheckAbilities({ action: 'manage', subject: 'Device' })
  async getDevice(@Param('id') id: string) {
    return this.platform.getDevice(id);
  }

  /** POST /platform/devices/:id/revoke - revoke a lost or replaced server. */
  @Post('devices/:id/revoke')
  @HttpCode(HttpStatus.NO_CONTENT)
  @CheckAbilities({ action: 'manage', subject: 'Device' })
  async revokeDevice(@CurrentAuth() auth: AuthContext, @Param('id') id: string): Promise<void> {
    await this.platform.revokeDevice(id, auth);
  }

  /** GET /platform/releases - published builds, newest first. */
  @Get('releases')
  @CheckAbilities({ action: 'manage', subject: 'Platform' })
  async listReleases() {
    return this.platform.listReleases();
  }

  /** POST /platform/releases - publish a build for upgrade offers. */
  @Post('releases')
  @HttpCode(HttpStatus.CREATED)
  @CheckAbilities({ action: 'manage', subject: 'Platform' })
  async publishRelease(@CurrentAuth() auth: AuthContext, @Body() body: unknown) {
    return this.platform.publishRelease(publishReleaseSchema.parse(body), auth);
  }
}
