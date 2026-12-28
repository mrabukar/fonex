import { methodName, type PlacedOrder } from '@fonex/shared';
import {
  cell,
  emailPage,
  escapeHtml,
  heading,
  LINE,
  money,
  phoneText,
  SOFT,
} from './layout';

export type NewOrder = PlacedOrder & {
  customerEmail: string | null;
  landmark: string | null;
  note: string | null;
};

const optionText = (item: NewOrder['items'][number]) =>
  [item.colour, item.size].filter(Boolean).join(', ');

const wayText = (order: NewOrder) =>
  order.deliveryType === 'collect'
    ? `In-store pickup at ${order.branchName}`
    : `Delivery to ${order.district}, ${order.region}`;

const feeText = (order: NewOrder) =>
  order.deliveryCents ? money(order.deliveryCents) : 'Free';

/** An order that waits for a wallet payment isn't money to collect at the door. */
const dueText = (order: NewOrder) =>
  order.payMethod === 'on_delivery'
    ? 'To collect from the customer'
    : `The customer pays with ${methodName(order.payMethod)}`;

const titleText = (order: NewOrder) =>
  order.payMethod === 'on_delivery'
    ? `Call ${order.customerName} to confirm`
    : `${order.customerName} is paying with ${methodName(order.payMethod)}`;

export const newOrderSubject = (order: NewOrder) =>
  `New order ${order.number}: ${money(order.totalCents)}, ${
    order.deliveryType === 'collect'
      ? `pickup at ${order.branchName}`
      : `delivery to ${order.district}`
  }`;

export function newOrderHtml(order: NewOrder, url: string): string {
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

  return emailPage({
    kind: `New order ${order.number}`,
    title: titleText(order),
    at: order.createdAt,
    button: 'Open the order',
    url,
    body: `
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
                  ${sumRow(dueText(order), money(order.totalCents), 'font-size:17px;font-weight:bold;padding-top:10px;')}
                </table>`,
  });
}

export function newOrderText(order: NewOrder, url: string): string {
  return [
    `New order ${order.number}`,
    `${titleText(order)}: ${phoneText(order.customerPhone)}`,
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
    `${dueText(order)}: ${money(order.totalCents)}`,
    '',
    `Open the order: ${url}`,
  ]
    .filter((line) => line !== null)
    .join('\n');
}
