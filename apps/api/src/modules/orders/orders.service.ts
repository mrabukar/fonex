import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type {
  OrderInput,
  OrderProblem,
  PlacedOrder,
  ShopProduct,
} from '@fonex/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { productInclude, toShopProduct } from '../catalogue/catalogue.mapper';
import { newOrderNumber } from './order-number';

const ATTEMPTS = 3;

/** Lists each field by name, so notes the team adds later can't reach customers by accident. */
export const placedOrderSelect = {
  number: true,
  stage: true,
  customerName: true,
  customerPhone: true,
  deliveryType: true,
  region: true,
  district: true,
  branchName: true,
  subtotalCents: true,
  deliveryCents: true,
  totalCents: true,
  createdAt: true,
  items: {
    select: {
      id: true,
      productId: true,
      name: true,
      colour: true,
      size: true,
      imageUrl: true,
      tile: true,
      unitCents: true,
      quantity: true,
    },
    orderBy: { position: 'asc' },
  },
} satisfies Prisma.OrderSelect;

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  /** Prices and fees come from the database. The browser only says what it showed. */
  async place(input: OrderInput): Promise<PlacedOrder> {
    const { clientKey } = input;
    const before = await this.findByKey(clientKey);
    if (before) return before;

    const { lines, products } = await this.loadItems(input.items);
    const place = await this.loadPlace(input.delivery, products);
    const subtotalCents = lines.reduce(
      (sum, line) => sum + line.unitCents * line.quantity,
      0,
    );
    const totalCents = subtotalCents + place.deliveryCents;
    if (totalCents !== input.totalCents)
      throw stop({
        code: 'total_changed',
        message: 'A price or fee has changed. Check the new total.',
        totalCents,
      });

    for (let attempt = 1; ; attempt++) {
      try {
        // The order and its items are saved together, or not at all.
        return await this.prisma.order.create({
          data: {
            number: newOrderNumber(),
            clientKey,
            customerName: input.name,
            customerPhone: input.phone,
            customerEmail: input.email,
            ...place,
            subtotalCents,
            totalCents,
            items: { create: lines },
          },
          select: placedOrderSelect,
        });
      } catch (error) {
        if (isCode(error, 'P2003'))
          throw stop({
            code: 'items_unavailable',
            message: 'Something in your cart just changed. Try again.',
            variantIds: [],
          });
        if (!isCode(error, 'P2002')) throw error;
        // Either the button was pressed twice, or the order number is taken.
        const same = await this.findByKey(clientKey);
        if (same) return same;
        if (attempt === ATTEMPTS) throw error;
      }
    }
  }

  private findByKey(clientKey: string) {
    return this.prisma.order.findUnique({
      where: { clientKey },
      select: placedOrderSelect,
    });
  }

  /** Uses the shop's own view of each product, so only what shoppers can see can be ordered. */
  private async loadItems(items: OrderInput['items']) {
    const rows = await this.prisma.product.findMany({
      where: {
        visible: true,
        slug: { not: null },
        variants: { some: { id: { in: items.map((i) => i.variantId) } } },
      },
      include: productInclude,
    });
    const products = rows.map(toShopProduct);
    const gone: { variantId: string; name?: string }[] = [];
    const lines = items.flatMap(({ variantId, quantity }, position) => {
      const product = products.find((p) =>
        p.variants.some((v) => v.id === variantId),
      );
      const variant = product?.variants.find((v) => v.id === variantId);
      const colour = product?.colours.find((c) => c.id === variant?.colourId);
      const size = product?.sizes.find((s) => s.id === variant?.sizeId);
      if (
        !product ||
        !variant?.available ||
        !colour ||
        !size ||
        size.priceCents === null
      ) {
        gone.push({ variantId, name: product?.name });
        return [];
      }
      return [
        {
          productId: product.id,
          variantId,
          position,
          name: product.name,
          colour: colour.name,
          size: size.label,
          imageUrl: colour.images[0],
          tile: colour.tile,
          unitCents: size.priceCents,
          quantity,
        },
      ];
    });
    if (gone.length)
      throw stop({
        code: 'items_unavailable',
        message:
          gone.length === 1
            ? `${gone[0].name ?? 'A product in your cart'} can’t be ordered any more. Remove it to continue.`
            : `${gone.length} products in your cart can’t be ordered any more. Remove them to continue.`,
        variantIds: gone.map((item) => item.variantId),
      });
    return { lines, products };
  }

  private async loadPlace(
    delivery: OrderInput['delivery'],
    products: ShopProduct[],
  ) {
    if (delivery.type === 'collect') {
      const branch = await this.prisma.branch.findFirst({
        where: { id: delivery.branchId, active: true },
        select: { id: true, name: true },
      });
      // A product that is arriving soon isn't in any branch yet.
      const ready = products.every(
        (p) =>
          p.stock === 'in_stock' && p.branchIds.includes(delivery.branchId),
      );
      if (!branch || !ready)
        throw stop({
          code: 'place_unavailable',
          message: branch
            ? `${branch.name} doesn’t have everything in your order. Choose another branch or delivery.`
            : 'You can’t pick up from this branch any more. Choose another one or delivery.',
        });
      return {
        deliveryType: 'collect' as const,
        branchId: branch.id,
        branchName: branch.name,
        deliveryCents: 0,
      };
    }
    const district = await this.prisma.deliveryDistrict.findFirst({
      where: { id: delivery.districtId, active: true },
      include: { region: true },
    });
    const deliveryCents = district?.feeCents ?? district?.region.feeCents;
    if (!district || deliveryCents == null)
      throw stop({
        code: 'place_unavailable',
        message:
          'We don’t deliver to this district any more. Choose another one.',
      });
    return {
      deliveryType: 'deliver' as const,
      region: district.region.name,
      district: district.name,
      landmark: delivery.landmark,
      note: delivery.note,
      deliveryCents,
    };
  }
}

const stop = (problem: OrderProblem) => new ConflictException(problem);

const isCode = (error: unknown, code: string) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
