import type { Locale } from "@/i18n/routing";

/**
 * The FAQ as it was written in the page, kept as a fallback.
 *
 * These answers lived in src/app/[locale]/(site)/faq/page.tsx until the
 * questions moved into the database. They are kept, verbatim, for one
 * reason: an environment where nobody has run the seed would otherwise
 * serve an EMPTY FAQ page, and this is the content most likely to be
 * lifted straight into a search result. Served only when the collection
 * is empty — see queries.ts.
 *
 * They are also what scripts/seed-faqs.mjs writes, so the database
 * starts from the copy that was already reviewed rather than from
 * nothing.
 */

type QA = { q: string; a: string };

export const FALLBACK_FAQS: Record<Locale, QA[]> = {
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
    {
      q: "How long does a commission take?",
      a: "Between six and twelve weeks for most pieces, counted from the day the brief and the deposit are agreed rather than from first contact. Large canvases and work that needs the artist to travel to a location take longer, and we give a date in writing with the quote. We would rather quote twelve weeks and deliver in eight than the reverse.",
    },
    {
      q: "I am reselling a piece. Can the buyer verify it?",
      a: "Yes, and they do not need to contact us to do it. Every certificate of authenticity carries a code that can be checked on this website by anyone holding it, and the check reports the title, the year and whether the certificate has been revoked. The record stays valid however many times the work changes hands.",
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
    {
      q: "अर्डर गरिएको चित्र बन्न कति समय लाग्छ?",
      a: "अधिकांश कलाकृतिका लागि छ देखि बाह्र हप्ता, जुन पहिलो सम्पर्कबाट होइन, विवरण र बैना रकम स्वीकृत भएको दिनबाट गनिन्छ। ठूला क्यानभास र कलाकार स्वयं स्थलमा पुग्नुपर्ने कामलाई बढी समय लाग्छ, र हामी कोटेशनसँगै मिति लिखित रूपमा दिन्छौँ।",
    },
    {
      q: "म कलाकृति पुनः बिक्री गर्दैछु। खरिदकर्ताले प्रमाणित गर्न सक्छन्?",
      a: "सक्छन्, र त्यसका लागि हामीलाई सम्पर्क गर्नुपर्दैन। हरेक मौलिकता प्रमाणपत्रमा रहेको कोड यही वेबसाइटमा जाँच्न सकिन्छ, र जाँचले कलाकृतिको नाम, वर्ष र प्रमाणपत्र रद्द भएको छ कि छैन देखाउँछ। कलाकृति जति पटक हस्तान्तरण भए पनि अभिलेख मान्य रहन्छ।",
    },
  ],
};
