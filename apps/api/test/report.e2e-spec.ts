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
    await t.prisma.payment.deleteMany();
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

  it('tells new customers from the ones who came back', async () => {
    const amina = { customerPhone: '+252610000001', customerName: 'Amina' };
    const cali = { customerPhone: '+252610000002', customerName: 'Cali' };
    const hodan = { customerPhone: '+252610000003', customerName: 'Hodan' };
    // Amina bought long before, Cali only had an order cancelled, Hodan is new and bought twice.
    await order([at('2025-03-01')], [[speaker, 1, null]], amina);
    await order([at('2026-11-05')], [[phone, 1, null]], amina);
    await order([], [[phone, 1, null]], { ...cali, stage: 'cancelled' });
    await order([at('2026-11-06')], [[speaker, 1, null]], cali);
    await order([at('2026-11-07')], [[phone, 1, null]], hodan);
    await order([at('2026-11-08')], [[phone, 1, null]], {
      ...hodan,
      customerName: 'Hodan Nuur',
      createdAt: at('2026-11-08', '09:00'),
    });
    // October only, and a test payment.
    await order([at('2026-10-08')], [[phone, 1, null]], {
      customerPhone: '+252610000004',
    });
    await order([at('2026-11-08')], [[phone, 1, null]], {
      customerPhone: '+252610000005',
      payTest: true,
    });
    const { customers } = await report();
    expect(customers).toMatchObject({
      fresh: 2,
      back: 1,
      freshCents: 2 * 11900 + 4000,
      backCents: 11900,
      before: 1,
    });
    expect(
      customers.top.map((p) => [p.name, p.orders, p.salesCents, p.fresh]),
    ).toEqual([
      ['Hodan Nuur', 2, 23800, true],
      ['Amina', 1, 11900, false],
      ['Cali', 1, 4000, true],
    ]);
  });

  it('names customers who bought twice but went quiet', async () => {
    const ago = (days: number) =>
      new Date(Date.now() - days * 24 * 60 * 60 * 1000 - 60_000);
    const buy = (customerPhone: string, days: number, change: object = {}) =>
      order([ago(days)], [[phone, 1, null]], {
        customerPhone,
        customerName: customerPhone,
        createdAt: ago(days),
        ...change,
      });
    await buy('+252610000001', 200);
    await order([ago(74)], [[speaker, 1, null]], {
      customerPhone: '+252610000001',
      customerName: 'Faarax',
      createdAt: ago(74),
    });
    // Bought once, bought lately, and has an order on its way.
    await buy('+252610000002', 90);
    await buy('+252610000003', 90);
    await buy('+252610000003', 59);
    for (const days of [90, 80]) await buy('+252610000004', days);
    await order([], [[phone, 1, null]], {
      customerPhone: '+252610000004',
      createdAt: ago(1),
    });
    // A new order that was cancelled doesn't make someone active.
    for (const days of [90, 61]) await buy('+252610000005', days);
    await buy('+252610000005', 1, { stage: 'cancelled' });

    const { quiet } = (await report()).customers;
    expect(quiet.count).toBe(2);
    expect(quiet.top).toEqual([
      expect.objectContaining({
        phone: '+252610000005',
        orders: 2,
        salesCents: 23800,
        days: 61,
      }),
      {
        name: 'Faarax',
        phone: '+252610000001',
        orders: 2,
        salesCents: 15900,
        days: 74,
        lastItem: 'Speaker',
      },
    ]);
  });

  it('adds up regions and districts, with their cancelled orders', async () => {
    const hodan = { region: 'Banaadir', district: 'Hodan' };
    const heliwaa = { region: 'Banaadir', district: 'Heliwaa' };
    await order([at('2026-11-05')], [[phone, 1, null]], hodan);
    await order([at('2026-11-06')], [[speaker, 1, null]], heliwaa);
    await order([at('2026-11-06')], [[speaker, 1, null]]);
    await order([at('2026-10-06')], [[phone, 2, null]], hodan);
    // Only October, so it isn't in the list.
    await order([at('2026-10-06')], [[phone, 1, null]], {
      region: 'Awdal',
      district: 'Borama',
    });
    // A pickup is not a region.
    await order([at('2026-11-06')], [[phone, 1, null]], {
      deliveryType: 'collect',
      region: null,
      district: null,
      branchId,
      branchName: 'MS2',
      deliveryCents: 0,
    });
    const cancel = (day: Date, to: object) =>
      order([], [[phone, 1, null]], {
        stage: 'cancelled',
        events: {
          create: {
            type: 'cancelled',
            userId: 'team',
            userName: 'Team',
            createdAt: day,
          },
        },
        ...to,
      });
    await cancel(at('2026-11-30', '23:59'), hodan);
    await cancel(at('2026-12-01', '00:00'), hodan);
    await cancel(at('2026-11-09'), { region: 'Gedo', district: 'Luuq' });

    const { regions } = await report();
    expect(
      regions.map(({ districts, ...r }) => [r, districts.map((d) => d.name)]),
    ).toEqual([
      [
        {
          name: 'Banaadir',
          orders: 2,
          salesCents: 15900,
          prevCents: 23800,
          deliveryCents: 600,
          cancelled: 1,
        },
        ['Hodan', 'Heliwaa'],
      ],
      [expect.objectContaining({ name: 'Bay', orders: 1 }), ['Baydhabo']],
      [
        expect.objectContaining({ name: 'Gedo', orders: 0, cancelled: 1 }),
        ['Luuq'],
      ],
    ]);
  });

  it('adds up the money by the day it came in, and by number', async () => {
    const pay = (day: Date, change: object = {}) => ({
      kind: 'received' as const,
      method: 'evc_plus' as const,
      amountCents: 12200,
      receiver: '+252772000043',
      userId: 'team',
      userName: 'Team',
      createdAt: day,
      ...change,
    });
    const paid = (payments: object[], change: object = {}) =>
      order([], [[phone, 1, null]], {
        payments: { create: payments },
        ...change,
      });
    await t.prisma.payAccount.create({
      data: {
        wallet: 'evc_plus',
        receiver: '+252772000043',
        holderName: 'Fonex',
      },
    });
    // The first and last minute count. An older number, a card and the door each get a row.
    await paid([pay(at('2026-11-01', '00:00'))], {
      stage: 'ready',
      payState: 'paid',
      paidCents: 12200,
    });
    await paid([
      pay(at('2026-11-30', '23:59'), { amountCents: 5000 }),
      pay(at('2026-11-03'), { receiver: '+252612222222', amountCents: 1000 }),
      pay(at('2026-11-03'), {
        kind: 'door',
        method: 'on_delivery',
        receiver: null,
        amountCents: 700,
      }),
    ]);
    // Sent back, undone, a test payment, and the months around it.
    await paid(
      [
        pay(at('2026-11-04')),
        pay(at('2026-11-05'), { kind: 'refund', receiver: '+252610000001' }),
      ],
      { stage: 'cancelled', payState: 'refunded', paidCents: 12200 },
    );
    await paid([pay(at('2026-11-04'), { undoneAt: at('2026-11-05') })], {
      payState: 'checking',
      paidCents: 2200,
    });
    await paid([pay(at('2026-11-04'))], { payTest: true, payState: 'paid' });
    await paid(
      [pay(at('2026-10-31', '23:59')), pay(at('2026-12-01', '00:00'))],
      {
        stage: 'cancelled',
        payState: 'refund_due',
        paidCents: 12200,
      },
    );

    const { money } = await report();
    await t.prisma.payAccount.deleteMany();
    expect(money).toEqual({
      inCents: 2 * 12200 + 5000 + 1000 + 700,
      prevInCents: 12200,
      refundCents: 12200,
      refunds: 1,
      accounts: [
        {
          method: 'evc_plus',
          receiver: '+252772000043',
          owners: ['Main number'],
          payments: 3,
          cents: 2 * 12200 + 5000,
        },
        {
          method: 'evc_plus',
          receiver: '+252612222222',
          owners: [],
          payments: 1,
          cents: 1000,
        },
        {
          method: 'on_delivery',
          receiver: null,
          owners: [],
          payments: 1,
          cents: 700,
        },
      ],
      toCheck: { count: 1, cents: 10000 },
      toRefund: { count: 1, cents: 12200 },
      notSent: { count: 2, cents: 14400 },
    });
  });

  it('shows how fast the work went, why orders were cancelled, and by whom', async () => {
    const step = (
      type: string,
      createdAt: Date,
      who = 'Asha',
      detail: string | null = null,
    ) => ({ type, createdAt, userId: who, userName: who, detail });
    const worked = (events: object[], change: object = {}) =>
      order([], [[phone, 1, null]], {
        stage: 'delivered',
        createdAt: at('2026-11-05', '08:00'),
        events: { create: events },
        ...change,
      });
    await worked([
      step('confirmed', at('2026-11-05', '09:00')),
      step('with_driver', at('2026-11-05', '11:00')),
      step('no_answer', at('2026-11-05', '08:30')),
      step('no_answer', at('2026-11-05', '08:45')),
      step('delivered', at('2026-11-05', '11:30'), 'Yuusuf'),
      // Sent back and handed over again: one order, and the last time counts.
      step('delivered', at('2026-11-05', '12:00'), 'Yuusuf'),
    ]);
    await worked([
      step('confirmed', at('2026-11-05', '10:00')),
      step('delivered', at('2026-11-05', '18:00')),
    ]);
    await worked(
      [
        step('confirmed', at('2026-10-05', '08:30')),
        step('delivered', at('2026-10-05', '09:00')),
      ],
      { createdAt: at('2026-10-05', '08:00') },
    );
    const cancel = (detail: string, day = at('2026-11-06')) =>
      worked([step('cancelled', day, 'Yuusuf', detail)], {
        stage: 'cancelled',
      });
    await cancel('Didn’t answer');
    await cancel('Didn’t answer. $122 sent back, reference 12');
    await cancel('Not in stock');
    await cancel('Not in stock', at('2026-12-01', '00:00'));
    // Customers and Stripe aren't in the team.
    await worked([step('payment_received', at('2026-11-06'), 'stripe')], {
      stage: 'ready',
    });
    const message = { name: 'Cali', interest: 'Phones', message: 'Hello' };
    const createdAt = at('2026-11-07', '08:00');
    await t.prisma.contactSubmission.createMany({
      data: [
        { ...message, createdAt },
        {
          ...message,
          createdAt,
          answeredAt: at('2026-11-07', '09:30'),
          answeredById: 'Asha',
          answeredByName: 'Asha Cali',
        },
      ],
    });

    const { work } = await report();
    await t.prisma.contactSubmission.deleteMany();
    expect(work).toEqual({
      speed: { toConfirm: 90, toSend: 120, onRoad: 60, total: 420 },
      prevSpeed: { toConfirm: 30, toSend: null, onRoad: null, total: 60 },
      cancelled: {
        count: 3,
        cents: 3 * 11900,
        reasons: [
          { reason: 'Didn’t answer', count: 2, cents: 23800 },
          { reason: 'Not in stock', count: 1, cents: 11900 },
        ],
      },
      missedCalls: 2,
      messages: { received: 2, answered: 1, minutes: 90 },
      team: [
        {
          name: 'Asha Cali',
          confirmed: 2,
          handedOver: 1,
          cancelled: 0,
          payments: 0,
          calls: 2,
          messages: 1,
        },
        {
          name: 'Yuusuf',
          confirmed: 0,
          handedOver: 1,
          cancelled: 3,
          payments: 0,
          calls: 0,
          messages: 0,
        },
      ],
    });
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
