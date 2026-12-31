import { Icon, type IconName } from "@/components/fx/icon";
import { centsText } from "@/lib/catalogue";
import { Tile, type Tone } from "./tile";

export const money = (cents: number) => (cents < 0 ? `−${centsText(-cents)}` : centsText(cents));
export const share = (part: number, whole: number) =>
  whole ? Math.round((part / whole) * 100) : 0;
/** Null when there was nothing to compare with. */
export const change = (now: number, before: number) =>
  before ? Math.round(((now - before) / before) * 100) : null;

export function Change({ now, before }: { now: number; before: number }) {
  const pct = change(now, before);
  if (pct === null) return now ? "None in the period before" : "None in either period";
  if (pct === 0) return "Same as before";
  return (
    <span className={pct > 0 ? "rpt-up" : "rpt-dn"}>
      <Icon name={pct > 0 ? "up" : "downArrow"} size={14} strokeWidth={2.6} />
      {Math.abs(pct)}% {pct > 0 ? "more" : "less"}
    </span>
  );
}

/** A card's title, with its icon on a screen. */
export function Heading({
  icon,
  tone,
  children,
}: {
  icon: IconName;
  tone: Tone;
  children: React.ReactNode;
}) {
  return (
    <h2 className="dsh-h rpt-h">
      <Tile icon={icon} tone={tone} />
      {children}
    </h2>
  );
}

/** A name with its amount and its share. With `onOpen` it is a button. */
export function Row({
  name,
  note,
  cents,
  sum,
  open,
  onOpen,
}: {
  name: string;
  note: string;
  cents: number;
  sum: number;
  open?: boolean;
  onOpen?: () => void;
}) {
  const line = (
    <>
      <span className="nm">
        <b>{name}</b> <span className="sm mut rpt-note">{note}</span>
      </span>
      <span className="amt">
        <b>{money(cents)}</b> <span className="sm mut">{share(cents, sum)}%</span>
      </span>
      <span className="dsh-meter">
        <i style={{ width: `${sum ? (cents / sum) * 100 : 0}%` }} />
      </span>
    </>
  );
  if (!onOpen) return <li>{line}</li>;
  return (
    <li className="press">
      <button
        type="button"
        className={open ? "on" : undefined}
        aria-pressed={open}
        onClick={onOpen}
      >
        {line}
      </button>
    </li>
  );
}

export const None = ({ children }: { children: React.ReactNode }) => (
  <p className="mut rpt-none">{children}</p>
);
