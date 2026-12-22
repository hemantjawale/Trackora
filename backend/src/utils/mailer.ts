import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env';

let cachedTransporter: Transporter | null = null;

function getSmtpTransporter(): Transporter | null {
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
    return null;
  }
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
  }
  return cachedTransporter;
}

export interface SendEmailInput {
  toEmail: string;
  toName?: string;
  subject: string;
  text: string;
  html?: string;
}

export interface SendEmailResult {
  status: 'SENT' | 'SIMULATED' | 'FAILED';
  provider: 'brevo' | 'smtp' | 'simulated';
  previewUrl?: string | null;
}

export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  // 1. Prefer Brevo Transactional Email API when configured
  if (env.BREVO_API_KEY) {
    try {
      const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': env.BREVO_API_KEY,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          sender: {
            email: env.BREVO_SENDER_EMAIL,
            name: env.BREVO_SENDER_NAME,
          },
          to: [
            {
              email: input.toEmail,
              ...(input.toName ? { name: input.toName } : {}),
            },
          ],
          subject: input.subject,
          textContent: input.text,
          ...(input.html ? { htmlContent: input.html } : {}),
        }),
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        console.error('Brevo API error:', response.status, errorText);
        return { status: 'FAILED', provider: 'brevo' };
      }

      return { status: 'SENT', provider: 'brevo' };
    } catch (err) {
      console.error('Brevo request failed:', err);
      return { status: 'FAILED', provider: 'brevo' };
    }
  }

  // 2. Fallback to SMTP if configured
  const transporter = getSmtpTransporter();
  if (transporter) {
    try {
      const info = await transporter.sendMail({
        from: env.SMTP_FROM,
        to: input.toEmail,
        subject: input.subject,
        text: input.text,
        ...(input.html ? { html: input.html } : {}),
      });
      return {
        status: 'SENT',
        provider: 'smtp',
        previewUrl: nodemailer.getTestMessageUrl(info) || null,
      };
    } catch (err) {
      console.error('SMTP email failed:', err);
      return { status: 'FAILED', provider: 'smtp' };
    }
  }

  // 3. Simulated fallback for local/dev without credentials
  return { status: 'SIMULATED', provider: 'simulated' };
}
