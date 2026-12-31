import { ShopData } from "@/components/shop/shop-data";
import { SiteHeader } from "@/components/shop/site-header";
import { SiteFooter } from "@/components/shop/site-footer";
import { loadMenu } from "@/lib/menu";
import { loadShop } from "@/lib/shop";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [shop, menu] = await Promise.all([loadShop(), loadMenu()]);
  return (
    <div className="fx">
      <a href="#content" className="skip">
        Skip to the page
      </a>
      <ShopData shop={shop}>
        <SiteHeader menu={menu} />
        <main id="content">{children}</main>
        <SiteFooter />
      </ShopData>
    </div>
  );
}
