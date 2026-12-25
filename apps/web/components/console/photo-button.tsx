"use client";

import { toast } from "sonner";
import { readImage } from "@/lib/read-image";
import { FileButton } from "./file-button";

/** For the screens on sample data: hands back the photos as text the browser can keep. */
export function PhotoButton({
  onPick,
  ...button
}: Omit<React.ComponentProps<typeof FileButton>, "onFiles"> & {
  onPick: (images: string[]) => void;
}) {
  async function take(files: File[]) {
    try {
      onPick(await Promise.all(files.map((f) => readImage(f))));
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "This photo can’t be opened. Try another one.",
      );
    }
  }
  return <FileButton {...button} onFiles={(files) => void take(files)} />;
}
