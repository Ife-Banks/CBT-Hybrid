import { Injectable } from '@nestjs/common';
import nodemailer, { type Transporter } from 'nodemailer';
import { ConfigService } from '../../common/config/config.service';
import type { NotificationRecord } from '../results/domain/types';

/** SMTP sender for score-free parent result notices. */
@Injectable()
export class EmailNotificationTransport {
  private readonly transporter: Transporter | null;

  constructor(private readonly config: ConfigService) {
    this.transporter = config.smtpUrl ? nodemailer.createTransport(config.smtpUrl) : null;
  }

  get configured(): boolean {
    return this.transporter !== null;
  }

  async send(record: NotificationRecord, recipient: string): Promise<void> {
    if (!this.transporter) throw new Error('SMTP_URL is not configured');
    const updated = record.template === 'result_updated';
    await this.transporter.sendMail({
      from: this.config.mailFrom,
      to: recipient,
      subject: updated ? 'An exam result was updated' : 'Exam results are available',
      text: updated
        ? `A school has updated an exam result. Sign in to the parent portal to review it: ${this.config.publicUrl}/parent`
        : `Exam results are now available. Sign in to the parent portal to review them: ${this.config.publicUrl}/parent`,
    });
  }
}
