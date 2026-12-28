import type {
  AdminOrder,
  AdminOrderList,
  OrderStage,
  TrackedOrder,
} from '@fonex/shared';
import type { Prisma } from '@prisma/client';
import { photo, startTestApp, type TestApp } from './test-app';

const PATH = '/api/admin/orders';

describe('orders in the admin', () => {
  let t: TestApp;
  let productId: string;
  let branchId: string;
  let made = 0;

  /** Straight into the database, because placing orders has its own tests. */
  async function order(
    how: 'deliver' | 'collect' = 'deliver',
    to: Partial<Prisma.OrderUncheckedCreateInput> = {},
  ) {
    const n = ++made;
    const place =
      how === 'collect'
        ? { branchId, branchName: 'MS2' }
        : { region: 'Bay', district: 'Baydhabo', landmark: 'Near the mosque' };
    const { number } = await t.prisma.order.create({
      data: {
        number: `FX-TEST${String(n).padStart(2, '0')}`,
        clientKey: `key-${n}`,
        customerName: 'Ahmed Ali',
        customerPhone: '+252612345678',
        deliveryType: how,
        ...place,
        subtotalCents: 11900,
        deliveryCents: 0,
        totalCents: 11900,
        createdAt: new Date(Date.now() + n * 1000),
        items: {
          create: {
            productId,
            position: 0,
            name: 'KXD A5',
            colour: 'Navy',
            size: '',
            imageUrl: photo('navy'),
            unitCents: 11900,
            quantity: 1,
          },
        },
        ...to,
      },
    });
    return number;
  }

  const get = async (number: string) =>
    (await t.admin().get(`${PATH}/${number}`).expect(200)).body as AdminOrder;
  const move = (number: string, from: OrderStage, to: OrderStage) =>
    t.admin().post(`${PATH}/${number}/move`, { from, to });
  const cancel = (number: string, from: OrderStage) =>
    t
      .admin()
      .post(`${PATH}/${number}/cancel`, { from, reason: 'Not in stock' });
  const list = async (query = '') =>
    (await t.admin().get(`${PATH}${query}`).expect(200)).body as AdminOrderList;
  const numbers = async (query = '') =>
    (await list(query)).data.map((o) => o.number);

  beforeAll(async () => {
    t = await startTestApp();
    const category = await t.prisma.category.create({
      data: { name: 'Phones', slug: 'phones' },
    });
    const product = await t.prisma.product.create({
      data: { name: 'KXD A5', type: 'phone', categoryId: category.id },
    });
    productId = product.id;
    const branch = await t.prisma.branch.create({
      data: { name: 'MS2', city: 'Baidoa', address: 'Main road' },
    });
    branchId = branch.id;
  });
  afterEach(async () => {
    await t.prisma.payment.deleteMany();
    await t.prisma.order.deleteMany();
  });
  afterAll(async () => {
    await t.prisma.product.deleteMany();
    await t.prisma.branch.deleteMany();
    await t.prisma.category.deleteMany();
    await t.close();
  });

  it('is only for admins', async () => {
    const number = await order();
    for (const [who, status] of [
      [t.stranger(), 401],
      [t.user(), 403],
    ] as const) {
      await who.get(PATH).expect(status);
      await who.get(`${PATH}/waiting`).expect(status);
      await who.get(`${PATH}/${number}`).expect(status);
      await who
        .post(`${PATH}/${number}/move`, { from: 'to_confirm', to: 'ready' })
        .expect(status);
      await who.post(`${PATH}/${number}/no-answer`).expect(status);
      await who
        .post(`${PATH}/${number}/cancel`, {
          from: 'to_confirm',
          reason: 'Not in stock',
        })
        .expect(status);
      await who.patch(`${PATH}/${number}/note`, { note: 'x' }).expect(status);
    }
    expect(await get(number)).toMatchObject({
      stage: 'to_confirm',
      missedCalls: 0,
      teamNote: null,
      events: [],
    });
  });

  it('takes a delivery to the end, and pays it with the last step', async () => {
    const number = await order();
    await move(number, 'to_confirm', 'ready').expect(200);
    await move(number, 'ready', 'with_driver').expect(200);
    expect((await get(number)).paidAt).toBeNull();
    await move(number, 'with_driver', 'delivered').expect(200);
    const done = await get(number);
    expect(done.paidAt).not.toBeNull();
    expect(done.events.map((e) => [e.type, e.userName])).toEqual([
      ['delivered', 'admin'],
      ['with_driver', 'admin'],
      ['confirmed', 'admin'],
    ]);
  });

  it('never gives a collection to the driver', async () => {
    const number = await order('collect');
    await move(number, 'to_confirm', 'ready').expect(200);
    await move(number, 'ready', 'with_driver').expect(409);
    await move(number, 'ready', 'delivered').expect(200);
    await move(number, 'delivered', 'with_driver').expect(409);
    const back = await move(number, 'delivered', 'ready').expect(200);
    expect(back.body).toMatchObject({
      stage: 'ready',
      paidAt: null,
      branch: { city: 'Baidoa', address: 'Main road' },
    });
  });

  it('refuses skipped steps and unknown ones', async () => {
    const number = await order();
    await move(number, 'to_confirm', 'delivered').expect(409);
    await move(number, 'to_confirm', 'cancelled').expect(409);
    await move(number, 'to_confirm', 'to_confirm').expect(409);
    await move(number, 'to_confirm', 'lost' as OrderStage).expect(400);
    await move('FX-NONE', 'to_confirm', 'ready').expect(404);
    expect((await get(number)).events).toEqual([]);
  });

  it('lets only one of two people move an order', async () => {
    const number = await order();
    const results = await Promise.all([
      move(number, 'to_confirm', 'ready'),
      move(number, 'to_confirm', 'ready'),
      cancel(number, 'to_confirm'),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409, 409]);
    expect((await get(number)).events).toHaveLength(1);
  });

  it('counts calls nobody answered, also at the same moment', async () => {
    const number = await order();
    const call = () => t.admin().post(`${PATH}/${number}/no-answer`);
    await Promise.all([call().expect(200), call().expect(200)]);
    expect((await get(number)).missedCalls).toBe(2);
    await move(number, 'to_confirm', 'ready').expect(200);
    await call().expect(409);
  });

  it('cancels with a reason and keeps the order', async () => {
    const number = await order();
    await t
      .admin()
      .post(`${PATH}/${number}/cancel`, { from: 'to_confirm', reason: 'x' })
      .expect(400);
    await cancel(number, 'to_confirm').expect(200);
    expect(await get(number)).toMatchObject({
      stage: 'cancelled',
      events: [{ type: 'cancelled', detail: 'Not in stock' }],
    });
    await move(number, 'cancelled', 'to_confirm').expect(409);
    await cancel(number, 'cancelled').expect(409);

    const finished = await order('collect', { stage: 'delivered' });
    await cancel(finished, 'delivered').expect(409);
  });

  it('keeps a note that customers never get', async () => {
    const number = await order();
    const write = (note: string) =>
      t.admin().patch(`${PATH}/${number}/note`, { note });
    await write('  Call after 4 pm ').expect(200);
    expect((await get(number)).teamNote).toBe('Call after 4 pm');
    await write('x'.repeat(2001)).expect(400);
    await write('').expect(200);
    expect((await get(number)).teamNote).toBeNull();
  });

  it('lists, searches and counts', async () => {
    const first = await order('deliver', { customerName: 'Hodan Nur' });
    const second = await order('collect');
    const done = await order('deliver', {
      stage: 'delivered',
      customerPhone: '+252615550142',
    });
    const all = await list();
    // What still needs a call comes before anything finished.
    expect(all.data.map((o) => o.number)).toEqual([second, first, done]);
    expect(all).toMatchObject({
      total: 3,
      counts: { to_confirm: 2, ready: 0, delivered: 1 },
    });
    // The one that waits longest is on top.
    expect(await numbers('?stage=to_confirm')).toEqual([first, second]);
    expect(await numbers('?place=deliver')).toEqual([first, done]);
    expect(await numbers('?place=collect')).toEqual([second]);
    expect(await numbers(`?place=${branchId}`)).toEqual([second]);
    expect(await numbers('?q=hodan')).toEqual([first]);
    expect(await numbers(`?q=${done.toLowerCase()}`)).toEqual([done]);
    for (const typed of ['0615550142', '061 555 0142', '+252 61 555', '5550'])
      expect(await numbers(`?q=${encodeURIComponent(typed)}`)).toEqual([done]);
    // The tabs count what the search found, at every stage.
    expect(await list('?q=hodan&stage=delivered')).toMatchObject({
      total: 0,
      data: [],
      counts: { to_confirm: 1, delivered: 0 },
    });
    expect(await numbers('?pageSize=2&page=2')).toEqual([done]);
    await t.admin().get(`${PATH}?stage=lost`).expect(400);
    await t.admin().get(`${PATH}?pageSize=1000`).expect(400);
    expect((await t.admin().get(`${PATH}/waiting`).expect(200)).body).toEqual({
      count: 2,
    });
  });

  describe('tracking', () => {
    const find = (number: string, phone = '061 234 5678', from = '41.80.0.1') =>
      t
        .stranger()
        .post('/api/orders/track', { number, phone })
        .set('X-Forwarded-For', from);
    const track = async (number: string) =>
      (await find(number).expect(200)).body as TrackedOrder;

    it('follows a delivery, and forgets the times of steps that were undone', async () => {
      const number = await order();
      expect(await track(number.toLowerCase().replace('-', ' '))).toMatchObject(
        {
          number,
          stage: 'to_confirm',
          firstName: 'Ahmed',
          phoneEnd: '78',
          district: 'Baydhabo',
          branch: null,
          missed: null,
          confirmedAt: null,
        },
      );
      await t.admin().post(`${PATH}/${number}/no-answer`).expect(200);
      expect((await track(number)).missed).toMatchObject({ count: 1 });

      await move(number, 'to_confirm', 'ready').expect(200);
      await move(number, 'ready', 'with_driver').expect(200);
      const going = await track(number);
      expect(going.missed).toBeNull();
      expect(going.confirmedAt).not.toBeNull();
      expect(going.withDriverAt).not.toBeNull();
      expect(going.deliveredAt).toBeNull();

      await move(number, 'with_driver', 'ready').expect(200);
      expect((await track(number)).withDriverAt).toBeNull();
    });

    it('shows the branch of a pickup', async () => {
      const done = await track(await order('collect'));
      expect(done.branch).toMatchObject({ name: 'MS2', city: 'Baidoa' });
    });

    it('never shows private details, or which part was wrong', async () => {
      const number = await order('deliver', {
        customerEmail: 'ahmed@example.com',
        note: 'Ring twice',
        teamNote: 'Difficult',
      });
      await cancel(number, 'to_confirm').expect(200);
      const text = JSON.stringify(await track(number));
      for (const secret of [
        'Ahmed Ali',
        '612345678',
        'ahmed@example.com',
        'Near the mosque',
        'Ring twice',
        'Difficult',
        'Not in stock',
        'admin',
      ])
        expect(text).not.toContain(secret);

      const wrongPhone = await find(number, '0619999999').expect(404);
      const wrongNumber = await find('FX-ZZZZZZ').expect(404);
      expect(wrongPhone.body).toEqual(wrongNumber.body);
      await find('hello').expect(400);
      await find(number, '12').expect(400);
    });

    it('opens an order from its private link, and only that order', async () => {
      const number = await order();
      const other = await order();
      const { trackKey } = await get(number);
      expect(trackKey).toMatch(/^[0-9a-f]{32}$/);
      expect((await list()).data.map((o) => o.trackKey)).toContain(trackKey);
      const open = (body: object) =>
        t
          .stranger()
          .post('/api/orders/track', body)
          .set('X-Forwarded-For', '41.80.0.4');
      const seen = await open({ number, key: trackKey }).expect(200);
      expect(seen.body).toMatchObject({ number, firstName: 'Ahmed' });
      expect(JSON.stringify(seen.body)).not.toContain(trackKey);

      await open({ number: other, key: trackKey }).expect(404);
      await open({ number, key: '0'.repeat(32) }).expect(404);
      // A right phone doesn't rescue a wrong key.
      await open({
        number,
        key: '0'.repeat(32),
        phone: '0612345678',
      }).expect(404);
      await open({ number, key: 'x' }).expect(400);
      await open({ number }).expect(400);
    });

    it('limits how often one visitor can try, apart from ordering', async () => {
      const from = '41.80.0.2';
      for (let i = 0; i < 60; i++)
        await find('FX-ZZZZZZ', undefined, from).expect(404);
      const res = await find('FX-ZZZZZZ', undefined, from).expect(429);
      expect((res.body as { message: string }).message).toContain('tries');
      await find('FX-ZZZZZZ', undefined, '41.80.0.3').expect(404);
    });
  });
});
