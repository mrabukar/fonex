import { reportQuerySchema, reportStory, type Report } from '@fonex/shared';
import { middle } from './report-work';
import { periodBefore } from './report.service';

describe('the period a report is compared with', () => {
  it.each([
    ['a month', '2026-11-01', '2026-11-30', '2026-10-01', '2026-10-31'],
    ['a shorter month', '2026-02-01', '2026-02-28', '2026-01-01', '2026-01-31'],
    ['January', '2027-01-01', '2027-01-31', '2026-12-01', '2026-12-31'],
    ['a quarter', '2026-10-01', '2026-12-31', '2026-07-01', '2026-09-30'],
    ['a year', '2026-01-01', '2026-12-31', '2025-01-01', '2025-12-31'],
    ['a running month', '2026-12-01', '2026-12-10', '2026-11-01', '2026-11-10'],
    // 30 March has no twin in February.
    ['the 30th', '2026-03-01', '2026-03-30', '2026-02-01', '2026-02-28'],
    [
      'a running quarter',
      '2026-10-01',
      '2026-11-15',
      '2026-08-01',
      '2026-09-15',
    ],
    ['other days', '2026-11-05', '2026-11-11', '2026-10-29', '2026-11-04'],
    ['one day', '2026-11-05', '2026-11-05', '2026-11-04', '2026-11-04'],
  ])('%s', (_, from, to, prevFrom, prevTo) => {
    expect(periodBefore(from, to)).toEqual({ from: prevFrom, to: prevTo });
  });
});

it('takes the middle, so one slow order changes little', () => {
  expect(middle([])).toBeNull();
  expect(middle([30, 10_000, 20])).toBe(30);
  expect(middle([40, 20])).toBe(30);
});

it('refuses days that are the wrong way round, too far apart or not days', () => {
  const ok = (from: string, to: string) =>
    reportQuerySchema.safeParse({ from, to }).success;
  expect(ok('2026-11-01', '2026-11-01')).toBe(true);
  expect(ok('2024-01-01', '2025-12-31')).toBe(true);
  expect(ok('2026-11-02', '2026-11-01')).toBe(false);
  expect(ok('2023-12-31', '2025-12-31')).toBe(false);
  expect(ok('2026-02-30', '2026-03-01')).toBe(false);
});

describe('the report in words', () => {
  const row = (name: string, salesCents: number, sold = 1, prevCents = 0) => ({
    productId: name,
    name,
    category: 'Phones',
    brand: null,
    sold,
    salesCents,
    prevCents,
    prevSold: 0,
    profitCents: 0,
    coveredCents: 0,
    needsCost: true,
  });
  const report = (change: Partial<Report> = {}): Report => ({
    from: '2026-11-01',
    to: '2026-11-30',
    prevFrom: '2026-10-01',
    prevTo: '2026-10-31',
    figures: {
      salesCents: 948000,
      prevSalesCents: 803000,
      delivered: 74,
      prevDelivered: 66,
      deliveryCents: 0,
      profitCents: 0,
      coveredCents: 0,
    },
    days: [],
    prevDays: [],
    hours: Array.from({ length: 7 }, () => Array<number>(8).fill(0)),
    categories: [],
    brands: [],
    ways: [],
    products: [],
    unsold: [],
    customers: {
      fresh: 0,
      back: 0,
      freshCents: 0,
      backCents: 0,
      before: 0,
      top: [],
      quiet: { count: 0, top: [] },
    },
    regions: [],
    money: {
      inCents: 0,
      prevInCents: 0,
      refundCents: 0,
      refunds: 0,
      accounts: [],
      toCheck: { count: 0, cents: 0 },
      toRefund: { count: 0, cents: 0 },
      notSent: { count: 0, cents: 0 },
    },
    work: {
      speed: { toConfirm: null, toSend: null, onRoad: null, total: null },
      prevSpeed: { toConfirm: null, toSend: null, onRoad: null, total: null },
      cancelled: { count: 0, cents: 0, reasons: [] },
      missedCalls: 0,
      messages: { received: 0, answered: 0, minutes: null },
      team: [],
    },
    ...change,
  });
  const sales = (salesCents: number, prevSalesCents: number, delivered = 1) =>
    reportStory(
      report({
        figures: { ...report().figures, salesCents, prevSalesCents, delivered },
      }),
    ).headline;

  it('opens with how sales went', () => {
    expect(reportStory(report()).headline).toBe('Sales grew 18% to $9,480.');
    expect(sales(5000, 10000)).toBe('Sales fell 50% to $50.');
    expect(sales(10001, 10000)).toBe('Sales held steady at $100.01.');
    expect(sales(11900, 0)).toBe('Sales were $119, from 1 order.');
    expect(sales(0, 10000, 0)).toBe('Nothing was handed over in this period.');
  });

  it('says only what the figures show', () => {
    expect(reportStory(report()).details).toEqual([]);
    const hours = report().hours;
    hours[5][5] = 9;
    // Nine orders are too few to name a busiest time.
    expect(reportStory(report({ hours })).details).toEqual([]);
    hours[0][3] = 9;
    // And two times that are as busy have no busiest one.
    expect(reportStory(report({ hours })).details).toEqual([]);
    hours[5][5] = 10;
    expect(
      reportStory(
        report({
          hours,
          categories: [row('Phones', 616200), row('Audio', 331800)],
          products: [
            row('Nuur X1', 349800, 22),
            row('Speaker', 5000, 1, 9000),
            row('Gone', 0, 0, 90000),
          ],
          unsold: [{ id: 'a', name: 'A' }],
        }),
      ).details.map((d) => d.text),
    ).toEqual([
      'Phones made up 65% of sales.',
      'Nuur X1 brought in the most: $3,498 from 22 sold.',
      'Speaker fell the most, from $90 to $50.',
      'Most orders came in on Thursdays, from 3 pm to 6 pm.',
      '1 product in the shop sold nothing.',
    ]);
  });
});
