import { stockLabels, type Stock } from "@/lib/mock/types";

const classes: Record<Stock, string> = {
  in_stock: "st",
  limited: "st lim",
  pre_order: "st pre",
  out_of_stock: "st out",
};

export function StockLabel({ stock }: { stock: Stock }) {
  return <span className={classes[stock]}>{stockLabels[stock]}</span>;
}
