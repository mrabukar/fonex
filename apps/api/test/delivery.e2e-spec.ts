import type { AdminDeliveryRegion, DeliveryRegion } from '@fonex/shared';
import { startTestApp, type TestApp } from './test-app';

describe('delivery', () => {
  const url = '/api/admin/delivery';
  let t: TestApp;

  const all = async () =>
    (await t.admin().get(url).expect(200)).body as AdminDeliveryRegion[];
  const shop = async () =>
    (await t.stranger().get('/api/delivery').expect(200))
      .body as DeliveryRegion[];
  const region = (id: string, change: object, status = 200) =>
    t.admin().patch(`${url}/regions/${id}`, change).expect(status);
  const district = (id: string, change: object, status = 200) =>
    t.admin().patch(`${url}/districts/${id}`, change).expect(status);

  const prices = (list: object[], status = 200) =>
    t.admin().patch(`${url}/prices`, { prices: list }).expect(status);

  beforeAll(async () => {
    t = await startTestApp();
  });
  afterEach(async () => {
    await t.prisma.deliveryDistrict.updateMany({
      data: { active: false, feeCents: null },
    });
    await t.prisma.deliveryRegion.updateMany({ data: { feeCents: null } });
  });
  afterAll(() => t.close());

  it('starts with every region and district, all off', async () => {
    const regions = await all();
    const districts = regions.flatMap((r) => r.districts);
    expect([regions.length, districts.length]).toEqual([18, 93]);
    expect(districts.some((d) => d.active || d.feeCents !== null)).toBe(false);
    const mogadishu = regions.find((r) => r.id === 'banaadir')!;
    expect(mogadishu.name).toBe('Banaadir (Mogadishu)');
    expect(mogadishu.districts).toHaveLength(20);
    expect(mogadishu.districts.map((d) => d.name)).toContain('Heliwaa');
    expect(await shop()).toEqual([]);
  });

  it('refuses strangers and users who are not admins', async () => {
    for (const [who, status] of [
      [t.stranger(), 401],
      [t.user(), 403],
    ] as const) {
      await who.get(url).expect(status);
      await who.post(`${url}/regions`, { name: 'X' }).expect(status);
      await who
        .post(`${url}/regions/bay/districts`, { name: 'X' })
        .expect(status);
      await who.patch(`${url}/regions/bay`, { feeCents: 0 }).expect(status);
      await who
        .patch(`${url}/districts/bay-jilib`, { active: true })
        .expect(status);
      await who
        .patch(`${url}/prices`, {
          prices: [{ id: 'bay-baydhabo', feeCents: 0 }],
        })
        .expect(status);
    }
  });

  it("uses the region's fee unless a district has its own", async () => {
    await region('nugaal', { feeCents: 500 });
    await district('nugaal-eyl', { feeCents: 900 });
    await district('nugaal-burtinle', { feeCents: 0 });
    const res = await region('nugaal', { active: true });
    expect(
      (res.body as AdminDeliveryRegion).districts.every((d) => d.active),
    ).toBe(true);
    expect(await shop()).toEqual([
      {
        id: 'nugaal',
        name: 'Nugaal',
        districts: [
          { id: 'nugaal-burtinle', name: 'Burtinle', feeCents: 0 },
          { id: 'nugaal-eyl', name: 'Eyl', feeCents: 900 },
          { id: 'nugaal-garoowe', name: 'Garoowe', feeCents: 500 },
        ],
      },
    ]);
    await district('nugaal-eyl', { active: false });
    expect((await shop())[0].districts.map((d) => d.name)).toEqual([
      'Burtinle',
      'Garoowe',
    ]);
  });

  it('never leaves a district on without a fee', async () => {
    const blocked = await district('bay-baydhabo', { active: true }, 409);
    expect((blocked.body as Error).message).toBe(
      'Set a fee first. Baydhabo would have none.',
    );
    await region('bay', { active: true }, 409);

    // A fee and the switch can be sent together.
    await district('bay-baydhabo', { active: true, feeCents: 700 });
    await district('bay-baydhabo', { feeCents: null }, 409);
    await region('bay', { feeCents: 400 });
    await district('bay-baydhabo', { feeCents: null });
    await region('bay', { feeCents: null }, 409);
    expect((await shop())[0].districts).toEqual([
      { id: 'bay-baydhabo', name: 'Baydhabo', feeCents: 400 },
    ]);
    await region('bay', { active: false });
    await region('bay', { feeCents: null });
    expect(await shop()).toEqual([]);
  });

  it('sets many prices at once and switches those districts on', async () => {
    await region('nugaal', { feeCents: 500 });
    const res = await prices([
      { id: 'banaadir-hodan', feeCents: 250 },
      { id: 'banaadir-kaxda', feeCents: 0 },
      { id: 'nugaal-eyl', feeCents: 900 },
    ]);
    expect(res.body).toEqual(await all());
    expect(
      (await shop()).map((r) => [
        r.id,
        r.districts.map((d) => [d.name, d.feeCents]),
      ]),
    ).toEqual([
      [
        'banaadir',
        [
          ['Hodan', 250],
          ['Kaxda', 0],
        ],
      ],
      ['nugaal', [['Eyl', 900]]],
    ]);
  });

  it('sets no price when one of them is wrong', async () => {
    const good = { id: 'banaadir-hodan', feeCents: 250 };
    await prices([good, { id: 'missing', feeCents: 100 }], 404);
    for (const list of [
      [],
      [good, good],
      [good, { id: 'banaadir-kaxda', feeCents: -1 }],
      [good, { id: 'banaadir-kaxda', feeCents: 1.5 }],
      [good, { id: 'banaadir-kaxda', feeCents: 1_000_001 }],
      [good, { id: 'banaadir-kaxda', feeCents: null }],
    ])
      await prices(list, 400);
    expect(await shop()).toEqual([]);
  });

  it('stays correct when a fee is removed while a district is switched on', async () => {
    for (let round = 0; round < 5; round++) {
      await region('sool', { feeCents: 300 });
      await Promise.all([
        t.admin().patch(`${url}/regions/sool`, { feeCents: null }),
        t.admin().patch(`${url}/districts/sool-taleex`, { active: true }),
      ]);
      const sool = (await all()).find((r) => r.id === 'sool')!;
      const on = sool.districts.some((d) => d.active);
      expect(on && sool.feeCents === null).toBe(false);
      await region('sool', { active: false });
    }
  });

  it('adds and renames places, and refuses a name already used', async () => {
    const res = await t
      .admin()
      .post(`${url}/regions`, { name: ' Xaysimo ' })
      .expect(201);
    const added = res.body as AdminDeliveryRegion;
    expect(added).toMatchObject({
      name: 'Xaysimo',
      feeCents: null,
      districts: [],
    });
    await t.admin().post(`${url}/regions`, { name: 'xaysimo' }).expect(409);
    const places = `${url}/regions/${added.id}/districts`;
    const withDistrict = (
      await t.admin().post(places, { name: 'Taleex' }).expect(201)
    ).body as AdminDeliveryRegion;
    expect(withDistrict.districts).toMatchObject([
      { name: 'Taleex', active: false },
    ]);
    await t.admin().post(places, { name: 'TALEEX' }).expect(409);
    await region(added.id, { name: 'BAY' }, 409);
    await district(withDistrict.districts[0].id, { name: 'Taleh' });
    expect((await region(added.id, { name: 'Haysimo' })).body).toMatchObject({
      name: 'Haysimo',
      districts: [{ name: 'Taleh' }],
    });
    await t.prisma.deliveryDistrict.deleteMany({
      where: { regionId: added.id },
    });
    await t.prisma.deliveryRegion.delete({ where: { id: added.id } });
  });

  it('refuses values that make no sense', async () => {
    for (const change of [
      {},
      { feeCents: -1 },
      { feeCents: 1.5 },
      { feeCents: 1_000_001 },
      { name: '  ' },
      { active: 'yes' },
    ])
      await region('bay', change, 400);
    await region('missing', { feeCents: 1 }, 404);
    await district('missing', { feeCents: 1 }, 404);
    await t
      .admin()
      .post(`${url}/regions/missing/districts`, { name: 'X' })
      .expect(404);
  });
});
