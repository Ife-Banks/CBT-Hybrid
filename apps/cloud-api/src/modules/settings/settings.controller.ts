import { BadRequestException, Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { requireSchool } from '../../common/request-context';
import { CheckAbilities } from '../auth/decorators/check-abilities.decorator';
import { CurrentAuth } from '../auth/decorators/current-auth.decorator';
import type { AuthContext } from '../auth/domain/types';
import { AbilitiesGuard } from '../auth/guards/abilities.guard';
import { AuthGuard } from '../auth/guards/auth.guard';
import { schoolDomainPatchSchema, schoolSettingsPatchSchema } from './settings.dto';
import { SettingsService } from './settings.service';

/** School settings (API spec 11.3). School Admin only. */
@Controller('settings')
@UseGuards(AuthGuard, AbilitiesGuard)
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get('branding')
  @CheckAbilities({ action: 'read', subject: 'SchoolBranding' })
  async getBranding(@CurrentAuth() auth: AuthContext) {
    const settings = await this.settings.get(requireSchool(auth));
    return { branding: settings.branding };
  }

  @Get()
  @CheckAbilities({ action: 'read', subject: 'Setting' })
  async get(@CurrentAuth() auth: AuthContext) {
    const schoolId = requireSchool(auth);
    return this.settings.get(schoolId);
  }

  @Patch()
  @CheckAbilities({ action: 'manage', subject: 'Setting' })
  async patch(@CurrentAuth() auth: AuthContext, @Body() body: unknown) {
    const schoolId = requireSchool(auth);
    const dto = schoolSettingsPatchSchema.parse(body);
    return this.settings.update(schoolId, dto);
  }

  @Get('domain')
  @CheckAbilities({ action: 'read', subject: 'Setting' })
  async getDomain(@CurrentAuth() auth: AuthContext) {
    return this.settings.getDomain(requireSchool(auth));
  }

  @Patch('domain')
  @CheckAbilities({ action: 'manage', subject: 'Setting' })
  async setDomain(@CurrentAuth() auth: AuthContext, @Body() body: unknown) {
    const dto = schoolDomainPatchSchema.parse(body);
    const reserved = new Set([
      'www',
      'api',
      'admin',
      'app',
      'mail',
      'support',
      'status',
      'billing',
    ]);
    if (dto.subdomain && reserved.has(dto.subdomain)) {
      throw new BadRequestException('That subdomain is reserved');
    }
    return this.settings.setDomain(requireSchool(auth), dto.subdomain);
  }
}
