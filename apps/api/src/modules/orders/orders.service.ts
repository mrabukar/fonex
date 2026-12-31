import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type {
  OrderInput,
  OrderProblem,
  PlacedOrder,
  ShopProduct,
  TrackedOrder,
  TrackInput,
  Wallet,
} from '@fonex/shared';
import { EmailService } from '../../email/email.service';
import { PrismaService } from '../../prisma/prisma.service';
import { productInclude, toShopProduct } from '../catalogue/catalogue.mapper';
import { PaymentsService } from '../payments/payments.service';
import { StripeService } from '../payments/stripe.service';
import { newOrderNumber } from './order-number';
import { isTrackKey } from './track-key';

const ATTEMPTS = 3;

/** Lists each field by name, so notes the team adds later can't reach customers by accident. */
export const placedOrderSelect = {
  number: true,
  stage: true,
  customerName: true,
  customerPhone: true,
  deliveryType: true,
  region: true,
  district: true,
  branchName: true,
  subtotalCents: true,
  deliveryCents: true,
  totalCents: true,
  payMethod: true,
  payState: true,
  paidCents: true,
  createdAt: true,
  items: {
    select: {
      id: true,
      productId: true,
      name: true,
      colour: true,
      size: true,
      imageUrl: true,
      tile: true,
      unitCents: true,
      quantity: true,
    },
    orderBy: { position: 'asc' },
  },
} satisfies Prisma.OrderSelect;

const trackedSelect = {
  number: true,
  stage: true,
  customerName: true,
  customerPhone: true,
  deliveryType: true,
  region: true,
  district: true,
  deliveryCents: true,
  totalCents: true,
  payMethod: true,
  payState: true,
  paidCents: true,
  createdAt: true,
  missedCalls: true,
  payFrom: true,
  branchId: true,
  items: placedOrderSelect.items,
  branch: {
    select: {
      name: true,
      city: true,
      address: true,
      phone: true,
      whatsapp: true,
      openDays: true,
      opensAt: true,
      closesAt: true,
      latitude: true,
      longitude: true,
    },
  },
  events: {
    select: { type: true, createdAt: true },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  },
} satisfies Prisma.OrderSelect;

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly payments: PaymentsService,
    private readonly stripe: StripeService,
  ) {}

  /** Prices and fees come from the database. The browser only says what it showed. */
  async place(input: OrderInput): Promise<PlacedOrder> {
    const { clientKey } = input;
    const before = await this.findByKey(clientKey);
    if (before) return before;

    const { lines, products } = await this.loadItems(input.items);
    const place = await this.loadPlace(input.delivery, products);
    const subtotalCents = lines.reduce(
      (sum, line) => sum + line.unitCents * line.quantity,
      0,
    );
    const totalCents = subtotalCents + place.deliveryCents;
    if (totalCents !== input.totalCents)
      throw stop({
        code: 'total_changed',
        message: 'A price or fee has changed. Check the new total.',
        totalCents,
      });
    const { payMethod } = input;
    const wallet = payMethod === 'on_delivery' ? null : payMethod;
    if (wallet === 'card') {
      if (!this.stripe.mode)
        throw stop({
          code: 'payment_unavailable',
          message:
            'Card payments are off at the moment. Choose another way to pay.',
        });
    } else if (wallet) {
      const branchId = place.deliveryType === 'collect' ? place.branchId : null;
      if (!(await this.payments.findForOrder(branchId)).has(wallet))
        throw stop({
          code: 'payment_unavailable',
          message: 'This way to pay was just switched off. Choose another one.',
        });
    }

    for (let attempt = 1; ; attempt++) {
      try {
        // The order and its items are saved together, or not at all.
        const order = await this.prisma.order.create({
          data: {
            number: newOrderNumber(),
            clientKey,
            customerName: input.name,
            customerPhone: input.phone,
            customerEmail: input.email,
            ...place,
            subtotalCents,
            totalCents,
            payMethod,
            payState: wallet ? 'waiting' : 'later',
            items: { create: lines },
          },
          select: placedOrderSelect,
        });
        // Not awaited, so a slow mail server never keeps the customer waiting.
        void this.tellTeam(order, input);
        return order;
      } catch (error) {
        if (isCode(error, 'P2003'))
          throw stop({
            code: 'items_unavailable',
            message: 'Something in your cart just changed. Try again.',
            variantIds: [],
          });
        if (!isCode(error, 'P2002')) throw error;
        // Either the button was pressed twice, or the order number is taken.
        const same = await this.findByKey(clientKey);
        if (same) return same;
        if (attempt === ATTEMPTS) throw error;
      }
    }
  }

  /** The order is already saved, so an email that fails is only logged. */
  private async tellTeam(order: PlacedOrder, { email, delivery }: OrderInput) {
    const toDeliver = delivery.type === 'deliver' ? delivery : null;
    try {
      await this.email.sendNewOrder({
        ...order,
        customerEmail: email ?? null,
        landmark: toDeliver?.landmark ?? null,
        note: toDeliver?.note ?? null,
      });
    } catch (error) {
      this.logger.warn(
        `The team email for order ${order.number} was not sent: ${error}`,
      );
    }
  }

  async track(input: TrackInput): Promise<TrackedOrder> {
    const {
      customerName,
      customerPhone,
      missedCalls,
      payFrom,
      branchId,
      events,
      ...order
    } = await this.findMine(input);
    // An order can go back a step, so the newest time counts, and only for steps it still has.
    const at = (
      type: (typeof events)[number]['type'],
      ...stages: (typeof order.stage)[]
    ) =>
      stages.includes(order.stage)
        ? (events.find((e) => e.type === type)?.createdAt ?? null)
        : null;
    const lastAt = at('no_answer', 'to_confirm');
    // Only while there is something to pay, so nobody pays twice.
    const accounts =
      order.stage !== 'cancelled' &&
      order.stage !== 'delivered' &&
      ['waiting', 'not_found', 'part'].includes(order.payState)
        ? await this.payments.findForOrder(branchId)
        : null;
    return {
      ...order,
      firstName: customerName.split(/\s+/)[0],
      phoneEnd: customerPhone.slice(-2),
      missed: lastAt && { count: missedCalls, lastAt },
      confirmedAt: at('confirmed', 'ready', 'with_driver', 'delivered'),
      withDriverAt: at('with_driver', 'with_driver', 'delivered'),
      deliveredAt: at('delivered', 'delivered'),
      payTo: accounts?.get(order.payMethod as Wallet) ?? null,
      payFromEnd: payFrom?.slice(-2) ?? null,
      otherWallets: [
        ...(accounts?.keys() ?? []),
        ...(accounts && this.stripe.mode ? (['card'] as const) : []),
      ].filter((method) => method !== order.payMethod),
    };
  }

  /** A wrong number and a wrong phone get the same answer, so nobody can test which orders exist. */
  async findMine({ number, phone, key }: TrackInput) {
    const allowed = key ? isTrackKey(number, key) : phone !== undefined;
    const found =
      allowed &&
      (await this.prisma.order.findFirst({
        where: { number, ...(key ? {} : { customerPhone: phone }) },
        select: trackedSelect,
      }));
    if (!found)
      throw new NotFoundException(
        'We can’t find an order with that number and phone. Check both and try again.',
      );
    return found;
  }

  private findByKey(clientKey: string) {
    return this.prisma.order.findUnique({
      where: { clientKey },
      select: placedOrderSelect,
    });
  }

  /** Uses the shop's own view of each product, so only what shoppers can see can be ordered. */
  private async loadItems(items: OrderInput['items']) {
    const rows = await this.prisma.product.findMany({
      where: {
        visible: true,
        slug: { not: null },
        variants: { some: { id: { in: items.map((i) => i.variantId) } } },
      },
      include: productInclude,
    });
    const products = rows.map(toShopProduct);
    const gone: { variantId: string; name?: string }[] = [];
    const lines = items.flatMap(({ variantId, quantity }, position) => {
      const product = products.find((p) =>
        p.variants.some((v) => v.id === variantId),
      );
      const variant = product?.variants.find((v) => v.id === variantId);
      const colour = product?.colours.find((c) => c.id === variant?.colourId);
      const size = product?.sizes.find((s) => s.id === variant?.sizeId);
      if (
        !product ||
        !variant?.available ||
        !colour ||
        !size ||
        size.priceCents === null
      ) {
        gone.push({ variantId, name: product?.name });
        return [];
      }
      return [
        {
          productId: product.id,
          variantId,
          position,
          name: product.name,
          colour: colour.name,
          size: size.label,
          imageUrl: colour.images[0],
          tile: colour.tile,
          unitCents: size.priceCents,
          // Kept with the order, so a new cost later doesn't change old profit.
          costCents:
            rows
              .find((row) => row.id === product.id)
              ?.sizes.find((s) => s.id === size.id)?.costCents ?? null,
          quantity,
        },
      ];
    });
    if (gone.length)
      throw stop({
        code: 'items_unavailable',
        message:
          gone.length === 1
            ? `${gone[0].name ?? 'A product in your cart'} can’t be ordered any more. Remove it to continue.`
            : `${gone.length} products in your cart can’t be ordered any more. Remove them to continue.`,
        variantIds: gone.map((item) => item.variantId),
      });
    return { lines, products };
  }

  private async loadPlace(
    delivery: OrderInput['delivery'],
    products: ShopProduct[],
  ) {
    if (delivery.type === 'collect') {
      const branch = await this.prisma.branch.findFirst({
        where: { id: delivery.branchId, active: true },
        select: { id: true, name: true },
      });
      // A product that is arriving soon isn't in any branch yet.
      const ready = products.every(
        (p) =>
          p.stock === 'in_stock' && p.branchIds.includes(delivery.branchId),
      );
      if (!branch || !ready)
        throw stop({
          code: 'place_unavailable',
          message: branch
            ? `${branch.name} doesn’t have everything in your order. Choose another branch or delivery.`
            : 'You can’t pick up from this branch any more. Choose another one or delivery.',
        });
      return {
        deliveryType: 'collect' as const,
        branchId: branch.id,
        branchName: branch.name,
        deliveryCents: 0,
      };
    }
    const district = await this.prisma.deliveryDistrict.findFirst({
      where: { id: delivery.districtId, active: true },
      include: { region: true },
    });
    const deliveryCents = district?.feeCents ?? district?.region.feeCents;
    if (!district || deliveryCents == null)
      throw stop({
        code: 'place_unavailable',
        message:
          'We don’t deliver to this district any more. Choose another one.',
      });
    return {
      deliveryType: 'deliver' as const,
      region: district.region.name,
      district: district.name,
      landmark: delivery.landmark,
      note: delivery.note,
      deliveryCents,
    };
  }
}

const stop = (problem: OrderProblem) => new ConflictException(problem);

const isCode = (error: unknown, code: string) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
