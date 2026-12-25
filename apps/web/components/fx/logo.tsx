import Link from "next/link";
import { Pic } from "./pic";

export function Logo({
  href = "/",
  label = "Fonex home",
  accent,
}: {
  href?: string;
  label?: string;
  accent?: string;
}) {
  return (
    <Link href={href} className="logo" aria-label={label}>
      <Pic src="/shop/logo.webp" eager />
      <b>
        FON<i style={accent ? { color: accent } : undefined}>EX</i>
      </b>
    </Link>
  );
}
