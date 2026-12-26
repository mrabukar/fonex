import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductPage } from "@/components/shop/product/product-page";
import { loadProduct } from "@/lib/shop";

/** `id` is the product's slug, such as "kxd-a5". */
type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await loadProduct((await params).id);
  if (!product) return { title: "Product not found" };
  const description = product.summary || product.description || undefined;
  return {
    title: product.name,
    description,
    openGraph: {
      title: product.name,
      description,
      images: product.colours[0]?.images.slice(0, 1),
    },
  };
}

export default async function Page({ params }: Props) {
  const product = await loadProduct((await params).id);
  if (!product) notFound();
  // Keyed so the chosen colour, size and quantity start fresh on every product.
  return <ProductPage key={product.id} product={product} />;
}
