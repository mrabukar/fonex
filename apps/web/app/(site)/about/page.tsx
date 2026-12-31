import type { Metadata } from "next";
import Link from "next/link";
import { Orbit } from "@/components/fx/orbit";
import { Pic } from "@/components/fx/pic";
import { coreValues, milestones } from "@/lib/content";

export const metadata: Metadata = {
  title: "About",
  description:
    "Fonex Supply Limited was established in 2025 in Mogadishu, Somalia, to bring authentic mobile technology to East Africa.",
};

export default function AboutPage() {
  return (
    <>
      <section style={{ background: "#12144F", color: "#fff", overflow: "hidden" }}>
        <div
          className="wrap split"
          style={{ gap: 40, alignItems: "center", paddingBlock: "clamp(48px, 7vw, 96px)" }}
        >
          <div className="stack" style={{ gap: 22 }}>
            <h1 className="h1">Built in Mogadishu, for the region.</h1>
            <p style={{ fontSize: 18, color: "#C9CDEB", maxWidth: 520 }}>
              Fonex Supply Limited imports, distributes and delivers authentic electronics, mobile
              devices and accessories from global brands.
            </p>
          </div>
          <div
            style={{
              position: "relative",
              height: "clamp(260px, 34vw, 420px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Orbit style={{ position: "absolute", height: "100%" }} />
            <Pic
              src="/shop/a5-group.webp"
              alt="KXD A5 in four colours"
              eager
              style={{ height: "58%", position: "relative" }}
            />
          </div>
        </div>
      </section>

      <section className="wrap sec">
        <div className="why">
          <h2 className="h1">Born from a need.</h2>
          <div className="stack lead" style={{ gap: 20 }}>
            <p>
              East Africa is one of the fastest-growing mobile markets in the world, yet reliable
              access to authentic devices has always been a challenge. Fonex was created to close
              that gap.
            </p>
            <p>
              Starting in Mogadishu, we built a supply chain from the ground up: trusted
              manufacturer relationships, a growing distribution network, and a firm commitment to
              genuine products.
            </p>
          </div>
        </div>
      </section>

      <section className="sec" style={{ background: "#FFF3C4" }}>
        <div className="wrap split" style={{ gap: 48 }}>
          <div>
            <h2 className="h3">Our mission</h2>
            <p className="lead" style={{ color: "#3F3A20", marginTop: 14 }}>
              To empower people and businesses with innovative smartphones and accessories that
              improve communication, productivity and digital inclusion.
            </p>
          </div>
          <div>
            <h2 className="h3">Our vision</h2>
            <p className="lead" style={{ color: "#3F3A20", marginTop: 14 }}>
              To become East Africa’s most trusted mobile supply company, recognised for
              reliability, affordability and customer service.
            </p>
          </div>
        </div>
      </section>

      <section className="wrap sec">
        <div className="why">
          <h2 className="h2">What we stand for</h2>
          <ul>
            {coreValues.map((v) => (
              <li key={v.title}>
                <h3 className="h4">{v.title}</h3>
                <p className="mut">{v.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="wrap sec" style={{ paddingBottom: 88 }}>
        <div className="why">
          <div className="stack" style={{ gap: 20, alignItems: "flex-start" }}>
            <h2 className="h2">So far</h2>
            <Link href="/products" className="btn pri">
              See what we sell
            </Link>
          </div>
          <ul>
            {milestones.map((m) => (
              <li key={m.tag}>
                <h3 className="h4">{sentence(m.tag)}</h3>
                <p className="mut">{m.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}

function sentence(tag: string) {
  const text = tag.replace(" · ", ", ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}
