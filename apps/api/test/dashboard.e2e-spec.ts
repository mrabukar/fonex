import type { Dashboard, DashboardFound } from '@fonex/shared';
import type { Prisma } from '@prisma/client';
import { mogadishuDay } from '../src/modules/admin/mogadishu-days';
import { photo, startTestApp, type TestApp } from './test-app';

const PATH = '/api/admin/dashboard';
const DAY = 24 * 60 * 60 * 1000;

describe('the dashboard', () => {
  let t: TestApp;
  let phoneId: string;
  let caseId: string;
  let made = 0;

  /** Straight into the database. `delivered` is when it was handed over, each time. */
  async function order(
    to: Partial<Prisma.OrderUncheckedCreateInput> = {},
    delivered: Date[] = [],
    items: {
      productId: string;
      name: string;
      cents: number;
      quantity: number;
      cost?: number;
    }[] = [{ productId: phoneId, name: 'KXD A5', cents: 11900, quantity: 1 }],
  ) {
    const n = ++made;
    const subtotal = items.reduce((sum, i) => sum + i.cents * i.quantity, 0);
    const delivery = (to.deliveryCents as number | undefined) ?? 300;
    return t.prisma.order.create({
      data: {
        number: `FX-DASH${String(n).padStart(2, '0')}`,
        clientKey: `dash-${n}`,
        customerName: `Customer ${n}`,
        customerPhone: `+25261234${String(n).padStart(4, '0')}`,
        deliveryType: 'deliver',
        region: 'Bay',
        district: 'Baydhabo',
        landmark: 'Near the mosque',
        subtotalCents: subtotal,
        deliveryCents: delivery,
        totalCents: subtotal + delivery,
        stage: delivered.length ? 'delivered' : 'to_confirm',
        createdAt: new Date(Date.now() - 40 * DAY + n * 1000),
        items: {
          create: items.map((i, position) => ({
            productId: i.productId,
            position,
            name: i.name,
            colour: 'Navy',
            size: '',
            imageUrl: photo('navy'),
            unitCents: i.cents,
            costCents: i.cost,
            quantity: i.quantity,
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
  const get = async (period = '') =>
    (
      await t
        .admin()
        .get(`${PATH}${period && `?period=${period}`}`)
        .expect(200)
    ).body as Dashboard;
  const event = (
    orderId: string,
    type: 'confirmed' | 'with_driver' | 'delivered' | 'cancelled',
    createdAt: Date,
    detail?: string,
  ) =>
    t.prisma.orderEvent.create({
      data: {
        orderId,
        type,
        userId: 'team',
        userName: 'Hodan',
        createdAt,
        detail,
      },
    });

  beforeAll(async () => {
    t = await startTestApp();
    const category = await t.prisma.category.create({
      data: { name: 'Phones', slug: 'phones' },
    });
    const phone = await t.prisma.product.create({
      data: {
        name: 'KXD A5',
        type: 'phone',
        categoryId: category.id,
        imageUrl: photo('navy'),
        specs: [{ label: 'Battery', value: '' }],
        sizes: { create: { label: '', priceCents: 11900 } },
      },
    });
    phoneId = phone.id;
    const cover = await t.prisma.product.create({
      data: { name: 'Clear case', type: 'case', categoryId: category.id },
    });
    caseId = cover.id;
  });
  afterEach(async () => {
    await t.prisma.payment.deleteMany();
    await t.prisma.order.deleteMany();
    await t.prisma.contactSubmission.deleteMany();
    await t.prisma.payAccount.deleteMany();
    await t.prisma.branch.deleteMany();
  });
  afterAll(async () => {
    await t.prisma.product.deleteMany();
    await t.prisma.category.deleteMany();
    await t.close();
  });

  it('is only for admins', async () => {
    for (const [who, status] of [
      [t.stranger(), 401],
      [t.user(), 403],
    ] as const) {
      await who.get(PATH).expect(status);
      await who.get(`${PATH}/find?q=KXD`).expect(status);
    }
  });

  it('counts only what was handed over, items apart from delivery', async () => {
    const now = new Date();
    const today = mogadishuDay(now);
    // Just after midnight in Mogadishu is still the evening before in UTC.
    const earlyToday = new Date(`${today}T00:05:00+03:00`);
    await order(
      {},
      [earlyToday],
      [
        { productId: phoneId, name: 'KXD A5', cents: 11900, quantity: 1 },
        {
          productId: caseId,
          name: 'Clear case',
          cents: 500,
          quantity: 3,
          cost: 200,
        },
      ],
    );
    // Sent back a step and delivered again today: counted once, today.
    await order({}, [new Date(now.getTime() - 3 * DAY), now]);
    await order({ deliveryCents: 0 }, [new Date(now.getTime() - DAY)]);
    // The 7 days before.
    await order({}, [new Date(now.getTime() - 9 * DAY)]);
    // None of these count.
    await order({ payTest: true, payMethod: 'card', payState: 'paid' }, [now]);
    await order({ stage: 'cancelled' }, [now]);
    await order({}, [new Date(now.getTime() - 31 * DAY)]);
    await order({ stage: 'with_driver' });

    const week = await get();
    expect(week.period).toBe('7');
    expect(week.hourly).toBe(false);
    expect(week.buckets).toHaveLength(7);
    expect(week.buckets[6]).toMatchObject({
      salesCents: 11900 + 1500 + 11900,
      orders: 2,
    });
    expect(week.buckets[5]).toMatchObject({ salesCents: 11900, orders: 1 });
    expect(week.buckets[4].prevCents).toBe(11900);
    expect(week.figures).toMatchObject({
      salesCents: 37200,
      prevSalesCents: 11900,
      delivered: 3,
      prevDelivered: 1,
      // Only the cases had a cost.
      profitCents: 900,
      coveredCents: 1500,
    });
    expect(week.best.map((b) => [b.name, b.sold, b.cents])).toEqual([
      ['KXD A5', 3, 35700],
      ['Clear case', 3, 1500],
    ]);

    const day = await get('today');
    expect(day.hourly).toBe(true);
    expect(day.buckets).toHaveLength(24);
    expect(day.buckets[0].salesCents).toBe(13400);
    expect(day.figures).toMatchObject({
      salesCents: 37200 - 11900,
      delivered: 2,
    });
    expect((await get('30')).buckets).toHaveLength(30);
    expect((await get('month')).buckets).toHaveLength(Number(today.slice(8)));
    await t.admin().get(`${PATH}?period=year`).expect(400);
  });

  it('shows where orders go, why they were cancelled, and how fast they moved', async () => {
    const start = new Date(Date.now() - 2 * DAY);
    const at = (minutes: number) =>
      new Date(start.getTime() + minutes * 60_000);
    const moved = await order({ stage: 'delivered', createdAt: start });
    await event(moved.id, 'confirmed', at(20));
    await event(moved.id, 'with_driver', at(200));
    await event(moved.id, 'delivered', at(260));
    const fast = await order({ stage: 'ready', createdAt: start });
    await event(fast.id, 'confirmed', at(10));
    for (const reason of ['Didn’t answer', 'Didn’t answer', 'Not in stock']) {
      const gone = await order({ stage: 'cancelled', createdAt: start });
      await event(gone.id, 'cancelled', at(5), reason);
    }
    const branch = await t.prisma.branch.create({
      data: {
        name: 'MS2',
        city: 'Baidoa',
        address: 'Main road',
        active: true,
      },
    });
    await order({
      createdAt: start,
      branchId: branch.id,
      deliveryType: 'collect',
      region: null,
      district: null,
      landmark: null,
      branchName: 'MS2',
    });
    await order({ createdAt: start, payTest: true });

    const { figures, regions, pickups, branches, flow, activity } = await get();
    expect(figures).toMatchObject({
      placed: 6,
      cancelled: 3,
      topReason: 'Didn’t answer',
    });
    expect(regions).toEqual([
      { name: 'Bay', orders: 2, districts: [{ name: 'Baydhabo', orders: 2 }] },
    ]);
    expect(pickups).toBe(1);
    expect(branches).toEqual([
      expect.objectContaining({ name: 'MS2', products: 0, pickups: 1 }),
    ]);
    expect(flow).toEqual({
      placed: 6,
      confirmed: 2,
      sent: 1,
      delivered: 1,
      toConfirmMinutes: 15,
      toSendMinutes: 180,
      onRoadMinutes: 60,
      totalMinutes: 260,
    });
    expect(activity[0]).toMatchObject({
      type: 'delivered',
      who: 'Hodan',
      number: moved.number,
    });
    expect(activity.length).toBeLessThanOrEqual(8);
  });

  it('adds up the money that arrived, by wallet', async () => {
    const paid = await order({
      payMethod: 'evc_plus',
      payState: 'paid',
      paidCents: 12200,
    });
    const test = await order({
      payMethod: 'card',
      payState: 'paid',
      payTest: true,
    });
    const row = (
      orderId: string,
      more: Partial<Prisma.PaymentUncheckedCreateInput>,
    ) =>
      t.prisma.payment.create({
        data: {
          orderId,
          kind: 'received',
          method: 'evc_plus',
          amountCents: 12200,
          userId: 'team',
          userName: 'Hodan',
          ...more,
        },
      });
    await row(paid.id, {});
    await row(paid.id, {
      kind: 'door',
      method: 'on_delivery',
      amountCents: 500,
    });
    await row(paid.id, { amountCents: 999, undoneAt: new Date() });
    await row(paid.id, { kind: 'refund', amountCents: 2000 });
    await row(test.id, { method: 'card', amountCents: 12200 });
    const { moneyIn, refundsCents, counts } = await get();
    expect(moneyIn).toEqual([
      { method: 'evc_plus', cents: 12200 },
      { method: 'on_delivery', cents: 500 },
    ]);
    expect(refundsCents).toBe(2000);
    expect(counts.refundDue).toBe(0);
  });

  it('counts the work waiting, and lists who to call', async () => {
    const later = await order();
    const paid = await order({
      payMethod: 'evc_plus',
      payState: 'paid',
      paidCents: 12200,
    });
    await order({ payMethod: 'evc_plus', payState: 'waiting' });
    await order({ payMethod: 'zaad', payState: 'checking' });
    await order({ stage: 'ready' });
    await order({ stage: 'with_driver' });
    await t.prisma.contactSubmission.create({
      data: { name: 'Hodan', interest: 'Phones', message: 'Is it in stock?' },
    });
    await t.prisma.contactSubmission.create({
      data: {
        name: 'Faarax',
        interest: 'Phones',
        message: 'Thanks',
        answeredAt: new Date(),
      },
    });

    const { counts, oldest, toCall } = await get();
    const since = await t.prisma.order.findUniqueOrThrow({
      where: { number: later.number },
    });
    expect(oldest.toConfirm).toBe(since.createdAt.toISOString());
    expect(oldest.enquiries).not.toBeNull();
    expect(oldest.refundDue).toBeNull();
    expect(counts).toEqual({
      toConfirm: 4,
      toCheck: 1,
      refundDue: 0,
      ready: 1,
      withDriver: 1,
      enquiries: 1,
      outOfStock: 2,
      ending: 0,
    });
    // Oldest first, and not those still waiting for their payment.
    expect(toCall.map((o) => [o.number, o.paid])).toEqual([
      [later.number, null],
      [paid.number, 'paid'],
    ]);
    expect(toCall[0]).toMatchObject({
      items: 1,
      firstItem: 'KXD A5',
      totalCents: 12200,
    });
  });

  it('lists what is left to finish in the shop', async () => {
    await t.prisma.payAccount.create({
      data: {
        wallet: 'evc_plus',
        receiver: '+252772000043',
        holderName: 'Fonex Supply',
      },
    });
    await t.prisma.payAccount.create({
      data: {
        wallet: 'zaad',
        receiver: '+252632000043',
        holderName: 'Fonex Supply',
        testedAt: new Date(),
        active: true,
      },
    });
    const { todo } = await get();
    expect(todo).toEqual({
      noPrice: 1,
      noSpecs: { count: 1, firstId: phoneId },
      noPhoto: { count: 1, firstId: caseId },
      untested: [{ wallet: 'evc_plus', branchName: null }],
    });
  });

  it('finds orders and products', async () => {
    const { number } = await order();
    const found = async (q: string) =>
      (
        await t
          .admin()
          .get(`${PATH}/find?q=${encodeURIComponent(q)}`)
          .expect(200)
      ).body as DashboardFound;
    expect((await found('kxd')).products.map((p) => p.name)).toEqual([
      'KXD A5',
    ]);
    expect(
      (await found(number.toLowerCase())).orders.map((o) => o.number),
    ).toEqual([number]);
    expect((await found('061 234')).orders).toHaveLength(1);
    await t.admin().get(`${PATH}/find?q=`).expect(400);
  });

  it('tells new customers from those who came back', async () => {
    const recent = new Date(Date.now() - DAY);
    const from = (customerPhone: string, to: object = {}) =>
      order({ customerPhone, createdAt: recent, ...to });
    // Came back: ordered long ago, and twice this week.
    await from('+252610000001', { createdAt: new Date(Date.now() - 30 * DAY) });
    await from('+252610000001');
    await from('+252610000001', { customerName: 'Amina' });
    // New, even with an earlier order that was cancelled.
    await from('+252610000002', {
      createdAt: new Date(Date.now() - 30 * DAY),
      stage: 'cancelled',
    });
    await from('+252610000002', { customerName: 'Cali' });
    // Not customers of this period.
    await from('+252610000003', { stage: 'cancelled' });
    await from('+252610000004', { payTest: true });

    const { customers } = await get();
    expect(customers).toMatchObject({ fresh: 1, back: 1 });
    expect(
      customers.top.map((c) => [c.phone, c.orders, c.cents, c.fresh]),
    ).toEqual([
      ['+252610000001', 2, 23800, false],
      ['+252610000002', 1, 11900, true],
    ]);
  });

  it('covers the shop, messages and website too', async () => {
    const now = Date.now();
    const show = (id: string, slug: string | null) =>
      t.prisma.product.update({
        where: { id },
        data: { visible: slug !== null, slug },
      });
    await show(phoneId, 'kxd-a5');
    await show(caseId, 'clear-case');
    const pick = (
      productId: string,
      endsAt: Date | null,
      place: 'banner' | 'featured' = 'banner',
    ) =>
      t.prisma.homepagePick.create({
        data: { place, position: 0, productId, endsAt },
      });
    await pick(phoneId, new Date(now + DAY));
    const other = await pick(caseId, new Date(now - DAY));
    await pick(phoneId, null, 'featured');
    const news = (title: string, publishedAt: Date | null) =>
      t.prisma.newsArticle.create({
        data: {
          title,
          slug: title.toLowerCase(),
          body: 'Text',
          status: publishedAt ? 'published' : 'draft',
          publishedAt,
        },
      });
    await news('Opening', new Date(now - DAY));
    await news('Draft', null);
    const asked = new Date(now - 2 * DAY);
    const message = (name: string, answeredAt: Date | null, more = {}) =>
      t.prisma.contactSubmission.create({
        data: {
          name,
          interest: 'Phones',
          message: 'Hello',
          createdAt: asked,
          answeredAt,
          ...more,
        },
      });
    await message('Hodan', null, { productId: phoneId });
    await message('Faarax', new Date(asked.getTime() + 90 * 60_000));

    const d = await get();
    expect(d.website).toMatchObject({
      banners: [{ name: 'KXD A5' }],
      featured: 1,
      news: { title: 'Opening' },
    });
    expect(d.counts.ending).toBe(1);
    expect(d.messages.waiting).toEqual([
      expect.objectContaining({ name: 'Hodan', about: 'KXD A5' }),
    ]);
    expect(d.messages.answerMinutes).toBe(90);
    // The case has no version at all, so only the phone needs a cost.
    expect(d.shop).toEqual({
      shown: 2,
      onOffer: 0,
      noCost: { count: 1, firstId: phoneId },
    });
    expect(d.activity.map((a) => [a.type, a.who, a.number])).toEqual([
      ['news', 'Opening', null],
      ['message', 'Hodan', null],
      ['message', 'Faarax', null],
    ]);

    // A banner with more than three days left is shown, but isn't ending soon.
    await t.prisma.homepagePick.update({
      where: { id: other.id },
      data: { endsAt: new Date(now + 9 * DAY) },
    });
    const later = await get();
    expect(later.website.banners).toHaveLength(2);
    expect(later.counts.ending).toBe(1);

    await t.prisma.homepagePick.deleteMany();
    await t.prisma.newsArticle.deleteMany();
    await show(phoneId, null);
    await show(caseId, null);
  });
});
