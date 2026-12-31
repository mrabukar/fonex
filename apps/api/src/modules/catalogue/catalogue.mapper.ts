import type { Prisma } from '@prisma/client';
import type {
  AdminProduct,
  ProductSpec,
  ShopBranch,
  ShopProduct,
  ShopProductDetails,
  ShopStock,
} from '@fonex/shared';

const byPosition = [
  { position: 'asc' },
  { id: 'asc' },
] satisfies Prisma.ProductColourOrderByWithRelationInput[];

export const productInclude = {
  category: { select: { slug: true, name: true } },
  brand: { select: { slug: true, name: true } },
  colours: {
    orderBy: byPosition,
    include: { images: { orderBy: byPosition } },
  },
  sizes: { orderBy: byPosition },
  variants: { orderBy: { id: 'asc' } },
  branches: {
    select: { branchId: true, branch: { select: { active: true } } },
  },
} satisfies Prisma.ProductInclude;

/** Lists each public field by name, like the products below. */
export const shopBranchSelect = {
  id: true,
  name: true,
  city: true,
  address: true,
  phone: true,
  whatsapp: true,
  openDays: true,
  opensAt: true,
  closesAt: true,
  latitude: true,
  longitude: true,
  imageUrl: true,
} satisfies Prisma.BranchSelect;

export type ProductRow = Prisma.ProductGetPayload<{
  include: typeof productInclude;
}>;

export function stockOf(
  product: Pick<ProductRow, 'preOrder'> & {
    variants: { available: boolean }[];
  },
): ShopStock {
  if (!product.variants.some((v) => v.available)) return 'out_of_stock';
  return product.preOrder ? 'pre_order' : 'in_stock';
}

export function toAdminProduct(row: ProductRow): AdminProduct {
  return {
    id: row.id,
    slug: row.slug ?? '',
    name: row.name,
    code: row.code,
    summary: row.summary,
    description: row.description,
    warranty: row.warranty,
    specs: row.specs as ProductSpec[],
    categoryId: row.categoryId,
    category: row.category,
    brandId: row.brandId,
    brand: row.brand,
    tier: row.tier,
    tag: row.tag,
    screenInches: row.screenInches,
    batteryMah: row.batteryMah,
    priceOnRequest: row.priceOnRequest,
    preOrder: row.preOrder,
    visible: row.visible,
    branchIds: row.branches.map((b) => b.branchId),
    isOffer:
      !row.priceOnRequest && row.sizes.some((s) => s.oldPriceCents !== null),
    stock: stockOf(row),
    colours: row.colours.map((c) => ({
      id: c.id,
      name: c.name,
      swatch: c.swatch,
      tile: c.tile,
      images: c.images.map((image) => image.url),
    })),
    sizes: row.sizes.map((s) => ({
      id: s.id,
      label: s.label,
      priceCents: s.priceCents,
      oldPriceCents: s.oldPriceCents,
      costCents: s.costCents,
    })),
    variants: row.variants.map((v) => ({
      id: v.id,
      colourId: v.colourId,
      sizeId: v.sizeId,
      available: v.available,
    })),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** Lists each public field by name, so a new private field can't reach shoppers by accident. */
export function toShopProduct(row: ProductRow): ShopProduct {
  const p = toAdminProduct(row);
  // A colour without a photo waits until it has one.
  const colours = p.colours.filter((c) => c.images.length);
  const variants = p.variants.filter((v) =>
    colours.some((c) => c.id === v.colourId),
  );
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    summary: p.summary,
    category: p.category,
    brand: p.brand,
    tier: p.tier,
    tag: p.tag,
    screenInches: p.screenInches,
    batteryMah: p.batteryMah,
    specs: p.specs.filter((spec) => spec.value),
    priceOnRequest: p.priceOnRequest,
    isOffer: p.isOffer,
    stock: stockOf({ preOrder: p.preOrder, variants }),
    colours,
    // A price typed in before the product became "price on request" stays private.
    // What a version costs the team is left out.
    sizes: p.sizes.map((s) => ({
      id: s.id,
      label: s.label,
      priceCents: p.priceOnRequest ? null : s.priceCents,
      oldPriceCents: p.priceOnRequest ? null : s.oldPriceCents,
    })),
    variants,
    branchIds: row.branches
      .filter((b) => b.branch.active)
      .map((b) => b.branchId),
    createdAt: p.createdAt,
  };
}

export function toShopProductDetails(
  row: ProductRow,
  branches: ShopBranch[],
): ShopProductDetails {
  return {
    ...toShopProduct(row),
    description: row.description,
    warranty: row.warranty,
    branches,
  };
}
