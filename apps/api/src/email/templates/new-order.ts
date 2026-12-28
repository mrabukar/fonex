import type { PlacedOrder } from '@fonex/shared';
import { escapeHtml } from './contact-notification';

export type NewOrder = PlacedOrder & {
  customerEmail: string | null;
  landmark: string | null;
  note: string | null;
};

const FONT = 'Helvetica, Arial, sans-serif';
const INK = '#0B1226';
const SOFT = '#5B647D';
const LINE = '1px solid #E7EAF3';

const money = (cents: number) =>
  (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });

/** +252612345678 as 061 234 5678. */
const phoneText = (phone: string) =>
  phone.replace(/^\+252(\d{2})(\d{3})(\d{4})$/, '0$1 $2 $3');

const timeText = (at: Date | string) =>
  new Date(at).toLocaleString('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Africa/Mogadishu',
  });

const optionText = (item: NewOrder['items'][number]) =>
  [item.colour, item.size].filter(Boolean).join(', ');

const wayText = (order: NewOrder) =>
  order.deliveryType === 'collect'
    ? `In-store pickup at ${order.branchName}`
    : `Delivery to ${order.district}, ${order.region}`;

const feeText = (order: NewOrder) =>
  order.deliveryCents ? money(order.deliveryCents) : 'Free';

export const newOrderSubject = (order: NewOrder) =>
  `New order ${order.number}: ${money(order.totalCents)}, ${
    order.deliveryType === 'collect'
      ? `pickup at ${order.branchName}`
      : `delivery to ${order.district}`
  }`;

export function newOrderHtml(order: NewOrder, url: string): string {
  const cell = `font-family:${FONT};font-size:15px;line-height:1.5;color:${INK};`;
  const heading = (text: string) =>
    `<div style="font-family:${FONT};font-size:13px;color:${SOFT};margin:0 0 4px;">${text}</div>`;

  const items = order.items
    .map(
      (item) => `
                  <tr>
                    <td style="${cell}padding:12px 12px 12px 0;border-bottom:${LINE};">
                      <b>${item.quantity} × ${escapeHtml(item.name)}</b>
                      <div style="font-size:13px;color:${SOFT};">${escapeHtml(optionText(item))}</div>
                    </td>
                    <td align="right" valign="top" style="${cell}padding:12px 0;border-bottom:${LINE};white-space:nowrap;">${money(item.unitCents * item.quantity)}</td>
                  </tr>`,
    )
    .join('');

  const sumRow = (label: string, value: string, style: string) => `
                  <tr>
                    <td style="${cell}${style}">${label}</td>
                    <td align="right" style="${cell}${style}white-space:nowrap;">${value}</td>
                  </tr>`;

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
  </head>
  <body style="margin:0;padding:0;background:#F1F3FA;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F1F3FA;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#FFFFFF;border-radius:14px;overflow:hidden;border:${LINE};">
            <tr>
              <td style="background:#14144F;padding:28px 28px 26px;">
                <div style="font-family:${FONT};font-size:14px;color:#C9CDEB;">New order ${escapeHtml(order.number)}</div>
                <div style="font-family:${FONT};font-size:25px;line-height:1.3;font-weight:bold;color:#FFFFFF;margin:6px 0 4px;">Call ${escapeHtml(order.customerName)} to confirm</div>
                <div style="font-family:${FONT};font-size:14px;color:#C9CDEB;margin-bottom:20px;">${timeText(order.createdAt)}, Mogadishu time</div>
                <a href="${escapeHtml(url)}" style="display:inline-block;background:#F5A623;color:${INK};font-family:${FONT};font-size:15px;font-weight:bold;text-decoration:none;padding:13px 22px;border-radius:10px;">Open the order</a>
              </td>
            </tr>
            <tr>
              <td style="padding:24px 28px 28px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="${cell}padding-bottom:18px;">
                      ${heading('Customer')}
                      ${escapeHtml(order.customerName)}<br />
                      <a href="tel:${escapeHtml(order.customerPhone)}" style="color:#1A1C74;font-weight:bold;">${escapeHtml(phoneText(order.customerPhone))}</a>${order.customerEmail ? `<br />${escapeHtml(order.customerEmail)}` : ''}
                    </td>
                  </tr>
                  <tr>
                    <td style="${cell}padding-bottom:12px;">
                      ${heading('Delivery or pickup')}
                      ${escapeHtml(wayText(order))}${order.landmark ? `<br />${escapeHtml(order.landmark)}` : ''}${order.note ? `<br /><span style="color:${SOFT};">“${escapeHtml(order.note)}”</span>` : ''}
                    </td>
                  </tr>
                </table>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:${LINE};">${items}
                  ${sumRow('Items', money(order.subtotalCents), `color:${SOFT};padding-top:14px;`)}
                  ${sumRow(order.deliveryType === 'collect' ? 'Pickup' : 'Delivery', feeText(order), `color:${SOFT};padding-top:4px;`)}
                  ${sumRow('To collect from the customer', money(order.totalCents), 'font-size:17px;font-weight:bold;padding-top:10px;')}
                </table>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function newOrderText(order: NewOrder, url: string): string {
  return [
    `New order ${order.number}`,
    `Call ${order.customerName} to confirm: ${phoneText(order.customerPhone)}`,
    order.customerEmail,
    '',
    wayText(order),
    order.landmark,
    order.note && `“${order.note}”`,
    '',
    ...order.items.map(
      (item) =>
        `${item.quantity} × ${[item.name, optionText(item)].filter(Boolean).join(', ')}: ${money(item.unitCents * item.quantity)}`,
    ),
    `${order.deliveryType === 'collect' ? 'Pickup' : 'Delivery'}: ${feeText(order)}`,
    `To collect from the customer: ${money(order.totalCents)}`,
    '',
    `Open the order: ${url}`,
  ]
    .filter((line) => line !== null)
    .join('\n');
}
