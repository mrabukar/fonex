import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, type PaymentKind } from '@prisma/client';
import {
  nextStage,
  orderStageValues,
  payHolds,
  previousStage,
  toPaginatedResult,
  type AdminOrder,
  type AdminOrderList,
  type OrderCancel,
  type OrderListQuery,
  type OrderMove,
  type OrderStage,
} from '@fonex/shared';
import { money } from '../../email/templates/layout';
import { PrismaService } from '../../prisma/prisma.service';
import { placedOrderSelect } from './orders.service';
import { trackKey } from './track-key';

export type Who = { id: string; name: string };

// The development database is far away, so a few round trips can take seconds.
export const SAVE_OPTIONS = { maxWait: 10_000, timeout: 20_000 };

const rowSelect = {
  ...placedOrderSelect,
  missedCalls: true,
  payTest: true,
} satisfies Prisma.OrderSelect;

const orderSelect = {
  ...rowSelect,
  customerEmail: true,
  landmark: true,
  note: true,
  teamNote: true,
  paidAt: true,
  payFrom: true,
  payTo: true,
  paySentAt: true,
  branch: { select: { city: true, address: true } },
  events: {
    select: {
      id: true,
      type: true,
      detail: true,
      userName: true,
      createdAt: true,
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  },
} satisfies Prisma.OrderSelect;

const changeSelect = {
  stage: true,
  payFrom: true,
  payTo: true,
  deliveryType: true,
  payMethod: true,
  payState: true,
  paidCents: true,
  totalCents: true,
  paidAt: true,
} satisfies Prisma.OrderSelect;

/** A line for the payments list, saved with the change that caused it. */
export const paymentRow = (
  who: Who,
  row: Omit<
    Prisma.PaymentCreateWithoutOrderInput,
    'userId' | 'userName' | 'createdAt'
  >,
) => ({ create: { ...row, userId: who.id, userName: who.name } });

/** Marks earlier lines of one kind as no longer counting. */
export const undoPayments = (who: Who, kind: PaymentKind) => ({
  updateMany: {
    where: { kind, undoneAt: null },
    data: { undoneAt: new Date(), undoneBy: who.name },
  },
});

const withKey = <T extends { number: string }>(order: T) => ({
  ...order,
  trackKey: trackKey(order.number),
});

const isDone = (stage?: OrderStage) =>
  stage === 'delivered' || stage === 'cancelled';

@Injectable()
export class AdminOrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async findPage(query: OrderListQuery): Promise<AdminOrderList> {
    const { stage, page, pageSize } = query;
    const matches = this.matches(query);
    const where = { ...matches, stage };
    const [rows, groups] = await Promise.all([
      this.prisma.order.findMany({
        where,
        select: rowSelect,
        // Orders to confirm come first. At one open stage, the longest wait does.
        orderBy: [
          { stage: 'asc' },
          { createdAt: stage && !isDone(stage) ? 'asc' : 'desc' },
          { id: 'asc' },
        ],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.order.groupBy({
        by: ['stage'],
        where: matches,
        _count: true,
      }),
    ]);
    const counts = Object.fromEntries(
      orderStageValues.map((value) => [
        value,
        groups.find((g) => g.stage === value)?._count ?? 0,
      ]),
    ) as AdminOrderList['counts'];
    const total = stage
      ? counts[stage]
      : Object.values(counts).reduce((sum, count) => sum + count, 0);
    return {
      ...toPaginatedResult(rows.map(withKey), total, page, pageSize),
      counts,
    };
  }

  async countWaiting() {
    return {
      count: await this.prisma.order.count({
        where: {
          OR: [
            { stage: 'to_confirm' },
            { payState: { in: ['checking', 'refund_due'] } },
          ],
        },
      }),
    };
  }

  async findOne(number: string): Promise<AdminOrder> {
    const order = await this.prisma.order.findUnique({
      where: { number },
      select: orderSelect,
    });
    if (!order) throw this.missing();
    return withKey(order);
  }

  /** The last step also marks it paid, and going back undoes that, unless a wallet paid it. */
  move(number: string, { from, to }: OrderMove, who: Who) {
    return this.change(number, from, who, (order) => {
      const forward = nextStage(order) === to;
      if (!forward && previousStage(order) !== to)
        throw new ConflictException('This order can’t go to that step.');
      if (forward && payHolds(order))
        throw new ConflictException(
          'Check the payment first, or change it to pay on delivery.',
        );
      const due = order.totalCents - order.paidCents;
      return {
        data: {
          stage: to,
          // Money taken at the door goes on the payments list, and comes off it if this goes back.
          ...(to === 'delivered' && due > 0
            ? {
                payments: paymentRow(who, {
                  kind: 'door',
                  method: 'on_delivery',
                  amountCents: due,
                }),
              }
            : order.stage === 'delivered'
              ? { payments: undoPayments(who, 'door') }
              : {}),
          paidAt:
            to === 'delivered'
              ? (order.paidAt ?? new Date())
              : order.payState === 'paid'
                ? order.paidAt
                : null,
        },
        // A step forward is never "to confirm", and cancelling has its own way.
        event: {
          type: forward
            ? to === 'ready'
              ? 'confirmed'
              : (to as 'with_driver' | 'delivered')
            : 'back',
        },
      };
    });
  }

  noAnswer(number: string, who: Who) {
    return this.change(number, 'to_confirm', who, () => ({
      data: { missedCalls: { increment: 1 } },
      event: { type: 'no_answer' },
    }));
  }

  cancel(
    number: string,
    { from, reason, refund, refundReference }: OrderCancel,
    who: Who,
  ) {
    return this.change(number, from, who, (order) => {
      if (isDone(order.stage))
        throw new ConflictException(
          'This order is finished, so it can’t be cancelled.',
        );
      if (order.paidCents && !refund)
        throw new ConflictException(
          'This order was paid, so the money has to go back. Load the page again.',
        );
      if (!order.paidCents)
        return {
          data: { stage: 'cancelled' },
          event: { type: 'cancelled', detail: reason },
        };
      const sent = refund === 'sent';
      return {
        data: {
          stage: 'cancelled',
          payState: sent ? 'refunded' : 'refund_due',
          paidAt: null,
          ...(sent && {
            payments: paymentRow(who, {
              kind: 'refund',
              method: order.payMethod,
              amountCents: order.paidCents,
              receiver: order.payFrom,
              reference: refundReference ?? null,
            }),
          }),
        },
        event: {
          type: 'cancelled',
          // The page shows a refund that still has to be sent.
          detail: sent
            ? `${reason}. ${money(order.paidCents)} sent back${refundReference ? `, reference ${refundReference}` : ''}`
            : reason,
        },
      };
    });
  }

  async setNote(number: string, teamNote: string | null): Promise<AdminOrder> {
    await this.findOne(number);
    return withKey(
      await this.prisma.order.update({
        where: { number },
        data: { teamNote },
        select: orderSelect,
      }),
    );
  }

  /** Changes to one order take turns, and each one is saved together with its history. */
  change(
    number: string,
    /** The stage the screen showed. Null when the stage doesn't matter. */
    from: OrderStage | null,
    who: Who,
    decide: (
      order: Prisma.OrderGetPayload<{
        select: typeof changeSelect;
      }>,
    ) => {
      data: Prisma.OrderUpdateInput;
      event: Pick<Prisma.OrderEventCreateWithoutOrderInput, 'type' | 'detail'>;
    },
  ): Promise<AdminOrder> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM "shop_order" WHERE "number" = ${number} FOR UPDATE`;
      const order = await tx.order.findUnique({
        where: { number },
        select: changeSelect,
      });
      if (!order) throw this.missing();
      if (from && order.stage !== from)
        throw new ConflictException(
          'Someone else just changed this order. Check it before you continue.',
        );
      const { data, event } = decide(order);
      const after = await tx.order.update({
        where: { number },
        data: {
          ...data,
          events: { create: { ...event, userId: who.id, userName: who.name } },
        },
        select: orderSelect,
      });
      return withKey(after);
    }, SAVE_OPTIONS);
  }

  private matches({ place, pay, q }: OrderListQuery): Prisma.OrderWhereInput {
    const where: Prisma.OrderWhereInput = {};
    if (pay === 'checking' || pay === 'refund_due') where.payState = pay;
    else if (pay) where.payMethod = pay;
    if (place === 'deliver' || place === 'collect') where.deliveryType = place;
    else if (place) where.branchId = place;
    if (q) {
      // Saved numbers start with +252, but people type 061…
      const digits = q.replace(/\D/g, '').replace(/^(00252|252|0)/, '');
      const isNumber = digits.length >= 3 && !/[^\d\s()+.-]/.test(q);
      where.OR = [
        { number: { contains: q, mode: 'insensitive' } },
        { customerName: { contains: q, mode: 'insensitive' } },
        ...(isNumber ? [{ customerPhone: { contains: digits } }] : []),
      ];
    }
    return where;
  }

  private missing() {
    return new NotFoundException('We can’t find that order.');
  }
}
