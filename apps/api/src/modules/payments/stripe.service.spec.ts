import { createHmac } from 'node:crypto';
import { StripeService } from './stripe.service';

const SECRET = 'whsec_only_for_tests';
const sign = (body: string, time: number, secret = SECRET) =>
  `t=${time},v1=${createHmac('sha256', secret).update(`${time}.${body}`).digest('hex')}`;

describe('StripeService', () => {
  const env = { ...process.env };
  afterEach(() => {
    process.env = { ...env };
  });

  describe('mode', () => {
    it('is off without a key, or with something that is no key', () => {
      delete process.env.STRIPE_SECRET_KEY;
      expect(new StripeService().mode).toBeNull();
      process.env.STRIPE_SECRET_KEY = 'pk_test_123';
      expect(new StripeService().mode).toBeNull();
    });

    it('takes test keys, but never on the live site', () => {
      process.env.STRIPE_SECRET_KEY = 'sk_test_123';
      process.env.NODE_ENV = 'development';
      expect(new StripeService().mode).toBe('test');
      process.env.NODE_ENV = 'production';
      expect(new StripeService().mode).toBeNull();
      process.env.STRIPE_SECRET_KEY = 'sk_live_123';
      expect(new StripeService().mode).toBe('live');
    });
  });

  describe('readEvent', () => {
    const body = JSON.stringify({
      id: 'evt_1',
      type: 'checkout.session.completed',
      data: { object: { id: 'cs_1' } },
    });
    const now = 1_800_000_000_000;
    const time = now / 1000;
    const read = (header?: string, text = body) =>
      new StripeService().readEvent(Buffer.from(text), header, now);

    beforeEach(() => {
      process.env.STRIPE_WEBHOOK_SECRET = SECRET;
    });

    it('reads a notification Stripe signed', () => {
      expect(read(sign(body, time))?.type).toBe('checkout.session.completed');
    });

    it('refuses a changed body, another secret, an old signature or none', () => {
      expect(read(sign(body, time), body.replace('cs_1', 'cs_2'))).toBeNull();
      expect(read(sign(body, time, 'whsec_other'))).toBeNull();
      expect(read(sign(body, time - 301))).toBeNull();
      expect(read(undefined)).toBeNull();
      expect(read('t=1,v1=zz')).toBeNull();
    });

    it('refuses everything when there is no secret to check with', () => {
      delete process.env.STRIPE_WEBHOOK_SECRET;
      expect(read(sign(body, time))).toBeNull();
    });
  });

  describe('the payment page', () => {
    const form = async (email?: string) => {
      process.env.STRIPE_SECRET_KEY = 'sk_test_only_for_tests';
      const stripe = new StripeService();
      const call = jest
        .spyOn(stripe as never, 'call')
        .mockResolvedValue({ id: 'cs_1' } as never);
      jest
        .spyOn(stripe as never, 'iconFile')
        .mockResolvedValue('file_icon' as never);
      await stripe.start({
        number: 'FX-AB12CD',
        email,
        returnUrl: 'http://shop.test/track?order=FX-AB12CD',
        lines: [
          {
            name: 'Nuur X1',
            detail: 'Coral, 6+128GB',
            imageUrl: 'https://photos.example/nuur.png',
            unitCents: 15900,
            quantity: 1,
          },
          {
            name: 'Delivery',
            imageUrl: '/local.png',
            unitCents: 300,
            quantity: 1,
          },
        ],
      });
      delete process.env.STRIPE_SECRET_KEY;
      return (call.mock.calls[0] as unknown[])[2] as Record<string, string>;
    };

    it('shows Fonex, each line and its photo', async () => {
      const sent = await form('amina@example.com');
      expect(sent).toMatchObject({
        'branding_settings[display_name]': 'Fonex Supply',
        'payment_method_types[0]': 'card',
        'branding_settings[icon][file]': 'file_icon',
        'line_items[0][price_data][product_data][name]': 'Nuur X1',
        'line_items[0][price_data][product_data][description]':
          'Coral, 6+128GB',
        'line_items[0][price_data][product_data][images][0]':
          'https://photos.example/nuur.png',
        'line_items[1][price_data][unit_amount]': '300',
        customer_email: 'amina@example.com',
        success_url: 'http://shop.test/track?order=FX-AB12CD&card=back',
      });
    });

    it('sends no photo Stripe can’t load, and no empty email', async () => {
      const sent = await form();
      expect(sent).not.toHaveProperty(
        'line_items[1][price_data][product_data][images][0]',
      );
      expect(sent).not.toHaveProperty('customer_email');
    });
  });
});
