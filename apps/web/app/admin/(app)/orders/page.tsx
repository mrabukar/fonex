import { Suspense } from "react";
import { Orders } from "@/components/console/orders";

export default function Page() {
  return (
    <Suspense>
      <Orders />
    </Suspense>
  );
}
