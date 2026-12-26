import { ShopData } from "@/components/shop/shop-data";
import { SiteHeader } from "@/components/shop/site-header";
import { SiteFooter } from "@/components/shop/site-footer";
import { loadShop } from "@/lib/shop";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="fx">
      <a href="#content" className="skip">
        Skip to the page
      </a>
      <ShopData shop={await loadShop()}>
        <SiteHeader />
        <main id="content">{children}</main>
        <SiteFooter />
      </ShopData>
    </div>
  );
}
