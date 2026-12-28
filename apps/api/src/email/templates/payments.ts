import {
  cell,
  emailPage,
  escapeHtml,
  heading,
  money,
  phoneText,
} from './layout';

export type PaymentToCheck = {
  number: string;
  customerName: string;
  method: string;
  dueCents: number;
  from: string;
  /** The shop's number. Null when it isn't known any more. */
  to: string | null;
};

export const paymentSubject = (p: PaymentToCheck) =>
  `Check ${money(p.dueCents)} with ${p.method}, order ${p.number}`;

export const paymentHtml = (p: PaymentToCheck, url: string) =>
  emailPage({
    kind: `Order ${p.number}`,
    title: `${p.customerName} says ${money(p.dueCents)} is sent`,
    at: new Date(),
    button: 'Check the payment',
    url,
    body: `
                <div style="${cell}">
                  ${heading(`Look for this in the shop’s ${escapeHtml(p.method)}`)}
                  <b>${money(p.dueCents)}</b> from <b>${escapeHtml(phoneText(p.from))}</b>${p.to ? ` to ${escapeHtml(phoneText(p.to))}` : ''}
                  <p style="margin:14px 0 0;">Look in the account itself. A screenshot or a message from the customer isn’t proof.</p>
                </div>`,
  });

export const paymentText = (p: PaymentToCheck, url: string) =>
  [
    `${p.customerName} says ${money(p.dueCents)} is sent for order ${p.number}.`,
    `Look in the shop’s ${p.method} for ${money(p.dueCents)} from ${phoneText(p.from)}${p.to ? ` to ${phoneText(p.to)}` : ''}.`,
    'A screenshot or a message from the customer isn’t proof.',
    '',
    `Check the payment: ${url}`,
  ].join('\n');

export type PayAccountNews = { text: string; userName: string };

export const payAccountSubject = 'A payment number was changed';

export const payAccountHtml = (n: PayAccountNews, url: string) =>
  emailPage({
    kind: 'Payments',
    title: 'Check this change',
    at: new Date(),
    button: 'Open payments',
    url,
    body: `
                <div style="${cell}">
                  <b>${escapeHtml(n.text)}</b><br />By ${escapeHtml(n.userName)}
                  <p style="margin:14px 0 0;">Customers send their money to these numbers. If nobody on your team did this, switch the number off now and change your passwords.</p>
                </div>`,
  });

export const payAccountText = (n: PayAccountNews, url: string) =>
  [
    n.text,
    `By ${n.userName}`,
    '',
    'Customers send their money to these numbers. If nobody on your team did this, switch the number off now and change your passwords.',
    '',
    `Open payments: ${url}`,
  ].join('\n');
