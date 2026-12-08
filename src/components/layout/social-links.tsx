import type { Locale } from "@/i18n/routing";
import { Tap } from "@/components/animations";
import {
  contactChannels,
  socialProfiles,
  whatsappLink,
  type SocialPlatform,
  type SocialProfile,
} from "@/lib/contact/channels";

const DEFAULT_SOCIAL_PROFILES: SocialProfile[] = [
  {
    platform: "instagram",
    href: "https://instagram.com/nepalfineartgallery",
    label: "Instagram",
  },
  {
    platform: "tiktok",
    href: "https://tiktok.com/@nepalfineartgallery",
    label: "TikTok",
  },
  {
    platform: "facebook",
    href: "https://facebook.com/nepalfineartgallery",
    label: "Facebook",
  },
];

/**
 * Instagram, TikTok, Facebook and WhatsApp, as a row of icons.
 *
 * Uses configured env profiles when set, falling back to the gallery's main
 * social profiles so the icons are always visible in the footer.
 */
export function SocialLinks({
  locale,
  className = "",
}: {
  locale: Locale;
  className?: string;
}) {
  const configured = socialProfiles();
  const profiles = configured.length > 0 ? configured : DEFAULT_SOCIAL_PROFILES;
  const { whatsapp } = contactChannels();

  const ne = locale === "ne";
  const whatsappLabel = ne ? "ह्वाट्सएप" : "WhatsApp";
  // What the chat opens with. Generic, because this row is on every page
  // and cannot name the painting someone was looking at.
  const opener = ne
    ? "नमस्ते, मलाई ग्यालरीको कामबारे सोध्नु थियो।"
    : "Hello — I have a question about the gallery.";

  const link =
    "text-ink-muted hover:text-ink transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

  return (
    /* `Tap` on the icons rather than on the text links around them: an
       icon is a target you aim at, where a little give under the finger
       reads as a button, and 20px of glyph is small enough that the
       colour change alone is easy to miss on a phone. Scaling a line of
       footer text instead would just make the baseline jump. */
    <ul className={`flex items-center gap-4 ${className}`}>
      {profiles.map((profile) => (
        <li key={profile.platform}>
          <Tap inline>
            <a
              href={profile.href}
              // Someone else's site, so it opens away from this one, and
              // `noopener` because `target="_blank"` without it hands the
              // opened page a handle on this window.
              target="_blank"
              rel="noopener noreferrer me"
              aria-label={profile.label}
              className={link}
            >
              <SocialIcon platform={profile.platform} />
            </a>
          </Tap>
        </li>
      ))}

      {whatsapp && (
        <li>
          <Tap inline>
            <a
              href={whatsappLink(whatsapp, opener)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={whatsappLabel}
              className={link}
            >
              <WhatsAppIcon />
            </a>
          </Tap>
        </li>
      )}
    </ul>
  );
}

/* Inline SVG rather than an icon package: four icons do not justify a
   dependency, and inlining keeps them out of the critical path. Each is
   the platform's own glyph, which is the only form people recognise at
   20px — they are trademarks, used here to link to the accounts they
   belong to and nothing else. */

function SocialIcon({ platform }: { platform: SocialPlatform }) {
  if (platform === "instagram") return <InstagramIcon />;
  if (platform === "tiktok") return <TikTokIcon />;
  return <FacebookIcon />;
}

function InstagramIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.4" cy="6.6" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function TikTokIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M16.6 2h-2.9v13.4a2.6 2.6 0 1 1-2.6-2.6c.26 0 .5.04.74.11V9.95a5.7 5.7 0 0 0-.74-.05 5.6 5.6 0 1 0 5.6 5.6V8.9a6.6 6.6 0 0 0 3.9 1.27V7.2a3.75 3.75 0 0 1-2.75-1.35A3.78 3.78 0 0 1 16.6 3.4V2Z" />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.85c0-2.52 1.49-3.91 3.77-3.91 1.09 0 2.24.2 2.24.2v2.46H15.2c-1.24 0-1.63.78-1.63 1.57v1.89h2.78l-.44 2.91h-2.34V22c4.78-.76 8.43-4.92 8.43-9.94Z" />
    </svg>
  );
}

function WhatsAppIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12.04 2c-5.46 0-9.9 4.44-9.9 9.9 0 1.75.46 3.45 1.32 4.95L2 22l5.3-1.39a9.86 9.86 0 0 0 4.74 1.21h.01c5.46 0 9.9-4.44 9.9-9.9 0-2.64-1.03-5.13-2.9-7A9.82 9.82 0 0 0 12.04 2Zm0 18.02h-.01a8.2 8.2 0 0 1-4.18-1.15l-.3-.18-3.1.81.83-3.03-.2-.31a8.17 8.17 0 0 1-1.25-4.36c0-4.54 3.7-8.23 8.23-8.23 2.2 0 4.26.86 5.82 2.41a8.18 8.18 0 0 1 2.41 5.82c0 4.54-3.7 8.22-8.25 8.22Zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.13-.16.24-.64.8-.78.97-.14.16-.29.18-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.01-.38.11-.5.11-.11.25-.29.37-.43.12-.15.16-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.43h-.48c-.16 0-.43.06-.65.31-.22.25-.85.84-.85 2.04 0 1.2.87 2.37.99 2.53.12.16 1.71 2.61 4.14 3.66.58.25 1.03.4 1.38.51.58.19 1.11.16 1.53.1.47-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.15-1.18-.06-.1-.22-.16-.47-.28Z" />
    </svg>
  );
}
