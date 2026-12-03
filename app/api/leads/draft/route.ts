import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { readJsonBody } from "@/lib/http";
import { sendEnquiryEmail } from "@/lib/mailer";
import { leadDraftSchema } from "@/lib/validations";
import { LeadModel } from "@/models";

export const runtime = "nodejs";

const DUPLICATE_KEY = 11000;

/**
 * Saves what a visitor typed into a website form when they leave the page
 * without submitting. Sent by navigator.sendBeacon, so the response is never
 * read; it always answers 204 unless the request itself is broken.
 */
export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await readJsonBody(request, 16_384);
  } catch {
    return new NextResponse(null, { status: 400 });
  }

  if (typeof payload !== "object" || payload === null) {
    return new NextResponse(null, { status: 400 });
  }

  // Honeypot: real visitors never fill the hidden "website" field.
  const honeypot = (payload as Record<string, unknown>).website;
  if (typeof honeypot === "string" && honeypot.trim() !== "") {
    return new NextResponse(null, { status: 204 });
  }

  const parsed = leadDraftSchema.safeParse(payload);
  if (!parsed.success) {
    return new NextResponse(null, { status: 400 });
  }

  const { draftId, project, ...fields } = parsed.data;
  // Without a phone number or email there is no way to follow up.
  if (!fields.phone && !fields.email) {
    return new NextResponse(null, { status: 204 });
  }

  try {
    await connectToDatabase();

    try {
      // Only touch drafts: once the form is submitted, the filter no longer
      // matches and the upsert hits the unique draftId, which is ignored below.
      await LeadModel.findOneAndUpdate(
        { draftId, submitted: false },
        {
          $set: {
            name: fields.name ?? "",
            phone: fields.phone ?? "",
            email: fields.email || undefined,
            message: fields.message ?? "",
            inquiryType: fields.inquiryType ?? "general",
            source: fields.source,
            ...(project ? { project } : {}),
          },
          $setOnInsert: { submitted: false, status: "new", notes: "" },
        },
        { upsert: true },
      );
    } catch (error) {
      if ((error as { code?: number }).code === DUPLICATE_KEY) {
        return new NextResponse(null, { status: 204 });
      }
      throw error;
    }

    // Email the team once per draft, even if the visitor leaves several times.
    const claimed = await LeadModel.findOneAndUpdate(
      { draftId, submitted: false, draftNotifiedAt: { $exists: false } },
      { $set: { draftNotifiedAt: new Date() } },
    ).lean();

    if (claimed) {
      try {
        await sendEnquiryEmail({ ...fields, submitted: false });
      } catch (error) {
        console.error(
          "Not-submitted enquiry email failed:",
          error instanceof Error ? error.message : error,
        );
      }
    }

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error("Unable to save enquiry draft:", error);
    return new NextResponse(null, { status: 503 });
  }
}
