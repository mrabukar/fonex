import { z } from "zod";
import { imageContentTypeValues } from "./product.schema";

export const photoFolderValues = ["products", "categories", "branches", "news"] as const;

export const photoUploadSchema = z.object({
  folder: z.enum(photoFolderValues),
  contentType: z.enum(imageContentTypeValues),
});

export const categoryPhotoSchema = z.object({ imageUrl: z.string().min(1).max(500) });

export type PhotoFolder = (typeof photoFolderValues)[number];
export type PhotoUpload = { uploadUrl: string; publicUrl: string };
