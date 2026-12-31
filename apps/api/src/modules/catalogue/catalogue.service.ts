import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  toPaginatedResult,
  whyNotShowable,
  type AdminProductsQuery,
  type CatalogueProductInput,
  type ProductAvailabilityInput,
  type ProductPriceInput,
} from '@fonex/shared';
import { PrismaService } from '../../prisma/prisma.service';
import {
  productInclude,
  shopBranchSelect,
  toAdminProduct,
  toShopProduct,
  toShopProductDetails,
} from './catalogue.mapper';
import { PhotosService } from './photos.service';
import { pickSlug } from './pick-slug';

type Tx = Prisma.TransactionClient;

// Saving makes several round trips, and the development database is far away.
const SAVE_OPTIONS = { maxWait: 10_000, timeout: 30_000 };
const SLUG_ATTEMPTS = 3;

@Injectable()
export class CatalogueService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly photos: PhotosService,
  ) {}

  async findVisible() {
    const rows = await this.prisma.product.findMany({
      where: { visible: true, slug: { not: null } },
      include: productInclude,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    });
    return rows.map(toShopProduct);
  }

  async findVisibleBySlug(slug: string) {
    const row = await this.prisma.product.findFirst({
      where: { slug, visible: true },
      include: productInclude,
    });
    if (!row) throw new NotFoundException('Product not found');
    const branches = await this.prisma.branch.findMany({
      where: { active: true, products: { some: { productId: row.id } } },
      select: shopBranchSelect,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    return toShopProductDetails(row, branches);
  }

  async findAllForAdmin(query: AdminProductsQuery) {
    const { page, pageSize, search, categoryId, brandId, visible } = query;
    const contains = { contains: search, mode: 'insensitive' as const };
    const where: Prisma.ProductWhereInput = {
      ...(categoryId ? { categoryId } : {}),
      ...(brandId ? { brandId } : {}),
      ...(visible === undefined ? {} : { visible }),
      ...(search
        ? {
            OR: [
              { name: contains },
              { code: contains },
              { brand: { name: contains } },
            ],
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        include: productInclude,
        orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.product.count({ where }),
    ]);
    return toPaginatedResult(rows.map(toAdminProduct), total, page, pageSize);
  }

  async findOneForAdmin(id: string) {
    return toAdminProduct(await this.load(this.prisma, id));
  }

  async create(input: CatalogueProductInput) {
    return this.save(async (tx) => {
      const { id } = await tx.product.create({
        data: {
          ...this.productFields(input),
          slug: await this.freeSlug(tx, input.name),
          // The old product screens still require a type. It goes when they do.
          type: 'phone',
        },
        select: { id: true },
      });
      await this.saveOptions(tx, id, input);
      await this.saveBranches(tx, id, input.branchIds);
      return id;
    });
  }

  async update(id: string, input: CatalogueProductInput) {
    let removed: string[] = [];
    const product = await this.save(async (tx) => {
      // Updating first locks the product, so two people saving at once take turns.
      const { slug } = await tx.product.update({
        where: { id },
        data: this.productFields(input),
        select: { slug: true },
      });
      // The slug stays the same after a rename, so shared links keep working.
      if (!slug)
        await tx.product.update({
          where: { id },
          data: { slug: await this.freeSlug(tx, input.name) },
        });
      removed = await this.saveOptions(tx, id, input);
      await this.saveBranches(tx, id, input.branchIds);
      return id;
    });
    await this.photos.discard(removed);
    return product;
  }

  async setVisibility(id: string, visible: boolean) {
    const row = await this.load(this.prisma, id);
    const problem = visible ? whyNotShowable(row) : null;
    if (problem) throw new BadRequestException(problem);
    return this.save(async (tx) => {
      await tx.product.update({
        where: { id },
        data: {
          visible,
          ...(row.slug ? {} : { slug: await this.freeSlug(tx, row.name) }),
        },
      });
      return id;
    });
  }

  async setAvailability(
    id: string,
    { available, variantIds }: ProductAvailabilityInput,
  ) {
    return this.save(async (tx) => {
      await tx.product.update({
        where: { id },
        data: { updatedAt: new Date() },
      });
      const ids = variantIds && [...new Set(variantIds)];
      const { count } = await tx.productVariant.updateMany({
        where: { productId: id, ...(ids ? { id: { in: ids } } : {}) },
        data: { available },
      });
      if (ids && count !== ids.length)
        throw new BadRequestException(
          'Some of these options are no longer on the product',
        );
      return id;
    });
  }

  setCategory(id: string, categoryId: string) {
    return this.save(async (tx) => {
      await tx.product.update({ where: { id }, data: { categoryId } });
      return id;
    });
  }

  setPrice(id: string, { sizeId, priceCents }: ProductPriceInput) {
    return this.save(async (tx) => {
      await tx.product.update({
        where: { id },
        data: { updatedAt: new Date() },
      });
      const row = await this.load(tx, id);
      const size = row.sizes.find((s) => s.id === sizeId);
      if (!size)
        throw new BadRequestException(
          'This version is no longer on the product. Reload the page.',
        );
      if (
        size.oldPriceCents !== null &&
        (priceCents === null || priceCents >= size.oldPriceCents)
      )
        throw new BadRequestException(
          'This product is on offer. Open it to change its prices.',
        );
      if (row.visible && !row.priceOnRequest && priceCents === null)
        throw new BadRequestException(
          'Shoppers can see this product, so it needs a price. Hide it first.',
        );
      await tx.productSize.update({
        where: { id: sizeId },
        data: { priceCents },
      });
      return id;
    });
  }

  /** Products with orders will be hidden here instead, once orders exist. */
  async remove(id: string) {
    const { colours } = await this.load(this.prisma, id);
    try {
      await this.prisma.product.delete({ where: { id } });
    } catch (error) {
      if (this.isCode(error, 'P2003'))
        throw new ConflictException(
          'This product has orders, so it can’t be deleted. Hide it instead.',
        );
      throw this.toHttpError(error);
    }
    await this.photos.discard(
      colours.flatMap((c) => c.images.map((image) => image.url)),
    );
    return { deleted: true };
  }

  private productFields(input: CatalogueProductInput) {
    return {
      name: input.name,
      categoryId: input.categoryId,
      brandId: input.brandId,
      code: input.code,
      summary: input.summary,
      description: input.description,
      warranty: input.warranty,
      tag: input.tag,
      tier: input.tier,
      specs: input.specs,
      screenInches: input.screenInches,
      batteryMah: input.batteryMah,
      priceOnRequest: input.priceOnRequest,
      preOrder: input.preOrder,
      visible: input.visible,
    };
  }

  /** Returns the photos that are no longer on the product. */
  private async saveOptions(
    tx: Tx,
    productId: string,
    input: CatalogueProductInput,
  ) {
    const [images, colours, sizes, variants] = [
      await tx.productImage.findMany({ where: { colour: { productId } } }),
      await tx.productColour.findMany({ where: { productId } }),
      await tx.productSize.findMany({ where: { productId } }),
      await tx.productVariant.findMany({ where: { productId } }),
    ];
    const colourIds = input.colours.flatMap((c) => c.id ?? []);
    const sizeIds = input.sizes.flatMap((s) => s.id ?? []);
    this.assertKnown(colourIds, colours);
    this.assertKnown(sizeIds, sizes);
    const before = images.map((image) => image.url);
    const after = input.colours.flatMap((c) => c.images);
    this.photos.assertUploaded(
      'products',
      after.filter((url) => !before.includes(url)),
    );

    await tx.productColour.deleteMany({
      where: { productId, id: { notIn: colourIds } },
    });
    await tx.productSize.deleteMany({
      where: { productId, id: { notIn: sizeIds } },
    });

    // Names are unique per product, so renamed rows step aside first. This lets two names swap.
    for (const c of input.colours)
      if (c.id && colours.find((old) => old.id === c.id)?.name !== c.name)
        await tx.productColour.update({
          where: { id: c.id },
          data: { name: `renaming:${c.id}` },
        });
    for (const s of input.sizes)
      if (s.id && sizes.find((old) => old.id === s.id)?.label !== s.label)
        await tx.productSize.update({
          where: { id: s.id },
          data: { label: `renaming:${s.id}` },
        });

    const savedColours: { id: string; name: string }[] = [];
    for (const [position, colour] of input.colours.entries()) {
      const { id, name, swatch, tile } = colour;
      const data = { name, swatch, tile, position };
      savedColours.push(
        id
          ? await tx.productColour.update({ where: { id }, data })
          : await tx.productColour.create({ data: { ...data, productId } }),
      );
    }
    await tx.productImage.deleteMany({ where: { colour: { productId } } });
    await tx.productImage.createMany({
      data: input.colours.flatMap((colour, i) =>
        colour.images.map((url, position) => ({
          url,
          position,
          colourId: savedColours[i].id,
        })),
      ),
    });
    const savedSizes: { id: string; label: string }[] = [];
    for (const [position, { id, ...data }] of input.sizes.entries())
      savedSizes.push(
        id
          ? await tx.productSize.update({
              where: { id },
              data: { ...data, position },
            })
          : await tx.productSize.create({
              data: { ...data, productId, position },
            }),
      );

    const pairs = savedColours.flatMap((colour) =>
      savedSizes.map((size) => ({
        productId,
        colourId: colour.id,
        sizeId: size.id,
        available: !input.unavailable?.some(
          (off) => off.colour === colour.name && off.size === size.label,
        ),
      })),
    );
    const existing = (pair: (typeof pairs)[number]) =>
      variants.find(
        (v) => v.colourId === pair.colourId && v.sizeId === pair.sizeId,
      );
    await tx.productVariant.createMany({
      data: pairs.filter((pair) => !existing(pair)),
    });
    if (input.unavailable)
      for (const available of [true, false])
        await tx.productVariant.updateMany({
          where: {
            id: {
              in: pairs
                .filter((pair) => pair.available === available)
                .flatMap((pair) => existing(pair)?.id ?? []),
            },
          },
          data: { available },
        });
    return before.filter((url) => !after.includes(url));
  }

  private async saveBranches(tx: Tx, productId: string, ids?: string[]) {
    if (!ids) return;
    if ((await tx.branch.count({ where: { id: { in: ids } } })) !== ids.length)
      throw new BadRequestException(
        'One of these branches no longer exists. Reload the page.',
      );
    await tx.productBranch.deleteMany({
      where: { productId, branchId: { notIn: ids } },
    });
    await tx.productBranch.createMany({
      data: ids.map((branchId) => ({ productId, branchId })),
      skipDuplicates: true,
    });
  }

  private assertKnown(ids: string[], rows: { id: string }[]) {
    const unique = new Set(ids);
    if (
      unique.size !== ids.length ||
      ids.some((id) => !rows.some((row) => row.id === id))
    )
      throw new ConflictException(
        'This product was changed by someone else. Reload it and try again.',
      );
  }

  private async freeSlug(tx: Tx, name: string) {
    const rows = await tx.product.findMany({ select: { slug: true } });
    return pickSlug(
      name,
      'product',
      rows.map((row) => row.slug),
    );
  }

  /** Saves everything or nothing, then returns the saved product. */
  private async save(work: (tx: Tx) => Promise<string>) {
    for (let attempt = 1; ; attempt++) {
      try {
        const row = await this.prisma.$transaction(
          async (tx) => this.load(tx, await work(tx)),
          SAVE_OPTIONS,
        );
        return toAdminProduct(row);
      } catch (error) {
        // Two products with the same name saved at once can pick the same slug.
        if (this.isCode(error, 'P2002') && attempt < SLUG_ATTEMPTS) continue;
        throw this.toHttpError(error);
      }
    }
  }

  private async load(db: Tx, id: string) {
    const row = await db.product.findUnique({
      where: { id },
      include: productInclude,
    });
    if (!row) throw new NotFoundException('Product not found');
    return row;
  }

  private isCode(error: unknown, code: string) {
    return (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === code
    );
  }

  private toHttpError(error: unknown) {
    if (this.isCode(error, 'P2025'))
      return new NotFoundException('Product not found');
    if (this.isCode(error, 'P2003'))
      return new BadRequestException(
        'The chosen category or brand no longer exists',
      );
    if (this.isCode(error, 'P2002'))
      return new ConflictException(
        'Someone else saved a similar product at the same time. Try again.',
      );
    return error;
  }
}
