import "dotenv/config";
import { hash } from "@node-rs/argon2";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

/**
 * Development seed data.
 *
 * The themes and artworks here are placeholders that follow the structure
 * proposal section 6.2 proposes. They are NOT the artist's real body of work,
 * and the Nepali strings have not been reviewed by a Nepali speaker. Both get
 * replaced during discovery and content entry.
 */

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

const ARGON2 = { memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

const THEMES = [
  {
    slugEn: "himalaya-and-mountains",
    slugNe: "himal-ra-parvat",
    nameEn: "Himalaya and Mountains",
    nameNe: "हिमाल र पर्वतहरू",
    descriptionEn:
      "Peaks, high-altitude landscapes, sunrise, cloud and the trekking regions.",
    descriptionNe:
      "हिमशिखर, उच्च भूभागका दृश्य, सूर्योदय, बादल र पदयात्रा क्षेत्रहरू।",
  },
  {
    slugEn: "lakes-rivers-and-valleys",
    slugNe: "tal-nadi-ra-upatyaka",
    nameEn: "Lakes, Rivers and Valleys",
    nameNe: "ताल, नदी र उपत्यका",
    descriptionEn:
      "Kathmandu Valley, Pokhara and the lakes, hills, rivers and the Terai plains.",
    descriptionNe:
      "काठमाडौँ उपत्यका, पोखरा र तालहरू, पहाड, नदी र तराईका समतल भूभाग।",
  },
  {
    slugEn: "festivals-and-celebrations",
    slugNe: "chadparva",
    nameEn: "Festivals and Celebrations",
    nameNe: "चाडपर्व र उत्सव",
    descriptionEn: "Dashain, Tihar, Holi, Teej, Indra Jatra and local jatras.",
    descriptionNe: "दशैँ, तिहार, होली, तीज, इन्द्रजात्रा र स्थानीय जात्राहरू।",
  },
  {
    slugEn: "heritage-and-architecture",
    slugNe: "sampada-ra-wastukala",
    nameEn: "Heritage and Architecture",
    nameNe: "सम्पदा र वास्तुकला",
    descriptionEn:
      "Temples, stupas, Durbar Squares, Newari carved windows and old streets.",
    descriptionNe:
      "मन्दिर, स्तुपा, दरबार क्षेत्र, नेवारी काष्ठकलाका झ्याल र पुराना गल्लीहरू।",
  },
  {
    slugEn: "village-life-and-people",
    slugNe: "gaun-ra-manis",
    nameEn: "Village Life and People",
    nameNe: "गाउँको जीवन र मानिसहरू",
    descriptionEn:
      "Farming, daily rituals, markets, portraits and traditional dress.",
    descriptionNe:
      "खेतीपाती, दैनिक कर्म, बजार, चित्रांकन र परम्परागत पहिरन।",
  },
  {
    slugEn: "sketchbook-and-studies",
    slugNe: "sketchbook",
    nameEn: "Sketchbook and Studies",
    nameNe: "स्केचबुक र अध्ययन",
    descriptionEn:
      "Pencil, ink and charcoal sketches, studies and works in progress.",
    descriptionNe:
      "सिसाकलम, मसी र चारकोलका स्केच, अध्ययन र निर्माणाधीन कामहरू।",
  },
];

const CATEGORIES = [
  { slugEn: "paintings", slugNe: "chitra", nameEn: "Paintings", nameNe: "चित्रहरू" },
  { slugEn: "sketches", slugNe: "sketch", nameEn: "Sketches", nameNe: "स्केचहरू" },
  { slugEn: "prints", slugNe: "print", nameEn: "Prints", nameNe: "प्रिन्टहरू" },
];

const PLACES = [
  {
    slugEn: "phewa-lake",
    slugNe: "phewa-tal",
    nameEn: "Phewa Lake",
    nameNe: "फेवा ताल",
    province: "Gandaki",
    district: "Kaski",
    latitude: 28.2096,
    longitude: 83.9456,
  },
  {
    slugEn: "kathmandu-durbar-square",
    slugNe: "kathmandu-durbar-chhetra",
    nameEn: "Kathmandu Durbar Square",
    nameNe: "काठमाडौँ दरबार क्षेत्र",
    province: "Bagmati",
    district: "Kathmandu",
    latitude: 27.7045,
    longitude: 85.3077,
  },
  {
    slugEn: "annapurna-range",
    slugNe: "annapurna-himshrinkhala",
    nameEn: "Annapurna Range",
    nameNe: "अन्नपूर्ण हिमशृङ्खला",
    province: "Gandaki",
    district: "Kaski",
    latitude: 28.5961,
    longitude: 83.8203,
  },
];

async function main() {
  console.log("Seeding…");

  // -- Users ---------------------------------------------------------------
  const adminPassword = await hash("ChangeMe123!", ARGON2);
  const admin = await prisma.user.upsert({
    where: { email: "admin@nepalfineart.test" },
    update: {},
    create: {
      email: "admin@nepalfineart.test",
      name: "Gallery Administrator",
      passwordHash: adminPassword,
      role: "ADMIN",
      emailVerifiedAt: new Date(),
    },
  });

  await prisma.user.upsert({
    where: { email: "translator@nepalfineart.test" },
    update: {},
    create: {
      email: "translator@nepalfineart.test",
      name: "Nepali Reviewer",
      passwordHash: adminPassword,
      role: "TRANSLATOR",
      preferredLocale: "NE",
      emailVerifiedAt: new Date(),
    },
  });

  // -- Artist --------------------------------------------------------------
  const artist = await prisma.artist.upsert({
    where: { slug: "bishnu-shree" },
    update: {},
    create: {
      slug: "bishnu-shree",
      nameEn: "Bishnu Shree",
      nameNe: "बिष्णु श्री",
      bioEn:
        "Bishnu Shree paints the landscapes, festivals and everyday life of Nepal, working mainly in acrylic and ink.",
      bioNe:
        "बिष्णु श्री नेपालका भूदृश्य, चाडपर्व र दैनिक जीवनलाई मुख्यतः एक्रिलिक र मसीमा चित्रित गर्नुहुन्छ।",
    },
  });

  // -- Taxonomy ------------------------------------------------------------
  for (const [i, c] of CATEGORIES.entries()) {
    await prisma.category.upsert({
      where: { slugEn: c.slugEn },
      update: {},
      create: { ...c, position: i },
    });
  }

  for (const [i, t] of THEMES.entries()) {
    await prisma.theme.upsert({
      where: { slugEn: t.slugEn },
      update: {},
      create: { ...t, position: i },
    });
  }

  for (const p of PLACES) {
    await prisma.place.upsert({
      where: { slugEn: p.slugEn },
      update: {},
      create: p,
    });
  }

  const paintings = await prisma.category.findUniqueOrThrow({
    where: { slugEn: "paintings" },
  });
  const sketches = await prisma.category.findUniqueOrThrow({
    where: { slugEn: "sketches" },
  });
  const mountains = await prisma.theme.findUniqueOrThrow({
    where: { slugEn: "himalaya-and-mountains" },
  });
  const lakes = await prisma.theme.findUniqueOrThrow({
    where: { slugEn: "lakes-rivers-and-valleys" },
  });
  const heritage = await prisma.theme.findUniqueOrThrow({
    where: { slugEn: "heritage-and-architecture" },
  });
  const phewa = await prisma.place.findUniqueOrThrow({
    where: { slugEn: "phewa-lake" },
  });
  const durbar = await prisma.place.findUniqueOrThrow({
    where: { slugEn: "kathmandu-durbar-square" },
  });

  // -- Artworks ------------------------------------------------------------
  const artworks = [
    {
      slugEn: "sunrise-over-phewa-lake",
      slugNe: "phewa-talmathiko-suryodaya",
      titleEn: "Sunrise over Phewa Lake",
      titleNe: "फेवा तालमाथिको सूर्योदय",
      storyEn:
        "Painted from the eastern shore in the hour before the light reaches the water, when the Annapurna range is already bright and the lake is still holding the night.",
      storyNe:
        "पानीमा उज्यालो पुग्नुअघिको घडीमा पूर्वी किनारबाट बनाइएको चित्र, जति बेला अन्नपूर्ण हिमशृङ्खला उज्यालो भइसकेको हुन्छ तर ताल भने अझै रातलाई समाइरहेको हुन्छ।",
      categoryId: paintings.id,
      placeId: phewa.id,
      themes: [lakes.id, mountains.id],
      mediumEn: "Acrylic on canvas",
      mediumNe: "क्यानभासमा एक्रिलिक",
      widthCm: 90,
      heightCm: 60,
      year: 2026,
      priceNpr: "185000",
      sizeBand: "LARGE",
      status: "AVAILABLE" as const,
    },
    {
      slugEn: "carved-window-patan",
      slugNe: "patanko-kath-ko-jhyal",
      titleEn: "Carved Window, Patan",
      titleNe: "काठको झ्याल, पाटन",
      storyEn:
        "A Newari window in the late afternoon, when the carving holds more shadow than wood.",
      storyNe:
        "दिउँसो ढल्केपछिको नेवारी झ्याल, जब काष्ठकलामा काठभन्दा छायाँ बढी देखिन्छ।",
      categoryId: paintings.id,
      placeId: durbar.id,
      themes: [heritage.id],
      mediumEn: "Acrylic on canvas",
      mediumNe: "क्यानभासमा एक्रिलिक",
      widthCm: 60,
      heightCm: 80,
      year: 2025,
      priceNpr: "142000",
      sizeBand: "MEDIUM",
      status: "SOLD" as const,
    },
    {
      slugEn: "study-of-prayer-flags",
      slugNe: "lungdar-ko-adhyayan",
      titleEn: "Study of Prayer Flags",
      titleNe: "लुङदरको अध्ययन",
      storyEn: "An ink study made on a windy morning above the valley.",
      storyNe: "उपत्यकामाथि हावा चलेको एक बिहान बनाइएको मसीको अध्ययन।",
      categoryId: sketches.id,
      themes: [mountains.id],
      mediumEn: "Ink on paper",
      mediumNe: "कागजमा मसी",
      widthCm: 30,
      heightCm: 42,
      year: 2026,
      priceNpr: null,
      sizeBand: "SMALL",
      status: "AVAILABLE" as const,
    },
  ];

  for (const a of artworks) {
    const { themes, ...data } = a;
    const artwork = await prisma.artwork.upsert({
      where: { slugEn: a.slugEn },
      update: {},
      create: {
        ...data,
        artistId: artist.id,
        type: "ORIGINAL",
        quantity: 1,
        translationStatus: "TRANSLATED",
        publishedAt: new Date(),
      },
    });

    for (const [i, themeId] of themes.entries()) {
      await prisma.artworkTheme.upsert({
        where: { artworkId_themeId: { artworkId: artwork.id, themeId } },
        update: {},
        create: { artworkId: artwork.id, themeId, position: i },
      });
    }
  }

  const counts = {
    users: await prisma.user.count(),
    artists: await prisma.artist.count(),
    categories: await prisma.category.count(),
    themes: await prisma.theme.count(),
    places: await prisma.place.count(),
    artworks: await prisma.artwork.count(),
  };

  console.log("Seeded:", counts);
  console.log(`Admin login: ${admin.email} / ChangeMe123!`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
