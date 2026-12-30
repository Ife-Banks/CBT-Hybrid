import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import { NotificationsService, chooseChannel } from './notifications.service';
import { InMemoryNotificationRepository } from './repositories/notification.repository';
import { SettingsService } from '../settings/settings.service';
import { InMemorySchoolSettingsRepository } from '../settings/settings.repository';

const SCHOOL = 'school-1';

describe('NotificationsService', () => {
  let repository: InMemoryNotificationRepository;
  let service: NotificationsService;

  beforeEach(() => {
    repository = new InMemoryNotificationRepository();
    service = new NotificationsService(repository);
  });

  it('chooses email, then sms, then in-app by contact details', () => {
    expect(
      chooseChannel({ id: 'g', schoolId: SCHOOL, userId: null, fullName: 'G', email: 'a@b.c', phoneE164: null }),
    ).toBe('email');
    expect(
      chooseChannel({ id: 'g', schoolId: SCHOOL, userId: null, fullName: 'G', email: null, phoneE164: '+234' }),
    ).toBe('sms');
    expect(
      chooseChannel({ id: 'g', schoolId: SCHOOL, userId: null, fullName: 'G', email: null, phoneE164: null }),
    ).toBe('in_app');
  });

  it('honours explicit parent preferences', () => {
    const guardian = {
      id: 'g',
      schoolId: SCHOOL,
      userId: null,
      fullName: 'G',
      email: 'a@b.c',
      phoneE164: '+234',
    };
    expect(chooseChannel(guardian, { inApp: true, email: false })).toBe('in_app');
    expect(chooseChannel(guardian, { whatsapp: true })).toBe('whatsapp');
  });

  it('queues a score-free release notification', async () => {
    const record = await service.queueResultsReleased({
      schoolId: SCHOOL,
      guardian: {
        id: 'g1',
        schoolId: SCHOOL,
        userId: 'u1',
        fullName: 'Parent',
        email: 'parent@example.com',
        phoneE164: null,
      },
      studentId: 'student-1',
      resultId: 'result-1',
    });
    expect(record.template).toBe('results_released');
    expect(record.channel).toBe('email');
    expect(record.status).toBe('queued');
    expect(JSON.stringify(record.payload)).not.toMatch(/percent|score/);
  });

  it('lists, retries and marks notifications read', async () => {
    const created = await service.enqueue({
      schoolId: SCHOOL,
      channel: 'in_app',
      template: 'results_released',
      payload: {},
    });
    await repository.update(created.id, { status: 'failed', error: 'boom' });

    const failed = await service.listLog(SCHOOL, { status: 'failed' });
    expect(failed).toHaveLength(1);
    const retried = await service.retry(SCHOOL, created.id);
    expect(retried.status).toBe('sent');

    const read = await service.markRead(created.id);
    expect(read.readAt).toBeInstanceOf(Date);
  });

  it('rejects retrying a notification from another school', async () => {
    const created = await service.enqueue({
      schoolId: SCHOOL,
      channel: 'in_app',
      template: 'x',
      payload: {},
    });
    await expect(service.retry('school-2', created.id)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('counts paid-channel messages for the usage report', async () => {
    await service.enqueue({ schoolId: SCHOOL, channel: 'email', template: 'x', payload: {} });
    await service.enqueue({ schoolId: SCHOOL, channel: 'sms', template: 'x', payload: {} });
    await service.enqueue({ schoolId: SCHOOL, channel: 'whatsapp', template: 'x', payload: {} });
    const usage = await service.usage(SCHOOL);
    expect(usage.paidMessages).toBe(2);
    expect(usage.cap).toBeGreaterThan(0);
  });

  it('marks durable in-app messages delivered without requiring an external provider', async () => {
    await service.enqueue({ schoolId: SCHOOL, channel: 'in_app', template: 'x', payload: {} });
    const sent = await service.dispatchQueued(SCHOOL);
    expect(sent).toBe(1);
    const queued = await service.listLog(SCHOOL, { status: 'queued' });
    expect(queued).toHaveLength(0);
  });

  it('sends a score-free email when SMTP is configured', async () => {
    const send = vi.fn().mockResolvedValue(undefined);
    const transport = { configured: true, send };
    const withEmail = new NotificationsService(repository, undefined, transport as never);
    const record = await withEmail.queueResultsReleased({
      schoolId: SCHOOL,
      guardian: {
        id: 'g-email',
        schoolId: SCHOOL,
        userId: null,
        fullName: 'Parent',
        email: 'parent@example.com',
        phoneE164: null,
      },
      studentId: 'student-1',
      resultId: 'result-1',
    });

    expect(send).toHaveBeenCalledWith(expect.objectContaining({ template: 'results_released' }), 'parent@example.com');
    expect(record.status).toBe('sent');
    expect(record.sentAt).toBeInstanceOf(Date);
    expect(JSON.stringify(send.mock.calls[0])).not.toMatch(/score|percent/);
  });

  it('records SMTP failure and allows the existing retry flow', async () => {
    const send = vi.fn().mockRejectedValueOnce(new Error('private provider details'));
    const withEmail = new NotificationsService(repository, undefined, { configured: true, send } as never);
    const record = await withEmail.queueResultsReleased({
      schoolId: SCHOOL,
      guardian: {
        id: 'g-fail', schoolId: SCHOOL, userId: null, fullName: 'Parent',
        email: 'parent@example.com', phoneE164: null,
      },
      studentId: 'student-2',
    });
    expect(record.status).toBe('failed');
    expect(record.error).not.toContain('private provider details');
    expect(record.attempts).toBe(1);
  });

  it('downgrades a disabled paid channel to email (BR-21)', async () => {
    const settings = new SettingsService(new InMemorySchoolSettingsRepository());
    const gated = new NotificationsService(repository, settings);
    const record = await gated.queueResultsReleased({
      schoolId: SCHOOL,
      guardian: {
        id: 'g1',
        schoolId: SCHOOL,
        userId: 'u1',
        fullName: 'Parent',
        email: 'parent@example.com',
        phoneE164: '+2348000000000',
      },
      studentId: 'student-1',
      prefs: { whatsapp: true },
    });
    expect(record.channel).toBe('email');
    expect(record.payload).toMatchObject({ downgraded_from: 'whatsapp' });
  });

  it('downgrades a paid channel once the monthly cap is reached (BR-21)', async () => {
    const settingsRepo = new InMemorySchoolSettingsRepository();
    const settings = new SettingsService(settingsRepo);
    await settings.update(SCHOOL, {
      paid_channels_enabled: { sms: true },
      paid_message_monthly_cap: 1,
    });
    await service.enqueue({ schoolId: SCHOOL, channel: 'sms', template: 'x', payload: {} });

    const gated = new NotificationsService(repository, settings);
    const record = await gated.queueResultsReleased({
      schoolId: SCHOOL,
      guardian: {
        id: 'g1',
        schoolId: SCHOOL,
        userId: 'u1',
        fullName: 'Parent',
        email: 'parent@example.com',
        phoneE164: '+2348000000000',
      },
      studentId: 'student-1',
      prefs: { sms: true },
    });
    expect(record.channel).toBe('email');
    expect(record.payload).toMatchObject({ downgraded_from: 'sms' });
  });

  it('only marks a guardian own notification read', async () => {
    const created = await service.enqueue({
      schoolId: SCHOOL,
      guardianId: 'guardian-1',
      channel: 'in_app',
      template: 'x',
      payload: {},
    });
    await expect(
      service.markReadForGuardian(SCHOOL, 'guardian-2', created.id),
    ).rejects.toBeInstanceOf(NotFoundException);
    const read = await service.markReadForGuardian(SCHOOL, 'guardian-1', created.id);
    expect(read.readAt).toBeInstanceOf(Date);
  });
});
