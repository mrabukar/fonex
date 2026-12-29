import { createHmac, randomUUID } from 'node:crypto';
import type {
  AdminOrder,
  AdminOrderList,
  AdminPayments,
  OrderProblem,
  PaymentList,
  PlacedOrder,
  ShopWallet,
  TrackedOrder,
} from '@fonex/shared';
import { EmailService } from '../src/email/email.service';
import {
  StripeService,
  type CardSession,
} from '../src/modules/payments/stripe.service';
import { photo, startTestApp, type TestApp } from './test-app';

const PATH = '/api/admin/payments';
const MAIN = '+252772000099';
const OWN = '+252612000099';
const PHONE = '061 234 5678';
const today = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Africa/Mogadishu',
}).format(new Date());

describe('paying with a wallet', () => {
  let t: TestApp;
  let branchId: string;
  let districtId: string;
  let regionId: string;
  let variantId: string;
  let visitors = 0;
  let toCheck: jest.SpiedFunction<EmailService['sendPaymentToCheck']>;
  let changed: jest.SpiedFunction<EmailService['sendPayAccountChanged']>;

  const save = (to: object = {}) =>
    t.admin().put(PATH, {
      wallet: 'evc_plus',
      branchId: null,
      receiver: '077 200 0099',
      holderName: 'Fonex Supply',
      ...to,
    });
  const account = async (to: object = {}) => {
    const { accounts } = (await save(to).expect(200)).body as AdminPayments;
    return accounts[accounts.length - 1];
  };
  const tested = ({ id, receiver }: { id: string; receiver: string }) =>
    t.admin().post(`${PATH}/${id}/tested`, { receiver });
  /** A number that customers can pay to. */
  const ready = async (to: object = {}) => {
    const made = await account(to);
    await tested(made).expect(200);
    return made;
  };
  const offered = async () =>
    (await t.stranger().get('/api/shop/wallets').expect(200))
      .body as ShopWallet[];

  const from = <T extends { set: (name: string, value: string) => T }>(r: T) =>
    r.set('X-Forwarded-For', `41.79.0.${++visitors}`);
  const send = (to: object = {}) =>
    from(
      t.stranger().post('/api/orders', {
        clientKey: randomUUID(),
        name: 'Ahmed Ali',
        phone: PHONE,
        email: '',
        delivery: { type: 'deliver', districtId, landmark: 'Near the mosque' },
        items: [{ variantId, quantity: 1 }],
        payMethod: 'evc_plus',
        totalCents: 11900,
        ...to,
      }),
    );
  const place = async (to: object = {}) =>
    ((await send(to).expect(201)).body as PlacedOrder).number;
  const pickup = () =>
    place({ delivery: { type: 'collect', branchId }, payMethod: 'evc_plus' });
  const customer = (path: string, number: string, body: object = {}) =>
    from(
      t
        .stranger()
        .post(`/api/orders/${path}`, { number, phone: PHONE, ...body }),
    );
  const track = async (number: string) =>
    (await customer('track', number).expect(200)).body as TrackedOrder;
  const paid = (number: string, by = '061 999 8877') =>
    customer('paid', number, { from: by });
  const admin = (number: string, path: string, body?: object) =>
    t.admin().post(`/api/admin/orders/${number}/${path}`, body);
  const received = (number: string, amountCents: number, before = 0) =>
    admin(number, 'payment/received', {
      paidCents: before,
      amountCents,
      reference: 'A17',
    });
  const get = async (number: string) =>
    (await t.admin().get(`/api/admin/orders/${number}`).expect(200))
      .body as AdminOrder;

  beforeAll(async () => {
    t = await startTestApp();
    const category = await t.prisma.category.create({
      data: { name: 'Phones', slug: 'phones' },
    });
    const region = await t.prisma.deliveryRegion.create({
      data: {
        name: 'Test region',
        feeCents: 0,
        districts: { create: { name: 'Test district', active: true } },
      },
      include: { districts: true },
    });
    regionId = region.id;
    districtId = region.districts[0].id;
    branchId = (
      await t.prisma.branch.create({
        data: { name: 'MS2', city: 'Baidoa', active: true },
      })
    ).id;
    const product = await t
      .admin()
      .post('/api/admin/products', {
        name: 'KXD A5',
        categoryId: category.id,
        visible: true,
        branchIds: [branchId],
        colours: [{ name: 'Navy', swatch: '#262A5C', images: [photo('navy')] }],
        sizes: [{ priceCents: 11900 }],
      })
      .expect(201);
    variantId = (product.body as { variants: { id: string }[] }).variants[0].id;
  });
  beforeEach(() => {
    const quiet = EmailService.prototype;
    jest.spyOn(quiet, 'sendNewOrder').mockResolvedValue();
    toCheck = jest.spyOn(quiet, 'sendPaymentToCheck').mockResolvedValue();
    changed = jest.spyOn(quiet, 'sendPayAccountChanged').mockResolvedValue();
  });
  afterEach(async () => {
    jest.restoreAllMocks();
    await t.prisma.payment.deleteMany();
    await t.prisma.order.deleteMany();
    await t.prisma.payAccountChange.deleteMany();
    await t.prisma.payAccount.deleteMany();
  });
  afterAll(async () => {
    await t.prisma.product.deleteMany();
    await t.prisma.branch.deleteMany();
    await t.prisma.deliveryDistrict.deleteMany({ where: { regionId } });
    await t.prisma.deliveryRegion.delete({ where: { id: regionId } });
    await t.prisma.category.deleteMany();
    await t.close();
  });

  describe('the numbers', () => {
    it('are only for admins', async () => {
      const { id } = await account();
      for (const [who, status] of [
        [t.stranger(), 401],
        [t.user(), 403],
      ] as const) {
        await who.get(PATH).expect(status);
        await who.put(PATH, {}).expect(status);
        await who.post(`${PATH}/${id}/tested`, {}).expect(status);
        await who.patch(`${PATH}/${id}/active`, {}).expect(status);
        await who
          .get(`${PATH}/received?from=${today}&to=${today}`)
          .expect(status);
      }
    });

    it('stay off until a test payment arrived', async () => {
      const made = await account();
      expect(made).toMatchObject({
        receiver: MAIN,
        testedAt: null,
        active: false,
      });
      expect(await offered()).toEqual([]);
      await t
        .admin()
        .patch(`${PATH}/${made.id}/active`, { active: true })
        .expect(409);
      await tested({ ...made, receiver: OWN }).expect(409);
      await tested(made).expect(200);
      expect(await offered()).toEqual([
        { wallet: 'evc_plus', main: true, branchIds: [] },
      ]);
    });

    it('need a new test after the number changed, but not after the name did', async () => {
      await ready();
      expect(await account({ holderName: 'Fonex' })).toMatchObject({
        active: true,
      });
      expect(await account({ receiver: '0612000099' })).toMatchObject({
        receiver: OWN,
        testedAt: null,
        active: false,
      });
      expect(await offered()).toEqual([]);
    });

    it('belong to the company of the wallet', async () => {
      await save({ receiver: '063 200 0099' }).expect(400);
      await save({ wallet: 'zaad' }).expect(400);
      await save({ wallet: 'edahab', receiver: '062 200 0099' }).expect(200);
      await save({ wallet: 'premier_wallet', receiver: 'M 1234' }).expect(200);
      await save({ wallet: 'on_delivery' }).expect(400);
      await save({ branchId: 'nowhere' }).expect(404);
    });

    it('write down each change and email the team', async () => {
      await ready();
      await save().expect(200);
      const { changes } = (await save({ receiver: OWN }).expect(200))
        .body as AdminPayments;
      expect(changes.map((c) => c.text)).toEqual([
        'EVC Plus, main number: 077 200 0099 changed to 061 200 0099',
        'EVC Plus, main number: 077 200 0099 tested and switched on',
        'EVC Plus, main number: added 077 200 0099, Fonex Supply',
      ]);
      expect(changed).toHaveBeenCalledTimes(3);
    });

    it('keep one main number, even when it is added twice at once', async () => {
      await Promise.all([save(), save(), save()]);
      expect(await t.prisma.payAccount.count()).toBe(1);
    });
  });

  it('shows the number only after ordering, and only to that customer', async () => {
    await ready();
    const number = await place();
    expect(await track(number)).toMatchObject({
      payMethod: 'evc_plus',
      payState: 'waiting',
      payTo: { receiver: MAIN, holderName: 'Fonex Supply' },
    });
    await customer('paid', number, {
      phone: '061 000 0000',
      from: PHONE,
    }).expect(404);
    expect((await get(number)).payState).toBe('waiting');
  });

  it('pays the branch for a pickup, and the main number without one', async () => {
    await ready();
    const own = await ready({ branchId, receiver: OWN });
    expect((await track(await pickup())).payTo?.receiver).toBe(OWN);
    expect((await track(await place())).payTo?.receiver).toBe(MAIN);
    await t
      .admin()
      .patch(`${PATH}/${own.id}/active`, { active: false })
      .expect(200);
    expect((await track(await pickup())).payTo?.receiver).toBe(MAIN);
  });

  it('refuses a wallet that is off', async () => {
    const problem = (await send().expect(409)).body as OrderProblem;
    expect(problem.code).toBe('payment_unavailable');
    // A branch number is no help to a delivery.
    await ready({ branchId, receiver: OWN });
    await send().expect(409);
    await pickup();
  });

  it('is only paid when the team found the money', async () => {
    await ready();
    const number = await place();
    const said = (await paid(number).expect(200)).body as TrackedOrder;
    expect(said).toMatchObject({
      payState: 'checking',
      payFromEnd: '77',
      payTo: null,
    });
    await paid(number).expect(200);
    expect(toCheck).toHaveBeenCalledTimes(1);
    expect(toCheck).toHaveBeenCalledWith(
      expect.objectContaining({
        number,
        dueCents: 11900,
        from: '+252619998877',
        to: MAIN,
      }),
    );
    expect(await get(number)).toMatchObject({
      paidAt: null,
      paidCents: 0,
      payFrom: '+252619998877',
      payTo: MAIN,
    });
    // It can't go on before that.
    await admin(number, 'move', { from: 'to_confirm', to: 'ready' }).expect(
      409,
    );
    await received(number, 11900).expect(200);
    const done = await get(number);
    expect(done).toMatchObject({ payState: 'paid', paidCents: 11900 });
    expect(done.paidAt).not.toBeNull();
    expect(done.events[0]).toMatchObject({
      type: 'payment_received',
      detail: '$119.00 with EVC Plus, reference A17',
    });
    // Two people can't save the same money twice.
    await received(number, 11900).expect(409);
    await paid(number).expect(200);
    expect((await get(number)).payState).toBe('paid');
  });

  it('stays paid when the order goes back a step', async () => {
    await ready();
    const number = await pickup();
    await received(number, 11900).expect(200);
    const { paidAt } = await get(number);
    await admin(number, 'move', { from: 'to_confirm', to: 'ready' }).expect(
      200,
    );
    await admin(number, 'move', { from: 'ready', to: 'delivered' }).expect(200);
    await admin(number, 'move', { from: 'delivered', to: 'ready' }).expect(200);
    expect((await get(number)).paidAt).toBe(paidAt);
  });

  it('asks for the rest when too little arrived', async () => {
    await ready();
    const number = await place();
    await paid(number).expect(200);
    await received(number, 5000).expect(200);
    expect(await track(number)).toMatchObject({
      payState: 'part',
      paidCents: 5000,
      payTo: { receiver: MAIN },
    });
    await customer('payment-method', number, {
      method: 'on_delivery',
    }).expect(409);
    await paid(number).expect(200);
    await received(number, 6900, 0).expect(409);
    await received(number, 6900, 5000).expect(200);
    expect(await get(number)).toMatchObject({
      payState: 'paid',
      paidCents: 11900,
    });
  });

  it('lets the customer try again or pay another way', async () => {
    await ready();
    const number = await place();
    await paid(number).expect(200);
    await customer('payment-method', number, {
      method: 'on_delivery',
    }).expect(409);
    await admin(number, 'payment/not-found').expect(200);
    expect(await track(number)).toMatchObject({
      payState: 'not_found',
      payTo: { receiver: MAIN },
    });
    await customer('payment-method', number, { method: 'zaad' }).expect(409);
    await customer('payment-method', number, {
      method: 'on_delivery',
    }).expect(200);
    expect(await track(number)).toMatchObject({
      payMethod: 'on_delivery',
      payState: 'later',
      payTo: null,
    });
    await paid(number).expect(409);
    await admin(number, 'move', { from: 'to_confirm', to: 'ready' }).expect(
      200,
    );
  });

  it('lets the team undo a payment, or change it to pay on delivery', async () => {
    await ready();
    const number = await place();
    await received(number, 11900).expect(200);
    await admin(number, 'payment/undo').expect(200);
    expect(await get(number)).toMatchObject({
      payState: 'checking',
      paidCents: 0,
      paidAt: null,
    });
    await admin(number, 'payment/on-delivery').expect(200);
    expect((await get(number)).payMethod).toBe('on_delivery');
    await received(number, 11900).expect(409);
  });

  it('never cancels a paid order without saying where the money is', async () => {
    await ready();
    const cancel = (number: string, more: object = {}) =>
      admin(number, 'cancel', {
        from: 'to_confirm',
        reason: 'Not in stock',
        ...more,
      });
    const later = await place();
    await received(later, 11900).expect(200);
    await cancel(later).expect(409);
    await cancel(later, { refund: 'later' }).expect(200);
    const cancelled = await get(later);
    expect(cancelled.payState).toBe('refund_due');
    expect(cancelled.events[0].detail).toBe('Not in stock');
    expect((await t.admin().get('/api/admin/orders/waiting')).body).toEqual({
      count: 1,
    });
    await admin(later, 'payment/refunded', { reference: 'B2' }).expect(200);
    await admin(later, 'payment/refunded', {}).expect(409);
    expect((await get(later)).payState).toBe('refunded');

    // The money arrives after the order was cancelled.
    const late = await place();
    await paid(late).expect(200);
    await cancel(late).expect(200);
    await received(late, 11900).expect(200);
    expect(await get(late)).toMatchObject({
      payState: 'refund_due',
      paidAt: null,
    });

    const unpaid = await place();
    await cancel(unpaid).expect(200);
    await paid(unpaid).expect(409);
  });

  it('finds orders by payment', async () => {
    await ready();
    const checking = await place();
    await paid(checking).expect(200);
    const waiting = await place();
    const door = await place({ payMethod: undefined });
    const numbers = async (pay: string) =>
      (
        (await t.admin().get(`/api/admin/orders?pay=${pay}`).expect(200))
          .body as AdminOrderList
      ).data
        .map((o) => o.number)
        .sort();
    expect(await numbers('checking')).toEqual([checking]);
    expect(await numbers('evc_plus')).toEqual([checking, waiting].sort());
    expect(await numbers('on_delivery')).toEqual([door]);
  });

  describe('the list of what came in', () => {
    const list = async (query = '') =>
      (
        await t
          .admin()
          .get(`${PATH}/received?from=${today}&to=${today}${query}`)
          .expect(200)
      ).body as PaymentList;
    const move = (number: string, from: string, to: string) =>
      t
        .admin()
        .post(`/api/admin/orders/${number}/move`, { from, to })
        .expect(200);

    it('saves each payment, refund and door payment on its own line', async () => {
      await ready();
      const twice = await place();
      await paid(twice).expect(200);
      await received(twice, 4000).expect(200);
      await received(twice, 7900, 4000).expect(200);

      const undone = await place();
      await received(undone, 11900).expect(200);
      await admin(undone, 'payment/undo').expect(200);

      const refunded = await place();
      await received(refunded, 11900).expect(200);
      await admin(refunded, 'cancel', {
        from: 'to_confirm',
        reason: 'Not in stock',
        refund: 'sent',
        refundReference: 'R1',
      }).expect(200);

      const door = await place({ payMethod: undefined });
      await move(door, 'to_confirm', 'ready');
      await move(door, 'ready', 'with_driver');
      await move(door, 'with_driver', 'delivered');

      const all = await list();
      expect(all.wallets).toEqual([
        { method: 'evc_plus', cents: 4000 + 7900 + 11900, count: 3 },
      ]);
      expect(all.refunds).toEqual({ cents: 11900, count: 1 });
      expect(all.door).toEqual({ cents: 11900, count: 1 });
      // The door has its own line, and an undone payment stays in the list without counting.
      expect(all.rows).toHaveLength(5);
      expect(all.rows.find((r) => r.order.number === undone)).toMatchObject({
        kind: 'received',
        amountCents: 11900,
        undoneBy: 'admin',
      });
      expect(all.rows.find((r) => r.kind === 'refund')).toMatchObject({
        receiver: null,
        reference: 'R1',
        order: { number: refunded },
      });
      expect(all.rows.find((r) => r.order.number === twice)).toMatchObject({
        receiver: MAIN,
        reference: 'A17',
        userName: 'admin',
      });

      const cash = await list('&method=on_delivery');
      expect(cash.rows).toEqual([
        expect.objectContaining({ kind: 'door', amountCents: 11900 }),
      ]);
      expect(cash.wallets).toEqual([]);
      expect((await list(`&branch=${branchId}`)).rows).toEqual([]);
      expect((await list('&branch=delivery')).rows).toHaveLength(5);
    });

    it('counts only the money still owed at the door', async () => {
      await ready();
      const number = await place();
      // The rest is paid when it arrives.
      await received(number, 4000).expect(200);
      await move(number, 'to_confirm', 'ready');
      await move(number, 'ready', 'with_driver');
      await move(number, 'with_driver', 'delivered');
      expect((await list()).door).toEqual({ cents: 7900, count: 1 });
    });

    it('only lists the days asked for', async () => {
      await ready();
      await received(await place(), 11900).expect(200);
      const yesterday = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Africa/Mogadishu',
      }).format(new Date(Date.now() - 86_400_000));
      const { body } = await t
        .admin()
        .get(`${PATH}/received?from=${yesterday}&to=${yesterday}`)
        .expect(200);
      expect((body as PaymentList).rows).toEqual([]);
      await t
        .admin()
        .get(`${PATH}/received?from=${today}&to=${yesterday}`)
        .expect(400);
    });
  });

  describe('by card', () => {
    const WEBHOOK = 'whsec_only_for_tests';
    const page = (more: Partial<CardSession> = {}): CardSession => ({
      id: 'cs_test_1',
      url: 'https://checkout.stripe.com/c/pay/cs_test_1',
      status: 'open',
      payment_status: 'unpaid',
      amount_total: 11900,
      currency: 'usd',
      client_reference_id: null,
      payment_intent: null,
      livemode: false,
      ...more,
    });
    const paidPage = (number: string) =>
      page({
        status: 'complete',
        payment_status: 'paid',
        client_reference_id: number,
        payment_intent: 'pi_test_1',
      });
    let start: jest.SpiedFunction<StripeService['start']>;
    let find: jest.SpiedFunction<StripeService['find']>;
    let close: jest.SpiedFunction<StripeService['close']>;
    const byCard = () => place({ payMethod: 'card' });
    const card = (number: string) => customer('card', number);

    beforeEach(() => {
      process.env.STRIPE_SECRET_KEY = 'sk_test_only_for_tests';
      process.env.STRIPE_WEBHOOK_SECRET = WEBHOOK;
      const stripe = StripeService.prototype;
      start = jest.spyOn(stripe, 'start').mockResolvedValue(page());
      find = jest.spyOn(stripe, 'find').mockResolvedValue(page());
      close = jest.spyOn(stripe, 'close').mockResolvedValue();
    });
    afterEach(() => {
      delete process.env.STRIPE_SECRET_KEY;
      delete process.env.STRIPE_WEBHOOK_SECRET;
    });

    it('is only offered with a Stripe key', async () => {
      expect(await offered()).toEqual([
        { wallet: 'card', main: true, branchIds: [] },
      ]);
      delete process.env.STRIPE_SECRET_KEY;
      expect(await offered()).toEqual([]);
      const problem = (await send({ payMethod: 'card' }).expect(409))
        .body as OrderProblem;
      expect(problem.code).toBe('payment_unavailable');
    });

    it('is only marked paid by Stripe, and only once', async () => {
      const number = await byCard();
      const { url } = (await card(number).expect(200)).body as {
        url: string;
      };
      expect(url).toBe(page().url);
      expect(start).toHaveBeenCalledWith(expect.objectContaining({ number }));
      const { lines } = start.mock.calls[0][0];
      expect(lines.reduce((sum, l) => sum + l.unitCents * l.quantity, 0)).toBe(
        11900,
      );
      // Coming back to the page proves nothing, and neither does the team or the customer.
      await customer('card/check', number).expect(200);
      expect((await track(number)).payState).toBe('waiting');
      await paid(number).expect(409);
      await received(number, 11900).expect(409);

      find.mockResolvedValue(paidPage(number));
      const back = (await customer('card/check', number).expect(200))
        .body as TrackedOrder;
      expect(back.payState).toBe('paid');
      await customer('card/check', number).expect(200);
      const order = await get(number);
      expect(order).toMatchObject({
        payMethod: 'card',
        paidCents: 11900,
        payTest: true,
      });
      expect(order.events[0]).toMatchObject({
        type: 'payment_received',
        userName: 'Stripe',
      });
      expect(
        await t.prisma.payment.findMany({
          select: { method: true, amountCents: true, reference: true },
        }),
      ).toEqual([
        { method: 'card', amountCents: 11900, reference: 'pi_test_1' },
      ]);
      expect((await card(number).expect(200)).body).toEqual({ url: null });
      await admin(number, 'payment/undo').expect(409);
    });

    it('opens the same page again, and closes it when the customer pays another way', async () => {
      await ready();
      const number = await byCard();
      await card(number).expect(200);
      find.mockResolvedValue(page());
      await card(number).expect(200);
      expect(start).toHaveBeenCalledTimes(1);
      await customer('payment-method', number, { method: 'evc_plus' }).expect(
        200,
      );
      expect(close).toHaveBeenCalledWith('cs_test_1');
      expect((await track(number)).otherWallets).toEqual(['card']);
    });

    it('takes the notice Stripe signed, and nothing else', async () => {
      const number = await byCard();
      await card(number).expect(200);
      const body = JSON.stringify({
        id: 'evt_1',
        type: 'checkout.session.completed',
        data: { object: paidPage(number) },
      });
      const time = Math.floor(Date.now() / 1000);
      const signed = (secret: string) =>
        `t=${time},v1=${createHmac('sha256', secret).update(`${time}.${body}`).digest('hex')}`;
      const notice = (signature: string) =>
        t
          .raw()
          .post('/api/stripe/events')
          .set('Content-Type', 'application/json')
          .set('Stripe-Signature', signature)
          .send(body);
      await notice(signed('whsec_someone_else')).expect(400);
      expect((await get(number)).payState).toBe('waiting');
      await notice(signed(WEBHOOK)).expect(200);
      await notice(signed(WEBHOOK)).expect(200);
      expect(await get(number)).toMatchObject({
        payState: 'paid',
        paidCents: 11900,
      });
      expect(find).not.toHaveBeenCalled();
    });

    it('lets the team ask Stripe again', async () => {
      const number = await byCard();
      await card(number).expect(200);
      find.mockResolvedValue(paidPage(number));
      const { body } = await admin(number, 'payment/card-check').expect(200);
      expect((body as AdminOrder).payState).toBe('paid');
    });
  });
});
