import nodemailer from 'nodemailer';
import { config } from '../config/index.js';

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface EmailProvider {
  sendEmail(message: EmailMessage): Promise<{ sent: boolean; mode: 'smtp' | 'dev_console' | 'misconfigured' }>;
}

export class NodemailerEmailProvider implements EmailProvider {
  async sendEmail(message: EmailMessage): Promise<{ sent: boolean; mode: 'smtp' | 'dev_console' | 'misconfigured' }> {
    const { host, port, user, pass, from } = config.smtp;

    if (!host || !user || !pass) {
      if (config.isProduction) {
        console.error(
          '[EmailProvider] SMTP is not configured in production (SMTP_HOST/SMTP_USER/SMTP_PASS missing). Email not sent.'
        );
        return { sent: false, mode: 'misconfigured' };
      }
      console.log('──────────────────────────────────────────────────────────');
      console.log(`[EmailProvider:DEV_CONSOLE] To: ${message.to}`);
      console.log(`Subject: ${message.subject}`);
      console.log(message.text);
      console.log('──────────────────────────────────────────────────────────');
      return { sent: true, mode: 'dev_console' };
    }

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });

    await transporter.sendMail({
      from,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });

    return { sent: true, mode: 'smtp' };
  }
}

export const emailProvider: EmailProvider = new NodemailerEmailProvider();
