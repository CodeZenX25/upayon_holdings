import { z } from "zod";

/** Request for a signed, browser-to-Cloudinary video upload. */
export const videoUploadSignSchema = z.object({
  folder: z.enum(["projects", "constructions", "gallery", "blog", "testimonials", "team", "banners"]),
});

export type VideoUploadSignInput = z.infer<typeof videoUploadSignSchema>;
