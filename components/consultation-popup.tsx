"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, LoaderCircle, X } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { useEnquiryForm } from "@/lib/enquiry-form";
import { cn } from "@/lib/utils";

/** Shown once per browser session, shortly after the visitor lands. */
const SEEN_KEY = "upayon-consultation-popup-seen";
const OPEN_DELAY_MS = 1500;
const CLOSE_AFTER_SUCCESS_MS = 2500;

const fieldClass =
  "mt-2 w-full rounded-xl border border-navy-900/15 bg-white px-4 py-3 text-[16px] text-navy-900 placeholder:text-slate-400 outline-none transition focus:border-brand-purple focus:ring-4 focus:ring-brand-purple/15";
const labelClass = "block text-[14px] font-semibold text-navy-900";

/**
 * "Free consultation" popup: name + phone. Submissions are saved as leads
 * (source "popup") and appear in Admin → Leads. Closes on the × button,
 * a click outside the card, or Escape.
 */
export function ConsultationPopup() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(SEEN_KEY)) return;
    } catch {
      // Storage blocked (private mode etc.) — still show the popup.
    }
    const timer = window.setTimeout(() => {
      setOpen(true);
      try {
        sessionStorage.setItem(SEEN_KEY, "1");
      } catch {
        // ignore
      }
    }, OPEN_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    const previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.documentElement.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, close]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="consultation-popup"
          // data-lenis-prevent stops the smooth-scroll library scrolling the page behind.
          data-lenis-prevent
          className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-navy-900/60 p-4 backdrop-blur-[2px] sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          // Click on the empty space around the card closes the popup.
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) close();
          }}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="consultation-popup-title"
            className="relative my-auto w-full max-w-[600px] rounded-[24px] bg-white px-5 pb-7 pt-10 shadow-[0_40px_80px_-30px_rgba(17,20,58,0.55)] sm:px-10 sm:pb-9 sm:pt-12"
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.97 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          >
            <button
              type="button"
              onClick={close}
              aria-label="Close"
              className="absolute right-3 top-3 grid size-10 place-items-center rounded-full text-navy-900 transition hover:bg-brand-purple/10 hover:text-brand-purple focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-purple/25 sm:right-4 sm:top-4"
            >
              <X className="size-5" strokeWidth={2.25} aria-hidden="true" />
            </button>

            <div className="flex justify-center">
              <BrandLogo size="lg" />
            </div>

            <h2
              id="consultation-popup-title"
              className="mx-auto mt-6 max-w-[460px] text-center text-[20px] font-extrabold uppercase leading-snug tracking-tight text-slate-500 sm:text-[24px]"
            >
              Get your free consultation — just fill in the details below!
            </h2>

            <hr className="my-6 border-navy-900/10" />

            <ConsultationForm onDone={close} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

type Status = "idle" | "sending" | "success" | "error";

/**
 * Mounted only while the popup is open, so the shared enquiry hook can also
 * save a "not submitted" lead if the visitor types a number and closes it.
 */
function ConsultationForm({ onDone }: { onDone: () => void }) {
  const [status, setStatus] = useState<Status>("idle");
  const [feedback, setFeedback] = useState("");
  const { formRef, onInput, submit } = useEnquiryForm("popup");
  const closeTimer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setStatus("sending");
    setFeedback("");
    try {
      await submit(form);
      setStatus("success");
      setFeedback("Thank you! Our team will call you shortly.");
      form.reset();
      closeTimer.current = window.setTimeout(onDone, CLOSE_AFTER_SUCCESS_MS);
    } catch (error) {
      setStatus("error");
      setFeedback(error instanceof Error ? error.message : "Something went wrong.");
    }
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} onInput={onInput}>
      {/* Honeypot: hidden from people, often filled in by spam bots. */}
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}
      />
      <input type="hidden" name="inquiryType" value="general" />
      <input type="hidden" name="message" value="Requested a free consultation (website popup)." />

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className={labelClass}>Name</span>
          <input
            name="name"
            required
            maxLength={120}
            autoComplete="name"
            placeholder="Enter your name"
            className={fieldClass}
          />
        </label>
        <label className="block">
          <span className={labelClass}>Phone Number</span>
          <input
            name="phone"
            type="tel"
            required
            minLength={7}
            maxLength={30}
            autoComplete="tel"
            placeholder="+880 1XXX-XXXXXX"
            className={fieldClass}
          />
        </label>
      </div>

      <div className="mt-5 flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p
          role="status"
          aria-live="polite"
          className={cn(
            "flex items-center gap-2 text-[14px] font-medium",
            status === "success" && "text-brand-purple",
            status === "error" && "text-red-600",
          )}
        >
          {status === "success" && <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />}
          {feedback}
        </p>
        <button
          type="submit"
          disabled={status === "sending"}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-brand-purple px-8 py-3 text-[15px] font-bold text-white transition-colors duration-300 hover:bg-navy-900 disabled:opacity-60"
        >
          {status === "sending" && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
          {status === "sending" ? "Sending…" : "Submit"}
        </button>
      </div>
    </form>
  );
}
