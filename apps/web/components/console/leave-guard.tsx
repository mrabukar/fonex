"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Overlay } from "@/components/fx/overlay";

/** Asks before a link, a reload or closing the tab throws away unsaved changes. */
export function LeaveGuard({ active }: { active: boolean }) {
  const router = useRouter();
  const [target, setTarget] = useState("");

  useEffect(() => {
    if (!active) return;
    const onUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    // Runs before Next.js handles the click, so it covers every link on the page.
    function onClick(event: MouseEvent) {
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element).closest?.("a");
      if (!link?.href || link.target === "_blank" || link.origin !== location.origin) return;
      if (link.pathname === location.pathname) return;
      event.preventDefault();
      event.stopPropagation();
      setTarget(link.pathname + link.search + link.hash);
    }
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [active]);

  if (!target) return null;
  return <LeaveDialog onStay={() => setTarget("")} onLeave={() => router.push(target)} />;
}

export function LeaveDialog({ onStay, onLeave }: { onStay: () => void; onLeave: () => void }) {
  return (
    <Overlay label="Unsaved changes" className="dlg" onClose={onStay}>
      <h2 className="h2">Leave without saving?</h2>
      <p className="mut" style={{ margin: "12px 0 22px" }}>
        Your changes will be lost.
      </p>
      <div className="row wr">
        <button type="button" className="btn pri" onClick={onStay}>
          Keep editing
        </button>
        <button type="button" className="btn sec2" style={{ color: "#B3261E" }} onClick={onLeave}>
          Leave
        </button>
      </div>
    </Overlay>
  );
}
