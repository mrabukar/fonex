import { SiteHeader } from "@/components/shop/site-header";
import { SiteFooter } from "@/components/shop/site-footer";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="fx">
      <a href="#content" className="skip">
        Skip to the page
      </a>
      <SiteHeader />
      <main id="content">{children}</main>
      <SiteFooter />
    </div>
  );
}
