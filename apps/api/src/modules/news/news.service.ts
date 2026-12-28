import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import sanitizeHtml from 'sanitize-html';
import {
  articleText,
  toPaginatedResult,
  type AdminArticle,
  type AdminArticleList,
  type ArticleInput,
  type ArticleListQuery,
  type NewsItem,
  type NewsListQuery,
  type NewsPage,
  type PaginatedResult,
} from '@fonex/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { PhotosService } from '../catalogue/photos.service';
import { pickSlug } from '../catalogue/pick-slug';

const ALLOWED_TAGS = [
  'p',
  'br',
  'strong',
  'em',
  'u',
  's',
  'h1',
  'h2',
  'h3',
  'h4',
  'ul',
  'ol',
  'li',
  'a',
  'blockquote',
  'code',
  'pre',
];

const cleanBody = (html: string) =>
  sanitizeHtml(html, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: { a: ['href', 'target', 'rel'] },
    allowedSchemes: ['http', 'https', 'mailto'],
  });

/** Lists each public field by name. */
const newsSelect = {
  slug: true,
  title: true,
  excerpt: true,
  imageUrl: true,
  publishedAt: true,
} satisfies Prisma.NewsArticleSelect;
const rowSelect = {
  ...newsSelect,
  id: true,
  status: true,
} satisfies Prisma.NewsArticleSelect;
const articleSelect = {
  ...rowSelect,
  body: true,
} satisfies Prisma.NewsArticleSelect;

const toNews = <T extends { excerpt: string | null }>({
  excerpt,
  ...row
}: T) => ({ ...row, summary: excerpt });

const toAdmin = <T extends { excerpt: string | null; status: string }>({
  status,
  ...row
}: T) => ({ ...toNews(row), published: status === 'published' });

const VISIBLE = { status: 'published' } satisfies Prisma.NewsArticleWhereInput;

@Injectable()
export class NewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly photos: PhotosService,
  ) {}

  async findPublished({
    page,
    pageSize,
    search,
  }: NewsListQuery): Promise<PaginatedResult<NewsItem>> {
    const where: Prisma.NewsArticleWhereInput = {
      ...VISIBLE,
      ...(search ? { title: { contains: search, mode: 'insensitive' } } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.newsArticle.findMany({
        where,
        select: newsSelect,
        orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.newsArticle.count({ where }),
    ]);
    return toPaginatedResult(rows.map(toNews), total, page, pageSize);
  }

  async findPublishedBySlug(slug: string): Promise<NewsPage> {
    const row = await this.prisma.newsArticle.findFirst({
      where: { ...VISIBLE, slug },
      select: { ...newsSelect, body: true },
    });
    if (!row) throw this.missing();
    return toNews(row);
  }

  async findPage({
    show,
    q,
    page,
    pageSize,
  }: ArticleListQuery): Promise<AdminArticleList> {
    const contains = { contains: q, mode: 'insensitive' as const };
    const matches: Prisma.NewsArticleWhereInput = q
      ? { OR: [{ title: contains }, { excerpt: contains }] }
      : {};
    const [rows, published, draft] = await Promise.all([
      this.prisma.newsArticle.findMany({
        where: { ...matches, ...(show === 'all' ? {} : { status: show }) },
        select: rowSelect,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.newsArticle.count({
        where: { ...matches, status: 'published' },
      }),
      this.prisma.newsArticle.count({ where: { ...matches, status: 'draft' } }),
    ]);
    const total = { published, draft, all: published + draft }[show];
    return {
      ...toPaginatedResult(rows.map(toAdmin), total, page, pageSize),
      counts: { published, draft },
    };
  }

  async findOne(id: string): Promise<AdminArticle> {
    const row = await this.prisma.newsArticle.findUnique({
      where: { id },
      select: articleSelect,
    });
    if (!row) throw this.missing();
    return toAdmin(row);
  }

  async create(input: ArticleInput): Promise<AdminArticle> {
    if (input.imageUrl) this.photos.assertUploaded('news', [input.imageUrl]);
    const data = {
      ...this.fields(input),
      slug: await this.freeSlug(input.title),
      publishedAt: input.published ? new Date() : null,
    };
    return toAdmin(
      await this.slugTaken(() =>
        this.prisma.newsArticle.create({ data, select: articleSelect }),
      ),
    );
  }

  async update(id: string, input: ArticleInput): Promise<AdminArticle> {
    const before = await this.findOne(id);
    // An older photo may be in another place, so only a new one is checked.
    if (input.imageUrl && input.imageUrl !== before.imageUrl)
      this.photos.assertUploaded('news', [input.imageUrl]);
    const data = {
      ...this.fields(input),
      // The address stays once the article has been public, so shared links keep working.
      ...(before.publishedAt
        ? {}
        : {
            slug: await this.freeSlug(input.title, id),
            ...(input.published ? { publishedAt: new Date() } : {}),
          }),
    };
    const after = await this.slugTaken(() =>
      this.prisma.newsArticle.update({
        where: { id },
        data,
        select: articleSelect,
      }),
    );
    if (before.imageUrl && before.imageUrl !== after.imageUrl)
      await this.photos.discard([before.imageUrl]);
    return toAdmin(after);
  }

  async remove(id: string): Promise<void> {
    const { imageUrl } = await this.findOne(id);
    await this.prisma.newsArticle.deleteMany({ where: { id } });
    if (imageUrl) await this.photos.discard([imageUrl]);
  }

  private fields({ title, summary, body, imageUrl, published }: ArticleInput) {
    const clean = cleanBody(body);
    // Cleaning may leave nothing to read.
    if (published && !articleText(clean))
      throw new BadRequestException('Write the article before publishing it.');
    return {
      title,
      excerpt: summary,
      body: clean,
      imageUrl,
      status: published ? ('published' as const) : ('draft' as const),
    };
  }

  private async freeSlug(title: string, id?: string) {
    const base = pickSlug(title, 'article', []);
    const taken = await this.prisma.newsArticle.findMany({
      where: { slug: { startsWith: base }, ...(id ? { id: { not: id } } : {}) },
      select: { slug: true },
    });
    return pickSlug(
      title,
      'article',
      taken.map((row) => row.slug),
    );
  }

  /** Two articles with the same title saved at the same moment. */
  private async slugTaken<T>(save: () => Promise<T>): Promise<T> {
    try {
      return await save();
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      )
        throw new ConflictException(
          'Another article just took this address. Save again.',
        );
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      )
        throw this.missing();
      throw error;
    }
  }

  private missing() {
    return new NotFoundException('We can’t find that article.');
  }
}
