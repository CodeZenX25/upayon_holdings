import "server-only";
import nodemailer from "nodemailer";
import type { InquiryType, LeadSource } from "@/models/lead";

const REQUIRED_ENV = ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "MAIL_TO"] as const;

export class MailNotConfiguredError extends Error {}

export interface EnquiryEmail {
  name?: string;
  email?: string;
  phone?: string;
  inquiryType?: InquiryType;
  message?: string;
  source: LeadSource;
  /** Project / construction the visitor was looking at. */
  pageTitle?: string;
  /** false = the visitor typed into the form but left without submitting. */
  submitted: boolean;
}

const INQUIRY_LABELS: Record<InquiryType, string> = {
  general: "A general enquiry",
  "land-share": "Land-share opportunities",
  "flat-share": "Flat-share opportunities",
  "site-visit": "Scheduling a site visit",
};

const SOURCE_LABELS: Record<LeadSource, string> = {
  contact: "Contact Form",
  home: "Home Page Form",
  popup: "Free Consultation Popup",
  project: "Project Page Form",
};

const LOOKS_LIKE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildEmail(data: EnquiryEmail, time: string) {
  const name = data.name || "Unknown visitor";
  const sourceLabel = SOURCE_LABELS[data.source];
  const rows: [string, string][] = [
    ["Status", data.submitted ? "Submitted" : "NOT SUBMITTED — visitor left the page"],
    ["Form", `Upayon Holdings website · ${sourceLabel}`],
    ...(data.pageTitle ? ([["Project", data.pageTitle]] as [string, string][]) : []),
    ["Name", name],
    ["Email", data.email || "—"],
    ["Phone", data.phone || "—"],
    ["Interested in", data.inquiryType ? INQUIRY_LABELS[data.inquiryType] : "—"],
    [data.submitted ? "Submitted" : "Captured", time],
  ];

  const htmlRows = rows
    .map(([label, value]) => {
      const warn = label === "Status" && !data.submitted;
      return `<tr><td style="padding:8px 12px;border:1px solid #e5e5ef;background:#f7f5fb;font-weight:600;white-space:nowrap;">${escapeHtml(label)}</td><td style="padding:8px 12px;border:1px solid #e5e5ef;${warn ? "color:#b45309;font-weight:bold;" : ""}">${escapeHtml(value)}</td></tr>`;
    })
    .join("");

  const message = data.message || "";
  // Short summary Gmail shows as the preview line in the inbox list.
  const preview = [
    data.submitted ? null : "Not submitted",
    data.phone,
    data.inquiryType ? INQUIRY_LABELS[data.inquiryType] : null,
    message.replace(/\s+/g, " ").slice(0, 120),
  ]
    .filter(Boolean)
    .join(" · ");

  const bannerColor = data.submitted ? "#7B4CA8" : "#b45309";
  const heading = data.submitted
    ? `New enquiry from ${name}`
    : `${name} started an enquiry but did not submit`;
  const footer = data.submitted
    ? data.email
      ? `Click "Reply" to answer ${name} directly.`
      : "No email was given — please contact the visitor by phone."
    : "The visitor typed these details but closed or left the page without pressing submit. They may still be worth a call.";

  const html = `<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preview)}</div>
<div style="font-family:Arial,Helvetica,sans-serif;color:#1c1f3f;font-size:14px;line-height:1.5;max-width:600px;border:1px solid #e5e5ef;border-radius:8px;overflow:hidden;">
  <div style="background:${bannerColor};color:#ffffff;padding:16px 20px;">
    <div style="font-size:12px;letter-spacing:1px;text-transform:uppercase;opacity:0.85;">Upayon Holdings · ${escapeHtml(sourceLabel)}${data.submitted ? "" : " · Not submitted"}</div>
    <div style="font-size:18px;font-weight:bold;margin-top:4px;">${escapeHtml(heading)}</div>
  </div>
  <div style="padding:20px;">
    <table style="border-collapse:collapse;margin-bottom:16px;width:100%;">${htmlRows}</table>
    <h3 style="margin:0 0 8px;">Message</h3>
    <div style="padding:12px;border:1px solid #e5e5ef;border-radius:6px;">${message ? escapeHtml(message).replace(/\r?\n/g, "<br/>") : "<em>(no message typed)</em>"}</div>
    <p style="margin:16px 0 0;font-size:12px;color:#6b6f8a;">Sent from the Upayon Holdings website. ${escapeHtml(footer)}</p>
  </div>
</div>`;

  const text = [
    `Upayon Holdings · ${sourceLabel}${data.submitted ? "" : " · NOT SUBMITTED"}`,
    heading,
    "",
    ...rows.map(([label, value]) => `${label}: ${value}`),
    "",
    "Message:",
    message || "(no message typed)",
    "",
    footer,
  ].join("\n");

  return { html, text, name };
}

/**
 * Emails a website enquiry to MAIL_TO.
 * Throws MailNotConfiguredError when SMTP settings are missing.
 */
export async function sendEnquiryEmail(data: EnquiryEmail): Promise<void> {
  const missing = REQUIRED_ENV.filter((key) => !process.env[key]);
  if (missing.length) {
    console.error(`Enquiry email not sent: missing environment variables ${missing.join(", ")}.`);
    throw new MailNotConfiguredError();
  }

  const port = Number(process.env.SMTP_PORT);
  const smtpUser = process.env.SMTP_USER as string;
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: smtpUser, pass: process.env.SMTP_PASS },
  });

  const time = new Date().toLocaleString("en-GB", {
    timeZone: "Asia/Dhaka",
    dateStyle: "medium",
    timeStyle: "short",
  });
  const { html, text, name } = buildEmail(data, `${time} (Dhaka)`);
  const visitorName = name.replace(/[\r\n"]+/g, " ");
  const tag = `Upayon ${SOURCE_LABELS[data.source]}`;

  await transporter.sendMail({
    // Display name shows the visitor; the address must stay the Gmail account.
    from: { name: `${visitorName} via Upayon Website`, address: smtpUser },
    to: process.env.MAIL_TO,
    // Without a usable visitor email, replies go to the Gmail account itself.
    replyTo:
      data.email && LOOKS_LIKE_EMAIL.test(data.email)
        ? { name: visitorName, address: data.email }
        : undefined,
    subject: data.submitted
      ? `[${tag}] New enquiry from ${visitorName}`
      : `[${tag}] ⚠ NOT SUBMITTED — ${visitorName} started an enquiry`,
    text,
    html,
  });
}
