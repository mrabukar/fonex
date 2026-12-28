export const FONT = 'Helvetica, Arial, sans-serif';
export const INK = '#0B1226';
export const SOFT = '#5B647D';
export const LINE = '1px solid #E7EAF3';
export const cell = `font-family:${FONT};font-size:15px;line-height:1.5;color:${INK};`;

/** Everything a customer typed goes through this. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const heading = (text: string) =>
  `<div style="font-family:${FONT};font-size:13px;color:${SOFT};margin:0 0 4px;">${text}</div>`;

export const money = (cents: number) =>
  (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });

/** +252612345678 as 061 234 5678. */
export const phoneText = (phone: string) =>
  phone.replace(/^\+252(\d{2})(\d{3})(\d{4})$/, '0$1 $2 $3');

const timeText = (at: Date | string) =>
  new Date(at).toLocaleString('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Africa/Mogadishu',
  });

/** An email to the team. Only `body` is HTML, the rest is plain text. */
export function emailPage(page: {
  kind: string;
  title: string;
  at: Date | string;
  button: string;
  url: string;
  body: string;
}): string {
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
                <div style="font-family:${FONT};font-size:14px;color:#C9CDEB;">${escapeHtml(page.kind)}</div>
                <div style="font-family:${FONT};font-size:25px;line-height:1.3;font-weight:bold;color:#FFFFFF;margin:6px 0 4px;">${escapeHtml(page.title)}</div>
                <div style="font-family:${FONT};font-size:14px;color:#C9CDEB;margin-bottom:20px;">${timeText(page.at)}, Mogadishu time</div>
                <a href="${escapeHtml(page.url)}" style="display:inline-block;background:#F5A623;color:${INK};font-family:${FONT};font-size:15px;font-weight:bold;text-decoration:none;padding:13px 22px;border-radius:10px;">${escapeHtml(page.button)}</a>
              </td>
            </tr>
            <tr>
              <td style="padding:24px 28px 28px;">${page.body}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}
