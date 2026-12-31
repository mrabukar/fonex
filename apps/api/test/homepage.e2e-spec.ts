import type { Homepage, ShopHomepage } from '@fonex/shared';
import { photo, startTestApp, type TestApp } from './test-app';

const DAY = 24 * 60 * 60 * 1000;
const dayFromNow = (days: number) =>
  new Date(Date.now() + days * DAY).toLocaleDateString('en-CA', {
    timeZone: 'Africa/Mogadishu',
  });

describe('homepage', () => {
  const url = '/api/admin/homepage';
  const empty: Homepage = {
    headline: null,
    hidden: [],
    banner: [],
    featured: [],
  };
  let t: TestApp;
  let categoryId: string;

  const addProduct = async (name: string, visible = true) => {
    const { id, colours } = await t.prisma.product.create({
      data: {
        name,
        slug: name,
        type: 'phone',
        visible,
        categoryId,
        colours: {
          create: {
            name: 'Blue',
            swatch: '#00f',
            images: { create: { url: photo(name) } },
          },
        },
      },
      include: { colours: true },
    });
    return { id, colourId: colours[0].id };
  };
  const item = (
    productId: string,
    more: Partial<Homepage['banner'][number]> = {},
  ) => ({
    productId,
    colourId: null,
    line: null,
    theme: 'navy' as const,
    from: null,
    until: null,
    ...more,
  });
  const save = (change: object, status = 200) =>
    t
      .admin()
      .put(url, { ...empty, ...change })
      .expect(status);
  const seen = async () =>
    (await t.stranger().get('/api/homepage').expect(200)).body as ShopHomepage;

  beforeAll(async () => {
    t = await startTestApp();
    const category = await t.prisma.category.create({
      data: { name: 'Phones', slug: 'phones' },
    });
    categoryId = category.id;
  });
  afterEach(async () => {
    await save({});
    await t.prisma.product.deleteMany();
  });
  afterAll(async () => {
    await t.prisma.category.deleteMany();
    await t.close();
  });

  it('refuses strangers and users who are not admins', async () => {
    for (const [who, status] of [
      [t.stranger(), 401],
      [t.user(), 403],
    ] as const) {
      await who.get(url).expect(status);
      await who.put(url, { ...empty, headline: 'Hacked' }).expect(status);
    }
    expect(await seen()).toEqual(empty);
  });

  it('saves every choice in order', async () => {
    const a = await addProduct('a');
    const b = await addProduct('b');
    const next: Homepage = {
      headline: 'Eid offers',
      hidden: ['arrivals', 'brands'],
      banner: [
        item(b.id, {
          colourId: b.colourId,
          line: 'New',
          theme: 'amber',
          from: dayFromNow(0),
          until: dayFromNow(0),
        }),
        item(a.id),
      ],
      featured: [b.id, a.id],
    };
    const res = await save({ ...next, headline: '  Eid offers ' });
    expect(res.body).toEqual(next);
    expect((await t.admin().get(url).expect(200)).body).toEqual(next);
    const shop = await seen();
    expect(shop.banner).toEqual([
      { productId: b.id, colourId: b.colourId, line: 'New', theme: 'amber' },
      { productId: a.id, colourId: null, line: null, theme: 'navy' },
    ]);
    expect(shop.featured).toEqual([b.id, a.id]);

    await save({ ...next, featured: [a.id, b.id] });
    expect((await seen()).featured).toEqual([a.id, b.id]);
  });

  it('keeps hidden products and other dates from shoppers, but not from staff', async () => {
    const shown = await addProduct('shown');
    const early = await addProduct('early');
    const hidden = await addProduct('hidden', false);
    await save({
      banner: [
        item(hidden.id),
        item(early.id, { from: dayFromNow(1) }),
        item(shown.id, { from: dayFromNow(-2) }),
      ],
      featured: [hidden.id, shown.id],
    });
    expect((await seen()).banner.map((b) => b.productId)).toEqual([shown.id]);
    expect((await seen()).featured).toEqual([shown.id]);
    const res = await t.admin().get(url).expect(200);
    expect((res.body as Homepage).banner).toHaveLength(3);

    await save({ banner: [item(shown.id, { until: dayFromNow(-1) })] });
    expect((await seen()).banner).toEqual([]);
  });

  it('refuses choices that make no sense and keeps what was saved', async () => {
    const a = await addProduct('a');
    const b = await addProduct('b');
    await save({ headline: 'Kept', featured: [a.id] });
    for (const change of [
      { banner: [item(a.id), item(a.id)] },
      { banner: ['1', '2', '3', '4'].map((id) => item(id)) },
      { banner: [item(a.id, { from: '2027-01-02', until: '2027-01-01' })] },
      { banner: [item(a.id, { from: '2027-02-31' })] },
      { banner: [{ ...item(a.id), theme: 'pink' }] },
      { banner: [item(a.id, { colourId: b.colourId })] },
      { banner: [item('missing')] },
      { featured: [a.id, a.id] },
      { featured: ['missing'] },
      { hidden: ['everything'] },
      { headline: 'x'.repeat(91) },
    ])
      await save(change, 400);
    expect(await seen()).toEqual({
      ...empty,
      headline: 'Kept',
      featured: [a.id],
    });
  });

  it('forgets a deleted product and a deleted colour', async () => {
    const a = await addProduct('a');
    const b = await addProduct('b');
    await save({
      banner: [item(a.id, { colourId: a.colourId }), item(b.id)],
      featured: [a.id, b.id],
    });
    await t.prisma.productColour.delete({ where: { id: a.colourId } });
    await t.prisma.product.delete({ where: { id: b.id } });
    const shop = await seen();
    expect(shop.banner).toEqual([
      { productId: a.id, colourId: null, line: null, theme: 'navy' },
    ]);
    expect(shop.featured).toEqual([a.id]);
  });

  it("never touches the old site's banners", async () => {
    const old = await t.prisma.homepageSlide.create({
      data: { title: 'Old', imageUrl: '/images/old.webp', order: 4 },
    });
    const a = await addProduct('a');
    await save({ banner: [item(a.id)] });
    await save({});
    expect(
      await t.prisma.homepageSlide.findUnique({ where: { id: old.id } }),
    ).toEqual(old);
    await t.prisma.homepageSlide.delete({ where: { id: old.id } });
  });

  it('takes turns when two people save at once', async () => {
    const a = await addProduct('a');
    await Promise.all(
      [1, 2, 3].map(() => save({ banner: [item(a.id)], featured: [a.id] })),
    );
    expect((await seen()).featured).toEqual([a.id]);
  });
});
