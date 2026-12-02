import { getRequestConfig } from "next-intl/server";
import { hasLocale } from "next-intl";
import { routing } from "./routing";

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested)
    ? requested
    : routing.defaultLocale;

  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
    // NPR is the settlement currency; display in other currencies is handled
    // separately by the FX layer (proposal section 5.2).
    formats: {
      number: {
        price: { style: "currency", currency: "NPR", maximumFractionDigits: 0 },
      },
    },
  };
});
