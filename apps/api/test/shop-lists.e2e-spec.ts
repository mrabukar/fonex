import type { ShopListItem } from '@fonex/shared';
import { photo, startTestApp, type TestApp } from './test-app';
import { R2Service } from '../src/r2/r2.service';

describe.each([
  ['categories', 'category'],
  ['brands', 'brand'],
] as const)('%s', (path, list) => {
  const url = `/api/admin/${path}`;
  let t: TestApp;

  const add = async (name: string) => {
    const res = await t.admin().post(url, { name }).expect(201);
    return res.body as ShopListItem[];
  };
  const names = async () => {
    const res = await t.admin().get(url).expect(200);
    return (res.body as ShopListItem[]).map((item) => item.name);
  };

  beforeAll(async () => {
    t = await startTestApp();
  });
  afterEach(async () => {
    await t.prisma.product.deleteMany();
    await t.prisma.category.deleteMany();
    await t.prisma.brand.deleteMany();
  });
  afterAll(() => t.close());

  it('refuses strangers and users who are not admins', async () => {
    const [{ id }] = await add('Audio');
    for (const [who, status] of [
      [t.stranger(), 401],
      [t.user(), 403],
    ] as const) {
      await who.get(url).expect(status);
      await who.post(url, { name: 'X' }).expect(status);
      await who.patch(`${url}/order`, { ids: [id] }).expect(status);
      await who.patch(`${url}/${id}`, { name: 'X' }).expect(status);
      await who.delete(`${url}/${id}`).expect(status);
    }
    expect(await names()).toEqual(['Audio']);
  });

  it('adds to the end and refuses a name already used, ignoring case', async () => {
    await add('Phones');
    const items = await add('Solar & lighting');
    expect(items.map((i) => [i.name, i.slug, i.productCount])).toEqual([
      ['Phones', 'phones', 0],
      ['Solar & lighting', 'solar-lighting', 0],
    ]);
    const res = await t.admin().post(url, { name: ' phones ' }).expect(409);
    expect((res.body as Error).message).toBe(`You already have that ${list}.`);
    await t.admin().post(url, { name: '  ' }).expect(400);
  });

  it('keeps names unique when the same one is added twice at once', async () => {
    const results = await Promise.all(
      ['Audio', 'audio', 'AUDIO'].map((name) => t.admin().post(url, { name })),
    );
    expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409]);
  });

  it('renames without changing the link', async () => {
    const [{ id }] = await add('Audio');
    await add('Phones');
    await t.admin().patch(`${url}/${id}`, { name: 'phones' }).expect(409);
    const res = await t
      .admin()
      .patch(`${url}/${id}`, { name: 'AUDIO gear' })
      .expect(200);
    expect((res.body as ShopListItem[])[0]).toMatchObject({
      name: 'AUDIO gear',
      slug: 'audio',
    });
    // Changing only the capitals is allowed.
    await t.admin().patch(`${url}/${id}`, { name: 'Audio Gear' }).expect(200);
    await t.admin().patch(`${url}/missing`, { name: 'X' }).expect(404);
  });

  it('reorders, and refuses an order that is out of date', async () => {
    await add('A');
    await add('B');
    const [a, b, c] = await add('C');
    await t
      .admin()
      .patch(`${url}/order`, { ids: [c.id, a.id, b.id] })
      .expect(200);
    expect(await names()).toEqual(['C', 'A', 'B']);
    for (const ids of [
      [a.id, b.id],
      [a.id, a.id, b.id],
      [a.id, b.id, 'missing'],
    ])
      await t.admin().patch(`${url}/order`, { ids }).expect(409);
    expect(await names()).toEqual(['C', 'A', 'B']);
    await t.admin().delete(`${url}/${a.id}`).expect(200);
    await add('D');
    expect(await names()).toEqual(['C', 'B', 'D']);
  });

  it('deletes only when no product uses it', async () => {
    const [{ id }] = await add('Audio');
    const categoryId =
      list === 'category'
        ? id
        : (
            await t.prisma.category.create({
              data: { name: 'Any', slug: 'any' },
            })
          ).id;
    await t.prisma.product.create({
      data: {
        name: 'Earbuds',
        type: 'earbuds',
        categoryId,
        ...(list === 'brand' ? { brandId: id } : {}),
      },
    });
    const res = await t.admin().delete(`${url}/${id}`).expect(409);
    expect((res.body as Error).message).toBe(
      'Audio still has 1 product. Move it first.',
    );
    await t.prisma.product.deleteMany();
    await t.admin().delete(`${url}/${id}`).expect(200);
    expect(await names()).toEqual([]);
  });

  it('moves the products and deletes in one step, or does neither', async () => {
    const [{ id }] = await add('Audio');
    const [, { id: other }] = await add('Phones');
    const key = list === 'category' ? 'categoryId' : 'brandId';
    const categoryId =
      list === 'category'
        ? id
        : (
            await t.prisma.category.create({
              data: { name: 'Any', slug: 'any' },
            })
          ).id;
    for (const name of ['Earbuds', 'Speaker'])
      await t.prisma.product.create({
        data: { name, type: 'earbuds', categoryId, [key]: id },
      });
    const places = async () =>
      (await t.prisma.product.findMany()).map((product) => product[key]);

    const remove = (moveTo: string) =>
      t.admin().delete(`${url}/${id}?moveTo=${moveTo}`);
    await remove(id).expect(400);
    await remove('missing').expect(404);
    expect(await places()).toEqual([id, id]);
    expect(await names()).toEqual(['Audio', 'Phones']);

    const res = await remove(other).expect(200);
    expect(res.body).toMatchObject([{ name: 'Phones', productCount: 2 }]);
    expect(await places()).toEqual([other, other]);

    // A product needs a category, but not a brand.
    const none = t.admin().delete(`${url}/${other}?moveTo=none`);
    if (list === 'category') {
      await none.expect(404);
      expect(await places()).toEqual([other, other]);
    } else {
      await none.expect(200);
      expect(await places()).toEqual([null, null]);
    }
  });
});

describe('category photos', () => {
  const url = '/api/admin/categories';
  let t: TestApp;

  beforeAll(async () => {
    t = await startTestApp();
  });
  afterAll(async () => {
    await t.prisma.category.deleteMany();
    await t.close();
  });

  it('changes the photo and deletes the old one only when nothing uses it', async () => {
    const deleted = jest
      .spyOn(R2Service.prototype, 'deleteByPublicUrl')
      .mockResolvedValue();
    const res = await t.admin().post(url, { name: 'Audio' }).expect(201);
    const [{ id }] = res.body as ShopListItem[];
    const set = (imageUrl: string, who = t.admin()) =>
      who.patch(`${url}/${id}`, { name: 'Audio', imageUrl });
    const [a, b] = [photo('a', 'categories'), photo('b', 'categories')];

    await set(a, t.stranger()).expect(401);
    await set(a, t.user()).expect(403);
    await set('https://example.com/categories/a.webp').expect(400);
    await set(photo('a', 'products')).expect(400);
    await set(a).expect(200);
    await set(a).expect(200);
    expect(deleted).not.toHaveBeenCalled();
    const changed = await set(b).expect(200);
    expect((changed.body as ShopListItem[])[0].imageUrl).toBe(b);
    expect(deleted.mock.calls).toEqual([[a]]);
    await t
      .admin()
      .patch(`${url}/missing`, { name: 'X', imageUrl: a })
      .expect(404);
    const renamed = await t
      .admin()
      .patch(`${url}/${id}`, { name: 'Sound' })
      .expect(200);
    expect((renamed.body as ShopListItem[])[0]).toMatchObject({
      name: 'Sound',
      imageUrl: b,
    });
    await t.admin().delete(`${url}/${id}`).expect(200);
    expect(deleted.mock.calls).toEqual([[a], [b]]);
  });

  it('adds a category with its photo and colour in one go', async () => {
    const imageUrl = photo('c', 'categories');
    const send = (body: object) => t.admin().post(url, body);
    await send({ name: 'Watches', tile: 'red' }).expect(400);
    await send({
      name: 'Watches',
      imageUrl: 'https://example.com/categories/c.webp',
    }).expect(400);
    const res = await send({
      name: 'Watches',
      imageUrl,
      tile: '#FFF3C4',
    }).expect(201);
    expect((res.body as ShopListItem[]).at(-1)).toMatchObject({
      name: 'Watches',
      imageUrl,
      tile: '#FFF3C4',
      productCount: 0,
    });
  });
});
