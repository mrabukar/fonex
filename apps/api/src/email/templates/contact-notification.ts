import type { ContactInput } from '@fonex/shared';
import { cell, emailPage, escapeHtml, heading, phoneText } from './layout';

export type ContactNotification = Omit<ContactInput, 'productId'> & {
  id: string;
  createdAt: Date | string;
  productName: string | null;
};

const about = (message: ContactNotification) =>
  message.productName ?? message.interest;

export const contactNotificationSubject = (message: ContactNotification) =>
  `New message from ${message.name}: ${about(message)}`;

export function contactNotificationHtml(
  message: ContactNotification,
  url: string,
): string {
  return emailPage({
    kind: 'New message',
    title: `Answer ${message.name}`,
    at: message.createdAt,
    button: 'Open the message',
    url,
    body: `
                <div style="${cell}padding-bottom:18px;">
                  ${heading('Customer')}
                  ${escapeHtml(message.name)}<br />
                  <a href="tel:${escapeHtml(message.phone)}" style="color:#1A1C74;font-weight:bold;">${escapeHtml(phoneText(message.phone))}</a>${message.email ? `<br />${escapeHtml(message.email)}` : ''}
                </div>
                <div style="${cell}padding-bottom:18px;">
                  ${heading(message.productName ? 'Product' : 'About')}
                  ${escapeHtml(about(message))}
                </div>
                <div style="${cell}">
                  ${heading('Message')}
                  <div style="white-space:pre-wrap;overflow-wrap:anywhere;">${escapeHtml(message.message)}</div>
                </div>`,
  });
}

export function contactNotificationText(
  message: ContactNotification,
  url: string,
): string {
  return [
    `New message from ${message.name}: ${phoneText(message.phone)}`,
    message.email,
    `${message.productName ? 'Product' : 'About'}: ${about(message)}`,
    '',
    message.message,
    '',
    `Open the message: ${url}`,
  ]
    .filter((line) => line !== null)
    .join('\n');
}
