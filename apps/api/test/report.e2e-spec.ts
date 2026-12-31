import { randomUUID } from 'node:crypto';
import type { AdminProduct, PlacedOrder, Report } from '@fonex/shared';
import { photo, startTestApp, type TestApp } from './test-app';

const PATH = '/api/admin/report';
const PRODUCTS = '/api/admin/products';
const november = `${PATH}?from=2026-11-01&to=2026-11-30`;
const at = (day: string, time = '12:00') => new Date(`${day}T${time}:00+03:00`);

describe('the report and cost prices', () => {
  let t: TestApp;
  let phones: string;
  let audio: string;
  let phone: AdminProduct;
  let speaker: AdminProduct;
  let branchId: string;
  let districtId: string;
  let made = 0;

  const input = (change: object = {}) => ({
    name: 'KXD A5',
    categoryId: phones,
    visible: true,
    colours: [{ name: 'Navy', swatch: '#262A5C', images: [photo('navy')] }],
    sizes: [{ priceCents: 11900, costCents: 9000 }],
    ...change,
  });
  const product = async (change: object = {}) =>
    (await t.admin().post(PRODUCTS, input(change)).expect(201))
      .body as AdminProduct;
  const report = async (url = november) =>
    (await t.admin().get(url).expect(200)).body as Report;

  /** Straight into the database, handed over on each of these days. */
  async function order(
    delivered: Date[],
    items: [AdminProduct, number, number | null][],
    to: { deliveryCents?: number } & Record<string, unknown> = {},
  ) {
    const n = ++made;
    const { deliveryCents = 300 } = to;
    const cents = (p: AdminProduct) => p.sizes[0].priceCents ?? 0;
    const subtotalCents = items.reduce((sum, [p, q]) => sum + cents(p) * q, 0);
    await t.prisma.order.create({
      data: {
        number: `FX-REP${n}`,
        clientKey: `report-${n}`,
        customerName: 'Amina',
        customerPhone: '+252612345678',
        deliveryType: 'deliver',
        region: 'Bay',
        district: 'Baydhabo',
        landmark: 'Near the mosque',
        subtotalCents,
        deliveryCents,
        totalCents: subtotalCents + deliveryCents,
        stage: delivered.length ? 'delivered' : 'to_confirm',
        createdAt: at('2026-09-01'),
        items: {
          create: items.map(([p, quantity, costCents], position) => ({
            productId: p.id,
            position,
            name: p.name,
            colour: 'Navy',
            size: '',
            imageUrl: photo('navy'),
            unitCents: cents(p),
            costCents,
            quantity,
          })),
        },
        events: {
          create: delivered.map((createdAt) => ({
            type: 'delivered' as const,
            userId: 'team',
            userName: 'Team',
            createdAt,
          })),
        },
        ...to,
      },
    });
  }

  beforeAll(async () => {
    t = await startTestApp();
    const category = (name: string) =>
      t.prisma.category.create({ data: { name, slug: name.toLowerCase() } });
    phones = (await category('Phones')).id;
    audio = (await category('Audio')).id;
    const region = await t.prisma.deliveryRegion.create({
      data: {
        name: 'Report region',
        feeCents: 300,
        districts: { create: { name: 'Report district', active: true } },
      },
      include: { districts: true },
    });
    districtId = region.districts[0].id;
    branchId = (
      await t.prisma.branch.create({
        data: {
          name: 'MS2',
          city: 'Baidoa',
          address: 'Main road',
          phone: '+252612345678',
          openDays: [6],
          opensAt: '08:00',
          closesAt: '21:00',
          latitude: 3.11,
          longitude: 43.65,
        },
      })
    ).id;
  });
  beforeEach(async () => {
    phone = await product();
    speaker = await product({
      name: 'Speaker',
      categoryId: audio,
      sizes: [{ priceCents: 4000 }],
    });
    await t.prisma.product.updateMany({
      data: { createdAt: at('2026-01-01') },
    });
  });
  afterEach(async () => {
    await t.prisma.order.deleteMany();
    await t.prisma.product.deleteMany();
  });
  afterAll(async () => {
    await t.prisma.branch.deleteMany();
    await t.prisma.deliveryDistrict.delete({ where: { id: districtId } });
    await t.prisma.deliveryRegion.deleteMany({
      where: { name: 'Report region' },
    });
    await t.prisma.category.deleteMany();
    await t.close();
  });

  it('is only for admins, and needs two days', async () => {
    await t.stranger().get(november).expect(401);
    await t.user().get(november).expect(403);
    await t.admin().get(PATH).expect(400);
    await t.admin().get(`${PATH}?from=2026-11-30&to=2026-11-01`).expect(400);
  });

  it('adds up sales and profit, compared with the month before', async () => {
    // The first and last minute of November in Mogadishu.
    await order(
      [at('2026-11-01', '00:00')],
      [
        [phone, 2, 9000],
        [speaker, 1, null],
      ],
    );
    await order([at('2026-11-30', '23:59')], [[phone, 1, 10000]], {
      deliveryType: 'collect',
      region: null,
      district: null,
      landmark: null,
      deliveryCents: 0,
      branchId,
      branchName: 'MS2',
    });
    // October, and an order that was handed over again in November.
    await order([at('2026-10-31', '23:59')], [[speaker, 3, null]]);
    await order([at('2026-10-10'), at('2026-11-10')], [[speaker, 1, 5000]]);
    // None of these count.
    await order([at('2026-12-01', '00:00')], [[phone, 1, 9000]]);
    await order([at('2026-09-30', '23:59')], [[phone, 1, 9000]]);
    await order([at('2026-11-05')], [[phone, 1, 9000]], { payTest: true });
    await order([at('2026-11-05')], [[phone, 1, 9000]], { stage: 'cancelled' });

    const r = await report();
    expect([r.prevFrom, r.prevTo]).toEqual(['2026-10-01', '2026-10-31']);
    expect(r.figures).toEqual({
      salesCents: 3 * 11900 + 2 * 4000,
      prevSalesCents: 3 * 4000,
      delivered: 3,
      prevDelivered: 1,
      deliveryCents: 600,
      // One speaker had no cost, and the other was sold at a loss.
      coveredCents: 3 * 11900 + 4000,
      profitCents: 2 * 2900 + 1900 - 1000,
    });
    expect(r.days).toHaveLength(30);
    expect(r.prevDays).toHaveLength(31);
    expect(r.days[0]).toEqual({
      day: '2026-11-01',
      salesCents: 27800,
      orders: 1,
    });
    expect(r.days[29].salesCents).toBe(11900);
    expect(r.prevDays[30].salesCents).toBe(12000);
    expect(
      r.categories.map((c) => [c.name, c.salesCents, c.prevCents]),
    ).toEqual([
      ['Phones', 35700, 0],
      ['Audio', 8000, 12000],
    ]);
    expect(r.brands.map((b) => [b.name, b.salesCents])).toEqual([
      ['No brand', 43700],
    ]);
    expect(r.ways).toEqual([
      { pickup: false, name: '', orders: 2, salesCents: 31800 },
      { pickup: true, name: 'MS2', orders: 1, salesCents: 11900 },
    ]);
    expect(r.products).toEqual([
      expect.objectContaining({
        name: 'KXD A5',
        sold: 3,
        profitCents: 7700,
        coveredCents: 35700,
        needsCost: false,
      }),
      expect.objectContaining({
        name: 'Speaker',
        sold: 2,
        prevSold: 3,
        profitCents: -1000,
        coveredCents: 4000,
        needsCost: true,
      }),
    ]);
    expect(r.unsold).toEqual([]);
  });

  it('lists what sold nothing, but not hidden or newer products', async () => {
    await order([at('2026-11-05')], [[phone, 1, 9000]]);
    const hidden = await product({ name: 'Hidden', visible: false });
    const newer = await product({ name: 'Newer' });
    await t.prisma.product.update({
      where: { id: hidden.id },
      data: { createdAt: at('2026-01-01') },
    });
    await t.prisma.product.update({
      where: { id: newer.id },
      data: { createdAt: at('2026-12-01', '00:00') },
    });
    expect((await report()).unsold).toEqual([
      { id: speaker.id, name: 'Speaker' },
    ]);
  });

  it('counts when orders were placed, by the clock in Mogadishu', async () => {
    // 5 November 2026 is a Thursday. 00:30 there is still Wednesday in UTC.
    await order([], [[phone, 1, null]], {
      createdAt: at('2026-11-05', '00:30'),
    });
    await order([], [[phone, 1, null]], {
      createdAt: at('2026-11-07', '17:59'),
      stage: 'cancelled',
    });
    const { hours } = await report();
    expect(hours.flat().reduce((sum, n) => sum + n)).toBe(2);
    expect(hours[5][0]).toBe(1);
    expect(hours[0][5]).toBe(1);
  });

  it('keeps the cost for the team, and saves it with each order', async () => {
    expect(phone.sizes[0].costCents).toBe(9000);
    expect(speaker.sizes[0].costCents).toBeNull();
    for (const url of [
      '/api/shop/products',
      `/api/shop/products/${phone.slug}`,
    ])
      expect((await t.stranger().get(url).expect(200)).text).not.toMatch(
        /cost/i,
      );

    const variantId = phone.variants[0].id;
    const res = await t
      .stranger()
      .post('/api/orders', {
        clientKey: randomUUID(),
        name: 'Ahmed Ali',
        phone: '061 234 5678',
        email: '',
        delivery: { type: 'deliver', districtId, landmark: 'Near the mosque' },
        items: [{ variantId, quantity: 1 }],
        totalCents: 12200,
      })
      .expect(201);
    expect(res.text).not.toMatch(/cost/i);
    const { number } = res.body as PlacedOrder;

    const [size] = phone.sizes;
    const save = async (costCents?: number | null) => {
      const sizes = [{ ...size, costCents }];
      const saved = await t
        .admin()
        .put(
          `${PRODUCTS}/${phone.id}`,
          input({ colours: phone.colours, sizes }),
        )
        .expect(200);
      return (saved.body as AdminProduct).sizes[0].costCents;
    };
    expect(await save(9500)).toBe(9500);
    // Left out keeps it, and empty takes it away.
    expect(await save(undefined)).toBe(9500);
    expect(await save(null)).toBeNull();
    await t
      .admin()
      .put(
        `${PRODUCTS}/${phone.id}`,
        input({ colours: phone.colours, sizes: [{ ...size, costCents: 0 }] }),
      )
      .expect(400);

    const item = await t.prisma.orderItem.findFirstOrThrow({
      where: { order: { number } },
    });
    expect(item.costCents).toBe(9000);
  });
});
