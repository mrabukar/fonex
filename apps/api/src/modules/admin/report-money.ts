import type { PaymentMethod, Report } from '@fonex/shared';
import type { PrismaService } from '../../prisma/prisma.service';
import { addDays, startOf } from './mogadishu-days';

type Days = { from: string; to: string };
type Account = Report['money']['accounts'][number];

/** The money itself, as the payments list shows it: nothing undone, no test payments. */
export async function moneyOf(
  prisma: PrismaService,
  now: Days,
  prev: Days,
): Promise<Report['money']> {
  const counted = ({ from, to }: Days) => ({
    createdAt: { gte: startOf(from), lt: startOf(addDays(to, 1)) },
    undoneAt: null,
    order: { payTest: false },
  });
  const [rows, before, numbers, toCheck, toRefund, notSent] = await Promise.all(
    [
      prisma.payment.groupBy({
        by: ['kind', 'method', 'receiver'],
        where: counted(now),
        _count: true,
        _sum: { amountCents: true },
      }),
      prisma.payment.aggregate({
        where: { ...counted(prev), kind: { not: 'refund' } },
        _sum: { amountCents: true },
      }),
      prisma.payAccount.findMany({
        orderBy: { createdAt: 'asc' },
        select: {
          wallet: true,
          receiver: true,
          branch: { select: { name: true } },
        },
      }),
      prisma.order.aggregate({
        where: { payState: 'checking', payTest: false },
        _count: true,
        _sum: { totalCents: true, paidCents: true },
      }),
      prisma.order.aggregate({
        where: { payState: 'refund_due', payTest: false },
        _count: true,
        _sum: { paidCents: true },
      }),
      prisma.order.aggregate({
        where: {
          paidCents: { gt: 0 },
          stage: { notIn: ['delivered', 'cancelled'] },
          payTest: false,
        },
        _count: true,
        _sum: { paidCents: true },
      }),
    ],
  );

  /** Whose number it is today. Two branches can share one. */
  const ownersOf = (method: PaymentMethod, receiver: string | null) =>
    numbers
      .filter((n) => n.wallet === method && n.receiver === receiver)
      .map((n) => n.branch?.name ?? 'Main number');
  const money: Report['money'] = {
    inCents: 0,
    prevInCents: before._sum.amountCents ?? 0,
    refundCents: 0,
    refunds: 0,
    accounts: [],
    toCheck: {
      count: toCheck._count,
      cents: (toCheck._sum.totalCents ?? 0) - (toCheck._sum.paidCents ?? 0),
    },
    toRefund: { count: toRefund._count, cents: toRefund._sum.paidCents ?? 0 },
    notSent: { count: notSent._count, cents: notSent._sum.paidCents ?? 0 },
  };
  const accounts = new Map<string, Account>();
  for (const { kind, method, receiver, _count, _sum } of rows) {
    const cents = _sum.amountCents ?? 0;
    if (kind === 'refund') {
      money.refundCents += cents;
      money.refunds += _count;
      continue;
    }
    money.inCents += cents;
    const key = `${method} ${receiver}`;
    const account = accounts.get(key) ?? {
      method,
      receiver,
      owners: ownersOf(method, receiver),
      payments: 0,
      cents: 0,
    };
    account.payments += _count;
    account.cents += cents;
    accounts.set(key, account);
  }
  money.accounts = [...accounts.values()].sort((a, b) => b.cents - a.cents);
  return money;
}
