import { Suspense } from "react";
import { Enquiries } from "@/components/console/enquiries";

export default function Page() {
  return (
    <Suspense>
      <Enquiries />
    </Suspense>
  );
}
