import type { PhotoFolder, PhotoUpload } from "@fonex/shared";
import { apiClient } from "./api-client";

/** Sends a photo to storage and gives its address. Nothing uses it until that address is saved. */
export async function uploadPhoto(photo: Blob, folder: PhotoFolder): Promise<string> {
  const { uploadUrl, publicUrl } = await apiClient.post<PhotoUpload>("/api/admin/photos", {
    folder,
    contentType: photo.type,
  });
  const res = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": photo.type },
    body: photo,
  });
  if (!res.ok) throw new Error("The storage refused the photo");
  return publicUrl;
}
