import Link from "next/link";
import { Pic } from "@/components/fx/pic";
import { productPrice } from "@/components/shop/product-price";
import type { Product } from "@/lib/mock/types";

const specRows = ["Screen", "Main camera", "Battery"];

export function CompareTable({ product, products }: { product: Product; products: Product[] }) {
  const phones = [
    product,
    ...products.filter((p) => p.categoryId === product.categoryId && p.id !== product.id),
  ].slice(0, 4);
  if (phones.length < 2) return null;

  const rows = [
    { label: "Price", value: productPrice },
    ...specRows.map((label) => ({
      label,
      value: (p: Product) => p.specs.find((s) => s.label === label)?.value || "Not listed",
    })),
    {
      label: "Storage",
      value: (p: Product) =>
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
                    <Link href={`/products/${p.id}`}>
                      <Pic
                        src={p.colours[0].image}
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
