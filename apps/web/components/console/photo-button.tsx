"use client";

import { useRef } from "react";
import { toast } from "sonner";
import { readImage } from "@/lib/read-image";

/** A button that opens the file picker and hands back the photos, already made smaller. */
export function PhotoButton({
  onPick,
  multiple = false,
  className,
  style,
  children,
}: {
  onPick: (images: string[]) => void;
  multiple?: boolean;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  const input = useRef<HTMLInputElement>(null);

  async function take(files: FileList | File[]) {
    const chosen = [...files].slice(0, multiple ? undefined : 1);
    if (!chosen.length) return;
    try {
      onPick(await Promise.all(chosen.map((f) => readImage(f))));
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "This photo can’t be opened. Try another one.",
      );
    }
  }

  return (
    <>
      <button
        type="button"
        className={className}
        style={style}
        onClick={() => input.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void take(e.dataTransfer.files);
        }}
      >
        {children}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple={multiple}
        hidden
        onChange={(e) => {
          void take(e.target.files ?? []);
          e.target.value = "";
        }}
      />
    </>
  );
}
