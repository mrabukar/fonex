import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

// The photos are in apps/web/public/shop.
const categories = [
  {
    name: 'Phones',
    slug: 'phones',
    tile: '#FBE3D2',
    imageUrl: '/shop/a5-orange.webp',
  },
  {
    name: 'Keypad phones',
    slug: 'keypad-phones',
    tile: '#DFE9E2',
    imageUrl: '/shop/keypad-green.webp',
  },
  {
    name: 'Audio',
    slug: 'audio',
    tile: '#F3E3DF',
    imageUrl: '/shop/clip-rose.webp',
  },
  {
    name: 'Solar & lighting',
    slug: 'solar-lighting',
    tile: '#FFF3C4',
    imageUrl: '/shop/deskfan.webp',
  },
  {
    name: 'Shop display',
    slug: 'shop-display',
    tile: '#DDE3F2',
    imageUrl: '/shop/stand-price.webp',
  },
];

const brands = [
  { name: 'KXD', slug: 'kxd' },
  { name: 'Fonex', slug: 'fonex' },
  { name: 'T CLIP', slug: 't-clip' },
];

/** Adds what's missing. Anything already there keeps the changes made in the admin. */
async function main() {
  for (const [position, category] of categories.entries())
    await prisma.category.upsert({
      where: { slug: category.slug },
      update: {},
      create: { ...category, position },
    });
  for (const [position, brand] of brands.entries())
    await prisma.brand.upsert({
      where: { slug: brand.slug },
      update: {},
      create: { ...brand, position },
    });
  console.log('Categories and brands are ready.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
