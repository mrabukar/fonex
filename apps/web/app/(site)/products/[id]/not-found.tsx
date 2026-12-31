import Link from "next/link";
import { Orbit } from "@/components/fx/orbit";

export default function ProductNotFound() {
  return (
    <div className="wrap empty" style={{ paddingBlock: 96 }}>
      <Orbit style={{ width: 150, color: "#C6CEE4" }} />
      <h1 className="h2">We can’t find that product</h1>
      <p className="mut">It may have been taken off the shop.</p>
      <Link href="/products" className="btn pri">
        See all products
      </Link>
    </div>
  );
}
