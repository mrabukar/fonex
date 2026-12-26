import type { ShopProduct } from "@fonex/shared";
import { cheapest, oldPriceOf, priceText } from "@/lib/catalogue";

/** The price, with the normal price crossed out beside it during an offer. */
export function ProductPrice({ product }: { product: ShopProduct }) {
  return (
    <>
      {priceText(product)}
      <OldPrice text={oldPriceOf(cheapest(product))} />
    </>
  );
}

export function OldPrice({ text }: { text: string | null }) {
  return (
    text && (
      <>
        {" "}
        <s className="was">
          <span className="sr">Normal price </span>
          {text}
        </s>
      </>
    )
  );
}
