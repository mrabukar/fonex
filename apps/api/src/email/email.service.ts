import { Injectable, Logger } from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';
import {
  contactNotificationHtml,
  contactNotificationText,
  contactNotificationSubject,
  type ContactNotification,
} from './templates/contact-notification';
import {
  newOrderHtml,
  newOrderSubject,
  newOrderText,
  type NewOrder,
} from './templates/new-order';
import {
  payAccountHtml,
  payAccountSubject,
  payAccountText,
  paymentHtml,
  paymentSubject,
  paymentText,
  type PayAccountNews,
  type PaymentToCheck,
} from './templates/payments';

const REQUIRED_ENV_VARS = [
  'SMTP_HOST',
  'SMTP_PORT',
  'SMTP_USER',
  'SMTP_PASS',
  'CONTACT_NOTIFICATION_EMAIL',
] as const;

const adminUrl = (path: string) =>
  `${(process.env.WEB_ORIGIN ?? 'http://localhost:3000').split(',')[0].trim()}/admin/${path}`;

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly transporter: Transporter;
  private readonly sender: string;
  private readonly notificationEmail: string;
  private readonly orderEmail: string;

  constructor() {
    const missing = REQUIRED_ENV_VARS.filter((key) => !process.env[key]);
    if (missing.length > 0) {
      throw new Error(
        `EmailService is missing required environment variable(s): ${missing.join(', ')}. ` +
          'Set them in apps/api/.env and restart the server (env vars are only read at process startup).',
      );
    }

    this.transporter = createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
    this.sender = process.env.SMTP_USER!;
    this.notificationEmail = process.env.CONTACT_NOTIFICATION_EMAIL!;
    // One address, or several with commas.
    this.orderEmail =
      process.env.ORDER_NOTIFICATION_EMAIL || this.notificationEmail;
  }

  async sendContactNotification(message: ContactNotification) {
    const url = adminUrl(`enquiries?open=${message.id}`);

    await this.transporter.sendMail({
      from: `Fonex Supply Limited <${this.sender}>`,
      to: this.notificationEmail,
      replyTo: message.email ?? undefined,
      subject: contactNotificationSubject(message),
      html: contactNotificationHtml(message, url),
      text: contactNotificationText(message, url),
    });
  }

  async sendNewOrder(order: NewOrder) {
    const url = adminUrl(`orders/${order.number}`);

    await this.transporter.sendMail({
      from: `Fonex Supply Limited <${this.sender}>`,
      to: this.orderEmail,
      replyTo: order.customerEmail ?? undefined,
      subject: newOrderSubject(order),
      html: newOrderHtml(order, url),
      text: newOrderText(order, url),
    });
  }

  /** A customer says the money is sent. */
  async sendPaymentToCheck(payment: PaymentToCheck) {
    const url = adminUrl(`orders/${payment.number}`);

    await this.transporter.sendMail({
      from: `Fonex Supply Limited <${this.sender}>`,
      to: this.orderEmail,
      subject: paymentSubject(payment),
      html: paymentHtml(payment, url),
      text: paymentText(payment, url),
    });
  }

  /** Someone changed where customers send their money. */
  async sendPayAccountChanged(news: PayAccountNews) {
    const url = adminUrl('payments');

    await this.transporter.sendMail({
      from: `Fonex Supply Limited <${this.sender}>`,
      to: this.orderEmail,
      subject: payAccountSubject,
      html: payAccountHtml(news, url),
      text: payAccountText(news, url),
    });
  }
}
