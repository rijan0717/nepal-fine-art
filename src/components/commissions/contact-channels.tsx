import type { Locale } from "@/i18n/routing";
import { contactChannels, whatsappLink } from "@/lib/contact/channels";
import { getSiteSettings } from "@/lib/settings/queries";

/**
 * Call and WhatsApp, beside the brief form.
 *
 * Rendered only when the gallery has configured the numbers — see
 * lib/contact/channels.ts. Secondary styling on purpose: the form produces
 * a record with a brief, a size and a budget in it, and a phone call
 * produces a memory. Both are offered; only one is emphasised.
 */
export async function ContactChannels({
  locale,
  message,
}: {
  locale: Locale;
  /** What the WhatsApp chat opens with. Written by the caller, because
   *  "about a commission" and "about this painting" are different openings. */
  message: string;
}) {
  // Read here rather than taken as a prop: every caller would otherwise
  // have to remember to pass the settings, and the one that forgot would
  // silently fall back to the environment and show the old number.
  const channels = contactChannels(await getSiteSettings());
  if (!channels.phoneDial && !channels.whatsapp) return null;

  const ne = locale === "ne";

  return (
    <div className="flex flex-wrap items-center gap-4">
      {channels.whatsapp && (
        <a
          href={whatsappLink(channels.whatsapp, message)}
          // Opens WhatsApp — another application or another tab, so it is
          // marked as leaving rather than letting it look like a page here.
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 border border-line px-5 py-2.5 text-sm text-ink hover:border-ink transition-colors"
        >
          <WhatsAppIcon />
          {ne ? "ह्वाट्सएपमा लेख्नुहोस्" : "Message on WhatsApp"}
        </a>
      )}

      {channels.phoneDial && (
        <a
          href={`tel:${channels.phoneDial}`}
          className="inline-flex items-center gap-2 border border-line px-5 py-2.5 text-sm text-ink hover:border-ink transition-colors"
        >
          <PhoneIcon />
          <span>
            {ne ? "फोन गर्नुहोस्" : "Call"}
            <span lang="en" className="text-ink-faint tabular-nums">
              {" "}
              {channels.phoneDisplay}
            </span>
          </span>
        </a>
      )}
    </div>
  );
}

/* Inline SVG rather than an icon package: two icons do not justify a
   dependency, and inlining keeps them out of the critical path. */

function WhatsAppIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12.04 2c-5.46 0-9.9 4.44-9.9 9.9 0 1.75.46 3.45 1.32 4.95L2 22l5.3-1.39a9.86 9.86 0 0 0 4.74 1.21h.01c5.46 0 9.9-4.44 9.9-9.9 0-2.64-1.03-5.13-2.9-7A9.82 9.82 0 0 0 12.04 2Zm0 18.02h-.01a8.2 8.2 0 0 1-4.18-1.15l-.3-.18-3.1.81.83-3.03-.2-.31a8.17 8.17 0 0 1-1.25-4.36c0-4.54 3.7-8.23 8.23-8.23 2.2 0 4.26.86 5.82 2.41a8.18 8.18 0 0 1 2.41 5.82c0 4.54-3.7 8.22-8.25 8.22Zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.13-.16.24-.64.8-.78.97-.14.16-.29.18-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.01-.38.11-.5.11-.11.25-.29.37-.43.12-.15.16-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.43h-.48c-.16 0-.43.06-.65.31-.22.25-.85.84-.85 2.04 0 1.2.87 2.37.99 2.53.12.16 1.71 2.61 4.14 3.66.58.25 1.03.4 1.38.51.58.19 1.11.16 1.53.1.47-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.15-1.18-.06-.1-.22-.16-.47-.28Z" />
    </svg>
  );
}

function PhoneIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.3 1.8.6 2.7a2 2 0 0 1-.5 2.1L8.1 9.6a16 16 0 0 0 6 6l1.1-1.1a2 2 0 0 1 2.1-.5c.9.3 1.8.5 2.7.6a2 2 0 0 1 1.7 2Z" />
    </svg>
  );
}
