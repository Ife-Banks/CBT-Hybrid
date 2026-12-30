import { Controller, Get, NotFoundException, Req } from '@nestjs/common';
import { ConfigService } from '../../common/config/config.service';
import { Public } from '../../common/decorators/public.decorator';
import type { AuthRequest } from '../auth/http/request';
import { SettingsService } from './settings.service';

/** Public, non-sensitive school branding resolved from the requested subdomain. */
@Controller('tenant')
export class TenantController {
  constructor(
    private readonly settings: SettingsService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Get()
  async getTenant(@Req() request: AuthRequest) {
    const slug = this.tenantSlug(request.headers.host);
    if (!slug) return { tenant: null };
    const tenant = await this.settings.resolvePublicTenant(slug);
    if (!tenant) throw new NotFoundException('School not found');
    return {
      tenant: {
        id: tenant.id,
        code: tenant.code,
        name: tenant.name,
        logo_asset_id: tenant.logoAssetId,
        branding: tenant.branding,
      },
    };
  }

  private tenantSlug(hostHeader: string | string[] | undefined): string | undefined {
    const host = (typeof hostHeader === 'string' ? hostHeader : '')
      .split(':')[0]
      ?.trim()
      .toLowerCase();
    const base = String(this.config.get('APP_BASE_DOMAIN')).toLowerCase();
    if (!host || host === base || host === 'localhost' || /^\d+(\.\d+){3}$/.test(host))
      return undefined;
    const suffix = `.${base}`;
    if (!host.endsWith(suffix)) return undefined;
    const slug = host.slice(0, -suffix.length);
    return /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])?$/.test(slug) ? slug : undefined;
  }
}
