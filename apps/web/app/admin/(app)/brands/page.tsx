import { ShopList } from "@/components/console/shop-list";

export default function Page() {
  return (
    <ShopList
      path="/api/admin/brands"
      title="Brands"
      intro="In the order they appear in the shop’s filter."
      one="brand"
      many="brands"
      icon="tag"
    />
  );
}
