import type { Metadata } from "next";
import Link from "next/link";
import { Icon, type IconName } from "@/components/fx/icon";
import { FaqList } from "@/components/shop/faq-list";
import { supportPhone } from "@/lib/mock/settings";

export const metadata: Metadata = {
  title: "Why Fonex",
  description:
    "Genuine products, fair prices, delivery across Somali cities and support after you buy.",
};

const reasons: { icon: IconName; title: string; text: string; tile: string }[] = [
  {
    icon: "shield",
    title: "Authentic, guaranteed",
    text: "Every product is genuine and sourced directly from global brands.",
    tile: "#E6E5F4",
  },
  {
    icon: "truck",
    title: "Regional reach",
    text: "Reliable distribution across major Somali cities and beyond.",
    tile: "#DFE9E2",
  },
  {
    icon: "check",
    title: "Fair pricing",
    text: "Competitive, transparent rates for every customer.",
    tile: "#FFF3C4",
  },
  {
    icon: "wrench",
    title: "Support that lasts",
    text: "Spare parts and after-sales service long after the purchase.",
    tile: "#FBE3D2",
  },
];

export default function WhyFonexPage() {
  return (
    <>
      <section className="wrap" style={{ paddingBlock: "clamp(44px, 6vw, 84px) 40px" }}>
        <h1 className="h1" style={{ maxWidth: 820 }}>
          Not just a seller. A <span style={{ whiteSpace: "nowrap" }}>long-term</span> technology
          partner.
        </h1>
        <p className="lead" style={{ marginTop: 20, maxWidth: 620 }}>
          Anyone can sell a phone. We focus on what builds trust: authenticity, fair pricing,
          dependable supply, and support that doesn’t end at checkout.
        </p>
      </section>
      <section className="wrap" style={{ paddingBottom: 40 }}>
        <div className="reasons">
          {reasons.map((r) => (
            <article key={r.title} style={{ background: r.tile }}>
              <Icon name={r.icon} size={34} strokeWidth={1.9} />
              <div>
                <h2 className="h3">{r.title}</h2>
                <p style={{ marginTop: 8, maxWidth: 380 }}>{r.text}</p>
              </div>
            </article>
          ))}
        </div>
      </section>
      <section className="wrap sec" style={{ paddingBottom: 88 }}>
        <div className="why">
          <div className="stack" style={{ gap: 24, alignItems: "flex-start" }}>
            <h2 className="h2">Questions, answered by people</h2>
            <p className="lead">Talk to the Fonex team in Mogadishu before or after you buy.</p>
            <div className="row wr">
              <a href={supportPhone.href} className="btn pri">
                Call {supportPhone.label}
              </a>
              <Link href="/contact" className="btn sec2">
                Send a message
              </Link>
            </div>
          </div>
          <FaqList />
        </div>
      </section>
    </>
  );
}
