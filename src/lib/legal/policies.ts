import type { Locale } from "@/i18n/routing";

/**
 * Legal and policy pages.
 *
 * Content lives in the repository rather than in the CMS on purpose. The CMS
 * is monolingual English and anyone with EDITOR can publish through it, which
 * is the wrong shape for text that gets quoted back at the gallery in a
 * dispute. Here a change to a policy is a reviewable diff with a date on it,
 * and `updated` is what the buyer is actually told.
 *
 * ON LANGUAGE. Titles and summaries are given in both languages; the body of
 * each policy is English only. That is deliberate rather than unfinished.
 * The rest of the site falls back to English when Nepali is missing and says
 * nothing about it, which is right for a caption and wrong for a refund term
 * — a mistranslated policy is worse than an untranslated one, and the Nepali
 * copy elsewhere on this site has not yet been through the review gate
 * (proposal section 6.4). The Nepali pages therefore carry a visible note
 * saying the terms are published in English. Supply `bodyNe` for a section
 * and the page renders it with no further change.
 *
 * ON `draft`. Every policy here was drafted during the build and has NOT been
 * checked by a lawyer qualified in Nepal. While `draft` is true the page says
 * so, plainly. Clear the flag per policy once it has been reviewed — do not
 * clear it to tidy the page up.
 */

export type PolicySection = {
  headingEn: string;
  headingNe?: string;
  /** Paragraphs. Plain text, so nothing here can inject markup. */
  bodyEn: string[];
  bodyNe?: string[];
};

export type Policy = {
  /**
   * One slug in both locales. A policy URL is pasted into emails, invoices
   * and courier paperwork, and a buyer who switches language should not find
   * that the link they were sent has a different spelling.
   */
  slug: string;
  titleEn: string;
  titleNe: string;
  summaryEn: string;
  summaryNe: string;
  /** ISO date, shown to the visitor as "last updated". */
  updated: string;
  draft: boolean;
  sections: PolicySection[];
};

const UPDATED = "2026-12-04";

export const POLICIES: Policy[] = [
  {
    slug: "terms",
    titleEn: "Terms of sale",
    titleNe: "बिक्रीका सर्तहरू",
    summaryEn:
      "What you agree to when you order a work from this gallery, and what the gallery undertakes in return.",
    summaryNe:
      "यस ग्यालरीबाट कलाकृति अर्डर गर्दा तपाईं के कुरामा सहमत हुनुहुन्छ र ग्यालरीले के जिम्मेवारी लिन्छ भन्ने विवरण।",
    updated: UPDATED,
    draft: true,
    sections: [
      {
        headingEn: "Who you are buying from",
        bodyEn: [
          "This website is operated by Nepal Fine Art Gallery, Kathmandu, Nepal. These terms apply to every order placed through it. Nepali law governs the sale, and the courts of Kathmandu have jurisdiction over any dispute arising from it.",
        ],
      },
      {
        headingEn: "Originals are sold once",
        bodyEn: [
          "A work listed as an original is a single hand-painted piece. It is removed from sale the moment an order for it is confirmed, and it cannot be ordered twice. If two people reach checkout at the same moment, the first to complete the reservation gets the work and the second is told immediately rather than after paying.",
          "A work listed as a print says so on its page and gives the edition size. Prints are not unique and may be reprinted within the stated edition.",
        ],
      },
      {
        headingEn: "Prices and payment",
        bodyEn: [
          "Prices are shown in Nepali rupees and include any applicable tax unless the page says otherwise. Delivery is charged separately and shown in full before you confirm the order.",
          "The price you pay is the price calculated by the gallery's own system at the moment the order is placed, not the figure held in your browser. Where a work carries no price it is sold on enquiry, and nothing is charged until a quotation has been agreed in writing.",
          "No card details are stored on this website. Where a payment provider is used, the payment is completed on that provider's own pages.",
        ],
      },
      {
        headingEn: "When the contract is made",
        bodyEn: [
          "Placing an order is an offer to buy. The contract is made when the gallery confirms the order and the payment is received. Until then the gallery may decline an order — for example where a work has been damaged, has been committed to an exhibition, or where the listing carried an obvious pricing error.",
        ],
      },
      {
        headingEn: "Certificates of authenticity",
        bodyEn: [
          "Every original is issued with a certificate carrying a verification code, and that code can be checked at any time on the gallery's verification page. A certificate may be withdrawn if a work is found to have been misdescribed; the verification page then says that it has been withdrawn rather than simply failing to find it.",
        ],
      },
      {
        headingEn: "Copyright stays with the artist",
        bodyEn: [
          "Buying a work transfers ownership of the physical object. It does not transfer copyright. The artist keeps the right to reproduce the work, including in catalogues, exhibitions and on this website, and a buyer may not reproduce it commercially without written permission.",
        ],
      },
    ],
  },
  {
    slug: "privacy",
    titleEn: "Privacy",
    titleNe: "गोपनीयता",
    summaryEn:
      "What personal information the gallery holds about you, why it holds it, and how to have it removed.",
    summaryNe:
      "ग्यालरीले तपाईंको कुन व्यक्तिगत विवरण राख्छ, किन राख्छ र त्यो कसरी हटाउन सकिन्छ भन्ने विवरण।",
    updated: UPDATED,
    draft: true,
    sections: [
      {
        headingEn: "What is collected",
        bodyEn: [
          "When you place an order the gallery holds your name, email address, telephone number and delivery address, together with the order itself. When you create an account it holds your name, email address and a cryptographic hash of your password — never the password.",
          "When you make an enquiry, request a commission or join a waitlist, it holds what you wrote and the address to reply to.",
          "If you upload a payment receipt, the gallery holds that file. Receipts commonly show a bank account number, so they are stored outside the public web root and there is no URL that serves one. They can be read only by gallery staff who are signed in.",
        ],
      },
      {
        headingEn: "What it is used for",
        bodyEn: [
          "Order information is used to fulfil the order, to answer questions about it, and to meet the gallery's accounting obligations. Enquiry information is used to reply to the enquiry.",
          "Marketing email is sent only to people who asked for it, and every such message carries a way to stop receiving it. Consent is recorded with the date it was given.",
        ],
      },
      {
        headingEn: "What is not done",
        bodyEn: [
          "Personal information is not sold, and it is not shared with anyone except where that is necessary to complete what you asked for — a courier needs a delivery address, a payment provider needs to confirm a payment — or where the gallery is required by law to disclose it.",
        ],
      },
      {
        headingEn: "How long it is kept",
        bodyEn: [
          "Order records are kept for as long as accounting and tax law requires. Enquiries that do not lead to an order are kept for two years. An account may be closed at any time; closing it removes the profile from use while preserving the order records the law requires the gallery to keep.",
        ],
      },
      {
        headingEn: "Your requests",
        bodyEn: [
          "You may ask what information is held about you, ask for it to be corrected, or ask for it to be deleted. Write to the address on the contact page. The gallery will respond within thirty days and will not charge for a first request.",
        ],
      },
    ],
  },
  {
    slug: "delivery",
    titleEn: "Delivery",
    titleNe: "डेलिभरी",
    summaryEn:
      "How work is packed, what delivery costs, how long it takes, and what happens if something arrives damaged.",
    summaryNe:
      "कलाकृति कसरी प्याक गरिन्छ, ढुवानी शुल्क कति लाग्छ, कति समय लाग्छ र बिग्रिएर आएमा के हुन्छ।",
    updated: UPDATED,
    draft: true,
    sections: [
      {
        headingEn: "Packing",
        bodyEn: [
          "Works are wrapped in acid-free tissue, protected with corner guards and rigid board, and boxed. The condition of each piece is photographed as it is packed and those photographs are kept against the order, so that damage in transit can be assessed fairly rather than argued about.",
        ],
      },
      {
        headingEn: "Where the gallery delivers, and what it costs",
        bodyEn: [
          "Delivery inside the Kathmandu valley and elsewhere in Nepal is charged at the rate shown at checkout, which depends on the delivery district. Orders above the threshold shown at checkout are delivered free.",
          "Cash on delivery is offered only in the areas and up to the order value stated at checkout. Where it is not available the checkout does not offer it.",
          "International delivery is arranged by quotation. Rates and insurance depend on the size of the work and the destination, and exporting artwork from Nepal can require clearance documentation. Please contact the gallery before ordering from outside Nepal.",
        ],
      },
      {
        headingEn: "How long it takes",
        bodyEn: [
          "An order is normally packed within two working days of the payment being confirmed. Delivery inside the valley usually follows within a further one to two working days, and elsewhere in Nepal within three to seven, depending on the district and the season. Festival periods and weather on the highways can add to this; the gallery will tell you when they do rather than letting an order go quiet.",
        ],
      },
      {
        headingEn: "If a work arrives damaged",
        bodyEn: [
          "Contact the gallery within 48 hours of delivery with photographs of the packaging and of the work. The gallery pursues the claim with the courier itself; you are not asked to do that. A damaged work is replaced where a comparable piece exists and refunded in full where it does not.",
        ],
      },
    ],
  },
  {
    slug: "returns",
    titleEn: "Returns and refunds",
    titleNe: "फिर्ता र रिफन्ड",
    summaryEn:
      "When a work can be returned, who pays for the return, and how long a refund takes.",
    summaryNe:
      "कलाकृति कहिले फिर्ता गर्न सकिन्छ, फिर्ता ढुवानी खर्च कसले व्यहोर्छ र रिफन्डमा कति समय लाग्छ।",
    updated: UPDATED,
    draft: true,
    sections: [
      {
        headingEn: "The fourteen days",
        bodyEn: [
          "An undamaged work may be returned within 14 days of delivery for a refund of the purchase price. Tell the gallery first, so the return can be expected and insured. Return shipping is paid by the buyer unless the work was damaged, faulty or not as described.",
          "A work must come back in the condition it arrived in, in its original packing where possible. A work that has been framed, mounted, trimmed or otherwise altered cannot be returned.",
        ],
      },
      {
        headingEn: "Commissions",
        bodyEn: [
          "A commissioned work is painted to your brief and cannot be returned simply because it is no longer wanted. The commission process has review points built into it for that reason: the brief is agreed in writing before work starts, and the deposit is set against the agreed quotation. Where a finished commission departs materially from the agreed brief, the gallery will put it right or refund it.",
        ],
      },
      {
        headingEn: "Refunds",
        bodyEn: [
          "A refund is made to the method the payment came from, once the returned work has arrived and been checked — normally within five working days of its arrival. Delivery charges are refunded where the return was the gallery's fault, and not otherwise.",
        ],
      },
    ],
  },
  {
    slug: "cookies",
    titleEn: "Cookies",
    titleNe: "कुकिज",
    summaryEn:
      "The small number of cookies this site sets, what each one is for, and which of them you can refuse.",
    summaryNe:
      "यस वेबसाइटले राख्ने थोरै कुकिज, ती प्रत्येकको काम र कुन अस्वीकार गर्न सकिन्छ भन्ने विवरण।",
    updated: UPDATED,
    draft: true,
    sections: [
      {
        headingEn: "What is set",
        bodyEn: [
          "A language cookie, remembering whether you chose English or Nepali, so the site does not have to guess again on your next visit.",
          "Two sign-in cookies, set only when you sign in. They are httpOnly, which means no script on the page can read them, and signing out removes them.",
          "Two short-lived cookies during a Google sign-in, which exist only to protect that exchange and are discarded as soon as it completes.",
        ],
      },
      {
        headingEn: "What is not set",
        bodyEn: [
          "There is no advertising cookie on this site and no third-party tracking pixel. Your cart is kept in your own browser's storage rather than in a cookie, and it is not sent anywhere until you check out.",
        ],
      },
      {
        headingEn: "Refusing them",
        bodyEn: [
          "The sign-in cookies are strictly necessary: refuse them and you cannot sign in, though you can still browse and buy as a guest. The language cookie can be cleared through your browser at any time, which only means the site will ask again.",
        ],
      },
    ],
  },
  {
    slug: "copyright",
    titleEn: "Copyright and images",
    titleNe: "प्रतिलिपि अधिकार र तस्बिर",
    summaryEn:
      "The artist owns the work and the photographs of it. What that means for reproduction, and how to ask for permission.",
    summaryNe:
      "कलाकृति र त्यसका तस्बिरको अधिकार कलाकारसँग रहन्छ। प्रतिलिपि गर्ने नियम र अनुमति माग्ने तरिका।",
    updated: UPDATED,
    draft: true,
    sections: [
      {
        headingEn: "Ownership",
        bodyEn: [
          "Every artwork on this site, and every photograph of one, is the copyright of the artist. Buying a work transfers the object, not the copyright.",
        ],
      },
      {
        headingEn: "What you may do",
        bodyEn: [
          "You may link to any page on this site. You may share a page on social media using the preview the page itself provides. Press and editorial users may use the images supplied on the press page, with the credit given there.",
        ],
      },
      {
        headingEn: "What you may not do",
        bodyEn: [
          "Images may not be copied for reproduction, print-on-demand, merchandise, training a generative model, or resale, whether or not money changes hands. The images served here are deliberately limited in resolution for that reason, and carry the gallery's mark where the artist has asked for it.",
          "Where a copy is found, the gallery issues a takedown notice to the host and to the platform. None of this depends on a copy being technically difficult to make: it is the permission that is withheld, not the pixels.",
        ],
      },
      {
        headingEn: "Asking for permission",
        bodyEn: [
          "Permission for exhibition catalogues, academic work, editorial features and reproduction is given readily and in writing. Write to the gallery through the contact page, saying what you would like to use and where it will appear.",
        ],
      },
    ],
  },
];

export function findPolicy(slug: string): Policy | undefined {
  return POLICIES.find((p) => p.slug === slug);
}

/** The title and summary in one locale. */
export function policyIntro(policy: Policy, locale: Locale) {
  const ne = locale === "ne";
  return {
    title: ne ? policy.titleNe : policy.titleEn,
    summary: ne ? policy.summaryNe : policy.summaryEn,
  };
}

/**
 * The body of a section in one locale, plus the language it is actually in.
 *
 * Returning the language matters: a Nepali page rendering English paragraphs
 * must mark them `lang="en"`, or a screen reader announces English words with
 * Nepali pronunciation and the Devanagari typography rules are applied to
 * Latin text.
 */
export function policyBody(section: PolicySection, locale: Locale) {
  if (locale === "ne" && section.bodyNe?.length) {
    return { paragraphs: section.bodyNe, lang: "ne-NP" as const };
  }
  return { paragraphs: section.bodyEn, lang: "en" as const };
}

export function policyHeading(section: PolicySection, locale: Locale) {
  if (locale === "ne" && section.headingNe) {
    return { text: section.headingNe, lang: "ne-NP" as const };
  }
  return { text: section.headingEn, lang: "en" as const };
}

/** True when any section of this policy is being shown in English to a
 *  Nepali reader — which is what the page's notice is conditioned on. */
export function hasEnglishFallback(policy: Policy, locale: Locale): boolean {
  if (locale !== "ne") return false;
  return policy.sections.some((s) => !s.bodyNe?.length);
}
