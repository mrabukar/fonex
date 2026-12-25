import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { AdminProduct, ShopProduct } from '@fonex/shared';
import { ZodValidationPipe } from 'nestjs-zod';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { auth } from '../src/auth/auth';
import { PrismaService } from '../src/prisma/prisma.service';

const ADMIN = '/api/admin/products';
const SHOP = '/api/shop/products';

describe('Products', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let adminCookie: string[];
  let userCookie: string[];
  let categoryId: string;
  let brandId: string;

  const as = (cookie: string[]) => ({
    get: (url: string) =>
      request(app.getHttpServer()).get(url).set('Cookie', cookie),
    post: (url: string, body: object) =>
      request(app.getHttpServer()).post(url).set('Cookie', cookie).send(body),
    put: (url: string, body: object) =>
      request(app.getHttpServer()).put(url).set('Cookie', cookie).send(body),
    patch: (url: string, body: object) =>
      request(app.getHttpServer()).patch(url).set('Cookie', cookie).send(body),
    delete: (url: string) =>
      request(app.getHttpServer()).delete(url).set('Cookie', cookie),
  });
  const admin = () => as(adminCookie);
  const shopper = () => as([]);

  const phone = (change: object = {}) => ({
    name: 'KXD A5',
    code: 'INTERNAL-1',
    categoryId,
    brandId,
    visible: true,
    specs: [
      { label: 'Battery', value: '5000mAh' },
      { label: 'Processor', value: '' },
    ],
    colours: [
      { name: 'Orange', swatch: '#F0681E' },
      { name: 'Navy', swatch: '#262A5C' },
    ],
    sizes: [
      { label: '4+64GB', priceCents: 11900, oldPriceCents: 13900 },
      { label: '4+128GB', priceCents: 13900 },
    ],
    ...change,
  });

  const create = async (change: object = {}) => {
    const res = await admin().post(ADMIN, phone(change)).expect(201);
    return res.body as AdminProduct;
  };

  /** Switches as "Orange 4+64GB": true. */
  const switches = (p: AdminProduct) =>
    Object.fromEntries(
      p.variants.map((v) => [
        `${p.colours.find((c) => c.id === v.colourId)?.name} ${p.sizes.find((s) => s.id === v.sizeId)?.label}`,
        v.available,
      ]),
    );

  /** The product as the editor would send it back. */
  const edited = (p: AdminProduct, change: object = {}) =>
    phone({
      colours: p.colours.map(({ id, name, swatch }) => ({ id, name, swatch })),
      sizes: p.sizes,
      ...change,
    });

  async function signIn(email: string, role: 'admin' | 'user') {
    const password = 'only-for-tests-1';
    await auth.api.createUser({ body: { email, password, name: role, role } });
    const res = await request(app.getHttpServer())
      .post('/api/auth/sign-in/email')
      .set('Origin', 'http://localhost:3000')
      .send({ email, password })
      .expect(200);
    return res.get('Set-Cookie') ?? [];
  }

  beforeAll(async () => {
    if (!process.env.DATABASE_URL?.includes('127.0.0.1'))
      throw new Error('These tests delete data and need the test database');
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication({ bodyParser: false });
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ZodValidationPipe());
    await app.init();
    prisma = app.get(PrismaService);
    adminCookie = await signIn('admin@example.com', 'admin');
    userCookie = await signIn('user@example.com', 'user');
    const category = { name: 'Phones', slug: 'phones' };
    categoryId = (await prisma.category.create({ data: category })).id;
    brandId = (
      await prisma.brand.create({ data: { name: 'KXD', slug: 'kxd' } })
    ).id;
  });

  afterEach(() => prisma.product.deleteMany());
  afterAll(() => app.close());

  describe('who can do what', () => {
    it('refuses strangers and users who are not admins', async () => {
      const { id } = await create();
      for (const [cookie, status] of [
        [[], 401],
        [userCookie, 403],
      ] as const) {
        const who = as([...cookie]);
        await who.get(ADMIN).expect(status);
        await who.get(`${ADMIN}/${id}`).expect(status);
        await who.post(ADMIN, phone()).expect(status);
        await who.put(`${ADMIN}/${id}`, phone()).expect(status);
        await who
          .patch(`${ADMIN}/${id}/visibility`, { visible: false })
          .expect(status);
        await who
          .patch(`${ADMIN}/${id}/availability`, { available: false })
          .expect(status);
        await who.delete(`${ADMIN}/${id}`).expect(status);
      }
      expect(await prisma.product.count()).toBe(1);
    });
  });

  describe('what shoppers see', () => {
    it('never shows a hidden product', async () => {
      await create({ visible: false });
      expect((await shopper().get(SHOP).expect(200)).body).toEqual([]);
      await shopper().get(`${SHOP}/kxd-a5`).expect(404);
    });

    it('shows a visible product without its internal code', async () => {
      await create();
      const list = (await shopper().get(SHOP).expect(200))
        .body as ShopProduct[];
      expect(list).toHaveLength(1);
      expect(list[0]).toMatchObject({
        slug: 'kxd-a5',
        brand: { slug: 'kxd', name: 'KXD' },
        category: { slug: 'phones', name: 'Phones' },
        isOffer: true,
        stock: 'in_stock',
      });
      const one = await shopper().get(`${SHOP}/kxd-a5`).expect(200);
      expect(one.body).toMatchObject({
        specs: [{ label: 'Battery', value: '5000mAh' }],
      });
      for (const body of [list, one.body])
        expect(JSON.stringify(body)).not.toMatch(/INTERNAL-1|"code"|"visible"/);
    });

    it('does not reveal prices when the price is on request', async () => {
      await create({ priceOnRequest: true });
      const one = await shopper().get(`${SHOP}/kxd-a5`).expect(200);
      const body = one.body as ShopProduct;
      expect(body.isOffer).toBe(false);
      expect(body.sizes.map((s) => [s.priceCents, s.oldPriceCents])).toEqual([
        [null, null],
        [null, null],
      ]);
    });

    it('is out of stock only when every switch is off', async () => {
      const p = await create({ preOrder: true });
      expect(p.stock).toBe('pre_order');
      const url = `${ADMIN}/${p.id}/availability`;
      const one = await admin()
        .patch(url, { available: false, variantIds: [p.variants[0].id] })
        .expect(200);
      expect((one.body as AdminProduct).stock).toBe('pre_order');
      expect(
        (one.body as AdminProduct).variants.filter((v) => !v.available),
      ).toHaveLength(1);
      await admin().patch(url, { available: false }).expect(200);
      const seen = await shopper().get(`${SHOP}/kxd-a5`).expect(200);
      expect((seen.body as ShopProduct).stock).toBe('out_of_stock');
    });
  });

  describe('saving', () => {
    it('makes a switch for every colour and size', async () => {
      const p = await create({
        unavailable: [{ colour: 'Orange', size: '4+128GB' }],
      });
      expect(switches(p)).toEqual({
        'Orange 4+64GB': true,
        'Orange 4+128GB': false,
        'Navy 4+64GB': true,
        'Navy 4+128GB': true,
      });
    });

    it('gives products with the same name different links, even at once', async () => {
      const made = await Promise.all([create(), create(), create()]);
      expect(made.map((p) => p.slug).sort()).toEqual([
        'kxd-a5',
        'kxd-a5-2',
        'kxd-a5-3',
      ]);
    });

    it('keeps the link, photos and switches when a product is edited', async () => {
      const p = await create({
        unavailable: [{ colour: 'Navy', size: '4+64GB' }],
      });
      const [orange, navy] = p.colours;
      await prisma.productImage.create({
        data: { colourId: navy.id, url: 'https://example.com/navy.webp' },
      });
      const res = await admin()
        .put(
          `${ADMIN}/${p.id}`,
          edited(p, {
            name: 'KXD A5 Pro',
            // Orange is gone, Navy is renamed and Black is new.
            colours: [
              { name: 'Black', swatch: '#000' },
              { id: navy.id, name: 'Dark navy', swatch: '#001' },
            ],
          }),
        )
        .expect(200);
      const after = res.body as AdminProduct;
      expect(after.slug).toBe('kxd-a5');
      expect(after.colours.map((c) => c.name)).toEqual(['Black', 'Dark navy']);
      expect(after.colours[1].images).toEqual([
        'https://example.com/navy.webp',
      ]);
      expect(after.colours.some((c) => c.id === orange.id)).toBe(false);
      expect(switches(after)).toEqual({
        'Black 4+64GB': true,
        'Black 4+128GB': true,
        'Dark navy 4+64GB': false,
        'Dark navy 4+128GB': true,
      });
    });

    it('lets two colours swap names and switches change on save', async () => {
      const p = await create();
      const [a, b] = p.colours;
      const res = await admin()
        .put(
          `${ADMIN}/${p.id}`,
          edited(p, {
            colours: [
              { id: a.id, name: b.name, swatch: b.swatch },
              { id: b.id, name: a.name, swatch: a.swatch },
            ],
            unavailable: [{ colour: 'Navy', size: '4+64GB' }],
          }),
        )
        .expect(200);
      const after = res.body as AdminProduct;
      expect(after.colours.map((c) => [c.id, c.name])).toEqual([
        [a.id, 'Navy'],
        [b.id, 'Orange'],
      ]);
      expect(switches(after)['Navy 4+64GB']).toBe(false);
      expect(switches(after)['Orange 4+64GB']).toBe(true);
    });

    it('saves nothing when part of the save fails', async () => {
      const p = await create();
      const other = await create({ name: 'Other' });
      await admin()
        .put(
          `${ADMIN}/${p.id}`,
          edited(p, {
            name: 'Changed',
            colours: [{ ...other.colours[0], tile: null }],
          }),
        )
        .expect(409);
      const same = await admin().get(`${ADMIN}/${p.id}`).expect(200);
      expect(same.body).toEqual(p);
      await admin()
        .post(ADMIN, phone({ categoryId: 'missing' }))
        .expect(400);
      expect(await prisma.product.count()).toBe(2);
    });

    it("refuses another product's switches", async () => {
      const p = await create();
      const other = await create({ name: 'Other' });
      await admin()
        .patch(`${ADMIN}/${p.id}/availability`, {
          available: false,
          variantIds: [p.variants[0].id, other.variants[0].id],
        })
        .expect(400);
      expect(
        await prisma.productVariant.count({ where: { available: false } }),
      ).toBe(0);
    });

    it('shows a product only when it is ready', async () => {
      const p = await create({ visible: false, colours: [] });
      const url = `${ADMIN}/${p.id}/visibility`;
      const res = await admin().patch(url, { visible: true }).expect(400);
      expect(JSON.stringify(res.body)).toContain('Add at least one colour');
      await admin()
        .post(ADMIN, phone({ colours: [] }))
        .expect(400);
    });
  });

  it('searches, filters and pages the admin list', async () => {
    await create();
    await create({
      name: 'Solar lamp',
      code: 'SL-9',
      brandId: null,
      visible: false,
    });
    const names = async (query: string) => {
      const res = await admin().get(`${ADMIN}?${query}`).expect(200);
      return (res.body as { data: AdminProduct[] }).data.map((p) => p.name);
    };
    expect(await names('')).toHaveLength(2);
    expect(await names('search=kxd')).toEqual(['KXD A5']);
    expect(await names('search=sl-9')).toEqual(['Solar lamp']);
    expect(await names('visible=false')).toEqual(['Solar lamp']);
    expect(await names(`brandId=${brandId}`)).toEqual(['KXD A5']);
    expect(await names('pageSize=1&page=2')).toHaveLength(1);
  });

  it('deletes a product and its options', async () => {
    const p = await create();
    await admin().delete(`${ADMIN}/${p.id}`).expect(200);
    await admin().delete(`${ADMIN}/${p.id}`).expect(404);
    await admin().get(`${ADMIN}/${p.id}`).expect(404);
    await admin().put(`${ADMIN}/${p.id}`, phone()).expect(404);
    expect(await prisma.productVariant.count()).toBe(0);
  });

  it('gives an old product a link when it is first saved', async () => {
    const old = await prisma.product.create({
      data: { name: 'Old phone', categoryId, type: 'phone' },
    });
    const res = await admin()
      .put(`${ADMIN}/${old.id}`, phone({ name: 'Old phone' }))
      .expect(200);
    expect((res.body as AdminProduct).slug).toBe('old-phone');
    await shopper().get(`${SHOP}/old-phone`).expect(200);
  });
});
