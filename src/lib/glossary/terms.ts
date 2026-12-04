import type { Locale } from "@/i18n/routing";

/**
 * The glossary.
 *
 * Every artwork page on this site uses words a visitor from outside Nepal
 * will not know — paubha, jatra, lokta, Bikram Sambat — and the alternative
 * to explaining them is writing captions that explain nothing. Defining them
 * once, in one place that every page can link to, lets the catalogue keep its
 * own vocabulary instead of flattening it into "traditional Nepali painting".
 *
 * It also does SEO work. These are the queries someone types before they know
 * what they want to buy ("what is a paubha"), and a definition page is the
 * kind of answer a search engine and an answer engine will both quote.
 *
 * ON ACCURACY. These are religious and cultural terms, and a confident wrong
 * definition is worse than none. Each entry is deliberately short and sticks
 * to what is uncontested; anything disputed or regionally variable is left
 * out rather than summarised. The artist's review (proposal section 6.4)
 * covers this file as well as the Nepali copy in it.
 */

export const GLOSSARY_GROUPS = [
  "painting",
  "materials",
  "iconography",
  "festivals",
  "peoples",
] as const;

export type GlossaryGroup = (typeof GLOSSARY_GROUPS)[number];

export type GlossaryTerm = {
  /** Romanised, and the anchor this term is linked to. */
  slug: string;
  termEn: string;
  /** The same word in Devanagari, where it is a Nepali word. Absent for a
   *  term that is English to begin with, such as "gouache". */
  devanagari?: string;
  definitionEn: string;
  definitionNe?: string;
  group: GlossaryGroup;
};

export const GROUP_LABELS: Record<GlossaryGroup, { en: string; ne: string }> = {
  painting: { en: "Painting traditions", ne: "चित्रकला परम्परा" },
  materials: { en: "Materials and technique", ne: "सामग्री र प्रविधि" },
  iconography: { en: "Iconography", ne: "प्रतीक र मूर्तिशास्त्र" },
  festivals: { en: "Festivals and the calendar", ne: "चाडपर्व र पात्रो" },
  peoples: { en: "Places and peoples", ne: "स्थान र जनजाति" },
};

export const GLOSSARY: GlossaryTerm[] = [
  // Painting traditions
  {
    slug: "paubha",
    termEn: "Paubha",
    devanagari: "पौभा",
    definitionEn:
      "The devotional scroll painting of the Newar people of the Kathmandu valley, made for ritual use rather than decoration. A paubha is built up in mineral pigment on cotton cloth and follows set proportions for the figure at its centre.",
    definitionNe:
      "काठमाडौँ उपत्यकाका नेवार समुदायको धार्मिक चित्रकला परम्परा। सजावटका लागि नभई पूजाका लागि बनाइने यस्ता चित्र सुतीको कपडामा खनिज रङले बनाइन्छ।",
    group: "painting",
  },
  {
    slug: "thangka",
    termEn: "Thangka",
    devanagari: "थाङ्का",
    definitionEn:
      "A Tibetan Buddhist scroll painting, mounted in brocade so it can be rolled and carried. Closely related to the paubha and often made in Nepal, it is used as a support for meditation and teaching.",
    definitionNe:
      "ब्रोकेडमा जडिएको तिब्बती बौद्ध चित्र, जसलाई बेरेर बोक्न सकिन्छ। पौभासँग नजिकको सम्बन्ध राख्ने यो चित्र ध्यान र शिक्षाका लागि प्रयोग हुन्छ।",
    group: "painting",
  },
  {
    slug: "mithila",
    termEn: "Mithila painting",
    devanagari: "मिथिला चित्रकला",
    definitionEn:
      "The painting tradition of the Mithila region of the southern Tarai and northern Bihar, historically painted by women on the walls and floors of the house for weddings and festivals, and now also on paper and canvas.",
    definitionNe:
      "दक्षिणी तराई र उत्तरी बिहारको मिथिला क्षेत्रको चित्रकला परम्परा। परम्परागत रूपमा महिलाहरूले विवाह र चाडपर्वमा घरका भित्ता र भुइँमा बनाउने गर्थे; अहिले कागज र क्यानभासमा पनि बनाइन्छ।",
    group: "painting",
  },
  {
    slug: "mandala",
    termEn: "Mandala",
    devanagari: "मण्डल",
    definitionEn:
      "A concentric, usually square-within-circle diagram of a sacred space, used in both Hindu and Buddhist practice. In painting it is read from the centre outwards, and its symmetry is a structure for meditation rather than a decorative pattern.",
    definitionNe:
      "हिन्दू र बौद्ध दुवै परम्परामा प्रयोग हुने पवित्र क्षेत्रको केन्द्रीकृत रेखाचित्र। यसलाई केन्द्रबाट बाहिरतर्फ हेरिन्छ र यसको सन्तुलन ध्यानको संरचना हो।",
    group: "painting",
  },

  // Materials and technique
  {
    slug: "lokta",
    termEn: "Lokta paper",
    devanagari: "लोक्ता कागज",
    definitionEn:
      "Handmade Nepali paper from the inner bark of the lokta shrub, which grows in the middle hills. It is strong, long-fibred and resistant to insects, which is why manuscripts written on it survive for centuries.",
    definitionNe:
      "मध्यपहाडमा पाइने लोक्ता बुट्यानको भित्री बोक्राबाट हातैले बनाइने नेपाली कागज। बलियो र लामो रेसा भएकाले यसमा लेखिएका पाण्डुलिपि शताब्दीयौँसम्म टिक्छन्।",
    group: "materials",
  },
  {
    slug: "mineral-pigment",
    termEn: "Mineral pigment",
    devanagari: "खनिज रङ",
    definitionEn:
      "Colour ground from stone and earth — malachite for green, azurite and lapis for blue, cinnabar for red — bound with animal glue. Mineral colour does not fade the way a dye does, which is why centuries-old paubha still hold their blues.",
    definitionNe:
      "ढुङ्गा र माटो पिसेर बनाइने रङ, जसलाई पशु सरेसले बाँधिन्छ। खनिज रङ रासायनिक रङजस्तो धमिलो हुँदैन, त्यसैले शताब्दी पुराना पौभाका निला रङ अझै ताजा देखिन्छन्।",
    group: "materials",
  },
  {
    slug: "gouache",
    termEn: "Gouache",
    definitionEn:
      "Opaque watercolour. The pigment is bound in gum with a white filler, so it dries flat and matt and can be painted light over dark — unlike transparent watercolour, which works the other way round.",
    definitionNe:
      "अपारदर्शी जलरङ। यो सुक्दा समतल र चम्किलोरहित हुन्छ र कालोमाथि सेतो लगाउन मिल्छ।",
    group: "materials",
  },
  {
    slug: "repousse",
    termEn: "Repoussé",
    definitionEn:
      "Metalwork raised into relief by hammering the sheet from the reverse. The Newar metalworkers of Patan have used it for temple figures and masks for centuries; the detail is then chased in from the front.",
    definitionNe:
      "धातुको पाता पछाडिबाट हिर्काएर उठाइने कलाकारी। पाटनका नेवार कालिगढले मन्दिरका मूर्ति र मुकुण्डोमा शताब्दीयौँदेखि यो प्रविधि प्रयोग गर्दै आएका छन्।",
    group: "materials",
  },
  {
    slug: "patina",
    termEn: "Patina",
    definitionEn:
      "The surface a metal or a painted object acquires with age and handling. On an antique piece it is part of the object's history and is never cleaned off; a bright, even surface on an old bronze usually means it has been stripped.",
    definitionNe:
      "समय र प्रयोगले धातु वा चित्रको सतहमा बस्ने तह। पुरानो वस्तुमा यो इतिहासकै अंश हो र यसलाई सफा गरिँदैन।",
    group: "materials",
  },

  // Iconography
  {
    slug: "bodhisattva",
    termEn: "Bodhisattva",
    devanagari: "बोधिसत्त्व",
    definitionEn:
      "In Mahayana Buddhism, one who has resolved to attain enlightenment for the sake of all beings and postpones it for them. Bodhisattvas are the figures most often painted in paubha and thangka.",
    definitionNe:
      "महायान बौद्ध परम्परामा सबै प्राणीको कल्याणका लागि बुद्धत्व प्राप्तिको सङ्कल्प गर्ने व्यक्ति। पौभा र थाङ्कामा सबैभन्दा बढी चित्रण गरिने पात्र यिनै हुन्।",
    group: "iconography",
  },
  {
    slug: "tara",
    termEn: "Tara",
    devanagari: "तारा",
    definitionEn:
      "A female bodhisattva, invoked for protection and for safe passage. Green Tara and White Tara are the forms most often painted, distinguished by their colour and by the position of their hands and feet.",
    definitionNe:
      "रक्षा र सुरक्षित यात्राका लागि आह्वान गरिने स्त्री बोधिसत्त्व। हरित तारा र श्वेत तारा सबैभन्दा बढी चित्रण गरिने स्वरूप हुन्।",
    group: "iconography",
  },
  {
    slug: "mudra",
    termEn: "Mudra",
    devanagari: "मुद्रा",
    definitionEn:
      "A fixed position of the hands, each carrying a settled meaning — teaching, reassurance, giving, touching the earth. In a painting the mudra is how the figure is identified, as much as the colour or the attribute it holds.",
    definitionNe:
      "हातको निश्चित मुद्रा, जसको आफ्नै अर्थ हुन्छ — उपदेश, अभय, दान वा भूमिस्पर्श। चित्रमा पात्र चिन्ने मुख्य आधार यही हो।",
    group: "iconography",
  },
  {
    slug: "torana",
    termEn: "Torana",
    devanagari: "तोरण",
    definitionEn:
      "The carved arch set above a temple doorway or a shrine, usually crowded with figures and crowned by a garuda or a kirtimukha. In painting, a torana often frames the central figure.",
    definitionNe:
      "मन्दिर वा देवालयको ढोकामाथि राखिने कुँदिएको तोरण, जसको टुप्पोमा प्रायः गरुड वा कीर्तिमुख हुन्छ। चित्रमा यसले मुख्य पात्रलाई घेर्ने काम गर्छ।",
    group: "iconography",
  },
  {
    slug: "stupa",
    termEn: "Stupa",
    devanagari: "स्तुप",
    definitionEn:
      "A domed Buddhist monument, originally a reliquary. The great stupas of the Kathmandu valley — Swayambhu and Boudha — carry painted eyes on all four sides of the harmika above the dome.",
    definitionNe:
      "गजुरसहितको गुम्बजाकार बौद्ध स्मारक। काठमाडौँ उपत्यकाका स्वयम्भू र बौद्ध स्तुपका चारै दिशामा आँखा चित्रित छन्।",
    group: "iconography",
  },

  // Festivals and the calendar
  {
    slug: "bikram-sambat",
    termEn: "Bikram Sambat",
    devanagari: "विक्रम सम्वत्",
    definitionEn:
      "Nepal's official calendar, roughly 56 years and 8 months ahead of the Gregorian one. Its new year falls in Baisakh, in April, which is why a Nepali date on a painting rarely matches the year a foreign buyer expects.",
    definitionNe:
      "नेपालको आधिकारिक पात्रो, जुन ग्रेगोरियन पात्रोभन्दा करिब ५६ वर्ष ८ महिना अगाडि छ। नयाँ वर्ष बैशाखमा पर्छ।",
    group: "festivals",
  },
  {
    slug: "jatra",
    termEn: "Jatra",
    devanagari: "जात्रा",
    definitionEn:
      "A festival in which a deity is taken through the streets, usually on a chariot or in a palanquin. The jatras of the Kathmandu valley are the subject of a great deal of Nepali painting, and each town keeps its own.",
    definitionNe:
      "देवतालाई रथ वा खटमा राखेर सहरभरि घुमाइने चाड। काठमाडौँ उपत्यकाका जात्राहरू नेपाली चित्रकलाका प्रमुख विषय हुन्।",
    group: "festivals",
  },
  {
    slug: "indra-jatra",
    termEn: "Indra Jatra",
    devanagari: "इन्द्रजात्रा",
    definitionEn:
      "The eight-day festival of Kathmandu held in Bhadra or Ashwin, at which the chariot of the Kumari is pulled through the old city and masked dances are performed in the squares.",
    definitionNe:
      "भदौ–असोजमा काठमाडौँमा मनाइने आठ दिने चाड, जसमा कुमारीको रथ पुरानो सहरभरि तानिन्छ र चोकहरूमा मुकुण्डो नाच देखाइन्छ।",
    group: "festivals",
  },
  {
    slug: "dashain",
    termEn: "Dashain",
    devanagari: "दशैँ",
    definitionEn:
      "The longest festival of the Nepali year, held over fifteen days in Ashwin or Kartik. Families travel home for it, which is also why delivery across the country slows during it.",
    definitionNe:
      "असोज–कात्तिकमा पन्ध्र दिनसम्म मनाइने नेपालको सबैभन्दा लामो चाड। यस बेला परिवार घर फर्कने भएकाले देशभर ढुवानी ढिलो हुन्छ।",
    group: "festivals",
  },
  {
    slug: "tihar",
    termEn: "Tihar",
    devanagari: "तिहार",
    definitionEn:
      "The five-day festival of lights that follows Dashain, in which crows, dogs, cows and finally brothers and sisters are each honoured on their own day, and doorways are painted with rangoli.",
    definitionNe:
      "दशैँपछि आउने पाँच दिने दीपावली, जसमा काग, कुकुर, गाई र अन्त्यमा दाजुभाइ–दिदीबहिनीको पूजा गरिन्छ र ढोकामा रङ्गोली बनाइन्छ।",
    group: "festivals",
  },

  // Places and peoples
  {
    slug: "newar",
    termEn: "Newar",
    devanagari: "नेवार",
    definitionEn:
      "The historic inhabitants of the Kathmandu valley, and the makers of most of its art and architecture. Newar painting, metalwork and woodcarving are guild traditions passed down within families.",
    definitionNe:
      "काठमाडौँ उपत्यकाका ऐतिहासिक बासिन्दा र यहाँको अधिकांश कला तथा वास्तुकलाका निर्माता। नेवार चित्रकला, धातुकला र काष्ठकला परिवारभित्रै हस्तान्तरण हुँदै आएका परम्परा हुन्।",
    group: "peoples",
  },
  {
    slug: "himal",
    termEn: "Himal",
    devanagari: "हिमाल",
    definitionEn:
      "A snow mountain, and by extension the high Himalayan region of Nepal. Nepali distinguishes himal from pahad, the middle hills, and tarai, the southern plain — three bands that run the length of the country.",
    definitionNe:
      "हिउँ परेको पर्वत, र त्यसकै आधारमा नेपालको उच्च हिमाली क्षेत्र। नेपालीमा हिमाल, पहाड र तराई तीन भिन्न भूभाग हुन्।",
    group: "peoples",
  },
  {
    slug: "tarai",
    termEn: "Tarai",
    devanagari: "तराई",
    definitionEn:
      "The flat, fertile southern belt of Nepal along the Indian border — the lowest and warmest of the country's three bands, and the home of the Mithila painting tradition.",
    definitionNe:
      "भारतसँग जोडिएको नेपालको समथर र उर्वर दक्षिणी भूभाग। यो देशका तीन भूभागमध्ये सबैभन्दा होचो र न्यानो क्षेत्र हो, र मिथिला चित्रकलाको थलो पनि।",
    group: "peoples",
  },
  {
    slug: "patan",
    termEn: "Patan",
    devanagari: "पाटन",
    definitionEn:
      "Also called Lalitpur, the city of artisans: one of the three old royal cities of the Kathmandu valley and the centre of Newar metal casting and paubha painting.",
    definitionNe:
      "ललितपुर पनि भनिने कलाकारहरूको सहर — काठमाडौँ उपत्यकाका तीन पुराना सहरमध्ये एक र नेवार धातुकला तथा पौभा चित्रकलाको केन्द्र।",
    group: "peoples",
  },
];

/** Terms grouped for display, in the order declared by GLOSSARY_GROUPS. */
export function groupedGlossary(): { group: GlossaryGroup; terms: GlossaryTerm[] }[] {
  return GLOSSARY_GROUPS.map((group) => ({
    group,
    terms: GLOSSARY.filter((t) => t.group === group),
  })).filter((g) => g.terms.length > 0);
}

/**
 * A term's definition in one locale, plus the language it is really in.
 *
 * Same reasoning as the rest of the site: a Nepali page showing English text
 * must mark it `lang="en"` rather than letting Devanagari typography and
 * Nepali pronunciation be applied to Latin script.
 */
export function definition(term: GlossaryTerm, locale: Locale) {
  if (locale === "ne" && term.definitionNe) {
    return { text: term.definitionNe, lang: "ne-NP" as const };
  }
  return { text: term.definitionEn, lang: "en" as const };
}
