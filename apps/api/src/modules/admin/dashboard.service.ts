import { Injectable } from '@nestjs/common';
import {
  cancelReasons,
  type Dashboard,
  type DashboardBucket,
  type DashboardFound,
  type DashboardPeriod,
  type OnlineMethod,
  type OrderEventType,
  type ProductSpec,
} from '@fonex/shared';
import { PrismaService } from '../../prisma/prisma.service';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
/** Mogadishu is three hours ahead of UTC all year. */
export const mogadishuDay = (at: Date) =>
  new Date(at.getTime() + 3 * HOUR).toISOString().slice(0, 10);
const startOf = (day: string) => new Date(`${day}T00:00:00+03:00`);
const addDays = (day: string, days: number) =>
  new Date(Date.parse(day) + days * DAY).toISOString().slice(0, 10);
const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY);
const average = (values: number[]) =>
  values.length
    ? Math.round(values.reduce((sum, v) => sum + v, 0) / values.length)
    : null;
const minutes = (from: Date, to: Date) =>
  (to.getTime() - from.getTime()) / 60_000;

/** The period shown, and the one just before it, as long. */
export function periodOf(period: DashboardPeriod, now: Date) {
  const today = mogadishuDay(now);
  if (period === 'today') {
    const from = startOf(today);
    return {
      hourly: true,
      from,
      prevFrom: new Date(from.getTime() - DAY),
      slots: 24,
      slotOf: (at: Date) => Math.floor((at.getTime() - from.getTime()) / HOUR),
      prevSlotOf: (at: Date) =>
        Math.floor((at.getTime() - from.getTime() + DAY) / HOUR),
      startOfSlot: (i: number) => new Date(from.getTime() + i * HOUR),
    };
  }
  const first =
    period === 'month'
      ? `${today.slice(0, 8)}01`
      : addDays(today, -Number(period) + 1);
  const slots = daysBetween(first, today) + 1;
  const prevFirst =
    period === 'month'
      ? `${addDays(first, -1).slice(0, 8)}01`
      : addDays(first, -slots);
  return {
    hourly: false,
    from: startOf(first),
    prevFrom: startOf(prevFirst),
    slots,
    slotOf: (at: Date) => daysBetween(first, mogadishuDay(at)),
    // The same day of last month, or the same place in the days before.
    prevSlotOf: (at: Date) => {
      const i = daysBetween(prevFirst, mogadishuDay(at));
      return period === 'month' && i >= daysBetween(prevFirst, first) ? -1 : i;
    },
    startOfSlot: (i: number) => startOf(addDays(first, i)),
  };
}

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async get(period: DashboardPeriod, now = new Date()): Promise<Dashboard> {
    const range = periodOf(period, now);
    const [counts, sales, placed, moneyIn, activity, toCall, todo] =
      await Promise.all([
        this.counts(),
        this.sales(range, now),
        this.placed(range.from),
        this.moneyIn(range.from),
        this.activity(),
        this.toCall(),
        this.todo(),
      ]);
    return {
      period,
      hourly: range.hourly,
      counts,
      figures: { ...sales.figures, ...placed.figures },
      buckets: sales.buckets,
      ...moneyIn,
      best: sales.best,
      places: placed.places,
      flow: placed.flow,
      activity,
      toCall,
      todo,
    };
  }

  /** Orders by number or customer, and products by name. */
  async find(q: string): Promise<DashboardFound> {
    const digits = q.replace(/\D/g, '').replace(/^(00252|252|0)/, '');
    const isNumber = digits.length >= 3 && !/[^\d\s()+.-]/.test(q);
    const [orders, products] = await Promise.all([
      this.prisma.order.findMany({
        where: {
          OR: [
            { number: { contains: q, mode: 'insensitive' } },
            { customerName: { contains: q, mode: 'insensitive' } },
            ...(isNumber ? [{ customerPhone: { contains: digits } }] : []),
          ],
        },
        orderBy: { createdAt: 'desc' },
        take: 4,
        select: { number: true, customerName: true },
      }),
      this.prisma.product.findMany({
        where: { name: { contains: q, mode: 'insensitive' } },
        orderBy: { name: 'asc' },
        take: 4,
        select: { id: true, name: true },
      }),
    ]);
    return { orders, products };
  }

  private async counts(): Promise<Dashboard['counts']> {
    const [stages, toCheck, enquiries, refundDue] = await Promise.all([
      this.prisma.order.groupBy({ by: ['stage'], _count: true }),
      this.prisma.order.count({ where: { payState: 'checking' } }),
      this.prisma.contactSubmission.count({ where: { answeredAt: null } }),
      this.prisma.order.count({ where: { payState: 'refund_due' } }),
    ]);
    const at = (stage: (typeof stages)[number]['stage']) =>
      stages.find((s) => s.stage === stage)?._count ?? 0;
    return {
      toConfirm: at('to_confirm'),
      toCheck,
      refundDue,
      ready: at('ready'),
      withDriver: at('with_driver'),
      enquiries,
    };
  }

  /**
   * Delivered and picked-up orders, on the day they were handed over. Cancelled orders and
   * test card payments never count.
   */
  private async sales(range: ReturnType<typeof periodOf>, now: Date) {
    // The period before is compared as far as this one got: yesterday until this time.
    const shift = range.from.getTime() - range.prevFrom.getTime();
    const orders = await this.prisma.order.findMany({
      where: {
        stage: 'delivered',
        payTest: false,
        events: {
          some: { type: 'delivered', createdAt: { gte: range.prevFrom } },
        },
      },
      select: {
        subtotalCents: true,
        deliveryCents: true,
        // Sent back a step and delivered again: the last time counts.
        events: {
          where: { type: 'delivered' },
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { createdAt: true },
        },
        items: {
          select: {
            productId: true,
            name: true,
            imageUrl: true,
            tile: true,
            unitCents: true,
            quantity: true,
          },
        },
      },
    });
    const buckets: DashboardBucket[] = Array.from(
      { length: range.slots },
      (_, i) => ({
        at: range.startOfSlot(i).toISOString(),
        salesCents: 0,
        prevCents: 0,
        orders: 0,
      }),
    );
    const figures = {
      salesCents: 0,
      prevSalesCents: 0,
      delivered: 0,
      prevDelivered: 0,
      deliveryCents: 0,
    };
    const best = new Map<string, Dashboard['best'][number]>();
    for (const order of orders) {
      const handed = order.events[0]?.createdAt;
      if (!handed) continue;
      if (handed >= range.from) {
        const bucket = buckets[range.slotOf(handed)];
        if (!bucket) continue;
        bucket.salesCents += order.subtotalCents;
        bucket.orders += 1;
        figures.salesCents += order.subtotalCents;
        figures.deliveryCents += order.deliveryCents;
        figures.delivered += 1;
        for (const item of order.items) {
          const row = best.get(item.productId) ?? {
            productId: item.productId,
            name: item.name,
            imageUrl: item.imageUrl,
            tile: item.tile,
            sold: 0,
            cents: 0,
          };
          row.sold += item.quantity;
          row.cents += item.unitCents * item.quantity;
          best.set(item.productId, row);
        }
      } else {
        const bucket = buckets[range.prevSlotOf(handed)];
        if (!bucket) continue;
        bucket.prevCents += order.subtotalCents;
        if (handed.getTime() + shift > now.getTime()) continue;
        figures.prevSalesCents += order.subtotalCents;
        figures.prevDelivered += 1;
      }
    }
    return {
      figures,
      buckets,
      best: [...best.values()]
        .sort((a, b) => b.cents - a.cents || b.sold - a.sold)
        .slice(0, 5),
    };
  }

  /** Orders placed in the period: where they go, how many were cancelled, how fast they moved. */
  private async placed(from: Date) {
    const orders = await this.prisma.order.findMany({
      where: { createdAt: { gte: from } },
      select: {
        stage: true,
        deliveryType: true,
        district: true,
        region: true,
        branchName: true,
        payTest: true,
        createdAt: true,
        events: {
          where: {
            type: {
              in: ['confirmed', 'with_driver', 'delivered', 'cancelled'],
            },
          },
          orderBy: { createdAt: 'asc' },
          select: { type: true, createdAt: true, detail: true },
        },
      },
    });
    const real = orders.filter((o) => !o.payTest);
    const first = (o: (typeof real)[number], type: OrderEventType) =>
      o.events.find((e) => e.type === type)?.createdAt;
    const last = (o: (typeof real)[number], type: OrderEventType) =>
      o.events.findLast((e) => e.type === type)?.createdAt;

    const cancelled = real.filter((o) => o.stage === 'cancelled');
    const reasons = new Map<string, number>();
    for (const o of cancelled) {
      const detail =
        o.events.findLast((e) => e.type === 'cancelled')?.detail ?? '';
      const reason = cancelReasons.find((r) => detail.startsWith(r));
      if (reason) reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
    }
    const topReason =
      [...reasons.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

    const places = new Map<string, Dashboard['places'][number]>();
    for (const o of real) {
      if (o.stage === 'cancelled') continue;
      const pickup = o.deliveryType === 'collect';
      const name = pickup
        ? (o.branchName ?? 'A branch')
        : [o.district, o.region].filter(Boolean).join(', ') || 'Somewhere';
      const key = `${pickup}:${name}`;
      const row = places.get(key) ?? { name, pickup, orders: 0 };
      row.orders += 1;
      places.set(key, row);
    }

    const toConfirm: number[] = [];
    const toSend: number[] = [];
    const onRoad: number[] = [];
    const total: number[] = [];
    for (const o of real) {
      const confirmed = first(o, 'confirmed');
      const sent = last(o, 'with_driver');
      const delivered =
        o.stage === 'delivered' ? last(o, 'delivered') : undefined;
      if (confirmed) toConfirm.push(minutes(o.createdAt, confirmed));
      if (confirmed && sent && sent > confirmed)
        toSend.push(minutes(confirmed, sent));
      if (sent && delivered && delivered > sent)
        onRoad.push(minutes(sent, delivered));
      if (delivered) total.push(minutes(o.createdAt, delivered));
    }
    return {
      figures: { placed: real.length, cancelled: cancelled.length, topReason },
      places: [...places.values()]
        .sort((a, b) => b.orders - a.orders)
        .slice(0, 5),
      flow: {
        placed: real.length,
        confirmed: real.filter((o) => first(o, 'confirmed')).length,
        sent: real.filter((o) => first(o, 'with_driver')).length,
        delivered: real.filter((o) => o.stage === 'delivered').length,
        toConfirmMinutes: average(toConfirm),
        toSendMinutes: average(toSend),
        onRoadMinutes: average(onRoad),
        totalMinutes: average(total),
      },
    };
  }

  /** The money itself, as the payments list shows it: nothing undone, no test payments. */
  private async moneyIn(from: Date) {
    const rows = await this.prisma.payment.groupBy({
      by: ['kind', 'method'],
      where: {
        createdAt: { gte: from },
        undoneAt: null,
        order: { payTest: false },
      },
      _sum: { amountCents: true },
    });
    const moneyIn = rows
      .filter((r) => r.kind !== 'refund')
      .reduce<Dashboard['moneyIn']>((list, r) => {
        const row = list.find((m) => m.method === r.method);
        if (row) row.cents += r._sum.amountCents ?? 0;
        else list.push({ method: r.method, cents: r._sum.amountCents ?? 0 });
        return list;
      }, [])
      .sort((a, b) => b.cents - a.cents);
    const refundsCents = rows
      .filter((r) => r.kind === 'refund')
      .reduce((sum, r) => sum + (r._sum.amountCents ?? 0), 0);
    return { moneyIn, refundsCents };
  }

  /** What happened lately: orders placed, and what the team, customers and Stripe did. */
  private async activity(): Promise<Dashboard['activity']> {
    const [events, orders] = await Promise.all([
      this.prisma.orderEvent.findMany({
        orderBy: { createdAt: 'desc' },
        take: 8,
        select: {
          type: true,
          userName: true,
          detail: true,
          createdAt: true,
          order: { select: { number: true } },
        },
      }),
      this.prisma.order.findMany({
        orderBy: { createdAt: 'desc' },
        take: 8,
        select: { number: true, customerName: true, createdAt: true },
      }),
    ]);
    return [
      ...events.map((e) => ({
        at: e.createdAt.toISOString(),
        type: e.type,
        number: e.order.number,
        who: e.userName,
        detail: e.detail,
      })),
      ...orders.map((o) => ({
        at: o.createdAt.toISOString(),
        type: 'placed' as const,
        number: o.number,
        who: o.customerName,
        detail: null,
      })),
    ]
      .sort((a, b) => b.at.localeCompare(a.at))
      .slice(0, 8);
  }

  private async toCall(): Promise<Dashboard['toCall']> {
    const orders = await this.prisma.order.findMany({
      // Waiting for a payment means there is nothing to confirm yet.
      where: {
        stage: 'to_confirm',
        payState: { in: ['later', 'part', 'paid'] },
      },
      orderBy: { createdAt: 'asc' },
      take: 5,
      select: {
        number: true,
        customerName: true,
        customerPhone: true,
        totalCents: true,
        payState: true,
        createdAt: true,
        items: {
          orderBy: { position: 'asc' },
          select: { name: true, quantity: true },
        },
      },
    });
    return orders.map((o) => ({
      number: o.number,
      customerName: o.customerName,
      customerPhone: o.customerPhone,
      totalCents: o.totalCents,
      paid: o.payState === 'paid' || o.payState === 'part' ? o.payState : null,
      items: o.items.reduce((sum, i) => sum + i.quantity, 0),
      firstItem: o.items[0]?.name ?? '',
      createdAt: o.createdAt.toISOString(),
    }));
  }

  private async todo(): Promise<Dashboard['todo']> {
    const [noPrice, phones, noPhoto, untested] = await Promise.all([
      this.prisma.product.count({
        where: {
          priceOnRequest: false,
          sizes: { none: { priceCents: { not: null } } },
        },
      }),
      this.prisma.product.findMany({
        where: { type: 'phone' },
        orderBy: { name: 'asc' },
        select: { id: true, specs: true },
      }),
      this.prisma.product.findMany({
        where: { imageUrl: null, colours: { none: { images: { some: {} } } } },
        orderBy: { name: 'asc' },
        select: { id: true },
      }),
      this.prisma.payAccount.findMany({
        where: { testedAt: null },
        orderBy: { createdAt: 'asc' },
        select: { wallet: true, branch: { select: { name: true } } },
      }),
    ]);
    const missing = phones.filter((p) =>
      (p.specs as ProductSpec[]).some((s) => !s.value?.trim()),
    );
    return {
      noPrice,
      noSpecs: { count: missing.length, firstId: missing[0]?.id ?? null },
      noPhoto: { count: noPhoto.length, firstId: noPhoto[0]?.id ?? null },
      untested: untested.map((a) => ({
        wallet: a.wallet as OnlineMethod,
        branchName: a.branch?.name ?? null,
      })),
    };
  }
}
