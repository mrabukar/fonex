import type { AdminProduct, ShopProduct } from '@fonex/shared';
import { photo, startTestApp, type TestApp } from './test-app';
import type { PrismaService } from '../src/prisma/prisma.service';
import { R2Service } from '../src/r2/r2.service';

const ADMIN = '/api/admin/products';
const SHOP = '/api/shop/products';

describe('Products', () => {
  let t: TestApp;
  let prisma: PrismaService;
  let categoryId: string;
  let brandId: string;
  const admin = () => t.admin();
  const shopper = () => t.stranger();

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
      { name: 'Orange', swatch: '#F0681E', images: [photo('orange')] },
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
      colours: p.colours,
      sizes: p.sizes,
      ...change,
    });

  beforeAll(async () => {
    t = await startTestApp();
    prisma = t.prisma;
    const category = { name: 'Phones', slug: 'phones' };
    categoryId = (await prisma.category.create({ data: category })).id;
    brandId = (
      await prisma.brand.create({ data: { name: 'KXD', slug: 'kxd' } })
    ).id;
  });

  afterEach(() => prisma.product.deleteMany());
  afterAll(async () => {
    await prisma.category.deleteMany();
    await prisma.brand.deleteMany();
    await t.close();
  });

  describe('who can do what', () => {
    it('refuses strangers and users who are not admins', async () => {
      const { id } = await create();
      for (const [who, status] of [
        [t.stranger(), 401],
        [t.user(), 403],
      ] as const) {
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
        await who
          .patch(`${ADMIN}/${id}/category`, { categoryId })
          .expect(status);
        await who
          .patch(`${ADMIN}/${id}/price`, { sizeId: 'x', priceCents: 1 })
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

    it('leaves out a colour until it has a photo', async () => {
      const p = await create();
      const orange = p.variants.filter((v) => v.colourId === p.colours[0].id);
      const shown = async () =>
        (await shopper().get(SHOP).expect(200)).body as ShopProduct[];
      const [before] = await shown();
      expect(before.colours.map((c) => c.name)).toEqual(['Orange']);
      expect(before.variants).toHaveLength(orange.length);

      // Navy is still on, but shoppers can't pick it.
      await admin()
        .patch(`${ADMIN}/${p.id}/availability`, {
          available: false,
          variantIds: orange.map((v) => v.id),
        })
        .expect(200);
      expect((await shown())[0].stock).toBe('out_of_stock');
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
              {
                id: navy.id,
                name: 'Dark navy',
                swatch: '#001',
                // Already saved here, so it stays even though it isn't an upload.
                images: ['https://example.com/navy.webp'],
              },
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
              { ...b, id: a.id },
              { ...a, id: b.id },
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

  describe('photos', () => {
    const colours = (orange: string[], navy: string[] = []) => ({
      colours: [
        { name: 'Orange', swatch: '#F0681E', images: orange },
        { name: 'Navy', swatch: '#262A5C', images: navy },
      ],
    });
    const photosOf = (p: AdminProduct) => p.colours.map((c) => c.images);
    let deleted: jest.SpyInstance;
    const deletedUrls = () =>
      (deleted.mock.calls as [string][]).map(([url]) => url).sort();

    beforeEach(() => {
      deleted = jest
        .spyOn(R2Service.prototype, 'deleteByPublicUrl')
        .mockResolvedValue();
    });
    afterEach(() => deleted.mockRestore());

    it('gives only admins an address to upload to', async () => {
      const body = { folder: 'products', contentType: 'image/webp' };
      await t.stranger().post('/api/admin/photos', body).expect(401);
      await t.user().post('/api/admin/photos', body).expect(403);
      const res = await admin().post('/api/admin/photos', body).expect(201);
      const { publicUrl } = res.body as { publicUrl: string };
      expect(publicUrl).toMatch(/\/products\/[\w-]+\.webp$/);
      await create(colours([publicUrl]));
      for (const change of [
        { contentType: 'image/svg+xml' },
        { contentType: 'text/html' },
        { folder: 'partners' },
      ])
        await admin()
          .post('/api/admin/photos', { ...body, ...change })
          .expect(400);
    });

    it('keeps the order, and deletes only photos that were taken off', async () => {
      const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((n) => photo(n));
      const p = await create(colours([a, b], [c]));
      expect(photosOf(p)).toEqual([[a, b], [c]]);
      const [orange, navy] = p.colours;
      const res = await admin()
        .put(
          `${ADMIN}/${p.id}`,
          edited(p, {
            colours: [
              { ...orange, images: [d, b] },
              // Moved from the other colour, so it must survive.
              { ...navy, images: [a] },
            ],
          }),
        )
        .expect(200);
      expect(photosOf(res.body as AdminProduct)).toEqual([[d, b], [a]]);
      expect(deletedUrls()).toEqual([c]);
    });

    it('deletes the photos of a removed colour and of a deleted product', async () => {
      const p = await create(colours([photo('a')], [photo('b')]));
      await admin()
        .put(`${ADMIN}/${p.id}`, edited(p, { colours: [p.colours[0]] }))
        .expect(200);
      expect(deletedUrls()).toEqual([photo('b')]);
      await admin().delete(`${ADMIN}/${p.id}`).expect(200);
      expect(deletedUrls()).toEqual([photo('a'), photo('b')]);
    });

    it('deletes nothing when the save is refused', async () => {
      const p = await create(colours([photo('a')], [photo('b')]));
      const change = { colours: [p.colours[0]], brandId: 'missing' };
      await admin().put(`${ADMIN}/${p.id}`, edited(p, change)).expect(400);
      expect(deletedUrls()).toEqual([]);
    });

    it('keeps a photo that another product still uses', async () => {
      const p = await create(colours([photo('a')]));
      await create(colours([photo('a')]));
      await admin().delete(`${ADMIN}/${p.id}`).expect(200);
      expect(deletedUrls()).toEqual([]);
    });

    it('still saves when the old file cannot be deleted', async () => {
      deleted.mockRejectedValue(new Error('storage is down'));
      const p = await create(colours([photo('a'), photo('b')]));
      const [orange, navy] = p.colours;
      const change = {
        colours: [{ ...orange, images: [photo('b')] }, navy],
      };
      await admin().put(`${ADMIN}/${p.id}`, edited(p, change)).expect(200);
    });

    it.each([
      ['another site', () => 'https://example.com/products/a.webp'],
      ['another folder', () => photo('a', 'partners')],
      ['a path that climbs out', () => photo('../partners/a')],
      ['a file that is not a photo', () => photo('a').replace('webp', 'html')],
    ])('refuses a photo from %s', async (_, url) => {
      await admin()
        .post(ADMIN, phone(colours([url()])))
        .expect(400);
      expect(await prisma.product.count()).toBe(0);
    });

    it('will not show a product without a photo', async () => {
      const p = await create({ ...colours([]), visible: false });
      const res = await admin()
        .patch(`${ADMIN}/${p.id}/visibility`, { visible: true })
        .expect(400);
      expect((res.body as Error).message).toBe(
        'Add at least one photo before showing this product',
      );
    });
  });

  describe('quick changes from the list', () => {
    it('changes the category and refuses one that is gone', async () => {
      const p = await create();
      const audio = await prisma.category.create({
        data: { name: 'Audio', slug: 'audio' },
      });
      const url = `${ADMIN}/${p.id}/category`;
      const res = await admin()
        .patch(url, { categoryId: audio.id })
        .expect(200);
      expect((res.body as AdminProduct).category.name).toBe('Audio');
      await admin().patch(url, { categoryId: 'missing' }).expect(400);
    });

    it('changes a price without breaking the price rules', async () => {
      const p = await create();
      const [offer, plain] = p.sizes;
      const url = `${ADMIN}/${p.id}/price`;
      const set = (sizeId: string, priceCents: number | null) =>
        admin().patch(url, { sizeId, priceCents });
      const res = await set(plain.id, 14950).expect(200);
      expect((res.body as AdminProduct).sizes[1].priceCents).toBe(14950);
      await set(offer.id, 13900).expect(400);
      await set(plain.id, null).expect(400);
      await set(plain.id, 0).expect(400);
      await set('missing', 100).expect(400);
      await admin()
        .patch(`${ADMIN}/${p.id}/visibility`, { visible: false })
        .expect(200);
      await set(plain.id, null).expect(200);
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
