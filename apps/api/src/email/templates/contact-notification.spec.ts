import {
  contactNotificationHtml,
  contactNotificationSubject,
  contactNotificationText,
  type ContactNotification,
} from './contact-notification';

const message: ContactNotification = {
  id: 'm1',
  createdAt: '2026-12-28T09:05:00Z',
  name: 'Hodan <b>Nur</b>',
  phone: '+252612345678',
  email: null,
  interest: 'General question',
  message: 'Hello\n<script>alert(1)</script>',
  productName: null,
};
const url = 'https://example.com/admin/enquiries?open=m1';

describe('the new message email', () => {
  it('says who wrote, about what, and how to reach them', () => {
    expect(contactNotificationSubject(message)).toContain('General question');
    const text = contactNotificationText(message, url);
    expect(text).toContain('061 234 5678');
    expect(text).toContain(url);
    expect(text).not.toContain('null');
    expect(
      contactNotificationSubject({ ...message, productName: 'Nuur X1' }),
    ).toContain('Nuur X1');
  });

  it('shows what a customer typed as text, never as HTML', () => {
    const html = contactNotificationHtml(message, url);
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toMatch(/<script>|<b>Nur/);
    expect(html).not.toContain('null');
  });
});
