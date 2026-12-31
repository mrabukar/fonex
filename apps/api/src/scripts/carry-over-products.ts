import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { pickSlug } from '../modules/catalogue/pick-slug';

/**
 * Puts the products from the old website in the new shop, with the photo they already had. They are
 * shown as "Price on request" until the team adds a price. Only products that were never saved in
 * the new shop are touched, so running it again changes nothing.
 */
export async function carryOverProducts(prisma: PrismaClient, save: boolean) {
  const old = await prisma.product.findMany({
    where: { slug: null, colours: { none: {} }, sizes: { none: {} } },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: { id: true, name: true, imageUrl: true, status: true },
  });
  const used = await prisma.product.findMany({
    where: { slug: { not: null } },
    select: { slug: true },
  });
  const taken = used.map((p) => p.slug!);
  const plan = old.map(({ imageUrl, ...product }) => {
    const slug = pickSlug(product.name, 'product', taken);
    taken.push(slug);
    const photo = imageUrl?.trim() || null;
    return { ...product, slug, photo };
  });

  // All of them or none, so a lost connection never leaves the work half done.
  if (save)
    await prisma.$transaction(
      async (tx) => {
        for (const { id, slug, photo, status } of plan) {
          const { count } = await tx.product.updateMany({
            where: { id, slug: null },
            data: {
              slug,
              priceOnRequest: true,
              preOrder: status === 'pre_order',
              // The shop needs a photo to show it.
              visible: photo !== null,
            },
          });
          if (!count)
            throw new Error('Someone just saved a product. Run it again.');
          const size = await tx.productSize.create({ data: { productId: id } });
          const colour = await tx.productColour.create({
            data: {
              productId: id,
              name: 'Standard',
              swatch: '#D5DAE3',
              ...(photo && { images: { create: { url: photo } } }),
            },
          });
          await tx.productVariant.create({
            data: { productId: id, colourId: colour.id, sizeId: size.id },
          });
        }
      },
      { maxWait: 10_000, timeout: 120_000 },
    );
  return plan;
}

async function main() {
  const url = new URL(process.env.DATABASE_URL ?? '');
  const save = process.argv.includes('--save');
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: url.href }),
  });
  try {
    console.log(`Database: ${url.pathname.slice(1)} on ${url.hostname}\n`);
    const plan = await carryOverProducts(prisma, save);
    if (!plan.length)
      return console.log('No old products are left to carry over.');
    const shown = plan.filter((p) => p.photo);
    const hidden = plan.filter((p) => !p.photo);
    const list = (title: string, products: typeof plan) => {
      if (!products.length) return;
      console.log(`${title}: ${products.length}`);
      for (const p of products) console.log(`  ${p.name}  /products/${p.slug}`);
      console.log('');
    };
    list('In the shop, with their old photo and "Price on request"', shown);
    list('Hidden, because they have no photo', hidden);
    console.log(
      save
        ? 'Saved.'
        : 'Nothing was saved. To save this, run it again with: -- --save',
    );
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module)
  main().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
