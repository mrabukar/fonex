"use client";

import { useRef } from "react";

/** A button that opens the file picker. Photos can be dropped on it too. */
export function FileButton({
  onFiles,
  multiple = false,
  children,
  ...button
}: Omit<React.ComponentProps<"button">, "type" | "onClick" | "onDragOver" | "onDrop"> & {
  onFiles: (files: File[]) => void;
  multiple?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);

  function take(list: FileList | null) {
    const files = [...(list ?? [])].slice(0, multiple ? undefined : 1);
    if (files.length) onFiles(files);
  }

  return (
    <>
      <button
        {...button}
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (!button.disabled) take(e.dataTransfer.files);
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
          take(e.target.files);
          e.target.value = "";
        }}
      />
    </>
  );
}
