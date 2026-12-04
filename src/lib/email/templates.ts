import type { Locale } from "@/i18n/routing";
import { absoluteUrl } from "@/lib/seo/urls";

/**
 * Message bodies, in both languages.
 *
 * Plain functions over a payload rather than the next-intl catalogue: these
 * render in a worker with no request and therefore no locale context, and
 * the shape of each payload wants to be type-checked at the call site. Both
 * a text and an HTML part is produced — a text-only message lands in spam
 * far more often, and an HTML-only one is unreadable in the clients some
 * buyers here still use.
 *
 * Nepali copy, like the rest, was written during development and has NOT
 * been reviewed by a Nepali speaker (proposal section 6.4).
 */

export type EmailPayloads = {
  ORDER_PLACED: {
    orderNo: string;
    name: string;
    totalNpr: number;
    items: string[];
    paymentMethod: "BANK_TRANSFER" | "CASH_ON_DELIVERY";
    trackingToken: string;
  };
  ORDER_STATUS: {
    orderNo: string;
    name: string;
    status: string;
    courier?: string | null;
    trackingNo?: string | null;
  };
  PASSWORD_RESET: {
    link: string;
    expiresInHours: number;
  };
};

export type EmailTemplate = keyof EmailPayloads;

export type RenderedEmail = { subject: string; text: string; html: string };

const GALLERY_EN = "Bishnu Shree — Nepal Fine Art Gallery";
const GALLERY_NE = "बिष्णु श्री — नेपाल फाइन आर्ट ग्यालरी";

function money(value: number, locale: Locale): string {
  return `NPR ${value.toLocaleString(locale === "ne" ? "ne-NP" : "en-IN")}`;
}

/** Minimal escaping. Every value interpolated into the HTML part goes
 *  through this — an artwork title is gallery-controlled, but a recipient
 *  name comes straight from a checkout form. */
function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** One plain, legible shell for every message. No images, no tracking
 *  pixel, no external stylesheet — all three get mail filtered. */
function shell(locale: Locale, heading: string, body: string): string {
  const gallery = locale === "ne" ? GALLERY_NE : GALLERY_EN;
  return [
    `<!doctype html><html lang="${locale === "ne" ? "ne-NP" : "en"}">`,
    "<head><meta charset=\"utf-8\"></head>",
    '<body style="margin:0;padding:24px;background:#f7f5f2;font-family:Georgia,serif;color:#1c1a17">',
    '<div style="max-width:560px;margin:0 auto;background:#fffdfa;padding:32px;border:1px solid #e5e0d8">',
    `<p style="margin:0 0 24px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#8a8279">${esc(gallery)}</p>`,
    `<h1 style="margin:0 0 16px;font-size:22px;font-weight:normal">${esc(heading)}</h1>`,
    body,
    "</div></body></html>",
  ].join("");
}

function paragraph(text: string): string {
  return `<p style="margin:0 0 14px;font-size:15px;line-height:1.6">${esc(text)}</p>`;
}

function button(label: string, href: string): string {
  return (
    `<p style="margin:24px 0"><a href="${esc(href)}" ` +
    'style="background:#1c1a17;color:#fffdfa;padding:12px 22px;' +
    `text-decoration:none;font-size:14px;display:inline-block">${esc(label)}</a></p>`
  );
}

/** Customer-facing status wording. The admin has its own English labels;
 *  this is what a buyer reads. */
const STATUS_WORDS: Record<string, { en: string; ne: string }> = {
  PLACED: { en: "placed", ne: "अर्डर भयो" },
  PAYMENT_CONFIRMED: { en: "payment confirmed", ne: "भुक्तानी पुष्टि भयो" },
  PROCESSING: { en: "being prepared", ne: "तयारी हुँदै" },
  PACKED: { en: "packed", ne: "प्याक भयो" },
  SHIPPED: { en: "on its way", ne: "पठाइयो" },
  DELIVERED: { en: "delivered", ne: "प्राप्त भयो" },
  CANCELLED: { en: "cancelled", ne: "रद्द भयो" },
  RETURN_REQUESTED: { en: "return requested", ne: "फिर्ता अनुरोध" },
  RETURNED: { en: "returned", ne: "फिर्ता भयो" },
  REFUNDED: { en: "refunded", ne: "रकम फिर्ता भयो" },
};

function statusWord(status: string, locale: Locale): string {
  const entry = STATUS_WORDS[status];
  if (!entry) return status.toLowerCase().replace(/_/g, " ");
  return locale === "ne" ? entry.ne : entry.en;
}

type Renderer<K extends EmailTemplate> = (
  payload: EmailPayloads[K],
  locale: Locale,
) => RenderedEmail;

const orderPlaced: Renderer<"ORDER_PLACED"> = (p, locale) => {
  const link = `${absoluteUrl(locale, {
    pathname: "/order/[orderNo]",
    params: { orderNo: p.orderNo },
  })}?t=${p.trackingToken}`;

  const bank = p.paymentMethod === "BANK_TRANSFER";

  if (locale === "ne") {
    const lines = [
      `नमस्ते ${p.name},`,
      `तपाईंको अर्डर ${p.orderNo} प्राप्त भयो।`,
      ...p.items.map((i) => `• ${i}`),
      `कुल: ${money(p.totalNpr, locale)}`,
      bank
        ? "बैंक खाता विवरण छुट्टै पठाइनेछ। भुक्तानी गर्दा अर्डर नम्बर उल्लेख गर्नुहोस्।"
        : "सामान बुझ्दा ठ्याक्कै रकम तयार राख्नुहोस्। कुरियरले आउनु अघि फोन गर्नेछ।",
      `अर्डर हेर्नुहोस्: ${link}`,
    ];

    return {
      subject: `अर्डर ${p.orderNo} — ${GALLERY_NE}`,
      text: lines.join("\n\n"),
      html: shell(
        locale,
        "तपाईंको अर्डर प्राप्त भयो",
        [
          paragraph(`नमस्ते ${p.name},`),
          paragraph(`तपाईंको अर्डर ${p.orderNo} प्राप्त भयो।`),
          `<ul style="margin:0 0 14px;padding-left:20px;font-size:15px;line-height:1.6">${p.items
            .map((i) => `<li>${esc(i)}</li>`)
            .join("")}</ul>`,
          paragraph(`कुल: ${money(p.totalNpr, locale)}`),
          paragraph(
            bank
              ? "बैंक खाता विवरण छुट्टै पठाइनेछ। भुक्तानी गर्दा अर्डर नम्बर उल्लेख गर्नुहोस्।"
              : "सामान बुझ्दा ठ्याक्कै रकम तयार राख्नुहोस्। कुरियरले आउनु अघि फोन गर्नेछ।",
          ),
          button("अर्डर हेर्नुहोस्", link),
        ].join(""),
      ),
    };
  }

  const lines = [
    `Dear ${p.name},`,
    `We have your order, ${p.orderNo}.`,
    ...p.items.map((i) => `• ${i}`),
    `Total: ${money(p.totalNpr, locale)}`,
    bank
      ? "Bank account details follow in a separate message. Please quote your order number as the payment reference."
      : "Please have the exact amount ready. The courier will call before arriving.",
    `View your order: ${link}`,
  ];

  return {
    subject: `Order ${p.orderNo} — ${GALLERY_EN}`,
    text: lines.join("\n\n"),
    html: shell(
      locale,
      "We have your order",
      [
        paragraph(`Dear ${p.name},`),
        paragraph(`We have your order, ${p.orderNo}.`),
        `<ul style="margin:0 0 14px;padding-left:20px;font-size:15px;line-height:1.6">${p.items
          .map((i) => `<li>${esc(i)}</li>`)
          .join("")}</ul>`,
        paragraph(`Total: ${money(p.totalNpr, locale)}`),
        paragraph(
          bank
            ? "Bank account details follow in a separate message. Please quote your order number as the payment reference."
            : "Please have the exact amount ready. The courier will call before arriving.",
        ),
        button("View your order", link),
      ].join(""),
    ),
  };
};

const orderStatus: Renderer<"ORDER_STATUS"> = (p, locale) => {
  const word = statusWord(p.status, locale);
  const tracking = absoluteUrl(locale, "/track");

  const courierLine = p.courier
    ? locale === "ne"
      ? `कुरियर: ${p.courier}${p.trackingNo ? ` · ${p.trackingNo}` : ""}`
      : `Courier: ${p.courier}${p.trackingNo ? ` · ${p.trackingNo}` : ""}`
    : null;

  if (locale === "ne") {
    return {
      subject: `अर्डर ${p.orderNo} — ${word}`,
      text: [
        `नमस्ते ${p.name},`,
        `तपाईंको अर्डर ${p.orderNo}: ${word}।`,
        courierLine,
        `ट्र्याक गर्नुहोस्: ${tracking}`,
      ]
        .filter(Boolean)
        .join("\n\n"),
      html: shell(
        locale,
        `अर्डर ${p.orderNo}`,
        [
          paragraph(`नमस्ते ${p.name},`),
          paragraph(`तपाईंको अर्डर ${p.orderNo}: ${word}।`),
          courierLine ? paragraph(courierLine) : "",
          button("अर्डर ट्र्याक गर्नुहोस्", tracking),
        ].join(""),
      ),
    };
  }

  return {
    subject: `Order ${p.orderNo} — ${word}`,
    text: [
      `Dear ${p.name},`,
      `Your order ${p.orderNo} is ${word}.`,
      courierLine,
      `Track it here: ${tracking}`,
    ]
      .filter(Boolean)
      .join("\n\n"),
    html: shell(
      locale,
      `Order ${p.orderNo}`,
      [
        paragraph(`Dear ${p.name},`),
        paragraph(`Your order ${p.orderNo} is ${word}.`),
        courierLine ? paragraph(courierLine) : "",
        button("Track your order", tracking),
      ].join(""),
    ),
  };
};

const passwordReset: Renderer<"PASSWORD_RESET"> = (p, locale) => {
  if (locale === "ne") {
    return {
      subject: `पासवर्ड रिसेट — ${GALLERY_NE}`,
      text: [
        "तलको लिंकबाट नयाँ पासवर्ड राख्न सक्नुहुन्छ।",
        p.link,
        `यो लिंक ${p.expiresInHours} घण्टामा समाप्त हुन्छ र एक पटक मात्र प्रयोग गर्न सकिन्छ।`,
        "यदि तपाईंले अनुरोध गर्नुभएको होइन भने यो सन्देश बेवास्ता गर्नुहोस्।",
      ].join("\n\n"),
      html: shell(
        locale,
        "पासवर्ड रिसेट",
        [
          paragraph("तलको बटनबाट नयाँ पासवर्ड राख्न सक्नुहुन्छ।"),
          button("नयाँ पासवर्ड राख्नुहोस्", p.link),
          paragraph(
            `यो लिंक ${p.expiresInHours} घण्टामा समाप्त हुन्छ र एक पटक मात्र प्रयोग गर्न सकिन्छ।`,
          ),
          paragraph("यदि तपाईंले अनुरोध गर्नुभएको होइन भने यो सन्देश बेवास्ता गर्नुहोस्।"),
        ].join(""),
      ),
    };
  }

  return {
    subject: `Reset your password — ${GALLERY_EN}`,
    text: [
      "Use the link below to set a new password.",
      p.link,
      `The link expires in ${p.expiresInHours} hour${p.expiresInHours === 1 ? "" : "s"} and works once.`,
      "If you did not ask for this, you can ignore this message — nothing has changed.",
    ].join("\n\n"),
    html: shell(
      locale,
      "Reset your password",
      [
        paragraph("Use the button below to set a new password."),
        button("Set a new password", p.link),
        paragraph(
          `The link expires in ${p.expiresInHours} hour${p.expiresInHours === 1 ? "" : "s"} and works once.`,
        ),
        paragraph(
          "If you did not ask for this, you can ignore this message — nothing has changed.",
        ),
      ].join(""),
    ),
  };
};

const RENDERERS: { [K in EmailTemplate]: Renderer<K> } = {
  ORDER_PLACED: orderPlaced,
  ORDER_STATUS: orderStatus,
  PASSWORD_RESET: passwordReset,
};

export function renderEmail<K extends EmailTemplate>(
  template: K,
  payload: EmailPayloads[K],
  locale: Locale,
): RenderedEmail {
  return RENDERERS[template](payload, locale);
}
