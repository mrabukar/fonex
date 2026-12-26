import type { ShopStock } from "@fonex/shared";
import { stockText } from "@/lib/catalogue";

const classes: Record<ShopStock, string> = {
  in_stock: "st",
  pre_order: "st pre",
  out_of_stock: "st out",
};

export function StockLabel({ stock }: { stock: ShopStock }) {
  return <span className={classes[stock]}>{stockText[stock]}</span>;
}
