import type {
  AdminBranch,
  AdminProduct,
  ShopBranch,
  ShopProductDetails,
} from '@fonex/shared';
import { photo, startTestApp, type TestApp } from './test-app';

const BRANCHES = '/api/admin/branches';
const PRODUCTS = '/api/admin/products';

describe('products in branches', () => {
  let t: TestApp;
  let categoryId: string;
  let main: AdminBranch;
  let second: AdminBranch;

  const branch = async (name: string, active = true) =>
    (
      await t
        .admin()
        .post(BRANCHES, {
          name,
          city: 'Mogadishu',
          address: 'KM4',
          phone: '+252612345678',
          whatsapp: null,
          openDays: [6, 0],
          opensAt: '08:00',
          closesAt: '21:00',
          latitude: 2.03,
          longitude: 45.3,
          imageUrl: null,
          active,
        })
        .expect(201)
    ).body as AdminBranch;

  const input = (change: object = {}) => ({
    name: 'KXD A5',
    categoryId,
    visible: true,
    colours: [{ name: 'Navy', swatch: '#262A5C', images: [photo('navy')] }],
    sizes: [{ priceCents: 11900 }],
    ...change,
  });
  const product = async (change: object = {}) =>
    (await t.admin().post(PRODUCTS, input(change)).expect(201))
      .body as AdminProduct;
  const inShop = async (slug: string) =>
    (await t.stranger().get(`/api/shop/products/${slug}`).expect(200))
      .body as ShopProductDetails;
  const has = async (id: string) =>
    (await t.admin().get(`${BRANCHES}/${id}/products`).expect(200))
      .body as string[];

  beforeAll(async () => {
    t = await startTestApp();
    const data = { name: 'Phones', slug: 'phones' };
    categoryId = (await t.prisma.category.create({ data })).id;
  });
  beforeEach(async () => {
    main = await branch('Main');
    second = await branch('MS2');
  });
  afterEach(async () => {
    await t.prisma.product.deleteMany();
    await t.prisma.branch.deleteMany();
  });
  afterAll(async () => {
    await t.prisma.category.deleteMany();
    await t.close();
  });

  it('shows shoppers only the branches that have it and are on', async () => {
    const third = await branch('MS3');
    const p = await product({ branchIds: [second.id, main.id, main.id] });
    expect([...p.branchIds].sort()).toEqual([main.id, second.id].sort());
    expect((await inShop(p.slug)).branches.map((b) => b.name)).toEqual([
      'Main',
      'MS2',
    ]);
    expect(await has(third.id)).toEqual([]);

    await t
      .admin()
      .patch(`${BRANCHES}/${main.id}/active`, { active: false })
      .expect(200);
    const { branches, branchIds } = await inShop(p.slug);
    expect(branchIds).toEqual([second.id]);
    const list = (await t.stranger().get('/api/shop/products').expect(200))
      .body as ShopProductDetails[];
    expect(list[0].branchIds).toEqual([second.id]);
    // The branch map: only the branches that are on, with the same public details.
    const map = await t.stranger().get('/api/shop/branches').expect(200);
    const shown = map.body as ShopBranch[];
    expect(shown.map((b) => b.name)).toEqual(['MS2', 'MS3']);
    expect(shown[0]).toEqual(branches[0]);
    expect(branches.map((b) => b.name)).toEqual(['MS2']);
    expect(Object.keys(branches[0]).sort()).toEqual(
      [
        'address',
        'city',
        'closesAt',
        'id',
        'imageUrl',
        'latitude',
        'longitude',
        'name',
        'openDays',
        'opensAt',
        'phone',
        'whatsapp',
      ].sort(),
    );
  });

  it('keeps a product without branches in the shop', async () => {
    const p = await product();
    expect(p.branchIds).toEqual([]);
    expect((await inShop(p.slug)).branches).toEqual([]);
  });

  it('changes the branches from the product, or leaves them alone', async () => {
    const p = await product({ branchIds: [main.id] });
    const save = async (change: object, status = 200) =>
      (
        await t
          .admin()
          .put(
            `${PRODUCTS}/${p.id}`,
            input({ colours: p.colours, sizes: p.sizes, ...change }),
          )
          .expect(status)
      ).body as AdminProduct;
    expect((await save({})).branchIds).toEqual([main.id]);
    expect((await save({ branchIds: [second.id] })).branchIds).toEqual([
      second.id,
    ]);
    await save({ name: 'Not saved', branchIds: ['missing'] }, 400);
    const after = (await t.admin().get(`${PRODUCTS}/${p.id}`))
      .body as AdminProduct;
    expect([after.name, after.branchIds]).toEqual(['KXD A5', [second.id]]);
    expect((await save({ branchIds: [] })).branchIds).toEqual([]);
  });

  it('changes many products from the branch, without touching the others', async () => {
    const [a, b, c] = [
      await product(),
      await product({ name: 'B' }),
      await product({ name: 'C', branchIds: [main.id, second.id] }),
    ];
    const url = `${BRANCHES}/${main.id}/products`;
    const res = await t
      .admin()
      .patch(url, { add: [a.id, b.id, b.id], remove: [c.id] })
      .expect(200);
    expect((res.body as string[]).sort()).toEqual([a.id, b.id].sort());
    // Adding what is there, or removing what isn't, changes nothing.
    await t
      .admin()
      .patch(url, { add: [a.id], remove: [c.id] })
      .expect(200);
    expect(await has(second.id)).toEqual([c.id]);
    const list = (await t.admin().get(BRANCHES)).body as AdminBranch[];
    expect(list.map((x) => x.productCount)).toEqual([2, 1]);

    await t
      .admin()
      .patch(url, { add: ['missing'], remove: [a.id] })
      .expect(409);
    await t
      .admin()
      .patch(url, { add: [a.id], remove: [a.id] })
      .expect(400);
    expect((await has(main.id)).sort()).toEqual([a.id, b.id].sort());
  });

  it('keeps both changes when two people save at once', async () => {
    const [a, b] = [await product(), await product({ name: 'B' })];
    const url = `${BRANCHES}/${main.id}/products`;
    await Promise.all(
      [a, b].map((p) =>
        t
          .admin()
          .patch(url, { add: [p.id] })
          .expect(200),
      ),
    );
    expect((await has(main.id)).sort()).toEqual([a.id, b.id].sort());
  });

  it('lets a product be deleted, and refuses anyone but admins', async () => {
    const p = await product({ branchIds: [main.id] });
    const url = `${BRANCHES}/${main.id}/products`;
    for (const [who, status] of [
      [t.stranger(), 401],
      [t.user(), 403],
    ] as const) {
      await who.get(url).expect(status);
      await who.patch(url, { remove: [p.id] }).expect(status);
    }
    await t.admin().get(`${BRANCHES}/missing/products`).expect(404);
    await t
      .admin()
      .patch(`${BRANCHES}/missing/products`, { add: [p.id] })
      .expect(404);
    await t.admin().delete(`${PRODUCTS}/${p.id}`).expect(200);
    expect(await has(main.id)).toEqual([]);
  });
});
