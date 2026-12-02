import { createNavigation } from "next-intl/navigation";
import { routing } from "./routing";

/**
 * Locale-aware replacements for next/link and next/navigation. Import these
 * everywhere instead of the Next.js originals: they resolve the localised
 * pathnames declared in routing.ts and keep the active locale on every
 * internal link automatically.
 */
export const { Link, redirect, usePathname, useRouter, getPathname } =
  createNavigation(routing);
