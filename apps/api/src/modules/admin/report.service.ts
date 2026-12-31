import { Injectable } from '@nestjs/common';
import type { Report, ReportDay, ReportGroup } from '@fonex/shared';
import { PrismaService } from '../../prisma/prisma.service';
import {
  addDays,
  daysBetween,
  HOUR,
  mogadishuDay,
  startOf,
} from './mogadishu-days';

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

/** The row with this key, made the first time it is asked for. */
function rowOf<T>(rows: Map<string, T>, key: string, make: () => T) {
  let row = rows.get(key);
  if (!row) rows.set(key, (row = make()));
  return row;
}

@Injectable()
export class ReportService {
  constructor(private readonly prisma: PrismaService) {}

  async get(from: string, to: string): Promise<Report> {
    const prev = periodBefore(from, to);
    const [sales, hours] = await Promise.all([
      this.sales(from, to, prev),
      this.hours(from, to),
    ]);
    return {
      from,
      to,
      prevFrom: prev.from,
      prevTo: prev.to,
      ...sales,
      hours,
    };
  }

  private async sales(
    from: string,
    to: string,
    prev: { from: string; to: string },
  ) {
    const [orders, shown] = await Promise.all([
      this.prisma.order.findMany({
        where: {
          stage: 'delivered',
          payTest: false,
          events: {
            some: { type: 'delivered', createdAt: { gte: startOf(prev.from) } },
          },
        },
        select: {
          subtotalCents: true,
          deliveryCents: true,
          deliveryType: true,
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
      }),
      this.prisma.product.findMany({
        where: { visible: true, createdAt: { lt: startOf(addDays(to, 1)) } },
        orderBy: { name: 'asc' },
        select: { id: true, name: true },
      }),
    ]);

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
      const at = order.events[0]?.createdAt;
      if (!at) continue;
      const day = mogadishuDay(at);
      const now = day >= from && day <= to;
      if (!now && (day < prev.from || day > prev.to)) continue;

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
