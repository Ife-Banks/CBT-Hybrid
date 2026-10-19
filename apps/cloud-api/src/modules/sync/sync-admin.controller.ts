import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UnprocessableEntityException,
  UseGuards,
} from '@nestjs/common';
import { requireSchool } from '../../common/request-context';
import { AuditService } from '../auth/audit/audit.service';
import { CheckAbilities } from '../auth/decorators/check-abilities.decorator';
import { CurrentAuth } from '../auth/decorators/current-auth.decorator';
import type { AuthContext } from '../auth/domain/types';
import { AbilitiesGuard } from '../auth/guards/abilities.guard';
import { AuthGuard } from '../auth/guards/auth.guard';
import { SyncDeviceAdminService, type IssueCodeBody } from './sync-device-admin.service';

/**
 * School server administration (API spec 12.2). School Admin and Platform Owner
 * only: the school admin is confined to their school, the platform owner passes
 * `school_id` where the route takes one. Nothing here reveals a device secret.
 */
@Controller('sync-devices')
@UseGuards(AuthGuard, AbilitiesGuard)
export class SyncAdminController {
  constructor(
    private readonly admin: SyncDeviceAdminService,
    private readonly audit: AuditService,
  ) {}

  /** POST /sync-devices/activation-codes - mint a one-time code (US-1.4). */
  @Post('activation-codes')
  @HttpCode(HttpStatus.CREATED)
  @CheckAbilities({ action: 'manage', subject: 'Device' })
  async issueActivationCode(@CurrentAuth() auth: AuthContext, @Body() body: IssueCodeBody) {
    const schoolId = scopedSchool(auth, body.school_id);
    if (!schoolId) {
      throw new UnprocessableEntityException({
        code: 'VALIDATION_FAILED',
        detail: 'school_id is required for a platform owner',
      });
    }

    const issued = await this.admin.issueActivationCode(schoolId, body, auth.user.id);
    this.audit.record({
      action: 'device.activation_code_issued',
      outcome: 'success',
      actorUserId: auth.user.id,
      actorRole: auth.user.role,
      schoolId,
      targetType: 'Device',
      detail: { device_name: issued.device_name },
    });
    return issued;
  }

  /** GET /sync-devices - status of this school's servers. */
  @Get()
  @CheckAbilities({ action: 'read', subject: 'Device' })
  async list(@CurrentAuth() auth: AuthContext, @Query('school_id') schoolId?: string) {
    return this.admin.list(scopedSchool(auth, schoolId));
  }

  /** POST /sync-devices/:id/revoke - revoke the device keys (US-1.6). */
  @Post(':id/revoke')
  @HttpCode(HttpStatus.NO_CONTENT)
  @CheckAbilities({ action: 'manage', subject: 'Device' })
  async revoke(@CurrentAuth() auth: AuthContext, @Param('id') id: string): Promise<void> {
    await this.admin.revoke(scopedSchool(auth), id);
    this.audit.record({
      action: 'device.revoked',
      outcome: 'success',
      actorUserId: auth.user.id,
      actorRole: auth.user.role,
      schoolId: auth.user.schoolId,
      targetType: 'Device',
      targetId: id,
    });
  }

  /** POST /sync-devices/:id/pin-reset-code - console PIN reset code (BR-20). */
  @Post(':id/pin-reset-code')
  @HttpCode(HttpStatus.OK)
  @CheckAbilities({ action: 'manage', subject: 'Device' })
  async pinResetCode(@CurrentAuth() auth: AuthContext, @Param('id') id: string) {
    const result = await this.admin.pinResetCode(scopedSchool(auth), id);
    this.audit.record({
      action: 'device.pin_reset_code_issued',
      outcome: 'success',
      actorUserId: auth.user.id,
      actorRole: auth.user.role,
      schoolId: auth.user.schoolId,
      targetType: 'Device',
      targetId: id,
      detail: { valid_until: result.valid_until },
    });
    return result;
  }

  /** GET /sync-devices/:id/backups - backups the server uploaded. */
  @Get(':id/backups')
  @CheckAbilities({ action: 'read', subject: 'Device' })
  async listBackups(@CurrentAuth() auth: AuthContext, @Param('id') id: string) {
    return this.admin.listBackups(scopedSchool(auth), id);
  }
}

/**
 * The school a request is scoped to. A platform owner has no school, so they
 * pass `school_id` (body or query); omitting it means "all schools" on reads.
 */
function scopedSchool(auth: AuthContext, requested?: unknown): string | null {
  if (auth.user.role === 'platform_owner') {
    return typeof requested === 'string' && requested.trim().length > 0 ? requested.trim() : null;
  }
  return requireSchool(auth);
}
