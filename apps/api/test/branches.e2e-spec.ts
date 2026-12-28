import type { AdminBranch } from '@fonex/shared';
import { R2Service } from '../src/r2/r2.service';
import { photo, startTestApp, type TestApp } from './test-app';

const url = '/api/admin/branches';

const empty = {
  name: 'Main',
  city: 'Mogadishu',
  address: null,
  phone: null,
  whatsapp: null,
  openDays: [] as number[],
  opensAt: null,
  closesAt: null,
  latitude: null,
  longitude: null,
  imageUrl: null,
  active: false,
};
const full = {
  ...empty,
  address: 'KM4, near the roundabout',
  phone: '+252 61 234 5678',
  openDays: [6, 0, 1, 2, 3, 4],
  opensAt: '08:00',
  closesAt: '21:00',
  latitude: 2.0347,
  longitude: 45.3029,
};

describe('branches', () => {
  let t: TestApp;
  const add = async (input: object) =>
    (await t.admin().post(url, input).expect(201)).body as AdminBranch;

  beforeAll(async () => {
    t = await startTestApp();
  });
  beforeEach(() => t.prisma.branch.deleteMany());
  afterEach(() => jest.restoreAllMocks());
  // Every test file shares one database.
  afterAll(async () => {
    await t.prisma.branch.deleteMany();
    await t.close();
  });

  it('refuses strangers and users who are not admins', async () => {
    const { id } = await add(empty);
    for (const [who, status] of [
      [t.stranger(), 401],
      [t.user(), 403],
    ] as const) {
      await who.get(url).expect(status);
      await who.get(`${url}/${id}`).expect(status);
      await who.post(url, full).expect(status);
      await who.put(`${url}/${id}`, full).expect(status);
      await who.patch(`${url}/${id}/active`, { active: true }).expect(status);
    }
  });

  it('saves an unfinished branch switched off, and lists the first one first', async () => {
    const main = await add({ ...empty, name: ' Main ', address: '  ' });
    expect(main).toEqual({ ...empty, id: main.id, productCount: 0 });
    const second = await add({ ...full, name: 'MS2', city: 'Baidoa' });
    const list = (await t.admin().get(url).expect(200)).body as AdminBranch[];
    expect(list.map((b) => b.id)).toEqual([main.id, second.id]);
    expect(
      (await t.admin().get(`${url}/${second.id}`).expect(200)).body,
    ).toEqual(second);
  });

  it('only switches on a branch with every detail', async () => {
    const { id } = await add({
      ...full,
      phone: null,
      latitude: null,
      longitude: null,
    });
    const active = `${url}/${id}/active`;
    const refused = await t.admin().patch(active, { active: true }).expect(409);
    expect((refused.body as Error).message).toBe(
      'Main can’t be shown yet. Add a phone or WhatsApp number and a map position first.',
    );
    await t
      .admin()
      .put(`${url}/${id}`, { ...full, phone: null, active: true })
      .expect(400);

    // Either number is enough.
    await t
      .admin()
      .put(`${url}/${id}`, { ...full, phone: null, whatsapp: '+252612345678' })
      .expect(200);
    const on = await t.admin().patch(active, { active: true }).expect(200);
    expect(on.body).toMatchObject({ active: true });
    // It can't lose a detail while it is on.
    await t
      .admin()
      .put(`${url}/${id}`, { ...full, address: '', active: true })
      .expect(400);
    await t.admin().patch(active, { active: false }).expect(200);
  });

  it('refuses a name already used', async () => {
    await add(empty);
    const other = await add({ ...empty, name: 'MS2' });
    await t
      .admin()
      .post(url, { ...empty, name: 'MAIN' })
      .expect(409);
    await t
      .admin()
      .put(`${url}/${other.id}`, { ...empty, name: 'main' })
      .expect(409);
    await t
      .admin()
      .put(`${url}/${other.id}`, { ...empty, name: 'ms2' })
      .expect(200);
  });

  it('refuses details that make no sense', async () => {
    for (const change of [
      { name: ' ' },
      { city: '' },
      { phone: '0612345678' },
      { whatsapp: 'call me' },
      { openDays: [7] },
      { openDays: [1, 1] },
      { opensAt: '8am' },
      { opensAt: '21:00', closesAt: '08:00' },
      { closesAt: null },
      { latitude: 45.3029, longitude: 2.0347 },
      { longitude: null },
      { imageUrl: 'https://example.com/shop.webp' },
      { imageUrl: photo('shop', 'products') },
    ])
      await t
        .admin()
        .post(url, { ...full, ...change })
        .expect(400);
    await t.admin().get(`${url}/missing`).expect(404);
    await t.admin().put(`${url}/missing`, full).expect(404);
    await t
      .admin()
      .patch(`${url}/missing/active`, { active: true })
      .expect(404);
    expect(await t.prisma.branch.count()).toBe(0);
  });

  it('deletes an old photo only when no branch uses it', async () => {
    const remove = jest
      .spyOn(R2Service.prototype, 'deleteByPublicUrl')
      .mockResolvedValue();
    const [a, b] = [photo('a', 'branches'), photo('b', 'branches')];
    const main = await add({ ...full, imageUrl: a });
    const other = await add({ ...full, name: 'MS2', imageUrl: a });
    await t
      .admin()
      .put(`${url}/${main.id}`, { ...full, imageUrl: b })
      .expect(200);
    expect(remove).not.toHaveBeenCalled();
    await t
      .admin()
      .put(`${url}/${other.id}`, { ...full, name: 'MS2' })
      .expect(200);
    expect(remove.mock.calls).toEqual([[a]]);
  });
});
