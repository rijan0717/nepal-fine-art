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

/**
 * The environment is now the FALLBACK, not the source.
 *
 * Both numbers moved into `/admin/site` for the reason the address and the
 * viewing hours did: they are facts about the business, and a business
 * should not need a deploy to change the number people ring. The env vars
 * stay as the floor so an environment with nothing in the database — a
 * fresh install, a restored backup — behaves exactly as it did before.
 *
 * `||` throughout and never `??`: a setting cleared in the admin is stored
 * as absent, and one that was never written is also absent. Nothing here
 * should be able to tell the difference.
 */
export function contactChannels(
  settings?: Record<string, string>,
): ContactChannels {
  const phone =
    settings?.contactPhone?.trim() ||
    process.env.NEXT_PUBLIC_GALLERY_PHONE?.trim() ||
    null;
  const whatsapp = digits(
    settings?.contactWhatsapp?.trim() ||
      process.env.NEXT_PUBLIC_WHATSAPP_NUMBER,
  );

  return {
    phoneDisplay: phone,
    phoneDial: digits(phone ?? undefined),
    whatsapp,
  };
}

/**
 * The gallery's profiles on other people's platforms.
 *
 * Same rule as the phone number above: unset is unrendered. A footer icon
 * linking to an Instagram account that does not exist costs more trust
 * than the icon was ever going to earn.
 *
 * A handle is accepted as well as a full URL, because that is how these
 * get written down — "@nepalfineart" is what the gallery will paste. The
 * leading `@` is dropped and the platform's own prefix added; anything
 * already starting `http` is passed through untouched.
 */
export type SocialPlatform = "instagram" | "tiktok" | "facebook";

export type SocialProfile = {
  platform: SocialPlatform;
  /** Always absolute, always https. */
  href: string;
  /** For the accessible name: "Instagram", not "Open Instagram in a new tab". */
  label: string;
};

const SOCIAL_BASES: Record<SocialPlatform, { base: string; label: string }> = {
  instagram: { base: "https://instagram.com/", label: "Instagram" },
  // TikTok profile URLs keep the @ in the path, unlike the other two.
  tiktok: { base: "https://tiktok.com/@", label: "TikTok" },
  facebook: { base: "https://facebook.com/", label: "Facebook" },
};

function profile(
  platform: SocialPlatform,
  raw: string | undefined,
): SocialProfile | null {
  const value = raw?.trim();
  if (!value) return null;

  const { base, label } = SOCIAL_BASES[platform];
  // Only https is linked. An http:// value in an env file is a typo worth
  // surfacing as "no icon" rather than silently downgrading a visitor.
  if (/^https:\/\//i.test(value)) return { platform, href: value, label };
  if (/^https?:\/\//i.test(value)) return null;

  const handle = value.replace(/^@+/, "").replace(/^\/+/, "");
  if (!handle) return null;

  return { platform, href: base + handle, label };
}

export function socialProfiles(): SocialProfile[] {
  return [
    profile("instagram", process.env.NEXT_PUBLIC_INSTAGRAM),
    profile("tiktok", process.env.NEXT_PUBLIC_TIKTOK),
    profile("facebook", process.env.NEXT_PUBLIC_FACEBOOK),
  ].filter((entry): entry is SocialProfile => entry !== null);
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
