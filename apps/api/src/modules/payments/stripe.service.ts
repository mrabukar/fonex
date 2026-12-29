import { createHmac, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';

const API = 'https://api.stripe.com/v1';
/** Stripe's own advice: refuse notifications signed more than five minutes ago. */
const TOLERANCE_SECONDS = 300;
/** Stripe asks for at least 30 minutes. */
const OPEN_MINUTES = 30;
/** Fonex's look on Stripe's page. Stripe has no Manrope, and Inter is the nearest. */
const BRANDING = {
  'branding_settings[display_name]': 'Fonex Supply',
  'branding_settings[button_color]': '#1a1c74',
  'branding_settings[background_color]': '#ffffff',
  'branding_settings[border_style]': 'rounded',
  'branding_settings[font_family]': 'inter',
};
/** The round F mark, square for Stripe. Uploaded to Stripe once each time the API starts. */
const ICON = resolve(process.cwd(), 'assets/stripe-icon.png');

/** One line on Stripe's page. Together the lines add up to what is due. */
export type CardLine = {
  name: string;
  detail?: string;
  /** Shown only when it is a public https address Stripe can load. */
  imageUrl?: string;
  unitCents: number;
  quantity: number;
};

/** What we read from a Stripe Checkout page. */
export type CardSession = {
  id: string;
  url: string | null;
  status: 'open' | 'complete' | 'expired';
  payment_status: 'paid' | 'unpaid' | 'no_payment_required';
  amount_total: number | null;
  currency: string | null;
  client_reference_id: string | null;
  payment_intent: string | null;
  livemode: boolean;
};

export type StripeEvent = {
  id: string;
  type: string;
  data: { object: CardSession };
};

/**
 * Card payments on Stripe's own page, through Stripe's web API. The card number never reaches us.
 * The key stays on the server, in STRIPE_SECRET_KEY.
 */
@Injectable()
export class StripeService {
  private readonly logger = new Logger(StripeService.name);
  private warned = false;
  private icon?: Promise<string | null>;

  /** Null when card payments are off: no key, or a test key on the live site. */
  get mode(): 'test' | 'live' | null {
    const key = process.env.STRIPE_SECRET_KEY?.trim() ?? '';
    const test = /^(sk|rk)_test_/.test(key);
    const live = /^(sk|rk)_live_/.test(key);
    if (test && process.env.NODE_ENV === 'production') {
      if (!this.warned)
        this.logger.warn(
          'STRIPE_SECRET_KEY is a test key, so card payments stay off on the live site.',
        );
      this.warned = true;
      return null;
    }
    return test ? 'test' : live ? 'live' : null;
  }

  /** A Stripe page for one payment. It closes by itself after 30 minutes. */
  async start(input: {
    number: string;
    lines: CardLine[];
    email?: string | null;
    returnUrl: string;
  }): Promise<CardSession> {
    const { number, lines, email, returnUrl } = input;
    const form: Record<string, string> = {
      mode: 'payment',
      submit_type: 'pay',
      client_reference_id: number,
      'metadata[order]': number,
      'payment_intent_data[metadata][order]': number,
      'payment_intent_data[description]': `Fonex order ${number}`,
      ...BRANDING,
      'custom_text[submit][message]':
        'Fonex never sees your card number. If you go back, your order is kept and you can pay another way.',
      // Card only, which also covers Apple Pay and Google Pay. Not the other ways the Stripe account allows.
      'payment_method_types[0]': 'card',
    };
    if (email) form.customer_email = email;
    const icon = await this.iconFile();
    if (icon) {
      form['branding_settings[icon][type]'] = 'file';
      form['branding_settings[icon][file]'] = icon;
    }
    lines.forEach((line, i) => {
      const at = `line_items[${i}]`;
      form[`${at}[quantity]`] = String(line.quantity);
      form[`${at}[price_data][currency]`] = 'usd';
      form[`${at}[price_data][unit_amount]`] = String(line.unitCents);
      form[`${at}[price_data][product_data][name]`] = line.name;
      if (line.detail)
        form[`${at}[price_data][product_data][description]`] = line.detail;
      if (line.imageUrl?.startsWith('https://'))
        form[`${at}[price_data][product_data][images][0]`] = line.imageUrl;
    });
    return this.call<CardSession>('POST', '/checkout/sessions', {
      ...form,
      success_url: `${returnUrl}&card=back`,
      cancel_url: `${returnUrl}&card=cancelled`,
      expires_at: String(Math.floor(Date.now() / 1000) + OPEN_MINUTES * 60),
    });
  }

  find(id: string) {
    return this.call<CardSession>(
      'GET',
      `/checkout/sessions/${encodeURIComponent(id)}`,
    );
  }

  /** So a page the customer left open can't be paid after they chose another way. */
  async close(id: string) {
    try {
      await this.call(
        'POST',
        `/checkout/sessions/${encodeURIComponent(id)}/expire`,
        {},
      );
    } catch (error) {
      // Already paid or closed: nothing to stop.
      this.logger.warn(`Stripe page ${id} was not closed: ${error}`);
    }
  }

  /**
   * Checks that a notification really comes from Stripe, using STRIPE_WEBHOOK_SECRET.
   * Null when it doesn't, or when there is no secret to check it with.
   */
  readEvent(
    body: Buffer | undefined,
    header: string | undefined,
    now = Date.now(),
  ): StripeEvent | null {
    const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
    if (!secret || !body || !header) return null;
    const parts = header.split(',').map((p) => p.split('='));
    const time = Number(parts.find(([k]) => k === 't')?.[1]);
    const signatures = parts.filter(([k]) => k === 'v1').map(([, v]) => v);
    if (!time || Math.abs(now / 1000 - time) > TOLERANCE_SECONDS) return null;
    const expected = createHmac('sha256', secret)
      .update(`${time}.${body.toString('utf8')}`)
      .digest();
    const match = signatures.some((s) => {
      const given = Buffer.from(s ?? '', 'hex');
      return (
        given.length === expected.length && timingSafeEqual(given, expected)
      );
    });
    if (!match) return null;
    try {
      return JSON.parse(body.toString('utf8')) as StripeEvent;
    } catch {
      return null;
    }
  }

  /** Stripe's id for the uploaded mark. Null when it can't be sent: the page then shows the name alone. */
  private iconFile(): Promise<string | null> {
    this.icon ??= this.uploadIcon().catch((error) => {
      this.logger.warn(`The Fonex mark was not sent to Stripe: ${error}`);
      this.icon = undefined;
      return null;
    });
    return this.icon;
  }

  private async uploadIcon(): Promise<string> {
    const key = process.env.STRIPE_SECRET_KEY?.trim() ?? '';
    const form = new FormData();
    form.append('purpose', 'business_icon');
    form.append(
      'file',
      new Blob([await readFile(ICON)], { type: 'image/png' }),
      'fonex-icon.png',
    );
    const response = await fetch('https://files.stripe.com/v1/files', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}` },
      body: form,
      signal: AbortSignal.timeout(15_000),
    });
    const body = (await response.json().catch(() => null)) as {
      id?: string;
    } | null;
    if (!response.ok || !body?.id) throw new Error(`status ${response.status}`);
    return body.id;
  }

  private async call<T>(
    method: 'GET' | 'POST',
    path: string,
    form?: Record<string, string>,
  ): Promise<T> {
    const key = process.env.STRIPE_SECRET_KEY?.trim();
    if (!this.mode || !key)
      throw new ServiceUnavailableException(
        'Card payments are off at the moment. Choose another way to pay.',
      );
    let response: Response;
    try {
      response = await fetch(`${API}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${key}`,
          ...(form && {
            'Content-Type': 'application/x-www-form-urlencoded',
          }),
        },
        body: form && new URLSearchParams(form).toString(),
        signal: AbortSignal.timeout(15_000),
      });
    } catch (error) {
      this.logger.warn(`Stripe could not be reached: ${error}`);
      throw new ServiceUnavailableException(
        'We couldn’t reach the card company. Try again in a minute.',
      );
    }
    const body = (await response.json().catch(() => null)) as
      (T & { error?: { message?: string } }) | null;
    if (!response.ok || !body) {
      // Stripe's message can name our account settings, so it only goes in the log.
      this.logger.warn(
        `Stripe ${method} ${path} failed with ${response.status}: ${body?.error?.message ?? 'no answer'}`,
      );
      throw new ServiceUnavailableException(
        'The card payment couldn’t start. Try again, or choose another way to pay.',
      );
    }
    return body;
  }
}
