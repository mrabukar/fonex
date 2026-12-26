import { BadRequestException, Injectable } from '@nestjs/common';
import type { HomepagePick, Prisma } from '@prisma/client';
import {
  homeSectionValues,
  type BannerTheme,
  type Homepage,
  type ShopHomepage,
} from '@fonex/shared';
import { PrismaService } from '../../prisma/prisma.service';
import {
  endOfDayInMogadishu,
  startOfDayInMogadishu,
  toMogadishuDateInput,
} from '../homepage-slides/homepage-dates';

/** Shared with the old site's banner settings. */
const SETTINGS_ID = 'default';
const SAVE_OPTIONS = { maxWait: 10_000, timeout: 30_000 };

@Injectable()
export class HomepageService {
  constructor(private readonly prisma: PrismaService) {}

  findForAdmin() {
    return this.load();
  }

  async findForShoppers(): Promise<ShopHomepage> {
    const now = new Date();
    const { banner, ...rest } = await this.load({
      product: { visible: true, slug: { not: null } },
      AND: [
        { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
        { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
      ],
    });
    return {
      ...rest,
      banner: banner.map(({ productId, colourId, line, theme }) => ({
        productId,
        colourId,
        line,
        theme,
      })),
    };
  }

  async save(input: Homepage) {
    const settings = {
      headline: input.headline,
      hiddenSections: input.hidden,
    };
    await this.prisma.$transaction(async (tx) => {
      // Saving the settings first locks them, so two people saving at once take turns.
      await tx.homepageSettings.upsert({
        where: { id: SETTINGS_ID },
        update: settings,
        create: { id: SETTINGS_ID, ...settings },
      });
      await this.assertChoices(tx, input);
      await tx.homepagePick.deleteMany();
      await tx.homepagePick.createMany({
        data: [
          ...input.banner.map(({ from, until, ...item }, position) => ({
            ...item,
            place: 'banner' as const,
            position,
            startsAt: from ? startOfDayInMogadishu(from) : null,
            endsAt: until ? endOfDayInMogadishu(until) : null,
          })),
          ...input.featured.map((productId, position) => ({
            place: 'featured' as const,
            position,
            productId,
          })),
        ],
      });
    }, SAVE_OPTIONS);
    return this.load();
  }

  private async load(
    where: Prisma.HomepagePickWhereInput = {},
  ): Promise<Homepage> {
    const [settings, picks] = await Promise.all([
      this.prisma.homepageSettings.findUnique({ where: { id: SETTINGS_ID } }),
      this.prisma.homepagePick.findMany({
        where,
        orderBy: { position: 'asc' },
      }),
    ]);
    return {
      headline: settings?.headline ?? null,
      hidden: homeSectionValues.filter((s) =>
        settings?.hiddenSections.includes(s),
      ),
      banner: picks.filter((p) => p.place === 'banner').map(toBannerItem),
      featured: picks
        .filter((p) => p.place === 'featured')
        .map((p) => p.productId),
    };
  }

  private async assertChoices(
    tx: Prisma.TransactionClient,
    { banner, featured }: Homepage,
  ) {
    const ids = [...new Set([...banner.map((b) => b.productId), ...featured])];
    const products = await tx.product.findMany({
      where: { id: { in: ids } },
      select: { id: true, colours: { select: { id: true } } },
    });
    if (products.length !== ids.length)
      throw new BadRequestException(
        'One of these products was deleted. Reload the page and choose again.',
      );
    for (const { productId, colourId } of banner)
      if (
        colourId &&
        !products.some(
          (p) => p.id === productId && p.colours.some((c) => c.id === colourId),
        )
      )
        throw new BadRequestException(
          'One of these colours is no longer on its product. Reload the page and choose again.',
        );
  }
}

function toBannerItem(pick: HomepagePick) {
  return {
    productId: pick.productId,
    colourId: pick.colourId,
    line: pick.line,
    theme: (pick.theme ?? 'navy') as BannerTheme,
    from: pick.startsAt && toMogadishuDateInput(pick.startsAt),
    until: pick.endsAt && toMogadishuDateInput(pick.endsAt),
  };
}
