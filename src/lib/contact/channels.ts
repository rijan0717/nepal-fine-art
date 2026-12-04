/**
 * Ways to reach the gallery that are not a form.
 *
 * Pure, and not `server-only`: the buttons render in a client component as
 * well as on the server, and a phone number the gallery publishes is not a
 * secret. Both values are `NEXT_PUBLIC_` for the same reason.
 *
 * WHY THIS MATTERS HERE. A commission is a conversation, and in Nepal that
 * conversation happens on WhatsApp or Viber far more often than by email.
 * A brief form is the right way to collect a considered request; it is the
 * wrong way to ask "do you paint on wood?". Offering both is the whole
 * point, and the form stays first because it is the one that produces a
 * record the gallery can work from.
 *
 * Unset, nothing is rendered. A "Call us" button that opens a blank dialler
 * is worse than no button.
 */

/** Digits only, no plus, as wa.me requires. "+977 98…" → "97798…". */
function digits(raw: string | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.replace(/[^\d]/g, "");
  // A Nepali mobile with the country code is 13 digits; be permissive
  // enough for a landline or a foreign number, strict enough to reject a
  // placeholder someone left in an env file.
  return cleaned.length >= 7 && cleaned.length <= 15 ? cleaned : null;
}

export type ContactChannels = {
  /** For a `tel:` link. Kept as typed, so it reads as the gallery writes it. */
  phoneDisplay: string | null;
  phoneDial: string | null;
  whatsapp: string | null;
};

export function contactChannels(): ContactChannels {
  const phone = process.env.NEXT_PUBLIC_GALLERY_PHONE?.trim() || null;
  const whatsapp = digits(process.env.NEXT_PUBLIC_WHATSAPP_NUMBER);

  return {
    phoneDisplay: phone,
    phoneDial: digits(phone ?? undefined),
    whatsapp,
  };
}

/**
 * A wa.me link with the message already written.
 *
 * The prefilled text is the difference between a button people press and a
 * button that opens an empty chat they then abandon. It names the page they
 * came from, so the gallery is not starting from "hi".
 */
export function whatsappLink(number: string, message: string): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
