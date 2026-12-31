import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { CategoryItemInput, ShopListItem } from '@fonex/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { PhotosService } from './photos.service';
import { pickSlug } from './pick-slug';

export type ShopList = 'category' | 'brand';
type Tx = Prisma.TransactionClient;
type Row = Prisma.BrandGetPayload<{ include: typeof withCount }> &
  Pick<ShopListItem, 'imageUrl' | 'tile'>;

const withCount = { _count: { select: { products: true } } } as const;

const plural = { category: 'categories', brand: 'brands' };
// The development database is far away, so a few round trips can take seconds.
const SAVE_OPTIONS = { maxWait: 10_000, timeout: 20_000 };

/** Categories and brands work the same way. Every change returns the whole list. */
@Injectable()
export class ShopListsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly photos: PhotosService,
  ) {}

  findAll(list: ShopList) {
    return this.read(this.prisma, list);
  }

  create(list: ShopList, { name, ...look }: CategoryItemInput) {
    if (look.imageUrl)
      this.photos.assertUploaded('categories', [look.imageUrl]);
    return this.change(list, async (table, items) => {
      this.assertFree(list, items, name);
      await table.create({
        data: {
          name,
          slug: pickSlug(
            name,
            list,
            items.map((item) => item.slug),
          ),
          position: Math.max(-1, ...items.map((item) => item.position)) + 1,
          // Only categories have a photo and a colour. A brand never sends them.
          ...look,
        },
      });
    });
  }

  /** The slug stays the same, so shared links and filters keep working. */
  async update(
    list: ShopList,
    id: string,
    { name, ...look }: CategoryItemInput,
  ) {
    let old: string | null | undefined;
    const lists = await this.change(list, async (table, items) => {
      const item = this.find(list, items, id);
      this.assertFree(list, items, name, id);
      if (look.imageUrl && look.imageUrl !== item.imageUrl) {
        this.photos.assertUploaded('categories', [look.imageUrl]);
        old = item.imageUrl;
      }
      await table.update({ where: { id }, data: { name, ...look } });
    });
    await this.photos.discard(old ? [old] : []);
    return lists;
  }

  reorder(list: ShopList, ids: string[]) {
    return this.change(list, async (table, items) => {
      const same =
        ids.length === items.length &&
        items.every((item) => ids.includes(item.id));
      if (!same)
        throw new ConflictException(
          `The ${plural[list]} were changed by someone else. Reload the page and try again.`,
        );
      for (const [position, id] of ids.entries())
        if (this.find(list, items, id).position !== position)
          await table.update({ where: { id }, data: { position } });
    });
  }

  /** Its products move first. If anything fails, nothing is moved or deleted. */
  async remove(list: ShopList, id: string, moveTo?: string) {
    let old: string | null | undefined;
    const lists = await this.change(list, async (table, items, tx) => {
      const item = this.find(list, items, id);
      old = item.imageUrl;
      const count = item._count.products;
      if (moveTo) await this.moveProducts(tx, list, items, id, moveTo);
      else if (count > 0)
        throw new ConflictException(
          count === 1
            ? `${item.name} still has 1 product. Move it first.`
            : `${item.name} still has ${count} products. Move them first.`,
        );
      await table.delete({ where: { id } });
    });
    await this.photos.discard(old ? [old] : []);
    return lists;
  }

  private async moveProducts(
    tx: Tx,
    list: ShopList,
    items: Row[],
    id: string,
    moveTo: string,
  ) {
    if (moveTo === id)
      throw new BadRequestException(`Choose another ${list} for the products.`);
    if (list === 'brand') {
      const brandId =
        moveTo === 'none' ? null : this.find(list, items, moveTo).id;
      await tx.product.updateMany({
        where: { brandId: id },
        data: { brandId },
      });
    } else {
      const categoryId = this.find(list, items, moveTo).id;
      await tx.product.updateMany({
        where: { categoryId: id },
        data: { categoryId },
      });
    }
  }

  private async change(
    list: ShopList,
    work: (table: Prisma.BrandDelegate, items: Row[], tx: Tx) => Promise<void>,
  ) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        // Changes to one list take turns, so names and positions can't clash.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`shop-list:${list}`}))`;
        await work(this.table(tx, list), await this.rows(tx, list), tx);
        return this.read(tx, list);
      }, SAVE_OPTIONS);
    } catch (error) {
      // A product was added while this item was being deleted.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      )
        throw new ConflictException(
          'A product was just added here. Move it first.',
        );
      throw error;
    }
  }

  private async read(db: Tx, list: ShopList): Promise<ShopListItem[]> {
    const rows = await this.rows(db, list);
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      productCount: row._count.products,
      ...(list === 'category'
        ? { imageUrl: row.imageUrl, tile: row.tile }
        : {}),
    }));
  }

  private rows(db: Tx, list: ShopList): Promise<Row[]> {
    return this.table(db, list).findMany({
      include: withCount,
      orderBy: [{ position: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
    });
  }

  /** Both tables have the same name, slug, position and products fields. */
  private table(db: Tx, list: ShopList) {
    return list === 'brand'
      ? db.brand
      : (db.category as unknown as Prisma.BrandDelegate);
  }

  private find(list: ShopList, items: Row[], id: string) {
    const item = items.find((row) => row.id === id);
    if (!item)
      throw new NotFoundException(
        `This ${list} no longer exists. Reload the page.`,
      );
    return item;
  }

  private assertFree(list: ShopList, items: Row[], name: string, except = '') {
    const taken = items.some(
      (row) =>
        row.id !== except && row.name.toLowerCase() === name.toLowerCase(),
    );
    if (taken) throw new ConflictException(`You already have that ${list}.`);
  }
}
