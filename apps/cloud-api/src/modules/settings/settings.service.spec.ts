import { beforeEach, describe, expect, it } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { SettingsService } from './settings.service';
import { InMemorySchoolSettingsRepository } from './settings.repository';
import { DEFAULT_SCHOOL_SETTINGS } from './settings.types';
import { InMemoryUserRepository } from '../auth/repositories/user.repository';

const SCHOOL = 'school-1';

describe('SettingsService', () => {
  let repository: InMemorySchoolSettingsRepository;
  let users: InMemoryUserRepository;
  let service: SettingsService;

  beforeEach(() => {
    repository = new InMemorySchoolSettingsRepository();
    users = new InMemoryUserRepository();
    service = new SettingsService(repository, users);
  });

  it('returns the documented defaults for a school with no settings', async () => {
    expect(await service.get(SCHOOL)).toEqual(DEFAULT_SCHOOL_SETTINGS);
  });

  it('merges a patch over the stored settings and the defaults', async () => {
    await service.update(SCHOOL, {
      release_policy: 'class_teacher',
      paid_message_monthly_cap: 1000,
    });
    const settings = await service.get(SCHOOL);
    expect(settings.release_policy).toBe('class_teacher');
    expect(settings.paid_message_monthly_cap).toBe(1000);
    // untouched keys keep their defaults
    expect(settings.notify_on_remark).toBe(DEFAULT_SCHOOL_SETTINGS.notify_on_remark);
  });

  it('merges nested objects key-by-key', async () => {
    await service.update(SCHOOL, { paid_channels_enabled: { sms: true } });
    await service.update(SCHOOL, { paid_channels_enabled: { whatsapp: true } });
    expect((await service.get(SCHOOL)).paid_channels_enabled).toEqual({
      sms: true,
      whatsapp: true,
    });
  });

  it('stores and merges school branding without replacing sibling branding values', async () => {
    await service.update(SCHOOL, { branding: { school_name: 'Jaimurie Academy', primary_color: '#AA22CC' } });
    await service.update(SCHOOL, { branding: { secondary_color: '#123456' } });
    expect((await service.get(SCHOOL)).branding).toEqual({
      school_name: 'Jaimurie Academy',
      logo_url: null,
      primary_color: '#aa22cc',
      secondary_color: '#123456',
    });
  });

  it('rejects invalid branding colors and non-HTTP logo URLs', async () => {
    await expect(service.update(SCHOOL, { branding: { primary_color: 'blue' } })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.update(SCHOOL, { branding: { logo_url: 'javascript:alert(1)' } })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('preserves settings keys owned by other modules', async () => {
    repository.seed(SCHOOL, { something_else: 'keep me' });
    await service.update(SCHOOL, { strict_seats: true });
    expect((await repository.get(SCHOOL))?.something_else).toBe('keep me');
  });

  it('rejects an invalid value', async () => {
    await expect(
      service.update(SCHOOL, { release_policy: 'everyone' as never }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.update(SCHOOL, { paid_message_monthly_cap: -1 })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('reserves and disables a unique school subdomain', async () => {
    await expect(service.setDomain(SCHOOL, 'jaimurie')).resolves.toEqual({
      subdomain: 'jaimurie',
      enabled: true,
    });
    expect(await service.getDomain(SCHOOL)).toEqual({ subdomain: 'jaimurie', enabled: true });
    await expect(service.setDomain('school-2', 'jaimurie')).rejects.toThrow(
      'Subdomain is already in use',
    );
    await service.setDomain(SCHOOL, null);
    expect(await service.getDomain(SCHOOL)).toEqual({ subdomain: null, enabled: false });
  });
});
