import { Suspense } from "react";
import { ShopList } from "@/components/console/shop-list";

export default function Page() {
  return (
    <Suspense>
      <ShopList
        path="/api/admin/brands"
        title="Brands"
        intro="In the order they appear in the shop’s filter. Drag or use the arrows to change it."
        one="brand"
        many="brands"
        icon="tag"
        optional
      />
    </Suspense>
  );
}
