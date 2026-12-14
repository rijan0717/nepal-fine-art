import { config } from "dotenv";
import mongoose from "mongoose";

/*
  `.env.local` first, then `.env`.

  Next reads `.env.local` and nothing else on a development machine, so
  that is where `MONGODB_URI` actually lives — a script that loads only
  `.env`, as `dotenv/config` does, stops with "MONGODB_URI is not set"
  on a machine where the application itself is running perfectly well.
  Neither file overrides a variable already in the environment, so a
  deployment that exports its own is still the one that wins.
*/
config({ path: ".env.local" });
config();

/**
 * Thirty more works for the gallery.
 *
 * SEPARATE FROM `seed.mjs` ON PURPOSE. That script builds the world —
 * users, the artist, categories, themes, places — and is the thing you
 * run on an empty database. This one only adds catalogue, so it can be
 * run against a database that is already in use without touching an
 * account or a taxonomy, and run twice without doubling anything.
 *
 * Everything here is placeholder content following the same structure as
 * the original eight. The Nepali has NOT been reviewed by a Nepali
 * speaker; it is replaced during content entry, as the note at the top
 * of seed.mjs says of its own.
 *
 *   npm run db:seed:artworks
 */

const URI = process.env.MONGODB_URI;
if (!URI) {
  console.error(
    "MONGODB_URI is not set. Add it to .env.local, e.g. mongodb://127.0.0.1:27017/nepal_fine_art",
  );
  process.exit(1);
}

/**
 * The photographs the site already ships.
 *
 * Six studio previews in `public/previews`, dealt round the thirty. A
 * card with no image at all is a grey box, and a grey box is the one
 * thing that makes a seeded gallery impossible to judge the layout of.
 */
const PREVIEWS = [
  "/previews/himalaya-dawn.webp",
  "/previews/phewa-lake.webp",
  "/previews/patan-heritage.webp",
  "/previews/boudhanath-dusk.webp",
  "/previews/village-hills.webp",
  "/previews/sketchbook-study.webp",
];

/** Places these works are of, added if the database has not got them. */
const PLACES = [
  ["bhaktapur-durbar-square", "bhaktapur-darbar-chhetra", "Bhaktapur Durbar Square", "भक्तपुर दरबार क्षेत्र", "Bagmati", "Bhaktapur", 27.6722, 85.4298],
  ["patan-durbar-square", "patan-darbar-chhetra", "Patan Durbar Square", "पाटन दरबार क्षेत्र", "Bagmati", "Lalitpur", 27.6726, 85.3250],
  ["lumbini", "lumbini", "Lumbini", "लुम्बिनी", "Lumbini", "Rupandehi", 27.4833, 83.2761],
  ["chitwan", "chitwan", "Chitwan", "चितवन", "Bagmati", "Chitwan", 27.5291, 84.3542],
  ["everest-region", "sagarmatha-chhetra", "Everest Region", "सगरमाथा क्षेत्र", "Koshi", "Solukhumbu", 27.9881, 86.9250],
  ["mustang", "mustang", "Mustang", "मुस्ताङ", "Gandaki", "Mustang", 29.1800, 83.9311],
  ["rara-lake", "rara-tal", "Rara Lake", "रारा ताल", "Karnali", "Mugu", 29.5268, 82.0880],
  ["janakpur", "janakpur", "Janakpur", "जनकपुर", "Madhesh", "Dhanusha", 26.7288, 85.9266],
  ["ilam", "ilam", "Ilam", "इलाम", "Koshi", "Ilam", 26.9094, 87.9286],
  ["gosaikunda", "gosaikunda", "Gosaikunda", "गोसाईंकुण्ड", "Bagmati", "Rasuwa", 28.0833, 85.4167],
];

/**
 * Thirty works, as rows rather than objects.
 *
 * [slugEn, slugNe, titleEn, titleNe, summaryEn, summaryNe, mediumEn,
 *  mediumNe, category, place, themes, w, h, year, priceNpr, compareAtNpr,
 *  status]
 *
 * A row is easier to scan for a gap than thirty copies of the same
 * eighteen keys, and a gap in seed data is the commonest reason a page
 * looks wrong for a reason that is not the page's fault.
 */
const ROWS = [
  ["morning-over-ama-dablam", "ama-dablam-ko-bihani", "Morning over Ama Dablam", "आमा दब्लमको बिहानी", "The ridge comes out of the dark a quarter of an hour before the valley does.", "उपत्यकाभन्दा पन्ध्र मिनेट अगाडि धार अँध्यारोबाट बाहिर निस्कन्छ।", "Acrylic on canvas", "क्यानभासमा एक्रिलिक", "paintings", "everest-region", ["himalaya-and-mountains"], 110, 75, 2026, 240000, null, "AVAILABLE"],
  ["mustang-wind", "mustang-ko-hawa", "Mustang Wind", "मुस्ताङको हावा", "Nothing in this landscape is soft, including the light.", "यस भूदृश्यमा केही पनि नरम छैन — उज्यालो पनि होइन।", "Acrylic on canvas", "क्यानभासमा एक्रिलिक", "paintings", "mustang", ["himalaya-and-mountains", "village-life-and-people"], 95, 65, 2025, 198000, 225000, "AVAILABLE"],
  ["rara-in-october", "rara-asojma", "Rara in October", "असोजमा रारा", "The clearest water in the country, painted on the one still afternoon of the trip.", "देशकै सबैभन्दा सफा पानी, यात्राको एक मात्र शान्त दिउँसोमा बनाइएको।", "Oil on canvas", "क्यानभासमा तेल रङ", "paintings", "rara-lake", ["lakes-rivers-and-valleys"], 100, 70, 2025, 215000, null, "AVAILABLE"],
  ["gosaikunda-pilgrims", "gosaikunda-ka-jatri", "Gosaikunda Pilgrims", "गोसाईंकुण्डका यात्री", "Janai Purnima, and a queue of people at four thousand metres.", "जनै पूर्णिमा, र चार हजार मिटरमा मानिसहरूको लाम।", "Acrylic on board", "बोर्डमा एक्रिलिक", "paintings", "gosaikunda", ["festivals-and-celebrations", "himalaya-and-mountains"], 80, 60, 2024, 134000, null, "SOLD"],
  ["bhaktapur-potters-square", "bhaktapur-kumhale-tol", "Potters' Square, Bhaktapur", "कुम्हाले टोल, भक्तपुर", "Clay drying in rows, and the square laid out around the work rather than the other way round.", "पङ्क्तिबद्ध सुकिरहेको माटो, र कामकै वरिपरि मिलाइएको चोक।", "Acrylic on canvas", "क्यानभासमा एक्रिलिक", "paintings", "bhaktapur-durbar-square", ["heritage-and-architecture", "village-life-and-people"], 85, 60, 2026, 176000, null, "AVAILABLE"],
  ["patan-courtyard-rain", "patan-ko-chowk-varsa", "Patan Courtyard, Rain", "पाटनको चोक, वर्षा", "A monsoon afternoon, when the stone darkens and the carving comes forward.", "मनसुनको दिउँसो, जब ढुङ्गा गाढा हुन्छ र काष्ठकला अगाडि आउँछ।", "Oil on canvas", "क्यानभासमा तेल रङ", "paintings", "patan-durbar-square", ["heritage-and-architecture"], 70, 90, 2025, 188000, null, "AVAILABLE"],
  ["lumbini-morning-walk", "lumbini-bihani-pad", "Lumbini, Morning Walk", "लुम्बिनी, बिहानको पदयात्रा", "The garden before the coaches arrive.", "बस आउनुअघिको बगैँचा।", "Acrylic on canvas", "क्यानभासमा एक्रिलिक", "paintings", "lumbini", ["heritage-and-architecture"], 90, 60, 2024, 152000, null, "AVAILABLE"],
  ["chitwan-grassland", "chitwan-ko-ghansya-maidan", "Chitwan Grassland", "चितवनको घाँसे मैदान", "Elephant grass over head height, and everything in it heard rather than seen.", "टाउकोभन्दा अग्लो हात्तीघाँस, र भित्रका सबै कुरा देखिनुभन्दा सुनिने।", "Acrylic on canvas", "क्यानभासमा एक्रिलिक", "paintings", "chitwan", ["lakes-rivers-and-valleys"], 120, 80, 2026, 228000, 260000, "AVAILABLE"],
  ["janakpur-wall-painting", "janakpur-ko-bhitte-chitra", "Janakpur Wall Painting", "जनकपुरको भित्ते चित्र", "A study after the Mithila painters, made in their own courtyard.", "मिथिला चित्रकारहरूको शैलीमा, तिनकै आँगनमा बनाइएको अध्ययन।", "Ink and gouache on paper", "कागजमा मसी र गुवास", "sketches", "janakpur", ["village-life-and-people", "sketchbook-and-studies"], 35, 50, 2025, 46000, null, "AVAILABLE"],
  ["ilam-tea-slopes", "ilam-ko-chiya-bagan", "Ilam Tea Slopes", "इलामको चिया बगान", "Green on green on green, and a line of pickers to give it a scale.", "हरियोमाथि हरियो, र नाप दिने टिप्नेहरूको एक लहर।", "Oil on canvas", "क्यानभासमा तेल रङ", "paintings", "ilam", ["village-life-and-people"], 100, 65, 2024, 165000, null, "RESERVED"],
  ["dashain-swing", "dashain-ko-ping", "Dashain Swing", "दशैँको पिङ", "Bamboo, rope and a fortnight of the village's children.", "बाँस, डोरी र गाउँका बालबालिकाको पन्ध्र दिन।", "Acrylic on board", "बोर्डमा एक्रिलिक", "paintings", null, ["festivals-and-celebrations", "village-life-and-people"], 60, 80, 2025, 118000, null, "AVAILABLE"],
  ["tihar-lights", "tiharka-batti", "Tihar Lights", "तिहारका बत्ती", "A doorway counted out in oil lamps.", "दियोले गनिएको एउटा ढोका।", "Acrylic on canvas", "क्यानभासमा एक्रिलिक", "paintings", null, ["festivals-and-celebrations"], 55, 75, 2026, 124000, null, "AVAILABLE"],
  ["holi-in-basantapur", "basantapurma-holi", "Holi in Basantapur", "बसन्तपुरमा होली", "Painted from memory, which is the only way anyone sees this day.", "सम्झनाबाट बनाइएको — यो दिन हेर्ने एक मात्र तरिका त्यही हो।", "Acrylic on canvas", "क्यानभासमा एक्रिलिक", "paintings", "kathmandu-durbar-square", ["festivals-and-celebrations"], 90, 90, 2024, 196000, null, "SOLD"],
  ["teej-red", "teej-rato", "Teej Red", "तीजको रातो", "One colour, and the whole street wearing it.", "एउटै रङ, र सिंगो गल्लीले त्यही लगाएको।", "Oil on canvas", "क्यानभासमा तेल रङ", "paintings", null, ["festivals-and-celebrations"], 75, 100, 2025, 184000, null, "AVAILABLE"],
  ["newari-doorway", "newari-dhoka", "Newari Doorway", "नेवारी ढोका", "Four hundred years of hands on one piece of wood.", "एउटै काठमा चार सय वर्षका हातहरू।", "Ink on paper", "कागजमा मसी", "sketches", "patan-durbar-square", ["heritage-and-architecture", "sketchbook-and-studies"], 30, 45, 2026, 38000, null, "AVAILABLE"],
  ["stone-tap-study", "dhunge-dhara-ko-adhyayan", "Stone Tap, Study", "ढुङ्गेधाराको अध्ययन", "Still running, and still the only water on this street some mornings.", "अझै बगिरहेको, र कुनै बिहान यो गल्लीको एक मात्र पानी।", "Charcoal on paper", "कागजमा चारकोल", "sketches", "patan-durbar-square", ["heritage-and-architecture", "sketchbook-and-studies"], 32, 44, 2025, 34000, null, "AVAILABLE"],
  ["porter-on-the-pass", "bhanjyangko-bhariya", "Porter on the Pass", "भञ्ज्याङको भरिया", "Eighty kilos, and a pace nobody following him can keep.", "असी किलो, र पछि लाग्नेले धान्न नसक्ने गति।", "Acrylic on board", "बोर्डमा एक्रिलिक", "paintings", "everest-region", ["village-life-and-people", "himalaya-and-mountains"], 65, 85, 2024, 142000, null, "AVAILABLE"],
  ["morning-market-asan", "asan-ko-bihani-bajar", "Morning Market, Asan", "असनको बिहानी बजार", "Six lanes meeting, and every one of them carrying something.", "छवटा गल्ली भेटिने ठाउँ, र हरेकले केही न केही बोकेको।", "Oil on canvas", "क्यानभासमा तेल रङ", "paintings", "kathmandu-durbar-square", ["village-life-and-people"], 110, 70, 2026, 232000, null, "AVAILABLE"],
  ["ploughing-before-rain", "varsa-aghi-khet-jotdai", "Ploughing Before Rain", "वर्षा अघि खेत जोत्दै", "The week the whole hillside is working at once.", "सिङ्गो पाखो एकैपटक काममा लाग्ने हप्ता।", "Acrylic on canvas", "क्यानभासमा एक्रिलिक", "paintings", null, ["village-life-and-people"], 95, 60, 2025, 158000, null, "AVAILABLE"],
  ["grandmother-at-the-window", "jhyalma-hajurama", "Grandmother at the Window", "झ्यालमा हजुरआमा", "She sat for twenty minutes and then went back to work.", "बीस मिनेट बस्नुभयो, अनि फेरि काममा फर्कनुभयो।", "Oil on canvas", "क्यानभासमा तेल रङ", "paintings", null, ["village-life-and-people"], 50, 70, 2024, 112000, null, "SOLD"],
  ["langtang-after-snow", "hiupachi-langtang", "Langtang After Snow", "हिउँपछि लाङटाङ", "Two days of white, and then this.", "दुई दिनको सेतो, अनि यो।", "Acrylic on canvas", "क्यानभासमा एक्रिलिक", "paintings", "gosaikunda", ["himalaya-and-mountains"], 120, 75, 2026, 254000, null, "AVAILABLE"],
  ["bagmati-at-dawn", "bihani-ko-bagmati", "Bagmati at Dawn", "बिहानीको बागमती", "The river as it is, not as the photographs of it are.", "नदी जस्तो छ त्यस्तै — तस्बिरमा देखिने जस्तो होइन।", "Oil on canvas", "क्यानभासमा तेल रङ", "paintings", "kathmandu-durbar-square", ["lakes-rivers-and-valleys"], 100, 60, 2025, 174000, null, "AVAILABLE"],
  ["terraces-in-july", "saunma-tari-khet", "Terraces in July", "साउनमा तरी खेत", "Water on every step of the hill, and the sky in all of it.", "पहाडको हरेक खुड्किलोमा पानी, र त्यसभित्र सिङ्गो आकाश।", "Acrylic on canvas", "क्यानभासमा एक्रिलिक", "paintings", null, ["village-life-and-people", "lakes-rivers-and-valleys"], 115, 70, 2026, 221000, 249000, "AVAILABLE"],
  ["fishtail-reflection", "machhapuchhre-ko-chhaya", "Fishtail, Reflection", "माछापुच्छ्रेको छाया", "The same peak twice, and the lower one harder to paint.", "एउटै शिखर दुई पटक, र तलको बनाउन गाह्रो।", "Acrylic on canvas", "क्यानभासमा एक्रिलिक", "paintings", "phewa-lake", ["himalaya-and-mountains", "lakes-rivers-and-valleys"], 90, 90, 2025, 206000, null, "AVAILABLE"],
  ["boats-at-barahi", "barahi-ka-dunga", "Boats at Barahi", "बाराहीका डुङ्गा", "Painted while waiting for a boat that was in no hurry.", "हतार नभएको डुङ्गा पर्खँदा बनाइएको।", "Watercolour on paper", "कागजमा जलरङ", "sketches", "phewa-lake", ["lakes-rivers-and-valleys", "sketchbook-and-studies"], 38, 28, 2024, 42000, null, "AVAILABLE"],
  ["monastery-steps", "gumbako-bhyarang", "Monastery Steps", "गुम्बाको भर्याङ", "Worn in the middle, as every set of steps worth drawing is.", "बीचमा घिसिएको — चित्र बनाउन लायक हरेक भर्याङ जस्तै।", "Charcoal on paper", "कागजमा चारकोल", "sketches", "everest-region", ["heritage-and-architecture", "sketchbook-and-studies"], 30, 42, 2026, 36000, null, "AVAILABLE"],
  ["marigold-sellers", "sayapatri-bechne", "Marigold Sellers", "सयपत्री बेच्नेहरू", "A week of the year when this is the only thing anyone is buying.", "वर्षको त्यो हप्ता, जब सबैले किन्ने यही मात्र हो।", "Acrylic on board", "बोर्डमा एक्रिलिक", "paintings", null, ["festivals-and-celebrations", "village-life-and-people"], 70, 50, 2025, 108000, null, "AVAILABLE"],
  ["kumari-window", "kumariko-jhyal", "Kumari Window", "कुमारीको झ्याल", "Nobody draws the window. They draw the waiting.", "कसैले झ्याल बनाउँदैन — पर्खाइ बनाउँछन्।", "Ink and wash on paper", "कागजमा मसी र वास", "sketches", "kathmandu-durbar-square", ["heritage-and-architecture", "sketchbook-and-studies"], 28, 40, 2024, null, null, "AVAILABLE"],
  ["prayer-wheels-in-motion", "ghumdai-garekaa-maanee", "Prayer Wheels in Motion", "घुम्दै गरेका माने", "Thirty wheels, one hand, and a blur that is the point of the picture.", "तीस वटा माने, एउटै हात, र चित्रकै मर्म बनेको धमिलोपन।", "Acrylic on canvas", "क्यानभासमा एक्रिलिक", "paintings", "everest-region", ["heritage-and-architecture"], 80, 55, 2026, 148000, null, "AVAILABLE"],
  ["last-light-on-the-terai", "taraima-antim-ujyalo", "Last Light on the Terai", "तराईमा अन्तिम उज्यालो", "Flat country takes the longest to let go of the day.", "समतल भूभागले दिनलाई सबैभन्दा ढिलो छाड्छ।", "Oil on canvas", "क्यानभासमा तेल रङ", "paintings", "chitwan", ["lakes-rivers-and-valleys"], 130, 70, 2025, 268000, null, "AVAILABLE"],
];

/**
 * The checks this script will not seed past.
 *
 * Seed data is where a negative price, a zero-sized canvas or a status
 * nobody handles gets into a database, because nothing between here and
 * the collection is looking. The shop's own rules are enforced on the
 * admin form and in the model; this puts the same ones in front of the
 * only other way rows arrive.
 */
const STATUSES = ["DRAFT", "AVAILABLE", "RESERVED", "SOLD", "ARCHIVED"];

function check(row) {
  const [slugEn, , titleEn, , , , , , , , , w, h, year, price, compareAt, status] = row;

  const fail = (why) => {
    throw new Error(`${slugEn}: ${why}`);
  };

  if (!slugEn || !titleEn) fail("needs a slug and an English title");
  if (!(w > 0) || !(h > 0)) fail("width and height must be above zero");
  if (!(year >= 1900 && year <= new Date().getFullYear() + 1)) {
    fail(`year ${year} is not a year this gallery can have painted in`);
  }
  if (price !== null && !(price > 0)) {
    fail("a price must be above zero — use null for price on request");
  }
  if (compareAt !== null && !(compareAt > price)) {
    fail("a “was” price at or below the price is not a discount");
  }
  if (!STATUSES.includes(status)) fail(`unknown status ${status}`);
}

/** Portrait, landscape or square, from the canvas rather than by hand. */
function orientationOf(w, h) {
  if (Math.abs(w - h) / Math.max(w, h) < 0.05) return "SQUARE";
  return w > h ? "LANDSCAPE" : "PORTRAIT";
}

/** The same bands the catalogue filters by. */
function sizeBandOf(w, h) {
  const longest = Math.max(w, h);
  if (longest <= 45) return "SMALL";
  if (longest <= 95) return "MEDIUM";
  return "LARGE";
}

const client = await mongoose.connect(URI);
const db = client.connection.db;

console.log("Adding artworks to", URI.replace(/\/\/[^@]*@/, "//"));

for (const row of ROWS) check(row);
console.log(`${ROWS.length} rows checked.`);

const artist = await db.collection("artists").findOne({});
if (!artist) {
  console.error("No artist found. Run `npm run db:seed` first.");
  process.exit(1);
}

const now = new Date();

for (const [slugEn, slugNe, nameEn, nameNe, province, district, latitude, longitude] of PLACES) {
  await db.collection("places").updateOne(
    { slugEn },
    {
      $setOnInsert: {
        slugEn, slugNe, nameEn, nameNe, province, district, latitude, longitude,
        createdAt: now,
      },
      $set: { updatedAt: now },
    },
    { upsert: true },
  );
}

const idBySlug = async (collection) => {
  const docs = await db.collection(collection).find({}).toArray();
  return new Map(docs.map((doc) => [doc.slugEn, doc._id]));
};

const categories = await idBySlug("categories");
const themes = await idBySlug("themes");
const places = await idBySlug("places");

let added = 0;
let updated = 0;

for (const [index, row] of ROWS.entries()) {
  const [
    slugEn, slugNe, titleEn, titleNe, summaryEn, summaryNe,
    mediumEn, mediumNe, categorySlug, placeSlug, themeSlugs,
    widthCm, heightCm, year, priceNpr, compareAtNpr, status,
  ] = row;

  const category = categories.get(categorySlug);
  if (!category) throw new Error(`${slugEn}: no category "${categorySlug}"`);

  const themeIds = themeSlugs.map((slug) => {
    const id = themes.get(slug);
    if (!id) throw new Error(`${slugEn}: no theme "${slug}"`);
    return id;
  });

  const place = placeSlug ? places.get(placeSlug) ?? null : null;
  if (placeSlug && !place) throw new Error(`${slugEn}: no place "${placeSlug}"`);

  // Two photographs each, so the card's hover slideshow has something to
  // slide between. Dealt from the pool by position, which keeps the grid
  // from being six of the same picture in a row.
  const images = [0, 1].map((offset) => {
    const url = PREVIEWS[(index + offset) % PREVIEWS.length];
    return {
      url,
      thumbUrl: url,
      blurDataUrl: null,
      focalX: 0.5,
      focalY: 0.5,
      altEn: `${titleEn} by Bishnu Shree`,
      altNe: `${titleNe} — बिष्णु श्री`,
      position: offset,
    };
  });

  const existing = await db.collection("artworks").findOne({ slugEn });

  await db.collection("artworks").updateOne(
    { slugEn },
    {
      $setOnInsert: {
        slugEn, slugNe, titleEn, titleNe,
        summaryEn, summaryNe,
        storyEn: summaryEn, storyNe: summaryNe,
        mediumEn, mediumNe,
        artist: artist._id,
        category,
        place,
        themes: themeIds,
        type: "ORIGINAL",
        quantity: 1,
        widthCm, heightCm, year,
        priceNpr,
        compareAtNpr,
        status,
        orientation: orientationOf(widthCm, heightCm),
        sizeBand: sizeBandOf(widthCm, heightCm),
        physicalLocation: "STUDIO",
        translationStatus: "TRANSLATED",
        publishedAt: now,
        deletedAt: null,
        images,
        variants: [],
        palette: [],
        badges: [],
        createdAt: now,
      },
      $set: { updatedAt: now },
    },
    { upsert: true },
  );

  if (existing) updated += 1;
  else added += 1;
}

console.log(
  `Done. ${added} added, ${updated} already present and left alone.`,
  `Catalogue now holds ${await db.collection("artworks").countDocuments()} works.`,
);

await mongoose.disconnect();
