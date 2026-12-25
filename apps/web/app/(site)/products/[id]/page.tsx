import type { Metadata } from "next";
import { ProductPage } from "@/components/shop/product/product-page";
import { sampleProducts } from "@/lib/mock/catalogue";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const product = sampleProducts.find((p) => p.id === id);
  return product ? { title: product.name, description: product.description } : { title: "Product" };
}

export default async function Page({ params }: Props) {
  const { id } = await params;
  // Keyed so the chosen colour, size and quantity start fresh on every product.
  return <ProductPage key={id} id={id} />;
}
