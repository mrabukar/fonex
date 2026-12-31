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
import { stockOf } from '../catalogue/catalogue.mapper';
import {
  addDays,
  DAY,
  daysBetween,
  HOUR,
  mogadishuDay,
  startOf,
} from './mogadishu-days';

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
    const [
      { counts, oldest },
      sales,
      placed,
      moneyIn,
      activity,
      toCall,
      todo,
      { outOfStock, ...shop },
      branches,
      messages,
      website,
    ] = await Promise.all([
      this.counts(),
      this.sales(range, now),
      this.placed(range.from),
      this.moneyIn(range.from),
      this.activity(now),
      this.toCall(),
      this.todo(),
      this.shop(),
      this.branches(range.from),
      this.messages(range.from),
      this.website(now),
    ]);
    const soon = new Date(now.getTime() + 3 * DAY).toISOString();
    const ending = website.banners.filter((b) => b.endsAt && b.endsAt <= soon);
    return {
      period,
      hourly: range.hourly,
      counts: { ...counts, outOfStock, ending: ending.length },
      oldest,
      figures: { ...sales.figures, ...placed.figures },
      buckets: sales.buckets,
      ...moneyIn,
      best: sales.best,
      regions: placed.regions,
      pickups: placed.pickups,
      customers: placed.customers,
      shop,
      branches,
      messages,
      website,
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

  /** The work waiting, and since when. */
  private async counts() {
    const oldest = { _count: true, _min: { createdAt: true } } as const;
    const [stages, toCheck, refundDue, enquiries] = await Promise.all([
      this.prisma.order.groupBy({ by: ['stage'], ...oldest }),
      this.prisma.order.aggregate({
        where: { payState: 'checking' },
        ...oldest,
      }),
      this.prisma.order.aggregate({
        where: { payState: 'refund_due' },
        ...oldest,
      }),
      this.prisma.contactSubmission.aggregate({
        where: { answeredAt: null },
        ...oldest,
      }),
    ]);
    const at = (stage: (typeof stages)[number]['stage']) =>
      stages.find((s) => s.stage === stage);
    const waiting = {
      toConfirm: at('to_confirm'),
      toCheck,
      refundDue,
      ready: at('ready'),
      withDriver: at('with_driver'),
      enquiries,
    };
    type Key = keyof typeof waiting;
    const each = <T>(read: (row: (typeof waiting)[Key]) => T) =>
      Object.fromEntries(
        Object.entries(waiting).map(([key, row]) => [key, read(row)]),
      ) as Record<Key, T>;
    return {
      counts: each((row) => row?._count ?? 0),
      oldest: each((row) => row?._min.createdAt?.toISOString() ?? null),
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
            costCents: true,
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
      profitCents: 0,
      coveredCents: 0,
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
          const cents = item.unitCents * item.quantity;
          row.sold += item.quantity;
          row.cents += cents;
          best.set(item.productId, row);
          if (item.costCents === null) continue;
          figures.coveredCents += cents;
          figures.profitCents += cents - item.costCents * item.quantity;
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

  /** Orders placed in the period: who placed them, where they go, and how fast they moved. */
  private async placed(from: Date) {
    const orders = await this.prisma.order.findMany({
      where: { createdAt: { gte: from } },
      select: {
        stage: true,
        customerName: true,
        customerPhone: true,
        subtotalCents: true,
        deliveryType: true,
        district: true,
        region: true,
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

    const kept = real.filter((o) => o.stage !== 'cancelled');
    const delivered = kept.filter((o) => o.deliveryType === 'deliver');
    const byOrders = (a: { orders: number }, b: { orders: number }) =>
      b.orders - a.orders;
    const tally = (names: string[]) => {
      const counts = new Map<string, number>();
      for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
      return [...counts]
        .map(([name, orders]) => ({ name, orders }))
        .sort(byOrders);
    };
    const regions = tally(delivered.map((o) => o.region ?? 'Somewhere')).map(
      (r) => ({
        ...r,
        districts: tally(
          delivered
            .filter((o) => (o.region ?? 'Somewhere') === r.name)
            .map((o) => o.district ?? 'Somewhere'),
        ),
      }),
    );

    const toConfirm: number[] = [];
    const toSend: number[] = [];
    const onRoad: number[] = [];
    const total: number[] = [];
    for (const o of real) {
      const confirmed = first(o, 'confirmed');
      const sent = last(o, 'with_driver');
      const handed = o.stage === 'delivered' ? last(o, 'delivered') : undefined;
      if (confirmed) toConfirm.push(minutes(o.createdAt, confirmed));
      if (confirmed && sent && sent > confirmed)
        toSend.push(minutes(confirmed, sent));
      if (sent && handed && handed > sent) onRoad.push(minutes(sent, handed));
      if (handed) total.push(minutes(o.createdAt, handed));
    }
    return {
      figures: { placed: real.length, cancelled: cancelled.length, topReason },
      regions,
      pickups: kept.length - delivered.length,
      customers: await this.customers(kept, from),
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

  /** One person is one phone number. */
  private async customers(
    orders: {
      customerName: string;
      customerPhone: string;
      subtotalCents: number;
    }[],
    from: Date,
  ): Promise<Dashboard['customers']> {
    const people = new Map<string, Dashboard['customers']['top'][number]>();
    for (const o of orders) {
      const phone = o.customerPhone;
      const person = people.get(phone) ?? {
        name: o.customerName,
        phone,
        orders: 0,
        cents: 0,
        fresh: true,
      };
      person.orders += 1;
      person.cents += o.subtotalCents;
      people.set(phone, person);
    }
    const before = await this.prisma.order.findMany({
      where: {
        customerPhone: { in: [...people.keys()] },
        createdAt: { lt: from },
        stage: { not: 'cancelled' },
        payTest: false,
      },
      distinct: ['customerPhone'],
      select: { customerPhone: true },
    });
    for (const { customerPhone } of before)
      people.get(customerPhone)!.fresh = false;
    return {
      fresh: people.size - before.length,
      back: before.length,
      top: [...people.values()].sort((a, b) => b.cents - a.cents).slice(0, 5),
    };
  }

  /** Out of stock counts as the Products page does. */
  private async shop() {
    const products = await this.prisma.product.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        visible: true,
        preOrder: true,
        priceOnRequest: true,
        variants: { select: { available: true } },
        sizes: { select: { oldPriceCents: true, costCents: true } },
      },
    });
    const noCost = products.filter(
      (p) => !p.priceOnRequest && p.sizes.some((s) => s.costCents === null),
    );
    return {
      shown: products.filter((p) => p.visible).length,
      outOfStock: products.filter((p) => stockOf(p) === 'out_of_stock').length,
      onOffer: products.filter(
        (p) =>
          p.visible &&
          !p.priceOnRequest &&
          p.sizes.some((s) => s.oldPriceCents !== null),
      ).length,
      noCost: { count: noCost.length, firstId: noCost[0]?.id ?? null },
    };
  }

  private async branches(from: Date): Promise<Dashboard['branches']> {
    const branches = await this.prisma.branch.findMany({
      where: { active: true },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        name: true,
        city: true,
        openDays: true,
        opensAt: true,
        closesAt: true,
        _count: {
          select: {
            products: true,
            orders: {
              where: {
                deliveryType: 'collect',
                createdAt: { gte: from },
                stage: { not: 'cancelled' },
                payTest: false,
              },
            },
          },
        },
      },
    });
    return branches.map(({ _count, ...branch }) => ({
      ...branch,
      products: _count.products,
      pickups: _count.orders,
    }));
  }

  private async messages(from: Date): Promise<Dashboard['messages']> {
    const [waiting, answered] = await Promise.all([
      this.prisma.contactSubmission.findMany({
        where: { answeredAt: null },
        orderBy: { createdAt: 'asc' },
        take: 4,
        select: {
          id: true,
          name: true,
          interest: true,
          createdAt: true,
          product: { select: { name: true } },
        },
      }),
      this.prisma.contactSubmission.findMany({
        where: { createdAt: { gte: from }, answeredAt: { not: null } },
        select: { createdAt: true, answeredAt: true },
      }),
    ]);
    return {
      waiting: waiting.map((m) => ({
        id: m.id,
        name: m.name,
        about: m.product?.name ?? m.interest,
        at: m.createdAt.toISOString(),
      })),
      answerMinutes: average(
        answered.map((m) => minutes(m.createdAt, m.answeredAt!)),
      ),
    };
  }

  private async website(now: Date): Promise<Dashboard['website']> {
    const [picks, news] = await Promise.all([
      this.prisma.homepagePick.findMany({
        where: {
          product: { visible: true, slug: { not: null } },
          AND: [
            { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
            { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
          ],
        },
        orderBy: { position: 'asc' },
        select: {
          place: true,
          endsAt: true,
          product: { select: { name: true } },
        },
      }),
      this.prisma.newsArticle.findFirst({
        where: { status: 'published', publishedAt: { lte: now } },
        orderBy: { publishedAt: 'desc' },
        select: { title: true, publishedAt: true },
      }),
    ]);
    const banners = picks.filter((p) => p.place === 'banner');
    return {
      banners: banners.map((p) => ({
        name: p.product.name,
        endsAt: p.endsAt?.toISOString() ?? null,
      })),
      featured: picks.length - banners.length,
      news: news && { title: news.title, at: news.publishedAt!.toISOString() },
    };
  }

  /** What happened lately: orders, payments, messages and news. */
  private async activity(now: Date): Promise<Dashboard['activity']> {
    const [events, orders, messages, news] = await Promise.all([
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
      this.prisma.contactSubmission.findMany({
        orderBy: { createdAt: 'desc' },
        take: 8,
        select: { name: true, createdAt: true },
      }),
      this.prisma.newsArticle.findMany({
        where: { status: 'published', publishedAt: { lte: now } },
        orderBy: { publishedAt: 'desc' },
        take: 8,
        select: { title: true, publishedAt: true },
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
      ...messages.map((m) => ({
        at: m.createdAt.toISOString(),
        type: 'message' as const,
        number: null,
        who: m.name,
        detail: null,
      })),
      ...news.map((n) => ({
        at: n.publishedAt!.toISOString(),
        type: 'news' as const,
        number: null,
        who: n.title,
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
