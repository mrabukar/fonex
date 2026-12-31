import { cancelReasons, type Report } from '@fonex/shared';
import type { PrismaService } from '../../prisma/prisma.service';
import { addDays, startOf } from './mogadishu-days';

type Work = Report['work'];
type Person = Work['team'][number];

const minutes = (from: Date, to: Date) =>
  (to.getTime() - from.getTime()) / 60_000;
/** The middle one, so a single order that waited a week doesn't change the answer. */
export function middle(values: number[]) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const half = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[half]
    : (sorted[half - 1] + sorted[half]) / 2;
}

/** How the orders and messages were handled, and by whom. */
export async function workOf(
  prisma: PrismaService,
  /** The orders handed over in the period and in the one before. */
  orders: { id: string; createdAt: Date; handed: Date; now: boolean }[],
  from: string,
  to: string,
): Promise<Work> {
  const during = { gte: startOf(from), lt: startOf(addDays(to, 1)) };
  const [steps, events, cancelled, messages, answers] = await Promise.all([
    prisma.orderEvent.findMany({
      where: {
        orderId: { in: orders.map((o) => o.id) },
        type: { in: ['confirmed', 'with_driver'] },
      },
      orderBy: { createdAt: 'asc' },
      select: { orderId: true, type: true, createdAt: true },
    }),
    prisma.orderEvent.findMany({
      where: {
        type: {
          in: [
            'confirmed',
            'delivered',
            'cancelled',
            'no_answer',
            'payment_received',
          ],
        },
        createdAt: during,
        order: { payTest: false },
      },
      orderBy: { createdAt: 'asc' },
      select: { type: true, orderId: true, userId: true, userName: true },
    }),
    prisma.order.findMany({
      where: {
        stage: 'cancelled',
        payTest: false,
        events: { some: { type: 'cancelled', createdAt: during } },
      },
      select: {
        subtotalCents: true,
        events: {
          where: { type: 'cancelled' },
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { detail: true },
        },
      },
    }),
    prisma.contactSubmission.findMany({
      where: { createdAt: during },
      select: { createdAt: true, answeredAt: true },
    }),
    prisma.contactSubmission.findMany({
      where: { answeredAt: during, answeredById: { not: null } },
      orderBy: { answeredAt: 'asc' },
      select: { answeredById: true, answeredByName: true },
    }),
  ]);

  const stepsOf = new Map<string, typeof steps>();
  for (const step of steps) {
    const list = stepsOf.get(step.orderId);
    if (list) list.push(step);
    else stepsOf.set(step.orderId, [step]);
  }
  const speed = (now: boolean) => {
    const toConfirm: number[] = [];
    const toSend: number[] = [];
    const onRoad: number[] = [];
    const total: number[] = [];
    for (const order of orders) {
      if (order.now !== now) continue;
      const done = stepsOf.get(order.id) ?? [];
      const confirmed = done.find((s) => s.type === 'confirmed')?.createdAt;
      const sent = done.findLast((s) => s.type === 'with_driver')?.createdAt;
      if (confirmed) toConfirm.push(minutes(order.createdAt, confirmed));
      if (confirmed && sent && sent > confirmed)
        toSend.push(minutes(confirmed, sent));
      if (sent && order.handed > sent) onRoad.push(minutes(sent, order.handed));
      total.push(minutes(order.createdAt, order.handed));
    }
    return {
      toConfirm: middle(toConfirm),
      toSend: middle(toSend),
      onRoad: middle(onRoad),
      total: middle(total),
    };
  };

  const reasons = new Map<string, Work['cancelled']['reasons'][number]>();
  for (const order of cancelled) {
    const detail = order.events[0]?.detail ?? '';
    const reason = cancelReasons.find((r) => detail.startsWith(r)) ?? 'Other';
    const row = reasons.get(reason) ?? { reason, count: 0, cents: 0 };
    row.count += 1;
    row.cents += order.subtotalCents;
    reasons.set(reason, row);
  }

  const team = new Map<string, Person>();
  const personOf = (id: string, name: string) => {
    let person = team.get(id);
    if (!person) {
      person = {
        name,
        confirmed: 0,
        handedOver: 0,
        cancelled: 0,
        payments: 0,
        calls: 0,
        messages: 0,
      };
      team.set(id, person);
    }
    person.name = name;
    return person;
  };
  const seen = new Set<string>();
  for (const { type, orderId, userId, userName } of events) {
    // Customers and Stripe are in the history too, but they are not in the team.
    if (userId === 'customer' || userId === 'stripe') continue;
    const person = personOf(userId, userName);
    if (type === 'no_answer') person.calls += 1;
    if (type === 'payment_received') person.payments += 1;
    // Sent back a step and done again is still one order.
    const key = `${type} ${orderId} ${userId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (type === 'confirmed') person.confirmed += 1;
    if (type === 'delivered') person.handedOver += 1;
    if (type === 'cancelled') person.cancelled += 1;
  }
  for (const { answeredById, answeredByName } of answers)
    personOf(answeredById!, answeredByName ?? 'Someone').messages += 1;

  const answered = messages.flatMap((m) =>
    m.answeredAt ? [minutes(m.createdAt, m.answeredAt)] : [],
  );
  return {
    speed: speed(true),
    prevSpeed: speed(false),
    cancelled: {
      count: cancelled.length,
      cents: cancelled.reduce((sum, o) => sum + o.subtotalCents, 0),
      reasons: [...reasons.values()].sort((a, b) => b.count - a.count),
    },
    missedCalls: events.filter((e) => e.type === 'no_answer').length,
    messages: {
      received: messages.length,
      answered: answered.length,
      minutes: middle(answered),
    },
    team: [...team.values()].sort((a, b) => a.name.localeCompare(b.name)),
  };
}
