import type { AdminProduct } from '@fonex/shared';
import { carryOverProducts } from '../src/scripts/carry-over-products';
import { photo, startTestApp, type TestApp } from './test-app';

describe('products from the old website', () => {
  let t: TestApp;
  let categoryId: string;

  beforeAll(async () => {
    t = await startTestApp();
    const category = await t.prisma.category.create({
      data: { name: 'Old phones', slug: 'old-phones' },
    });
    categoryId = category.id;
  });
  afterAll(async () => {
    await t.prisma.product.deleteMany();
    await t.prisma.category.deleteMany();
    await t.close();
  });

  it('shows them with their own photo, and changes nothing the second time', async () => {
    const old = (name: string, change: object = {}) =>
      t.prisma.product.create({
        data: {
          name,
          categoryId,
          type: 'phone',
          description: 'Text',
          ...change,
        },
      });
    const nuur = await old('Nuur X1', { imageUrl: photo('nuur') });
    await old('Nuur X1', { imageUrl: photo('twin'), status: 'pre_order' });
    const bare = await old('No photo');
    // Made in the new shop, and kept as it is.
    const made = (
      await t
        .admin()
        .post('/api/admin/products', { name: 'New one', categoryId })
        .expect(201)
    ).body as AdminProduct;
    const before = await t.prisma.product.findUnique({
      where: { id: made.id },
    });

    // Without saving, it only tells what it would do.
    const plan = await carryOverProducts(t.prisma, false);
    expect(plan.map((p) => [p.slug, p.photo])).toEqual([
      ['nuur-x1', photo('nuur')],
      ['nuur-x1-2', photo('twin')],
      ['no-photo', null],
    ]);
    expect(await t.prisma.productColour.count()).toBe(0);

    expect(await carryOverProducts(t.prisma, true)).toEqual(plan);
    const again = await carryOverProducts(t.prisma, true);
    expect(again).toEqual([]);
    expect(await t.prisma.product.count()).toBe(4);
    expect(await t.prisma.productImage.count()).toBe(2);
    expect(
      await t.prisma.product.findUnique({ where: { id: made.id } }),
    ).toEqual(before);
    expect(
      await t.prisma.product.findUnique({ where: { id: nuur.id } }),
    ).toMatchObject({
      name: 'Nuur X1',
      description: 'Text',
      imageUrl: photo('nuur'),
    });

    const shop = (await t.stranger().get('/api/shop/products').expect(200))
      .body as {
      name: string;
      slug: string;
      priceOnRequest: boolean;
      stock: string;
    }[];
    expect(
      shop
        .map((p) => [p.slug, p.priceOnRequest, p.stock])
        .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
    ).toEqual([
      ['nuur-x1', true, 'in_stock'],
      ['nuur-x1-2', true, 'pre_order'],
    ]);

    // The team can add a price without uploading the photo again.
    const url = `/api/admin/products/${nuur.id}`;
    const { colours, sizes } = (await t.admin().get(url).expect(200))
      .body as AdminProduct;
    const saved = await t
      .admin()
      .put(url, {
        name: 'Nuur X1',
        categoryId,
        visible: true,
        colours,
        sizes: [{ ...sizes[0], priceCents: 11900 }],
      })
      .expect(200);
    expect((saved.body as AdminProduct).colours[0].images).toEqual([
      photo('nuur'),
    ]);
    expect(
      await t.prisma.product.findUnique({ where: { id: bare.id } }),
    ).toMatchObject({ visible: false, slug: 'no-photo' });
  });
});
