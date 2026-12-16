import { z } from "zod";

const imageInputSchema = z.object({
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  dataBase64: z.string().min(20, "Uploaded car photo is invalid"),
});

export const uploadCarPhotosSchema = z.object({
  imageFiles: z
    .array(imageInputSchema)
    .min(1, "Please select at least one car photo")
    .max(8, "You can upload up to 8 photos at once"),
  makeFirstCover: z.boolean().optional().default(false),
});

export const setPrimaryPhotoSchema = z.object({
  index: z.coerce.number().int().min(0).max(7),
});

export const reorderCarPhotosSchema = z.object({
  fromIndex: z.coerce.number().int().min(0).max(7),
  toIndex: z.coerce.number().int().min(0).max(7),
});

export const photoIndexParamSchema = z.object({
  vehicleId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid vehicle ID"),
  photoIndex: z.coerce.number().int().min(0).max(7),
});
