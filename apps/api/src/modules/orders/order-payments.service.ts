import { ConflictException, Injectable, Logger } from '@nestjs/common';
import type { Order, Prisma } from '@prisma/client';
import {
  dueCents,
  methodName,
  payHolds,
  type OrderMethod,
  type OrderPaid,
  type PayReceived,
  type TrackedOrder,
  type Wallet,
} from '@fonex/shared';
import { EmailService } from '../../email/email.service';
import { money } from '../../email/templates/layout';
import { PrismaService } from '../../prisma/prisma.service';
import { PaymentsService } from '../payments/payments.service';
import { StripeService } from '../payments/stripe.service';
import {
  AdminOrdersService,
  paymentRow,
  SAVE_OPTIONS,
  undoPayments,
  type Who,
} from './admin-orders.service';
import { OrdersService } from './orders.service';

const CARD_BY_STRIPE =
  'Stripe confirms card payments. Use “Check with Stripe” instead.';
const customer = { userId: 'customer', userName: 'Customer' };
const withReference = (text: string, reference: string | null) =>
  reference ? `${text}, reference ${reference}` : text;

/** Money sent with a wallet: what the customer says, and what the team finds. */
@Injectable()
export class OrderPaymentsService {
  private readonly logger = new Logger(OrderPaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrdersService,
    private readonly admin: AdminOrdersService,
    private readonly payments: PaymentsService,
    private readonly email: EmailService,
    private readonly stripe: StripeService,
  ) {}

  /** The customer says the money is sent. The team still has to find it. */
  async sent(input: OrderPaid): Promise<TrackedOrder> {
    // Also checks that this is the customer's order.
    const { number, branchId } = await this.orders.findMine(input);
    const accounts = await this.payments.findForOrder(branchId);
    const toCheck = await this.asCustomer(number, (order) => {
      // Pressed twice, or the team already found it.
      if (order.payState === 'checking' || order.payState === 'paid')
        return null;
      if (order.payMethod === 'card')
        throw new ConflictException(
          'Card payments are confirmed by the card company. Load the page again.',
        );
      this.assertOpen(order);
      const text = `${money(dueCents(order))} with ${methodName(order.payMethod)}`;
      return {
        data: {
          payState: 'checking',
          payFrom: input.from,
          // The number may be off by now, but the money was still sent.
          payTo: accounts.get(order.payMethod as Wallet)?.receiver ?? null,
          paySentAt: new Date(),
        },
        event: { type: 'payment_sent', detail: text },
      };
    });
    if (toCheck)
      // Not awaited, so a slow mail server never keeps the customer waiting.
      void this.email
        .sendPaymentToCheck({
          number,
          customerName: toCheck.customerName,
          method: methodName(toCheck.payMethod),
          dueCents: dueCents(toCheck),
          from: input.from,
          to: toCheck.payTo,
        })
        .catch((error) =>
          this.logger.warn(
            `The payment email for order ${number} was not sent: ${error}`,
          ),
        );
    return this.orders.track(input);
  }

  /** The customer wants to pay another way. */
  async changeMethod(input: OrderMethod): Promise<TrackedOrder> {
    const { method } = input;
    const { number, branchId } = await this.orders.findMine(input);
    const accounts = await this.payments.findForOrder(branchId);
    let closing: string | null = null;
    await this.asCustomer(number, (order) => {
      if (method === order.payMethod) return null;
      this.assertOpen(order);
      if (order.payMethod === 'card') closing = order.cardSession;
      if (method === 'on_delivery') {
        if (order.paidCents)
          throw new ConflictException(
            'Part of this order is already paid. Call us and we’ll sort out the rest.',
          );
      } else if (method === 'card' ? !this.stripe.mode : !accounts.has(method))
        throw new ConflictException(
          `${methodName(method)} is off at the moment. Choose another way to pay.`,
        );
      return {
        data: {
          payMethod: method,
          payState:
            method === 'on_delivery'
              ? 'later'
              : order.paidCents
                ? 'part'
                : 'waiting',
        },
        event: { type: 'payment_changed', detail: methodName(method) },
      };
    });
    // A Stripe page left open could still be paid.
    if (closing) await this.stripe.close(closing);
    return this.orders.track(input);
  }

  /** One change by the customer, saved with the history. Null when there was nothing to do. */
  private asCustomer(
    number: string,
    decide: (order: Order) => {
      data: Prisma.OrderUpdateInput;
      event: Pick<Prisma.OrderEventCreateWithoutOrderInput, 'type' | 'detail'>;
    } | null,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM "shop_order" WHERE "number" = ${number} FOR UPDATE`;
      const order = await tx.order.findUniqueOrThrow({ where: { number } });
      if (order.stage === 'cancelled')
        throw new ConflictException(
          'This order was cancelled, so don’t send any money. If you already did, call us.',
        );
      const next = decide(order);
      return (
        next &&
        tx.order.update({
          where: { number },
          data: {
            ...next.data,
            events: { create: { ...next.event, ...customer } },
          },
        })
      );
    }, SAVE_OPTIONS);
  }

  /** Someone from the team saw the money in the shop's account. */
  async received(
    number: string,
    { paidCents, amountCents, reference }: PayReceived,
    who: Who,
  ) {
    // For the list: the number it went to, when the customer never said.
    const found = await this.prisma.order.findUnique({
      where: { number },
      select: { branchId: true },
    });
    const accounts = found
      ? await this.payments.findForOrder(found.branchId)
      : new Map<Wallet, { receiver: string }>();
    return this.admin.change(number, null, who, (order) => {
      if (order.payMethod === 'card')
        throw new ConflictException(CARD_BY_STRIPE);
      if (!payHolds(order) && order.payState !== 'part')
        throw new ConflictException('There is no payment to check here.');
      if (order.stage === 'delivered' || order.paidCents !== paidCents)
        throw new ConflictException(
          'Someone else just changed this order. Check it before you continue.',
        );
      const paid = paidCents + amountCents;
      const enough = paid >= order.totalCents;
      const cancelled = order.stage === 'cancelled';
      return {
        data: {
          paidCents: paid,
          payState: cancelled ? 'refund_due' : enough ? 'paid' : 'part',
          paidAt: enough && !cancelled ? new Date() : null,
          payments: paymentRow(who, {
            kind: 'received',
            method: order.payMethod,
            amountCents,
            receiver:
              order.payTo ??
              accounts.get(order.payMethod as Wallet)?.receiver ??
              null,
            reference,
          }),
        },
        event: {
          type: 'payment_received',
          detail: withReference(
            `${money(amountCents)} with ${methodName(order.payMethod)}`,
            reference,
          ),
        },
      };
    });
  }

  notFound(number: string, who: Who) {
    return this.admin.change(number, null, who, (order) => {
      if (order.payMethod === 'card')
        throw new ConflictException(CARD_BY_STRIPE);
      if (order.payState !== 'checking')
        throw new ConflictException('There is no payment to check here.');
      return {
        data: { payState: 'not_found' },
        event: { type: 'payment_not_found' },
      };
    });
  }

  /** For a payment saved on the wrong order. It has to be checked again. */
  undo(number: string, who: Who) {
    return this.admin.change(number, null, who, (order) => {
      if (order.payMethod === 'card')
        throw new ConflictException(CARD_BY_STRIPE);
      if (
        (order.payState !== 'paid' && order.payState !== 'part') ||
        order.stage === 'delivered' ||
        order.stage === 'cancelled'
      )
        throw new ConflictException('This payment can’t be undone any more.');
      return {
        data: {
          payState: 'checking',
          paidCents: 0,
          paidAt: null,
          payments: undoPayments(who, 'received'),
        },
        event: { type: 'payment_undone', detail: money(order.paidCents) },
      };
    });
  }

  /** The customer agreed on the phone to pay what is left when the order arrives. */
  payOnDelivery(number: string, who: Who) {
    return this.admin.change(number, null, who, (order) => {
      if (!payHolds(order) || order.stage === 'cancelled')
        throw new ConflictException('This order doesn’t wait for a payment.');
      return {
        data: order.paidCents
          ? { payState: 'part' }
          : { payState: 'later', payMethod: 'on_delivery' },
        event: { type: 'payment_changed', detail: methodName('on_delivery') },
      };
    });
  }

  refunded(number: string, reference: string | null, who: Who) {
    return this.admin.change(number, null, who, (order) => {
      if (order.payState !== 'refund_due')
        throw new ConflictException('There is no refund to send here.');
      return {
        data: {
          payState: 'refunded',
          paidAt: null,
          payments: paymentRow(who, {
            kind: 'refund',
            method: order.payMethod,
            amountCents: order.paidCents,
            receiver: order.payFrom,
            reference,
          }),
        },
        event: {
          type: 'payment_refunded',
          detail: withReference(money(order.paidCents), reference),
        },
      };
    });
  }

  private assertOpen({ payState }: { payState: TrackedOrder['payState'] }) {
    if (!['waiting', 'not_found', 'part'].includes(payState))
      throw new ConflictException(
        'This changed in the meantime. Load the page again.',
      );
  }
}
