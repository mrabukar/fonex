import { Suspense } from "react";
import { Products } from "@/components/console/products";

export default function Page() {
  return (
    <Suspense>
      <Products />
    </Suspense>
  );
}
