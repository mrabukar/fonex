import type { Metadata } from "next";
import Link from "next/link";
import type { PaginatedResult } from "@fonex/shared";
import { Icon, type IconName } from "@/components/fx/icon";
import { Pic } from "@/components/fx/pic";
import { WhatsAppLink } from "@/components/shop/whatsapp-link";
import { apiClient, ApiError } from "@/lib/api-client";
import { partnerBenefits } from "@/lib/content";
import { externalUrl } from "@/lib/format";
import type { Partner } from "@/lib/types";

export const metadata: Metadata = {
  title: "Partnerships",
  description:
    "Work with Fonex: manufacturers, retailers, technology providers and community organizations.",
};

const groups: {
  type: Partner["type"];
  title: string;
  text: string;
  icon: IconName;
  tile: string;
}[] = [
  {
    type: "manufacturer",
    title: "Global manufacturers",
    text: "Authentic smartphones and accessories, sourced directly from the brands that make them.",
    icon: "phone",
    tile: "#E6E5F4",
  },
  {
    type: "retailer",
    title: "Local retailers",
    text: "Reliable stock and competitive pricing for Somali businesses, so they can serve their customers and grow.",
    icon: "store",
    tile: "#FBE3D2",
  },
  {
    type: "tech_provider",
    title: "Technology providers",
    text: "Logistics and IT firms that help keep our supply chain efficient and dependable.",
    icon: "truck",
    tile: "#DFE9E2",
  },
  {
    type: "community",
    title: "Community organizations",
    text: "Digital inclusion projects that bring technology to students and entrepreneurs.",
    icon: "heart",
    tile: "#FFF3C4",
  },
];

async function getPartners(): Promise<Partner[]> {
  try {
    const result = await apiClient.get<PaginatedResult<Partner>>("/api/partners?pageSize=100");
    return result.data;
  } catch (err) {
    // The page still makes sense without the list, so a slow or stopped API doesn't break it.
    if (err instanceof ApiError) return [];
    throw err;
  }
}

export default async function PartnershipsPage() {
  const partners = await getPartners();

  return (
    <>
      <section className="wrap" style={{ paddingBlock: "clamp(44px, 6vw, 84px) 40px" }}>
        <h1 className="h1" style={{ maxWidth: 820 }}>
          Built on strong, trusted relationships.
        </h1>
        <p className="lead" style={{ marginTop: 20, maxWidth: 620 }}>
          We connect manufacturers, retailers, technology providers and community organizations
          across East Africa.
        </p>
      </section>

      <section className="wrap" style={{ paddingBottom: 40 }}>
        <div className="reasons">
          {groups.map((g) => (
            <article key={g.type} style={{ background: g.tile }}>
              <Icon name={g.icon} size={34} strokeWidth={1.9} />
              <div>
                <h2 className="h3">{g.title}</h2>
                <p style={{ marginTop: 8, maxWidth: 400 }}>{g.text}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {partners.length > 0 && (
        <section className="wrap sec">
          <div className="head">
            <h2 className="h2">Who we work with</h2>
          </div>
          {groups.map((g) => {
            const members = partners.filter((p) => p.type === g.type);
            if (!members.length) return null;
            return (
              <div className="partner-group" key={g.type}>
                <h3 className="h4">{g.title}</h3>
                <ul>
                  {members.map((p) => {
                    const content = (
                      <>
                        {p.logoUrl && <Pic src={p.logoUrl} />}
                        <span className="b">{p.name}</span>
                      </>
                    );
                    return (
                      <li key={p.id}>
                        {p.websiteUrl ? (
                          <a
                            href={externalUrl(p.websiteUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="partner"
                          >
                            {content}
                          </a>
                        ) : (
                          <div className="partner">{content}</div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </section>
      )}

      <section className="wrap sec" style={{ paddingBottom: 88 }}>
        <div className="why">
          <div className="stack" style={{ gap: 24, alignItems: "flex-start" }}>
            <h2 className="h2">A supplier your business can build on</h2>
            <p className="lead">Tell us what you sell or make, and where you are based.</p>
            <div className="row wr">
              <Link href="/contact" className="btn pri">
                Send a message
              </Link>
              <WhatsAppLink message="Hi Fonex, I’d like to talk about a partnership.">
                WhatsApp us
              </WhatsAppLink>
            </div>
          </div>
          <ul>
            {partnerBenefits.map((b) => (
              <li key={b.title}>
                <h3 className="h4">{b.title}</h3>
                <p className="mut">{b.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
