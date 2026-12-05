import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { routing, type Locale } from "@/i18n/routing";
import { SplitPanel } from "@/components/layout/split-panel";
import { BrandMark } from "@/components/layout/brand-mark";

/**
 * Sign in and sign up: the form on the left, the work on the right.
 *
 * The split itself lives in `SplitPanel`, which the contact page uses
 * too — the two screens are the same shape and drifting apart would be
 * the only way for them to stop looking like one site.
 */
export default async function AuthLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  /**
   * The locale comes from the ROUTE, not from the request.
   *
   * `currentLocale()` reads the request's headers, which is a runtime
   * read — and a runtime read in a layout opts every page beneath it out
   * of prerendering. Sign-in and registration are dynamic anyway because
   * they check the session, but "forgot password" and "reset password"
   * are static pages, and they were being dragged dynamic by this layout
   * until the locale came from params instead.
   */
  const { locale: raw } = await params;
  if (!hasLocale(routing.locales, raw)) notFound();
  setRequestLocale(raw);

  return (
    <SplitPanel locale={raw as Locale}>
      <BrandMark size={56} className="mb-8" />
      {children}
    </SplitPanel>
  );
}
