import "dotenv/config";
import mongoose from "mongoose";
import { hash } from "@node-rs/argon2";

/**
 * Development seed.
 *
 * The themes and artworks are placeholders following the structure proposal
 * section 6.2 proposes. They are NOT the artist's real body of work, and the
 * Nepali strings have not been reviewed by a Nepali speaker. Both are
 * replaced during discovery and content entry.
 *
 * Written as a plain script against the driver rather than importing the
 * app's TypeScript models, so it runs with no build step.
 */

const URI =
  process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/nepal_fine_art";

const ARGON2 = { memoryCost: 19456, timeCost: 2, parallelism: 1 };

const THEMES = [
  ["himalaya-and-mountains", "himal-ra-parvat", "Himalaya and Mountains", "हिमाल र पर्वतहरू",
   "Peaks, high-altitude landscapes, sunrise, cloud and the trekking regions.",
   "हिमशिखर, उच्च भूभागका दृश्य, सूर्योदय, बादल र पदयात्रा क्षेत्रहरू।"],
  ["lakes-rivers-and-valleys", "tal-nadi-ra-upatyaka", "Lakes, Rivers and Valleys", "ताल, नदी र उपत्यका",
   "Kathmandu Valley, Pokhara and the lakes, hills, rivers and the Terai plains.",
   "काठमाडौँ उपत्यका, पोखरा र तालहरू, पहाड, नदी र तराईका समतल भूभाग।"],
  ["festivals-and-celebrations", "chadparva", "Festivals and Celebrations", "चाडपर्व र उत्सव",
   "Dashain, Tihar, Holi, Teej, Indra Jatra and local jatras.",
   "दशैँ, तिहार, होली, तीज, इन्द्रजात्रा र स्थानीय जात्राहरू।"],
  ["heritage-and-architecture", "sampada-ra-wastukala", "Heritage and Architecture", "सम्पदा र वास्तुकला",
   "Temples, stupas, Durbar Squares, Newari carved windows and old streets.",
   "मन्दिर, स्तुपा, दरबार क्षेत्र, नेवारी काष्ठकलाका झ्याल र पुराना गल्लीहरू।"],
  ["village-life-and-people", "gaun-ra-manis", "Village Life and People", "गाउँको जीवन र मानिसहरू",
   "Farming, daily rituals, markets, portraits and traditional dress.",
   "खेतीपाती, दैनिक कर्म, बजार, चित्रांकन र परम्परागत पहिरन।"],
  ["sketchbook-and-studies", "sketchbook", "Sketchbook and Studies", "स्केचबुक र अध्ययन",
   "Pencil, ink and charcoal sketches, studies and works in progress.",
   "सिसाकलम, मसी र चारकोलका स्केच, अध्ययन र निर्माणाधीन कामहरू।"],
];

const CATEGORIES = [
  ["paintings", "chitra", "Paintings", "चित्रहरू"],
  ["sketches", "sketch", "Sketches", "स्केचहरू"],
  ["prints", "print", "Prints", "प्रिन्टहरू"],
  // Older and collected pieces rather than the artist's current work. Kept
  // a category rather than a theme: it says what a thing IS, which is what
  // categories are for here, where themes say what it is ABOUT.
  ["antique", "prachin", "Antique & Vintage", "प्राचीन तथा पुरातन"],
];

const PLACES = [
  ["phewa-lake", "phewa-tal", "Phewa Lake", "फेवा ताल", "Gandaki", "Kaski", 28.2096, 83.9456],
  ["kathmandu-durbar-square", "kathmandu-durbar-chhetra", "Kathmandu Durbar Square", "काठमाडौँ दरबार क्षेत्र", "Bagmati", "Kathmandu", 27.7045, 85.3077],
  ["annapurna-range", "annapurna-himshrinkhala", "Annapurna Range", "अन्नपूर्ण हिमशृङ्खला", "Gandaki", "Kaski", 28.5961, 83.8203],
];

const client = await mongoose.connect(URI);
const db = client.connection.db;

console.log("Seeding", URI);

const upsert = async (coll, filter, doc) => {
  const now = new Date();
  await db.collection(coll).updateOne(
    filter,
    { $setOnInsert: { ...doc, createdAt: now }, $set: { updatedAt: now } },
    { upsert: true },
  );
  return db.collection(coll).findOne(filter);
};

// -- Users -------------------------------------------------------------------
const passwordHash = await hash("ChangeMe123!", ARGON2);

const admin = await upsert("users", { email: "admin@nepalfineart.test" }, {
  email: "admin@nepalfineart.test",
  name: "Gallery Administrator",
  passwordHash,
  role: "ADMIN",
  emailVerifiedAt: new Date(),
  preferredLocale: "en",
  marketingConsent: false,
  addresses: [],
  wishlist: [],
  deletedAt: null,
});

await upsert("users", { email: "translator@nepalfineart.test" }, {
  email: "translator@nepalfineart.test",
  name: "Nepali Reviewer",
  passwordHash,
  role: "TRANSLATOR",
  emailVerifiedAt: new Date(),
  preferredLocale: "ne",
  marketingConsent: false,
  addresses: [],
  wishlist: [],
  deletedAt: null,
});

// -- Artist ------------------------------------------------------------------
const artist = await upsert("artists", { slug: "bishnu-shree" }, {
  slug: "bishnu-shree",
  nameEn: "Bishnu Shree",
  nameNe: "बिष्णु श्री",
  bioEn: "Bishnu Shree paints the landscapes, festivals and everyday life of Nepal, working mainly in acrylic and ink.",
  bioNe: "बिष्णु श्री नेपालका भूदृश्य, चाडपर्व र दैनिक जीवनलाई मुख्यतः एक्रिलिक र मसीमा चित्रित गर्नुहुन्छ।",
  exhibitions: [],
});

// -- Taxonomy ----------------------------------------------------------------
for (const [i, [slugEn, slugNe, nameEn, nameNe]] of CATEGORIES.entries()) {
  await upsert("categories", { slugEn }, { slugEn, slugNe, nameEn, nameNe, position: i });
}

for (const [i, [slugEn, slugNe, nameEn, nameNe, descriptionEn, descriptionNe]] of THEMES.entries()) {
  await upsert("themes", { slugEn }, { slugEn, slugNe, nameEn, nameNe, descriptionEn, descriptionNe, position: i });
}

for (const [slugEn, slugNe, nameEn, nameNe, province, district, latitude, longitude] of PLACES) {
  await upsert("places", { slugEn }, { slugEn, slugNe, nameEn, nameNe, province, district, latitude, longitude });
}

const cat = async (s) => (await db.collection("categories").findOne({ slugEn: s }))._id;
const thm = async (s) => (await db.collection("themes").findOne({ slugEn: s }))._id;
const plc = async (s) => (await db.collection("places").findOne({ slugEn: s }))._id;

// -- Artworks ----------------------------------------------------------------
const ARTWORKS = [
  {
    slugEn: "sunrise-over-phewa-lake",
    slugNe: "phewa-talmathiko-suryodaya",
    titleEn: "Sunrise over Phewa Lake",
    titleNe: "फेवा तालमाथिको सूर्योदय",
    storyEn: "Painted from the eastern shore in the hour before the light reaches the water, when the Annapurna range is already bright and the lake is still holding the night.",
    storyNe: "पानीमा उज्यालो पुग्नुअघिको घडीमा पूर्वी किनारबाट बनाइएको चित्र, जति बेला अन्नपूर्ण हिमशृङ्खला उज्यालो भइसकेको हुन्छ तर ताल भने अझै रातलाई समाइरहेको हुन्छ।",
    mediumEn: "Acrylic on canvas",
    mediumNe: "क्यानभासमा एक्रिलिक",
    category: await cat("paintings"),
    place: await plc("phewa-lake"),
    themes: [await thm("lakes-rivers-and-valleys"), await thm("himalaya-and-mountains")],
    widthCm: 90, heightCm: 60, year: 2026, priceNpr: 185000, sizeBand: "LARGE", status: "AVAILABLE",
  },
  {
    slugEn: "carved-window-patan",
    slugNe: "patanko-kath-ko-jhyal",
    titleEn: "Carved Window, Patan",
    titleNe: "काठको झ्याल, पाटन",
    storyEn: "A Newari window in the late afternoon, when the carving holds more shadow than wood.",
    storyNe: "दिउँसो ढल्केपछिको नेवारी झ्याल, जब काष्ठकलामा काठभन्दा छायाँ बढी देखिन्छ।",
    mediumEn: "Acrylic on canvas",
    mediumNe: "क्यानभासमा एक्रिलिक",
    category: await cat("paintings"),
    place: await plc("kathmandu-durbar-square"),
    themes: [await thm("heritage-and-architecture")],
    widthCm: 60, heightCm: 80, year: 2025, priceNpr: 142000, sizeBand: "MEDIUM", status: "SOLD",
  },
  {
    slugEn: "study-of-prayer-flags",
    slugNe: "lungdar-ko-adhyayan",
    titleEn: "Study of Prayer Flags",
    titleNe: "लुङदरको अध्ययन",
    storyEn: "An ink study made on a windy morning above the valley.",
    storyNe: "उपत्यकामाथि हावा चलेको एक बिहान बनाइएको मसीको अध्ययन।",
    mediumEn: "Ink on paper",
    mediumNe: "कागजमा मसी",
    category: await cat("sketches"),
    place: null,
    themes: [await thm("himalaya-and-mountains")],
    widthCm: 30, heightCm: 42, year: 2026, priceNpr: null, sizeBand: "SMALL", status: "AVAILABLE",
  },
];

for (const a of ARTWORKS) {
  await upsert("artworks", { slugEn: a.slugEn }, {
    ...a,
    artist: artist._id,
    type: "ORIGINAL",
    quantity: 1,
    physicalLocation: "STUDIO",
    translationStatus: "TRANSLATED",
    publishedAt: new Date(),
    deletedAt: null,
    images: [],
    variants: [],
    palette: [],
  });
}

const counts = {
  users: await db.collection("users").countDocuments(),
  artists: await db.collection("artists").countDocuments(),
  categories: await db.collection("categories").countDocuments(),
  themes: await db.collection("themes").countDocuments(),
  places: await db.collection("places").countDocuments(),
  artworks: await db.collection("artworks").countDocuments(),
};

console.log("Seeded:", counts);
console.log(`Admin login: ${admin.email} / ChangeMe123!`);

await mongoose.disconnect();
