import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ExternalLink, Mail, MapPin, MessageCircle, Navigation, Phone } from "lucide-react";
import { ContactForm } from "@/components/contact-form";
import { siteConfig } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Contact Us — Visit Our Mirpur DOHS Office",
  description:
    "Call +880 1812-852427 or visit Upayon Holdings at House-342, Road-5, Avenue 3, Mirpur DOHS, Dhaka 1216 to discuss land share, flat share and apartments for sale.",
  alternates: { canonical: "/contact" },
};

const officeAddress = ["House-342, Road-5, Avenue 3,", "Mirpur DOHS, Dhaka 1216, Bangladesh"];
const openInMapsHref = `https://www.google.com/maps/search/?api=1&query=${siteConfig.geo.lat},${siteConfig.geo.lng}`;

function InfoBlock({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="flex gap-4 border-b border-navy-900/10 pb-7 last:border-0 last:pb-0">
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-purple/10 text-brand-purple">
        {icon}
      </span>
      <div className="min-w-0">
        <h3 className="text-[19px] font-bold tracking-[-0.01em] text-navy-900">{title}</h3>
        <div className="mt-1.5 text-[15.5px] leading-relaxed text-slate-600">{children}</div>
      </div>
    </div>
  );
}

export default function ContactPage() {
  return (
    <>
      <section className="bg-white py-16 md:py-24">
        <div className="page-container">
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow">We&apos;re here to help</p>
            <h1 className="mt-4 text-[clamp(40px,6vw,68px)] font-extrabold leading-[1.05] tracking-[-0.02em] text-navy-900">
              Get In Touch
            </h1>
            <p className="mt-4 text-[16px] leading-relaxed text-slate-600">
              Ask about land share, flat share or a site visit. Leave your details
              and our team will get back to you.
            </p>
          </div>

          <div className="mt-14 grid items-start gap-14 lg:grid-cols-[1.15fr_0.85fr] lg:gap-20">
            <div id="enquiry-form">
              <ContactForm />
            </div>

            <div className="space-y-7 lg:pt-2">
              <InfoBlock icon={<Mail className="size-5" aria-hidden="true" />} title="Support email">
                <a
                  href={`mailto:${siteConfig.email}`}
                  className="break-all transition-colors hover:text-brand-purple"
                >
                  {siteConfig.email}
                </a>
              </InfoBlock>

              <InfoBlock icon={<Phone className="size-5" aria-hidden="true" />} title="Phone number">
                <a href={siteConfig.phoneHref} className="transition-colors hover:text-brand-purple">
                  {siteConfig.phone}
                </a>
                <a
                  href={siteConfig.whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 flex w-fit items-center gap-1.5 text-[14px] font-semibold text-brand-purple hover:text-navy-900"
                >
                  <MessageCircle className="size-4" aria-hidden="true" />
                  Chat on WhatsApp
                </a>
              </InfoBlock>

              <InfoBlock icon={<MapPin className="size-5" aria-hidden="true" />} title="Location">
                <address className="not-italic">
                  {officeAddress.map((line) => (
                    <span key={line} className="block">
                      {line}
                    </span>
                  ))}
                </address>
                <a
                  href={siteConfig.mapDirectionsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 flex w-fit items-center gap-1.5 text-[14px] font-semibold text-brand-purple hover:text-navy-900"
                >
                  <Navigation className="size-4" aria-hidden="true" />
                  Get directions
                </a>
              </InfoBlock>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-paper py-16 md:py-20" aria-labelledby="find-us-heading">
        <div className="page-container">
          <h2
            id="find-us-heading"
            className="text-center text-[clamp(32px,4.5vw,52px)] font-extrabold uppercase tracking-[-0.01em] text-navy-900"
          >
            Find Us
          </h2>

          <div className="relative mt-10 h-[420px] overflow-hidden rounded-3xl shadow-[0_24px_60px_-30px_rgba(17,20,58,0.35)] ring-1 ring-navy-900/10 md:h-[520px]">
            <iframe
              title="Upayon Holdings office location on Google Maps"
              src={siteConfig.mapEmbedSrc}
              className="size-full border-0"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />

            <div className="absolute left-4 top-4 max-w-[calc(100%-2rem)] rounded-2xl bg-white p-5 shadow-xl ring-1 ring-navy-900/5 sm:max-w-xs">
              <p className="text-[16px] font-bold text-navy-900">Upayon Holdings Ltd.</p>
              <p className="mt-1 text-[13.5px] leading-snug text-slate-600">
                {officeAddress.join(" ")}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <a
                  href={openInMapsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-brand-purple px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-navy-900"
                >
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                  Open in Maps
                </a>
                <a
                  href={siteConfig.mapDirectionsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-brand-purple/30 px-4 py-2 text-[13px] font-semibold text-brand-purple transition-colors hover:bg-brand-purple/10"
                >
                  <Navigation className="size-3.5" aria-hidden="true" />
                  Directions
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
