import type {
  AdminArticle,
  AdminArticleList,
  NewsItem,
  NewsPage,
  PaginatedResult,
} from '@fonex/shared';
import { R2Service } from '../src/r2/r2.service';
import { photo, startTestApp, type TestApp } from './test-app';

const PATH = '/api/admin/news';

describe('news', () => {
  let t: TestApp;

  const input = (to: object = {}) => ({
    title: 'New earbuds!',
    summary: 'They are here',
    body: '<p>Come and hear them.</p>',
    imageUrl: null,
    published: false,
    ...to,
  });
  const add = async (to: object = {}) =>
    (await t.admin().post(PATH, input(to)).expect(201)).body as AdminArticle;
  const change = async (id: string, to: object = {}) =>
    (await t.admin().put(`${PATH}/${id}`, input(to)).expect(200))
      .body as AdminArticle;
  const list = async (query = '') =>
    (
      await t
        .admin()
        .get(PATH + query)
        .expect(200)
    ).body as AdminArticleList;
  const seen = async () =>
    (
      (await t.stranger().get('/api/news').expect(200))
        .body as PaginatedResult<NewsItem>
    ).data;
  const read = (slug: string) => t.stranger().get(`/api/news/${slug}`);

  beforeAll(async () => {
    t = await startTestApp();
  });
  afterEach(async () => {
    jest.restoreAllMocks();
    await t.prisma.newsArticle.deleteMany();
  });
  afterAll(() => t.close());

  it('lets visitors search every word, and says how long to read', async () => {
    await add({
      published: true,
      title: 'Solar lantern',
      summary: 'Light at night',
      body: `<p>Rain or shine. ${'word '.repeat(600)}</p>`,
    });
    await add({ published: true });
    await add({ title: 'Night draft' });
    const search = async (q: string) =>
      (
        (await t.stranger().get(`/api/news?search=${q}`).expect(200))
          .body as PaginatedResult<NewsItem>
      ).data;
    const found = await search('NIGHT');
    expect(found).toMatchObject([{ title: 'Solar lantern', minutes: 3 }]);
    expect(found[0]).not.toHaveProperty('body');
    expect(await search('lantern')).toHaveLength(1);
    expect(await search('shine')).toHaveLength(1);
    expect(await search('nothing')).toEqual([]);
  });

  it('shows visitors an article only while it is published', async () => {
    const draft = await add();
    expect(draft).toMatchObject({ slug: 'new-earbuds', publishedAt: null });
    expect(await seen()).toEqual([]);
    await read(draft.slug).expect(404);

    const live = await change(draft.id, { published: true });
    expect(live.publishedAt).not.toBeNull();
    expect(await seen()).toEqual([
      {
        slug: 'new-earbuds',
        title: 'New earbuds!',
        summary: 'They are here',
        imageUrl: null,
        publishedAt: live.publishedAt,
        minutes: 1,
      },
    ]);
    const page = (await read(live.slug).expect(200)).body as NewsPage;
    expect(page.body).toBe('<p>Come and hear them.</p>');
    expect(page.minutes).toBe(1);
    expect(page).not.toHaveProperty('id');

    await change(draft.id);
    expect(await seen()).toEqual([]);
    await read(draft.slug).expect(404);
    // Published again, it keeps its first date.
    const again = await change(draft.id, { published: true });
    expect(again.publishedAt).toBe(live.publishedAt);
  });

  it('keeps the address once an article has been public', async () => {
    const { id } = await add();
    expect((await change(id, { title: 'Better name' })).slug).toBe(
      'better-name',
    );
    await change(id, { title: 'Better name', published: true });
    const after = await change(id, { title: 'Third name', published: true });
    expect(after).toMatchObject({ title: 'Third name', slug: 'better-name' });

    expect((await add({ title: 'Better name' })).slug).toBe('better-name-2');
    expect((await add({ title: 'العربية' })).slug).toBe('article');
  });

  it('needs a title, and words before it is published', async () => {
    await t
      .admin()
      .post(PATH, input({ title: ' ' }))
      .expect(400);
    await add({ body: '' });
    for (const body of [
      '',
      '<p></p>',
      '<p>&nbsp;</p>',
      '<script>alert(1)</script>',
    ])
      await t
        .admin()
        .post(PATH, input({ body, published: true }))
        .expect(400);
  });

  it('removes unsafe code from the text', async () => {
    const { body } = await add({
      body: '<h2 onclick="x()">Hi</h2><script>alert(1)</script><a href="javascript:x()">a</a><img src=x onerror=x()><strong>b</strong>',
    });
    expect(body).toBe('<h2>Hi</h2><a>a</a><strong>b</strong>');
  });

  it('deletes a cover photo only when nothing uses it any more', async () => {
    const remove = jest
      .spyOn(R2Service.prototype, 'deleteByPublicUrl')
      .mockResolvedValue();
    const [a, b] = [photo('a', 'news'), photo('b', 'news')];
    const one = await add({ imageUrl: a });
    const two = await add({ imageUrl: a });
    await change(one.id, { imageUrl: b });
    expect(remove).not.toHaveBeenCalled();
    await t.admin().delete(`${PATH}/${two.id}`).expect(204);
    expect(remove.mock.calls).toEqual([[a]]);
    await t.admin().get(`${PATH}/${two.id}`).expect(404);

    for (const imageUrl of [photo('a'), 'https://example.com/a.webp'])
      await t.admin().post(PATH, input({ imageUrl })).expect(400);
  });

  it('saves an article from the old site without losing its photo', async () => {
    const imageUrl = 'https://old.example.com/news/a.webp';
    const { id } = await t.prisma.newsArticle.create({
      data: { title: 'Old', slug: 'old', body: '<p>Old</p>', imageUrl },
    });
    expect((await change(id, { imageUrl })).imageUrl).toBe(imageUrl);
  });

  it('filters and searches the list', async () => {
    const one = await add({ published: true });
    const two = await add({ title: 'Solar fans', summary: '' });
    const all = await list();
    expect(all.data.map((a) => a.id)).toEqual([two.id, one.id]);
    expect(all.data[0]).not.toHaveProperty('body');
    expect(all.counts).toEqual({ published: 1, draft: 1 });
    expect((await list('?show=draft')).data.map((a) => a.id)).toEqual([two.id]);
    const found = await list('?q=SOLAR');
    expect(found.data.map((a) => a.id)).toEqual([two.id]);
    expect(found.counts).toEqual({ published: 0, draft: 1 });
  });

  it('can only be changed by admins', async () => {
    const { id } = await add();
    for (const [who, status] of [
      [t.stranger(), 401],
      [t.user(), 403],
    ] as const) {
      await who.get(PATH).expect(status);
      await who.get(`${PATH}/${id}`).expect(status);
      await who.post(PATH, input()).expect(status);
      await who.put(`${PATH}/${id}`, input()).expect(status);
      await who.delete(`${PATH}/${id}`).expect(status);
    }
  });
});
