import { randomUUID } from 'node:crypto';
import type {
  AdminBranch,
  AdminProduct,
  OrderProblem,
  PlacedOrder,
} from '@fonex/shared';
import { EmailService } from '../src/email/email.service';
import { PhotosService } from '../src/modules/catalogue/photos.service';
import { R2Service } from '../src/r2/r2.service';
import { photo, startTestApp, type TestApp } from './test-app';

const PRODUCTS = '/api/admin/products';

describe('placing an order', () => {
  let t: TestApp;
  let categoryId: string;
  let regionId: string;
  let districtId: string;
  let branch: AdminBranch;
  let phone: AdminProduct;
  let visitors = 0;

  const productInput = (change: object = {}) => ({
    name: 'KXD A5',
    categoryId,
    visible: true,
    branchIds: [branch.id],
    colours: [{ name: 'Navy', swatch: '#262A5C', images: [photo('navy')] }],
    sizes: [{ priceCents: 11900 }],
    ...change,
  });
  const product = async (change: object = {}) =>
    (await t.admin().post(PRODUCTS, productInput(change)).expect(201))
      .body as AdminProduct;
  const change = (p: AdminProduct, to: object) =>
    t
      .admin()
      .put(
        `${PRODUCTS}/${p.id}`,
        productInput({
          name: p.name,
          colours: p.colours,
          sizes: p.sizes,
          ...to,
        }),
      )
      .expect(200);

  const order = (to: object = {}) => ({
    clientKey: randomUUID(),
    name: 'Ahmed Ali',
    phone: '061 234 5678',
    email: '',
    delivery: { type: 'deliver', districtId, landmark: 'Near the mosque' },
    items: [{ variantId: phone.variants[0].id, quantity: 2 }],
    totalCents: 2 * 11900 + 300,
    ...to,
  });
  const collect = (to: object = {}) =>
    order({
      delivery: { type: 'collect', branchId: branch.id },
      totalCents: 2 * 11900,
      ...to,
    });
  /** Each call is another visitor, so only the test about limits reaches the limit. */
  const send = (body: object, from = `41.78.0.${++visitors}`) =>
    t.stranger().post('/api/orders', body).set('X-Forwarded-For', from);
  const placed = async (body: object) =>
    (await send(body).expect(201)).body as PlacedOrder;
  const refused = async (body: object) => {
    const problem = (await send(body).expect(409)).body as OrderProblem;
    expect(await t.prisma.order.count()).toBe(0);
    return problem;
  };

  beforeAll(async () => {
    t = await startTestApp();
    const data = { name: 'Phones', slug: 'phones' };
    categoryId = (await t.prisma.category.create({ data })).id;
    const region = await t.prisma.deliveryRegion.create({
      data: { name: 'Test region', feeCents: 300 },
    });
    regionId = region.id;
  });
  beforeEach(async () => {
    const district = await t.prisma.deliveryDistrict.create({
      data: { regionId, name: 'Test district', active: true },
    });
    districtId = district.id;
    branch = (
      await t
        .admin()
        .post('/api/admin/branches', {
          name: 'MS2',
          city: 'Baidoa',
          address: 'Main road',
          phone: '+252612345678',
          whatsapp: null,
          openDays: [6, 0],
          opensAt: '08:00',
          closesAt: '21:00',
          latitude: 3.11,
          longitude: 43.65,
          imageUrl: null,
          active: true,
        })
        .expect(201)
    ).body as AdminBranch;
    phone = await product();
  });
  afterEach(async () => {
    jest.restoreAllMocks();
    await t.prisma.payment.deleteMany();
    await t.prisma.order.deleteMany();
    await t.prisma.product.deleteMany();
    await t.prisma.branch.deleteMany();
    await t.prisma.deliveryDistrict.deleteMany({ where: { regionId } });
  });
  afterAll(async () => {
    await t.prisma.deliveryRegion.delete({ where: { id: regionId } });
    await t.prisma.category.deleteMany();
    await t.close();
  });

  it('saves a delivery with prices and the fee from the database', async () => {
    const o = await placed(order());
    expect(o).toMatchObject({
      stage: 'to_confirm',
      customerPhone: '+252612345678',
      deliveryType: 'deliver',
      region: 'Test region',
      district: 'Test district',
      branchName: null,
      subtotalCents: 23800,
      deliveryCents: 300,
      totalCents: 24100,
    });
    expect(o.number).toMatch(/^FX-.{6}$/);
    expect(o.items).toEqual([
      expect.objectContaining({
        name: 'KXD A5',
        colour: 'Navy',
        size: '',
        imageUrl: photo('navy'),
        unitCents: 11900,
        quantity: 2,
      }),
    ]);
    // Nothing private or internal goes back to the browser.
    for (const field of ['id', 'clientKey', 'customerEmail', 'landmark'])
      expect(o).not.toHaveProperty(field);
    const saved = await t.prisma.order.findFirstOrThrow();
    expect([saved.landmark, saved.note, saved.customerEmail]).toEqual([
      'Near the mosque',
      null,
      null,
    ]);
  });

  it('uses the district’s own fee, and free means free', async () => {
    const setFee = (feeCents: number) =>
      t.prisma.deliveryDistrict.update({
        where: { id: districtId },
        data: { feeCents },
      });
    await setFee(500);
    expect((await placed(order({ totalCents: 24300 }))).deliveryCents).toBe(
      500,
    );
    await setFee(0);
    expect((await placed(order({ totalCents: 23800 }))).deliveryCents).toBe(0);
  });

  it('saves a collection from the chosen branch, free of charge', async () => {
    expect(await placed(collect())).toMatchObject({
      deliveryType: 'collect',
      branchName: 'MS2',
      district: null,
      deliveryCents: 0,
      totalCents: 23800,
    });
  });

  it('makes one order when the button is pressed twice', async () => {
    const body = order();
    const orders = await Promise.all([
      placed(body),
      placed(body),
      placed(body),
    ]);
    expect(new Set(orders.map((o) => o.number)).size).toBe(1);
    // Later too, even if the price has changed by then.
    await change(phone, { sizes: [{ ...phone.sizes[0], priceCents: 9900 }] });
    expect((await placed(body)).number).toBe(orders[0].number);
    expect(await t.prisma.order.count()).toBe(1);
    expect(await t.prisma.orderItem.count()).toBe(1);
  });

  describe('the email to the team', () => {
    let sendNewOrder: jest.SpiedFunction<EmailService['sendNewOrder']>;
    // Every test ends by restoring all mocks, so each one needs its own.
    beforeEach(() => {
      sendNewOrder = jest
        .spyOn(EmailService.prototype, 'sendNewOrder')
        .mockResolvedValue();
    });

    it('goes out once for each order, with what the team needs', async () => {
      const body = order({ email: 'ahmed@example.com' });
      const { number } = await placed(body);
      await placed(body);
      expect(sendNewOrder).toHaveBeenCalledTimes(1);
      expect(sendNewOrder).toHaveBeenCalledWith(
        expect.objectContaining({
          number,
          customerEmail: 'ahmed@example.com',
          landmark: 'Near the mosque',
          district: 'Test district',
          totalCents: 24100,
        }),
      );
    });

    it('never stops or delays the order', async () => {
      sendNewOrder.mockRejectedValueOnce(new Error('mail server is down'));
      await placed(order());
      sendNewOrder.mockReturnValueOnce(new Promise(() => {}));
      await placed(collect());
      expect(sendNewOrder).toHaveBeenCalledTimes(2);
      expect(await t.prisma.order.count()).toBe(2);
    });

    it('is not sent for an order that was refused', async () => {
      await refused(order({ totalCents: 1 }));
      expect(sendNewOrder).not.toHaveBeenCalled();
    });
  });

  it('stops when the total is not what the customer saw', async () => {
    expect(await refused(order({ totalCents: 1 }))).toMatchObject({
      code: 'total_changed',
      totalCents: 24100,
    });
  });

  it('refuses anything shoppers can’t buy', async () => {
    const other = await product({ name: 'Nuur' });
    const variantId = phone.variants[0].id;
    const both = () =>
      order({
        items: [
          { variantId: other.variants[0].id, quantity: 1 },
          { variantId, quantity: 1 },
        ],
      });
    const expectGone = async () =>
      expect(await refused(both())).toMatchObject({
        code: 'items_unavailable',
        variantIds: [variantId],
      });

    await t.prisma.productVariant.update({
      where: { id: variantId },
      data: { available: false },
    });
    await expectGone();
    await t.prisma.productVariant.update({
      where: { id: variantId },
      data: { available: true },
    });
    await t.prisma.product.update({
      where: { id: phone.id },
      data: { visible: false },
    });
    await expectGone();
    await t.prisma.product.update({
      where: { id: phone.id },
      data: { visible: true, priceOnRequest: true },
    });
    await expectGone();
    await t.admin().delete(`${PRODUCTS}/${phone.id}`).expect(200);
    await expectGone();
  });

  it('refuses a district that is off', async () => {
    await t.prisma.deliveryDistrict.update({
      where: { id: districtId },
      data: { active: false },
    });
    expect((await refused(order())).code).toBe('place_unavailable');
  });

  it('collects only from a branch that is on and has everything', async () => {
    const other = await product({ name: 'Nuur', branchIds: [] });
    const items = [
      { variantId: phone.variants[0].id, quantity: 1 },
      { variantId: other.variants[0].id, quantity: 1 },
    ];
    const problem = await refused(collect({ items }));
    expect(problem.code).toBe('place_unavailable');
    expect(problem.message).toContain('MS2');

    await t.prisma.product.update({
      where: { id: phone.id },
      data: { preOrder: true },
    });
    expect((await refused(collect())).code).toBe('place_unavailable');
    await t.prisma.product.update({
      where: { id: phone.id },
      data: { preOrder: false },
    });
    await t.prisma.branch.update({
      where: { id: branch.id },
      data: { active: false },
    });
    expect((await refused(collect())).code).toBe('place_unavailable');
  });

  it('delivers a product that is arriving soon', async () => {
    await t.prisma.product.update({
      where: { id: phone.id },
      data: { preOrder: true },
    });
    await placed(order());
  });

  it('refuses details that can’t be right', async () => {
    const [item] = order().items;
    for (const wrong of [
      { clientKey: 'x' },
      { name: '  ' },
      { phone: '123' },
      { email: 'not-an-email' },
      { items: [] },
      { items: [item, item] },
      { items: [{ ...item, quantity: 0 }] },
      { items: [{ ...item, quantity: 11 }] },
      { items: [{ ...item, quantity: 1.5 }] },
      { delivery: { type: 'deliver', districtId, landmark: ' ' } },
      { delivery: { type: 'collect' } },
    ])
      await send(order(wrong)).expect(400);
    expect(await t.prisma.order.count()).toBe(0);
  });

  it('keeps an order as it was when the product changes', async () => {
    const o = await placed(order());
    const removed = jest
      .spyOn(R2Service.prototype, 'deleteByPublicUrl')
      .mockResolvedValue(undefined as never);
    await change(phone, {
      name: 'New name',
      colours: [{ name: 'Red', swatch: '#f00', images: [photo('red')] }],
      sizes: [{ priceCents: 5000 }],
    });
    const saved = await t.prisma.orderItem.findFirstOrThrow();
    expect(saved).toMatchObject({
      name: 'KXD A5',
      colour: 'Navy',
      unitCents: 11900,
      variantId: null,
    });
    expect(o.items[0].imageUrl).toBe(photo('navy'));
    // The photo of an ordered product stays, and one nobody uses goes.
    expect(removed).not.toHaveBeenCalled();
    await new PhotosService(t.prisma, new R2Service()).discard([
      photo('navy'),
      photo('unused'),
    ]);
    expect(removed.mock.calls).toEqual([[photo('unused')]]);

    const res = await t.admin().delete(`${PRODUCTS}/${phone.id}`).expect(409);
    expect((res.body as { message: string }).message).toContain('Hide it');
    expect(await t.prisma.orderItem.count()).toBe(1);
  });

  it('limits how often one visitor can order', async () => {
    const from = '41.79.1.1';
    for (let i = 0; i < 5; i++) await send(order(), from).expect(201);
    const res = await send(order(), from).expect(429);
    expect((res.body as { message: string }).message).toContain('call us');
    // A made-up address in front doesn't help, and other visitors can still order.
    await send(order(), `9.9.9.9, ${from}`).expect(429);
    await send(order()).expect(201);
    // Nothing else in the shop is limited.
    for (let i = 0; i < 8; i++)
      await t.stranger().get('/api/shop/products').expect(200);
  });
});
