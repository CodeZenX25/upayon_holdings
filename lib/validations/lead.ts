import { z } from "zod";

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid project ID.");

export const leadSchema = z.object({
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().min(7).max(30),
  email: z.string().trim().email().optional(),
  project: objectIdSchema.optional(),
  inquiryType: z.enum(["land-share", "flat-share", "general", "site-visit"]),
  message: z.string().trim().min(1).max(5000),
  status: z.enum(["new", "contacted", "closed"]).default("new"),
  notes: z.string().trim().max(5000).default(""),
});

export type LeadInput = z.infer<typeof leadSchema>;

/** Shape accepted from the public contact/enquiry forms. Unknown keys are stripped. */
export const publicLeadSchema = leadSchema.omit({ status: true, notes: true }).extend({
  source: z.enum(["contact", "home", "popup", "project"]).optional(),
  /** Links this submission to an earlier not-submitted draft of the same form. */
  draftId: z.string().uuid().optional(),
});

export type PublicLeadInput = z.infer<typeof publicLeadSchema>;

/**
 * A form the visitor started but left without submitting. Everything is
 * optional because they may not have finished typing; the email is not
 * format-checked for the same reason.
 */
export const leadDraftSchema = z.object({
  draftId: z.string().uuid(),
  source: z.enum(["contact", "home", "popup", "project"]),
  project: objectIdSchema.optional(),
  /** Project / construction the visitor was looking at, shown in the email. */
  pageTitle: z.string().trim().max(200).optional(),
  name: z.string().trim().max(120).optional(),
  phone: z.string().trim().max(30).optional(),
  email: z.string().trim().max(150).optional(),
  inquiryType: z.enum(["land-share", "flat-share", "general", "site-visit"]).optional(),
  message: z.string().trim().max(5000).optional(),
});

export type LeadDraftInput = z.infer<typeof leadDraftSchema>;
