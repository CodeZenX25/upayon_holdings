import { NextResponse } from "next/server";
import { BodyTooLargeError, readJsonBody } from "@/lib/http";
import { MailNotConfiguredError, sendEnquiryEmail } from "@/lib/mailer";
import { contactMessageSchema } from "@/lib/validations/contact";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await readJsonBody(request, 16_384);
  } catch (error) {
    if (error instanceof BodyTooLargeError) {
      return NextResponse.json({ error: "The submitted form is too large." }, { status: 413 });
    }
    return NextResponse.json({ error: "The submitted form data could not be read." }, { status: 400 });
  }

  if (typeof payload !== "object" || payload === null) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  // Honeypot: real visitors never see or fill the hidden "website" field.
  const honeypot = (payload as Record<string, unknown>).website;
  if (typeof honeypot === "string" && honeypot.trim() !== "") {
    return NextResponse.json({ success: true });
  }

  const parsed = contactMessageSchema.safeParse(payload);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return NextResponse.json(
      { error: firstIssue?.message ?? "Please check your details and try again." },
      { status: 400 },
    );
  }

  try {
    await sendEnquiryEmail({ ...parsed.data, submitted: true });
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof MailNotConfiguredError) {
      return NextResponse.json(
        { error: "Email service is not configured. Please call or email our team." },
        { status: 500 },
      );
    }
    console.error("Contact email failed to send:", error instanceof Error ? error.message : error);
    return NextResponse.json(
      { error: "We couldn't send your message right now. Please try again later." },
      { status: 500 },
    );
  }
}
