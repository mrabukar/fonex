import { Icon } from "@/components/fx/icon";
import { Orbit } from "@/components/fx/orbit";
import { Pic } from "@/components/fx/pic";
import { partnerKinds } from "@/lib/partner-kinds";
import type { Partner } from "@/lib/types";
import { PartnerList } from "./partner-list";
import { PartnerMark } from "./partner-mark";
import { PartnerRequest } from "./partner-request";

/** Fewer than this look lost around the ring, so the kinds of partner stand there instead. */
const ENOUGH = 4;

export function PartnersPage({ partners }: { partners: Partner[] }) {
  const many = partners.length >= ENOUGH;
  return (
    <>
      <section className="pt-hero">
        <div className="wrap">
          <div>
            <h1 className="disp">The companies behind every Fonex.</h1>
            <p>
              Makers, shops, delivery teams and schools. Together we bring good phones to the whole
              country.
            </p>
            <div className="row wr">
              <a href="#join" className="btn amb">
                Become a partner
              </a>
              <a href="#who" className="btn inv">
                See who we work with
              </a>
            </div>
          </div>
          <Ring partners={many ? partners : []} />
        </div>
      </section>

      <section className="wrap pt-who" id="who">
        <h2 className="h2">Who we work with</h2>
        {!many && (
          <div className="reasons">
            {partnerKinds.map((k) => (
              <article key={k.type} style={{ background: k.tile }}>
                <Icon name={k.icon} size={34} strokeWidth={1.9} />
                <div>
                  <h3 className="h3">{k.many}</h3>
                  <p style={{ marginTop: 8, maxWidth: 400 }}>{k.text}</p>
                </div>
              </article>
            ))}
          </div>
        )}
        {partners.length > 0 && <PartnerList partners={partners} filters={many} />}
      </section>

      <section className="wrap pt-join-wrap" id="join">
        <div className="pt-join">
          <div>
            <h2 className="h2">Work with us</h2>
            <p className="pt-intro">Tell us about your business. You don’t need an account.</p>
            <ol>
              <li>
                <h3>Send this form</h3>
                <p>It takes about two minutes.</p>
              </li>
              <li>
                <h3>We call you</h3>
                <p>We talk about what you do and what you need.</p>
              </li>
              <li>
                <h3>Start working together</h3>
                <p>Your name and logo join this page if you agree.</p>
              </li>
            </ol>
          </div>
          <PartnerRequest />
        </div>
      </section>
    </>
  );
}

/** Decoration: every partner is named in the list below it. */
function Ring({ partners }: { partners: Partner[] }) {
  const discs = partners.length
    ? partners.slice(0, 6).map((p) => <PartnerMark key={p.id} partner={p} />)
    : partnerKinds.map((k) => <Icon key={k.type} name={k.icon} size={44} strokeWidth={1.7} />);
  return (
    <div className="pt-ring" aria-hidden="true">
      <Orbit />
      {discs.map((disc, i) => {
        // The first one stands at the top, or half a step on when there are four.
        const angle = ((i + (discs.length === 4 ? 0.5 : 0)) / discs.length) * 2 * Math.PI;
        return (
          <span
            key={i}
            className="disc"
            style={{
              left: `${(50 + 41 * Math.sin(angle)).toFixed(2)}%`,
              top: `${(50 - 41 * Math.cos(angle)).toFixed(2)}%`,
              animationDelay: `${250 + i * 70}ms`,
            }}
          >
            {disc}
          </span>
        );
      })}
      <span className="mid">
        {partners.length ? (
          <>
            <b className="disp">{partners.length}</b>
            partners
          </>
        ) : (
          <Pic src="/shop/logo.webp" eager />
        )}
      </span>
    </div>
  );
}
