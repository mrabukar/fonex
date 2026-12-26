import Link from "next/link";
import { Pic } from "@/components/fx/pic";
import type { ShopProduct } from "@fonex/shared";
import { ProductPrice } from "@/components/shop/product-price";

const specRows = ["Screen", "Main camera", "Battery"];

export function CompareTable({
  product,
  products,
}: {
  product: ShopProduct;
  products: ShopProduct[];
}) {
  const phones = [
    product,
    ...products.filter((p) => p.category.slug === product.category.slug && p.id !== product.id),
  ].slice(0, 4);
  if (phones.length < 2) return null;

  const rows: { label: string; value: (p: ShopProduct) => React.ReactNode }[] = [
    { label: "Price", value: (p) => <ProductPrice product={p} /> },
    ...specRows.map((label) => ({
      label,
      value: (p: ShopProduct) => p.specs.find((s) => s.label === label)?.value || "Not listed",
    })),
    {
      label: "Storage",
      value: (p: ShopProduct) =>
        p.sizes
          .map((s) => s.label)
          .filter(Boolean)
          .join(", ") || "Not listed",
    },
  ];

  return (
    <section className="sec" style={{ background: "#F4F6FB" }} id="compare">
      <div className="wrap">
        <div className="head">
          <h2 className="h2">Compare phones</h2>
        </div>
        <div className="tw" tabIndex={0} role="region" aria-label="Phone comparison">
          <table className="tb" style={{ minWidth: 740, tableLayout: "fixed" }}>
            <thead>
              <tr>
                <td style={{ width: 150 }} />
                {phones.map((p) => (
                  <th key={p.id} scope="col" style={{ verticalAlign: "bottom" }}>
                    <Link href={`/products/${p.slug}`}>
                      <Pic
                        src={p.colours[0].images[0]}
                        style={{
                          height: 170,
                          width: 150,
                          objectFit: "contain",
                          objectPosition: "left bottom",
                          marginBottom: 14,
                        }}
                      />
                      <span className="disp" style={{ fontSize: 19, color: "#0B1226" }}>
                        {p.name}
                      </span>
                    </Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.label}>
                  <th scope="row">{r.label}</th>
                  {phones.map((p) => (
                    <td key={p.id}>{r.value(p)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
