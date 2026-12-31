import Link from "next/link";
import { Icon, type IconName } from "@/components/fx/icon";

export type Tone = "violet" | "red" | "green" | "blue" | "orange";

/** An icon on its own coloured square. */
export function Tile({ icon, tone }: { icon: IconName; tone: Tone }) {
  return (
    <i className={`dsb-tile ${tone}`}>
      <Icon name={icon} size={26} strokeWidth={2} />
    </i>
  );
}

/** One figure on its own card. The arrow opens the page behind it. */
export function Stat({
  icon,
  tone,
  title,
  href,
  open,
  children,
}: {
  icon: IconName;
  tone: Tone;
  title: string;
  href?: string;
  /** What the arrow opens, for screen readers. */
  open?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="dsb-stat">
      <Tile icon={icon} tone={tone} />
      <div className="txt">
        <h2>{title}</h2>
        {children}
      </div>
      {href && (
        <Link href={href} className="go" aria-label={open}>
          <Icon name="right" size={18} />
        </Link>
      )}
    </div>
  );
}

/** The soft waves behind a sales panel. */
export function Waves() {
  return (
    <svg className="waves" viewBox="0 0 780 350" preserveAspectRatio="none" aria-hidden="true">
      <path d="M430 350C560 320 520 130 660 90S740 20 780 0V350Z" />
      <path d="M590 350C680 310 650 190 780 130V350Z" />
      <path d="M0 322C150 300 260 352 420 336S640 300 780 330V350H0Z" />
    </svg>
  );
}
