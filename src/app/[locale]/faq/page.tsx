import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing, type Locale } from "@/i18n/routing";

/**
 * FAQ with `FAQPage` structured data (proposal sections 8.1 and 8.4).
 *
 * The answers are written to be self-contained, because this is the content
 * most likely to be quoted directly by an AI answer engine. "Yes, we ship
 * worldwide" is useless lifted out of context; the full sentence is not.
 *
 * Content lives here rather than in the message catalogues because it is long
 * prose that belongs with the page, and it will move into the database once
 * the admin content editor covers policy pages.
 */

type QA = { q: string; a: string };

const FAQS: Record<Locale, QA[]> = {
  en: [
    {
      q: "Are the artworks original?",
      a: "Yes. Every piece listed as an original is a one-of-a-kind work by Bishnu Shree, painted by hand, and it is sold only once. Each original ships with a certificate of authenticity carrying a code you can verify on this website. Where a piece is a print rather than an original, the listing says so and gives the edition number.",
    },
    {
      q: "Do you ship outside Nepal?",
      a: "We arrange international shipping by quote, because rates and insurance depend on the size of the piece and the destination. Exporting artwork from Nepal can require clearance documentation, so please contact us before ordering from abroad and we will confirm what is involved for your country.",
    },
    {
      q: "How is the artwork packed?",
      a: "Works are wrapped in acid-free tissue, protected with corner guards and rigid board, and boxed. We photograph the condition of each piece as it is packed, and those photographs are stored against your order, so that any damage in transit can be assessed fairly.",
    },
    {
      q: "What payment methods do you accept?",
      a: "For buyers in Nepal we accept Khalti, eSewa, Fonepay QR, direct bank transfer and cash on delivery in approved areas. Prices are charged in Nepali rupees. No card details are ever stored on this website; payment is completed on the provider's own secure pages.",
    },
    {
      q: "Can I return an artwork?",
      a: "You may return an undamaged artwork within 14 days of delivery for a refund of the purchase price, with return shipping paid by the buyer. If a piece arrives damaged, contact us within 48 hours with photographs and we will handle the claim ourselves rather than asking you to deal with the courier.",
    },
    {
      q: "Can I commission a painting?",
      a: "Yes. Bishnu Shree accepts a small number of commissions each year. Send a brief describing the subject, the approximate size, your budget and when you need it, and we will reply with a quote and a timeline. A deposit is taken once the brief and the quote are agreed.",
    },
    {
      q: "A piece I wanted has sold. What can I do?",
      a: "Sold works stay on this site permanently as a record of the artist's output. On any sold piece you can ask for a commission in a similar spirit, or join the waitlist for that theme and we will contact you first when a comparable new work is finished.",
    },
    {
      q: "Can I see the work in person?",
      a: "Yes, viewings are by arrangement at the gallery in Kathmandu. Write to us with a few dates that suit you and we will confirm a time.",
    },
  ],
  ne: [
    {
      q: "के कलाकृतिहरू मौलिक हुन्?",
      a: "हो। मौलिक भनी सूचीबद्ध गरिएको हरेक कलाकृति बिष्णु श्रीले हातैले बनाउनुभएको एकमात्र रचना हो, र यो एक पटक मात्र बिक्री हुन्छ। हरेक मौलिक कलाकृतिसँगै मौलिकताको प्रमाणपत्र पठाइन्छ, जसमा रहेको कोड यही वेबसाइटमा जाँच्न सकिन्छ। कुनै कलाकृति प्रिन्ट भएमा सूचीमै त्यो उल्लेख गरिन्छ।",
    },
    {
      q: "के नेपालबाहिर पठाउनुहुन्छ?",
      a: "अन्तर्राष्ट्रिय ढुवानी मूल्य उद्धरणका आधारमा मिलाइन्छ, किनभने दर र बिमा कलाकृतिको आकार र गन्तव्यमा निर्भर गर्छ। नेपालबाट कलाकृति निर्यात गर्न कागजी स्वीकृति आवश्यक पर्न सक्छ, त्यसैले विदेशबाट अर्डर गर्नुअघि हामीलाई सम्पर्क गर्नुहोस्।",
    },
    {
      q: "कलाकृति कसरी प्याक गरिन्छ?",
      a: "कलाकृतिलाई एसिडरहित कागजमा बेरेर, कुनामा सुरक्षा र बलियो बोर्ड राखेर बाकसमा राखिन्छ। प्याक गर्दाको अवस्था तस्बिरमा खिचिन्छ र तपाईंको अर्डरसँगै राखिन्छ, जसले गर्दा ढुवानीमा क्षति भएमा निष्पक्ष मूल्यांकन गर्न सकियोस्।",
    },
    {
      q: "कुन भुक्तानी विधिहरू स्वीकार्नुहुन्छ?",
      a: "नेपालभित्रका खरिदकर्ताका लागि खल्ती, इसेवा, फोनपे क्यूआर, बैंक ट्रान्सफर र स्वीकृत क्षेत्रमा डेलिभरीमा नगद स्वीकार गरिन्छ। मूल्य नेपाली रुपैयाँमा लिइन्छ। कार्डको विवरण यस वेबसाइटमा कहिल्यै राखिँदैन।",
    },
    {
      q: "के कलाकृति फिर्ता गर्न सकिन्छ?",
      a: "नबिग्रिएको कलाकृति प्राप्त भएको १४ दिनभित्र फिर्ता गरी खरिद मूल्य फिर्ता लिन सकिन्छ; फिर्ता ढुवानी खर्च खरिदकर्ताले व्यहोर्नुपर्छ। कलाकृति बिग्रिएको अवस्थामा आएमा ४८ घण्टाभित्र तस्बिरसहित सम्पर्क गर्नुहोस्।",
    },
    {
      q: "के अर्डरमा चित्र बनाउन सकिन्छ?",
      a: "सकिन्छ। बिष्णु श्रीले वर्षमा थोरै मात्र अर्डर स्वीकार्नुहुन्छ। विषय, अनुमानित नाप, बजेट र कहिलेसम्म चाहिने हो उल्लेख गरी विवरण पठाउनुहोस्; हामी मूल्य र समयसीमासहित जवाफ दिनेछौँ।",
    },
    {
      q: "मन परेको कलाकृति बिक्री भइसक्यो भने?",
      a: "बिक्री भइसकेका कलाकृति कलाकारको कामको अभिलेखका रूपमा स्थायी रूपमा यहीँ रहन्छन्। त्यस्तै शैलीको चित्र अर्डर गर्न सक्नुहुन्छ, वा सोही विषयको प्रतीक्षा सूचीमा नाम लेखाउनुहोस् — नयाँ कलाकृति बनेपछि हामी सबैभन्दा पहिले तपाईंलाई जानकारी दिनेछौँ।",
    },
    {
      q: "के कलाकृति प्रत्यक्ष हेर्न सकिन्छ?",
      a: "सकिन्छ, काठमाडौँस्थित ग्यालरीमा पूर्वनिर्धारित समयमा अवलोकन गर्न सकिन्छ। तपाईंलाई मिल्ने केही मिति लेखेर पठाउनुहोस्, हामी समय निश्चित गर्नेछौँ।",
    },
  ],
};

export default async function FaqPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const l = locale as Locale;
  const t = await getTranslations("faq");
  const items = FAQS[l];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    inLanguage: l === "ne" ? "ne-NP" : "en",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="mx-auto max-w-3xl px-4 py-20">
        <h1 className="text-4xl text-ink mb-12">{t("title")}</h1>

        <dl className="border-t border-line">
          {items.map((item) => (
            <div key={item.q} className="border-b border-line py-6">
              <dt className="text-xl text-ink mb-2">{item.q}</dt>
              <dd className="text-ink-muted leading-relaxed">{item.a}</dd>
            </div>
          ))}
        </dl>
      </div>
    </>
  );
}
