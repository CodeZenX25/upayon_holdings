import { z } from "zod";

/** Contact-form message that is emailed to the company inbox. */
export const contactMessageSchema = z.object({
  name: z.string().trim().min(1, "Please enter your name.").max(100, "Name is too long."),
  email: z
    .string()
    .trim()
    .max(150, "Email is too long.")
    .email("Please enter a valid email address.")
    .optional()
    .or(z.literal("").transform(() => undefined)),
  phone: z.string().trim().max(30, "Phone number is too long.").optional(),
  inquiryType: z.enum(["land-share", "flat-share", "general", "site-visit"]).optional(),
  source: z.enum(["contact", "home", "popup", "project"]).default("contact"),
  /** Project / construction the visitor was looking at, shown in the email. */
  pageTitle: z.string().trim().max(200).optional(),
  message: z
    .string()
    .trim()
    .min(1, "Please enter a message.")
    .max(5000, "Message is too long."),
});

export type ContactMessageInput = z.infer<typeof contactMessageSchema>;
