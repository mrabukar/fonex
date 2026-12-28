import type { AdminEnquiry, AdminEnquiryList } from '@fonex/shared';
import { EmailService } from '../src/email/email.service';
import { photo, startTestApp, type TestApp } from './test-app';

const PATH = '/api/admin/enquiries';

describe('messages from the contact page', () => {
  let t: TestApp;
  let productId: string;
  let visitors = 0;
  let notify: jest.SpiedFunction<EmailService['sendContactNotification']>;

  const message = (to: object = {}) => ({
    name: ' Hodan Nur ',
    phone: '061 234 5678',
    email: '',
    interest: 'General question',
    message: 'Do you repair phones?',
    ...to,
  });
  /** Each call is another visitor, so only the test about limits reaches the limit. */
  const send = (body: object, from = `41.79.0.${++visitors}`) =>
    t.stranger().post('/api/contact', body).set('X-Forwarded-For', from);
  const sent = async (to: object = {}) =>
    ((await send(message(to)).expect(201)).body as { id: string }).id;
  const list = async (query = '') =>
    (
      await t
        .admin()
        .get(PATH + query)
        .expect(200)
    ).body as AdminEnquiryList;
  const get = async (id: string) =>
    (await t.admin().get(`${PATH}/${id}`).expect(200)).body as AdminEnquiry;
  const answer = async (id: string, answered = true) =>
    (await t.admin().patch(`${PATH}/${id}`, { answered }).expect(200))
      .body as AdminEnquiry;

  beforeAll(async () => {
    t = await startTestApp();
    const category = await t.prisma.category.create({
      data: { name: 'Display', slug: 'display' },
    });
    const product = await t.prisma.product.create({
      data: {
        name: 'Security stand',
        slug: 'security-stand',
        categoryId: category.id,
        type: 'case',
        priceOnRequest: true,
        colours: {
          create: {
            name: 'Black',
            swatch: '#000',
            tile: '#EEE',
            images: { create: { url: photo('stand') } },
          },
        },
      },
    });
    productId = product.id;
  });
  beforeEach(() => {
    notify = jest
      .spyOn(EmailService.prototype, 'sendContactNotification')
      .mockResolvedValue();
  });
  afterEach(async () => {
    jest.restoreAllMocks();
    await t.prisma.contactSubmission.deleteMany();
  });
  // Every test file shares one database.
  afterAll(async () => {
    await t.prisma.product.deleteMany();
    await t.prisma.category.deleteMany();
    await t.close();
  });

  it('saves a message, tells the team and shows it in the admin', async () => {
    const id = await sent({ productId, interest: 'Asking for a price' });
    expect(await get(id)).toMatchObject({
      name: 'Hodan Nur',
      phone: '+252612345678',
      email: null,
      answeredAt: null,
      product: {
        name: 'Security stand',
        priceOnRequest: true,
        imageUrl: photo('stand'),
        tile: '#EEE',
      },
    });
    expect(notify).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ id, productName: 'Security stand' }),
    );
    expect((await t.admin().get(`${PATH}/waiting`)).body).toEqual({ count: 1 });
  });

  it('keeps the message when the product is gone or the email fails', async () => {
    notify.mockRejectedValueOnce(new Error('mail server is down'));
    const id = await sent({ productId: 'not-there' });
    expect((await get(id)).product).toBeNull();
  });

  it('refuses a message nobody could answer', async () => {
    await send(message({ phone: '' })).expect(400);
    await send(message({ phone: '12' })).expect(400);
    await send(message({ email: 'hodan@' })).expect(400);
    await send(message({ message: '  ' })).expect(400);
    await send(message({ message: 'x'.repeat(3001) })).expect(400);
    expect(await t.prisma.contactSubmission.count()).toBe(0);
    expect(notify).not.toHaveBeenCalled();
  });

  it('records who answered, and can move it back', async () => {
    const id = await sent();
    const other = await sent();
    const first = await answer(id);
    expect(first.answeredByName).toBe('admin');
    // Pressing it again, or someone else pressing it, keeps the first answer.
    expect((await answer(id)).answeredAt).toBe(first.answeredAt);
    expect((await list()).data.map((e) => e.id)).toEqual([other]);
    const done = await list('?show=done');
    expect(done.data.map((e) => e.id)).toEqual([id]);
    expect(done.counts).toEqual({ open: 1, done: 1 });
    expect((await list('?show=all')).total).toBe(2);

    expect(await answer(id, false)).toMatchObject({
      answeredAt: null,
      answeredByName: null,
    });
    expect((await list()).counts).toEqual({ open: 2, done: 0 });
  });

  it('shows messages from the old site, newest first', async () => {
    const old = await t.prisma.contactSubmission.create({
      data: {
        name: 'Old Message',
        email: 'old@example.com',
        interest: 'Wholesale',
        message: 'Hello',
        createdAt: new Date('2026-01-01'),
      },
    });
    const id = await sent();
    const { data } = await list();
    expect(data.map((e) => e.id)).toEqual([id, old.id]);
    expect(data[1]).toMatchObject({ phone: null, answeredAt: null });
  });

  it('finds a message by name, phone, words or product', async () => {
    const id = await sent({ productId });
    await sent({ name: 'Yusuf Ali', phone: '0615555555', message: 'Hours?' });
    for (const q of ['hodan', '061 234', 'REPAIR', 'security'])
      expect(
        (await list(`?q=${encodeURIComponent(q)}`)).data.map((e) => e.id),
      ).toEqual([id]);
    expect((await list('?q=nobody')).total).toBe(0);
  });

  it('is only for admins', async () => {
    const id = await sent();
    for (const who of [t.stranger(), t.user()]) {
      const refused = [401, 403];
      expect(refused).toContain((await who.get(PATH)).status);
      expect(refused).toContain((await who.get(`${PATH}/${id}`)).status);
      expect(refused).toContain(
        (await who.patch(`${PATH}/${id}`, { answered: true })).status,
      );
    }
    await t.admin().get(`${PATH}/nothing`).expect(404);
    await t.admin().patch(`${PATH}/nothing`, { answered: true }).expect(404);
  });

  it('limits how often one visitor can write', async () => {
    const from = '41.79.1.1';
    for (let n = 0; n < 5; n++) await send(message(), from).expect(201);
    const refused = await send(message(), from).expect(429);
    expect((refused.body as { message: string }).message).toContain(
      'Too many messages',
    );
    await send(message()).expect(201);
  });
});
