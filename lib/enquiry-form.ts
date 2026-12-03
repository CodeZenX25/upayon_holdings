"use client";

import { useCallback, useEffect, useRef } from "react";

export type EnquirySource = "contact" | "home";

interface SubmissionResponse {
  message?: string;
  error?: string;
}

interface PostResult {
  ok: boolean;
  result: SubmissionResponse;
}

function newDraftId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : "";
}

function readFields(form: HTMLFormElement) {
  const data = new FormData(form);
  const text = (key: string) => {
    const value = data.get(key);
    return typeof value === "string" ? value.trim() : "";
  };
  return {
    name: text("name"),
    phone: text("phone"),
    email: text("email"),
    inquiryType: text("inquiryType") || "general",
    message: text("message"),
    website: text("website"),
  };
}

async function postJson(url: string, body: unknown): Promise<PostResult> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = (await response.json().catch(() => ({}))) as SubmissionResponse;
  return { ok: response.ok, result };
}

/**
 * Shared behaviour for the website enquiry forms:
 * - on submit, saves the lead for the admin panel and emails the team;
 * - if the visitor types a phone number or email and then leaves without
 *   submitting, sends what they typed as a "not submitted" lead.
 */
export function useEnquiryForm(source: EnquirySource) {
  const formRef = useRef<HTMLFormElement>(null);
  const draftIdRef = useRef("");
  const dirtyRef = useRef(false);
  const busyRef = useRef(false);

  useEffect(() => {
    draftIdRef.current = newDraftId();
    // Keep the element: React clears formRef before this effect's cleanup runs.
    const form = formRef.current;
    if (!form) return;

    const sendDraft = () => {
      if (!dirtyRef.current || busyRef.current || !draftIdRef.current) return;
      const fields = readFields(form);
      if (fields.website || (!fields.phone && !fields.email)) return;
      dirtyRef.current = false;
      navigator.sendBeacon(
        "/api/leads/draft",
        new Blob([JSON.stringify({ ...fields, source, draftId: draftIdRef.current })], {
          type: "application/json",
        }),
      );
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") sendDraft();
    };

    window.addEventListener("pagehide", sendDraft);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("pagehide", sendDraft);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      // Leaving through an in-site link unmounts the form without a pagehide.
      sendDraft();
    };
  }, [source]);

  const onInput = useCallback(() => {
    dirtyRef.current = true;
  }, []);

  /** Submits the form. Resolves on success, throws an Error with a user-facing message on failure. */
  const submit = useCallback(
    async (form: HTMLFormElement) => {
      const { website, email, ...fields } = readFields(form);
      const payload = {
        ...fields,
        email: email || undefined,
        source,
        draftId: draftIdRef.current || undefined,
      };
      const isBot = website !== "";

      busyRef.current = true;
      try {
        // Bots that fill the hidden honeypot are only sent to the email
        // endpoint, which silently ignores them.
        const [leadResult, emailResult] = await Promise.allSettled([
          isBot ? Promise.resolve<PostResult>({ ok: false, result: {} }) : postJson("/api/leads", payload),
          postJson("/api/contact", { ...payload, website }),
        ]);
        const lead = leadResult.status === "fulfilled" ? leadResult.value : null;
        const mail = emailResult.status === "fulfilled" ? emailResult.value : null;

        if (!lead?.ok && !mail?.ok) {
          throw new Error(
            mail?.result.error ??
              lead?.result.message ??
              "We couldn't send your message. Please try again.",
          );
        }

        // Start a fresh draft for anything typed after this submission.
        dirtyRef.current = false;
        draftIdRef.current = newDraftId();
      } finally {
        busyRef.current = false;
      }
    },
    [source],
  );

  return { formRef, onInput, submit };
}
