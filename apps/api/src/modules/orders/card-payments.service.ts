import { ConflictException, Injectable, Logger } from '@nestjs/common';
import { dueCents, type TrackInput } from '@fonex/shared';
import { money } from '../../email/templates/layout';
import { PrismaService } from '../../prisma/prisma.service';
import {
  StripeService,
  type CardLine,
  type CardSession,
} from '../payments/stripe.service';
import { AdminOrdersService, SAVE_OPTIONS } from './admin-orders.service';
import { OrdersService } from './orders.service';

const STRIPE = { userId: 'stripe', userName: 'Stripe' };
const OPEN_STATES = ['waiting', 'not_found', 'part'];

const webOrigin = () =>
  (process.env.WEB_ORIGIN ?? 'http://localhost:3000').split(',')[0].trim();

/**
 * Card payments. The customer pays on Stripe's page, and only Stripe's own answer marks an order
 * paid, never the address the customer comes back to.
 */
/**
 * What Stripe's page lists: each item with its photo and the delivery, or one line for
 * what is left when part was paid already. The lines always add up to what is due.
 */
export function cardLines(
  number: string,
  order: {
    paidCents: number;
    totalCents: number;
    deliveryCents: number;
    district: string | null;
    region: string | null;
    items: {
      name: string;
      colour: string;
      size: string;
      imageUrl: string;
      unitCents: number;
      quantity: number;
    }[];
  },
): CardLine[] {
  const due = dueCents(order);
  const lines: CardLine[] = order.items.map((item) => ({
    name: item.name,
    detail: [item.colour, item.size].filter(Boolean).join(', '),
    imageUrl: item.imageUrl,
    unitCents: item.unitCents,
    quantity: item.quantity,
  }));
  if (order.deliveryCents > 0)
    lines.push({
      name: 'Delivery',
      detail: [order.district, order.region].filter(Boolean).join(', '),
      unitCents: order.deliveryCents,
      quantity: 1,
    });
  const listed = lines.reduce((sum, l) => sum + l.unitCents * l.quantity, 0);
  if (order.paidCents === 0 && listed === due) return lines;
  return [
    {
      name:
        order.paidCents > 0 ? `The rest of order ${number}` : `Order ${number}`,
      detail:
        order.paidCents > 0
          ? `${money(order.paidCents)} is paid already`
          : undefined,
      unitCents: due,
      quantity: 1,
    },
  ];
}

@Injectable()
export class CardPaymentsService {
  private readonly logger = new Logger(CardPaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrdersService,
    private readonly admin: AdminOrdersService,
    private readonly stripe: StripeService,
  ) {}

  /** Where to send the customer: an open Stripe page, or none when it is paid already. */
  async start(input: TrackInput): Promise<{ url: string | null }> {
    const { number } = await this.orders.findMine(input);
    const order = await this.prisma.order.findUniqueOrThrow({
      where: { number },
      select: {
        stage: true,
        payMethod: true,
        payState: true,
        paidCents: true,
        totalCents: true,
        cardSession: true,
        customerEmail: true,
        deliveryCents: true,
        district: true,
        region: true,
        items: {
          orderBy: { position: 'asc' },
          select: {
            name: true,
            colour: true,
            size: true,
            imageUrl: true,
            unitCents: true,
            quantity: true,
          },
        },
      },
    });
    if (order.stage === 'cancelled')
      throw new ConflictException(
        'This order was cancelled, so don’t pay for it. If you already did, call us.',
      );
    if (order.payMethod !== 'card')
      throw new ConflictException(
        'This order is paid another way. Load the page again.',
      );
    if (order.cardSession) {
      const before = await this.stripe.find(order.cardSession);
      if (await this.settle(before)) return { url: null };
      // Pressed again, or back from Stripe: the same page, so nobody pays twice.
      if (before.status === 'open' && before.url) return { url: before.url };
    }
    if (!OPEN_STATES.includes(order.payState)) return { url: null };
    const session = await this.stripe.start({
      number,
      lines: cardLines(number, order),
      email: order.customerEmail,
      returnUrl: `${webOrigin()}/track?order=${encodeURIComponent(number)}`,
    });
    await this.prisma.order.updateMany({
      where: { number, payMethod: 'card' },
      data: { cardSession: session.id },
    });
    return { url: session.url };
  }

  /** The customer is back from Stripe. */
  async check(input: TrackInput) {
    const { number } = await this.orders.findMine(input);
    await this.checkNumber(number);
    return this.orders.track(input);
  }

  /** For the team, when a payment seems missing. */
  async checkForTeam(number: string) {
    await this.checkNumber(number);
    return this.admin.findOne(number);
  }

  /** From Stripe's signed notification. */
  async fromStripe(session: CardSession) {
    await this.settle(session);
  }

  private async checkNumber(number: string) {
    const order = await this.prisma.order.findUnique({
      where: { number },
      select: { cardSession: true },
    });
    if (order?.cardSession)
      await this.settle(await this.stripe.find(order.cardSession));
  }

  /**
   * Saves a paid Stripe page on its order, once. True when it is paid. The answer comes from
   * Stripe, so the amount is what Stripe charged.
   */
  private async settle(session: CardSession): Promise<boolean> {
    if (session.status !== 'complete' || session.payment_status !== 'paid')
      return false;
    const number = session.client_reference_id;
    const cents = session.amount_total ?? 0;
    const reference = session.payment_intent ?? session.id;
    if (!number || session.currency !== 'usd' || cents <= 0) {
      this.logger.warn(
        `Stripe page ${session.id} was paid, but not for an order in dollars.`,
      );
      return false;
    }
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM "shop_order" WHERE "number" = ${number} FOR UPDATE`;
      const order = await tx.order.findUnique({
        where: { number },
        select: {
          id: true,
          stage: true,
          paidCents: true,
          totalCents: true,
        },
      });
      if (!order) {
        this.logger.warn(`Stripe page ${session.id} names no order we have.`);
        return false;
      }
      // Both the notification and the customer's return can arrive.
      const seen = await tx.payment.findFirst({
        where: { orderId: order.id, method: 'card', reference },
        select: { id: true },
      });
      if (seen) return true;
      const paid = order.paidCents + cents;
      const enough = paid >= order.totalCents;
      const cancelled = order.stage === 'cancelled';
      await tx.order.update({
        where: { number },
        data: {
          // Even when the customer switched meanwhile: the money arrived by card.
          payMethod: 'card',
          paidCents: paid,
          payState: cancelled ? 'refund_due' : enough ? 'paid' : 'part',
          paidAt: enough && !cancelled ? new Date() : null,
          payTest: !session.livemode,
          events: {
            create: {
              type: 'payment_received',
              detail: `${money(cents)} by card, reference ${reference}`,
              ...STRIPE,
            },
          },
          payments: {
            create: {
              kind: 'received',
              method: 'card',
              amountCents: cents,
              receiver: 'Stripe',
              reference,
              ...STRIPE,
            },
          },
        },
      });
      return true;
    }, SAVE_OPTIONS);
  }
}
