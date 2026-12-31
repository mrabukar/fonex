import Link from "next/link";
import { Orbit } from "@/components/fx/orbit";

export default function ArticleNotFound() {
  return (
    <div className="wrap empty" style={{ paddingBlock: 96 }}>
      <Orbit style={{ width: 150, color: "#C6CEE4" }} />
      <h1 className="h2">We can’t find that article</h1>
      <p className="mut">It may have been taken down.</p>
      <Link href="/news" className="btn pri">
        All news
      </Link>
    </div>
  );
}
