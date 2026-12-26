import { Suspense } from "react";
import { ShopList } from "@/components/console/shop-list";

export default function Page() {
  return (
    <Suspense>
      <ShopList
        path="/api/admin/categories"
        title="Categories"
        intro="In the order shoppers see them. Drag or use the arrows to change it. Click a photo to replace it."
        one="category"
        many="categories"
        icon="list"
        photos
      />
    </Suspense>
  );
}
