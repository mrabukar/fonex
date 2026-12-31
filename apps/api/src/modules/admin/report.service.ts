import { Injectable } from '@nestjs/common';
import {
  QUIET_DAYS,
  type Report,
  type ReportDay,
  type ReportGroup,
  type ReportPlace,
} from '@fonex/shared';
import { PrismaService } from '../../prisma/prisma.service';
import {
  addDays,
  DAY,
  daysBetween,
  HOUR,
  mogadishuDay,
  startOf,
} from './mogadishu-days';
import { moneyOf } from './report-money';
import { workOf } from './report-work';

const monthStart = (day: string) => `${day.slice(0, 8)}01`;
const isMonthEnd = (day: string) => addDays(day, 1).endsWith('-01');
/** The same day some months earlier, or that month's last day when it is shorter. */
function monthsBefore(day: string, months: number) {
  const [y, m, d] = day.split('-').map(Number);
  const last = new Date(Date.UTC(y, m - months, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 - months, Math.min(d, last)))
    .toISOString()
    .slice(0, 10);
}

/**
 * The period just before. Whole months are compared with whole months, and a month that is still
 * running with the same days of the month before. Other days, with as many days before them.
 */
export function periodBefore(from: string, to: string) {
  if (from !== monthStart(from))
    return {
      from: addDays(from, -(daysBetween(from, to) + 1)),
      to: addDays(from, -1),
    };
  const [y1, m1] = from.split('-').map(Number);
  const [y2, m2] = to.split('-').map(Number);
  const months = (y2 - y1) * 12 + m2 - m1 + 1;
  return {
    from: monthsBefore(from, months),
    to: isMonthEnd(to) ? addDays(from, -1) : monthsBefore(to, months),
  };
}

const bySales = (
  a: { salesCents: number; name: string },
  b: { salesCents: number; name: string },
) => b.salesCents - a.salesCents || a.name.localeCompare(b.name);

const emptyGroup = (name: string): ReportGroup => ({
  name,
  sold: 0,
  salesCents: 0,
  prevCents: 0,
  profitCents: 0,
  coveredCents: 0,
});

const emptyPlace = (name: string): ReportPlace => ({
  name,
  orders: 0,
  salesCents: 0,
  prevCents: 0,
  deliveryCents: 0,
  cancelled: 0,
});

/** The row with this key, made the first time it is asked for. */
function rowOf<T>(rows: Map<string, T>, key: string, make: () => T) {
  let row = rows.get(key);
  if (!row) rows.set(key, (row = make()));
  return row;
}

type DeliveredOrder = Awaited<ReturnType<ReportService['delivered']>>[number];

@Injectable()
export class ReportService {
  constructor(private readonly prisma: PrismaService) {}

  async get(from: string, to: string): Promise<Report> {
    const prev = periodBefore(from, to);
    const orders = await this.delivered(from, to, prev);
    const [sales, hours, customers, regions, money, work] = await Promise.all([
      this.sales(orders, from, to, prev),
      this.hours(from, to),
      this.customers(orders, from),
      this.regions(orders, from, to),
      moneyOf(this.prisma, { from, to }, prev),
      workOf(this.prisma, orders, from, to),
    ]);
    return {
      from,
      to,
      prevFrom: prev.from,
      prevTo: prev.to,
      ...sales,
      hours,
      customers,
      regions,
      money,
      work,
    };
  }

  /** The orders handed over in the period, or in the one before. */
  private async delivered(
    from: string,
    to: string,
    prev: { from: string; to: string },
  ) {
    const orders = await this.prisma.order.findMany({
      where: {
        stage: 'delivered',
        payTest: false,
        events: {
          some: { type: 'delivered', createdAt: { gte: startOf(prev.from) } },
        },
      },
      select: {
        id: true,
        createdAt: true,
        subtotalCents: true,
        deliveryCents: true,
        deliveryType: true,
        customerName: true,
        customerPhone: true,
        region: true,
        district: true,
        branchId: true,
        branchName: true,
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
            unitCents: true,
            costCents: true,
            quantity: true,
            product: {
              select: {
                name: true,
                category: { select: { id: true, name: true } },
                brand: { select: { id: true, name: true } },
                sizes: { select: { costCents: true } },
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
    return orders.flatMap((order) => {
      const at = order.events[0]?.createdAt;
      if (!at) return [];
      const day = mogadishuDay(at);
      const now = day >= from && day <= to;
      if (!now && (day < prev.from || day > prev.to)) return [];
      return [{ ...order, handed: at, day, now }];
    });
  }

  private async sales(
    orders: DeliveredOrder[],
    from: string,
    to: string,
    prev: { from: string; to: string },
  ) {
    const shown = await this.prisma.product.findMany({
      where: { visible: true, createdAt: { lt: startOf(addDays(to, 1)) } },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    });

    const daysOf = (first: string, last: string): ReportDay[] =>
      Array.from({ length: daysBetween(first, last) + 1 }, (_, i) => ({
        day: addDays(first, i),
        salesCents: 0,
        orders: 0,
      }));
    const days = daysOf(from, to);
    const prevDays = daysOf(prev.from, prev.to);
    const figures: Report['figures'] = {
      salesCents: 0,
      prevSalesCents: 0,
      delivered: 0,
      prevDelivered: 0,
      deliveryCents: 0,
      profitCents: 0,
      coveredCents: 0,
    };
    const products = new Map<string, Report['products'][number]>();
    const categories = new Map<string, ReportGroup>();
    const brands = new Map<string, ReportGroup>();
    const ways = new Map<string, Report['ways'][number]>();

    for (const order of orders) {
      const { day, now } = order;
      const slot = now
        ? days[daysBetween(from, day)]
        : prevDays[daysBetween(prev.from, day)];
      slot.salesCents += order.subtotalCents;
      slot.orders += 1;
      if (now) {
        figures.salesCents += order.subtotalCents;
        figures.deliveryCents += order.deliveryCents;
        figures.delivered += 1;
        const pickup = order.deliveryType === 'collect';
        const way = rowOf(ways, pickup ? `at ${order.branchId}` : '', () => ({
          pickup,
          name: pickup ? (order.branchName ?? 'a branch') : '',
          orders: 0,
          salesCents: 0,
        }));
        way.orders += 1;
        way.salesCents += order.subtotalCents;
      } else {
        figures.prevSalesCents += order.subtotalCents;
        figures.prevDelivered += 1;
      }

      for (const { product, productId, ...item } of order.items) {
        const { category, brand } = product;
        const cents = item.unitCents * item.quantity;
        const line = rowOf(products, productId, () => ({
          ...emptyGroup(product.name),
          productId,
          category: category.name,
          brand: brand?.name ?? null,
          prevSold: 0,
          needsCost: product.sizes.some((s) => s.costCents === null),
        }));
        const groups = [
          line,
          rowOf(categories, category.id, () => emptyGroup(category.name)),
          rowOf(brands, brand?.id ?? '', () =>
            emptyGroup(brand?.name ?? 'No brand'),
          ),
        ];
        if (!now) {
          line.prevSold += item.quantity;
          for (const group of groups) group.prevCents += cents;
          continue;
        }
        for (const group of groups) {
          group.sold += item.quantity;
          group.salesCents += cents;
        }
        if (item.costCents === null) continue;
        const profit = (item.unitCents - item.costCents) * item.quantity;
        for (const group of [figures, ...groups]) {
          group.coveredCents += cents;
          group.profitCents += profit;
        }
      }
    }

    const sorted = <T extends { salesCents: number; name: string }>(
      rows: Map<string, T>,
    ) => [...rows.values()].sort(bySales);
    return {
      figures,
      days,
      prevDays,
      categories: sorted(categories),
      brands: sorted(brands),
      ways: sorted(ways),
      products: sorted(products),
      unsold: shown.filter((p) => !products.get(p.id)?.sold),
    };
  }

  private async customers(
    orders: DeliveredOrder[],
    from: string,
  ): Promise<Report['customers']> {
    const people = new Map<string, Report['customers']['top'][number]>();
    const before = new Set<string>();
    for (const o of orders) {
      if (!o.now) {
        before.add(o.customerPhone);
        continue;
      }
      const person = rowOf(people, o.customerPhone, () => ({
        name: '',
        phone: o.customerPhone,
        orders: 0,
        salesCents: 0,
        fresh: true,
      }));
      // The name on the newest order.
      person.name = o.customerName;
      person.orders += 1;
      person.salesCents += o.subtotalCents;
    }
    const [earlier, quiet] = await Promise.all([
      this.prisma.order.findMany({
        where: {
          customerPhone: { in: [...people.keys()] },
          stage: 'delivered',
          payTest: false,
          events: {
            some: { type: 'delivered' },
            none: { type: 'delivered', createdAt: { gte: startOf(from) } },
          },
        },
        distinct: ['customerPhone'],
        select: { customerPhone: true },
      }),
      this.quiet(),
    ]);
    for (const { customerPhone } of earlier)
      people.get(customerPhone)!.fresh = false;

    const all = [...people.values()].sort(bySales);
    const fresh = all.filter((p) => p.fresh);
    const back = all.filter((p) => !p.fresh);
    const sum = (list: typeof all) =>
      list.reduce((cents, p) => cents + p.salesCents, 0);
    return {
      fresh: fresh.length,
      back: back.length,
      freshCents: sum(fresh),
      backCents: sum(back),
      before: before.size,
      top: all.slice(0, 10),
      quiet,
    };
  }

  /** Customers who bought twice or more, and have not ordered for a while. */
  private async quiet(): Promise<Report['customers']['quiet']> {
    const since = new Date(Date.now() - QUIET_DAYS * DAY);
    const twice = await this.prisma.order.groupBy({
      by: ['customerPhone'],
      where: { stage: 'delivered', payTest: false },
      _count: true,
      _sum: { subtotalCents: true },
      having: {
        customerPhone: { _count: { gte: 2 } },
        createdAt: { _max: { lt: since } },
      },
      orderBy: [{ _sum: { subtotalCents: 'desc' } }, { customerPhone: 'asc' }],
    });
    // Someone whose new order is still on its way is not quiet.
    const active = new Set(
      (
        await this.prisma.order.findMany({
          where: {
            customerPhone: { in: twice.map((p) => p.customerPhone) },
            createdAt: { gte: since },
            stage: { not: 'cancelled' },
            payTest: false,
          },
          distinct: ['customerPhone'],
          select: { customerPhone: true },
        })
      ).map((o) => o.customerPhone),
    );
    const people = twice.filter((p) => !active.has(p.customerPhone));
    const first = people.slice(0, 20);
    const last = await this.prisma.order.findMany({
      where: {
        customerPhone: { in: first.map((p) => p.customerPhone) },
        stage: 'delivered',
        payTest: false,
      },
      orderBy: { createdAt: 'desc' },
      distinct: ['customerPhone'],
      select: {
        customerPhone: true,
        customerName: true,
        createdAt: true,
        items: {
          orderBy: { position: 'asc' },
          take: 1,
          select: { name: true },
        },
      },
    });
    const newest = new Map(last.map((o) => [o.customerPhone, o]));
    return {
      count: people.length,
      top: first.flatMap((p) => {
        const order = newest.get(p.customerPhone);
        if (!order) return [];
        return {
          name: order.customerName,
          phone: p.customerPhone,
          orders: p._count,
          salesCents: p._sum.subtotalCents ?? 0,
          days: Math.floor((Date.now() - order.createdAt.getTime()) / DAY),
          lastItem: order.items[0]?.name ?? '',
        };
      }),
    };
  }

  private async regions(
    orders: DeliveredOrder[],
    from: string,
    to: string,
  ): Promise<Report['regions']> {
    const cancelled = await this.prisma.order.findMany({
      where: {
        stage: 'cancelled',
        deliveryType: 'deliver',
        payTest: false,
        events: {
          some: {
            type: 'cancelled',
            createdAt: { gte: startOf(from), lt: startOf(addDays(to, 1)) },
          },
        },
      },
      select: { region: true, district: true },
    });
    const regions = new Map<
      string,
      { all: ReportPlace; districts: Map<string, ReportPlace> }
    >();
    /** An order counts for its region and for its district. */
    const placesOf = (o: {
      region: string | null;
      district: string | null;
    }) => {
      const name = o.region ?? 'No region';
      const district = o.district ?? 'No district';
      const region = rowOf(regions, name, () => ({
        all: emptyPlace(name),
        districts: new Map<string, ReportPlace>(),
      }));
      return [
        region.all,
        rowOf(region.districts, district, () => emptyPlace(district)),
      ];
    };
    for (const o of orders) {
      if (o.deliveryType !== 'deliver') continue;
      for (const place of placesOf(o)) {
        if (!o.now) {
          place.prevCents += o.subtotalCents;
          continue;
        }
        place.orders += 1;
        place.salesCents += o.subtotalCents;
        place.deliveryCents += o.deliveryCents;
      }
    }
    for (const o of cancelled)
      for (const place of placesOf(o)) place.cancelled += 1;

    // A place that only had orders in the period before has nothing to show.
    const inUse = (p: ReportPlace) => p.orders + p.cancelled > 0;
    return [...regions.values()]
      .filter(({ all }) => inUse(all))
      .map(({ all, districts }) => ({
        ...all,
        districts: [...districts.values()].filter(inUse).sort(bySales),
      }))
      .sort(bySales);
  }

  /** When orders are placed, whatever became of them. */
  private async hours(from: string, to: string) {
    const orders = await this.prisma.order.findMany({
      where: {
        payTest: false,
        createdAt: { gte: startOf(from), lt: startOf(addDays(to, 1)) },
      },
      select: { createdAt: true },
    });
    const hours = Array.from({ length: 7 }, () => Array<number>(8).fill(0));
    for (const { createdAt } of orders) {
      const at = new Date(createdAt.getTime() + 3 * HOUR);
      // Saturday first, as the week runs in Somalia.
      hours[(at.getUTCDay() + 1) % 7][Math.floor(at.getUTCHours() / 3)] += 1;
    }
    return hours;
  }
}
