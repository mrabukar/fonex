import { ShopList } from "@/components/console/shop-list";

export default function Page() {
  return (
    <ShopList
      path="/api/admin/categories"
      title="Categories"
      intro="In the order shoppers see them."
      one="category"
      many="categories"
      icon="list"
    />
  );
}
