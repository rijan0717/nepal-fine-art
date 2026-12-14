/**
 * Nepal's administrative geography and the delivery zones built on it.
 *
 * Pure data and pure functions — no database, no `server-only`. The checkout
 * form needs the province and district lists in the browser, and the order
 * action needs the rates on the server, and both must agree exactly or the
 * quote shown to the buyer is not the quote they are charged.
 *
 * District names are romanised Latin in both locales. Devanagari district
 * names are deliberately NOT guessed here: a misspelt place name on a
 * shipping label is worse than a Latin one, and this needs the artist's
 * review before it can be written (see PROGRESS.md, known issues).
 */

export const PROVINCES = [
  { code: "P1", nameEn: "Koshi", nameNe: "कोशी" },
  { code: "P2", nameEn: "Madhesh", nameNe: "मधेश" },
  { code: "P3", nameEn: "Bagmati", nameNe: "बागमती" },
  { code: "P4", nameEn: "Gandaki", nameNe: "गण्डकी" },
  { code: "P5", nameEn: "Lumbini", nameNe: "लुम्बिनी" },
  { code: "P6", nameEn: "Karnali", nameNe: "कर्णाली" },
  { code: "P7", nameEn: "Sudurpashchim", nameNe: "सुदूरपश्चिम" },
] as const;

export type ProvinceCode = (typeof PROVINCES)[number]["code"];

/** All 77 districts, grouped by province. */
export const DISTRICTS: Record<ProvinceCode, readonly string[]> = {
  P1: [
    "Bhojpur", "Dhankuta", "Ilam", "Jhapa", "Khotang", "Morang",
    "Okhaldhunga", "Panchthar", "Sankhuwasabha", "Solukhumbu", "Sunsari",
    "Taplejung", "Terhathum", "Udayapur",
  ],
  P2: [
    "Bara", "Dhanusha", "Mahottari", "Parsa", "Rautahat", "Saptari",
    "Sarlahi", "Siraha",
  ],
  P3: [
    "Bhaktapur", "Chitwan", "Dhading", "Dolakha", "Kathmandu",
    "Kavrepalanchok", "Lalitpur", "Makwanpur", "Nuwakot", "Ramechhap",
    "Rasuwa", "Sindhuli", "Sindhupalchok",
  ],
  P4: [
    "Baglung", "Gorkha", "Kaski", "Lamjung", "Manang", "Mustang", "Myagdi",
    "Nawalpur", "Parbat", "Syangja", "Tanahun",
  ],
  P5: [
    "Arghakhanchi", "Banke", "Bardiya", "Dang", "Eastern Rukum", "Gulmi",
    "Kapilvastu", "Palpa", "Parasi", "Pyuthan", "Rolpa", "Rupandehi",
  ],
  P6: [
    "Dailekh", "Dolpa", "Humla", "Jajarkot", "Jumla", "Kalikot", "Mugu",
    "Salyan", "Surkhet", "Western Rukum",
  ],
  P7: [
    "Achham", "Baitadi", "Bajhang", "Bajura", "Dadeldhura", "Darchula",
    "Doti", "Kailali", "Kanchanpur",
  ],
} as const;

export const ALL_DISTRICTS: readonly string[] = Object.values(DISTRICTS).flat();

export function provinceOf(district: string): ProvinceCode | null {
  for (const province of PROVINCES) {
    if (DISTRICTS[province.code].includes(district)) return province.code;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Zones and rates
// ---------------------------------------------------------------------------

export const ZONES = ["VALLEY", "DOMESTIC"] as const;
export type Zone = (typeof ZONES)[number];

/** The three Kathmandu Valley districts. Hand delivery, same courier day. */
const VALLEY_DISTRICTS = ["Kathmandu", "Lalitpur", "Bhaktapur"] as const;

/**
 * Commercial policy, in one place so the gallery can change it without
 * touching logic.
 *
 * These figures are PLACEHOLDERS standing in for the gallery's real courier
 * contract, and the cash-on-delivery ceiling is a risk decision rather than a
 * technical one. Both must be confirmed before launch — see PROGRESS.md.
 */
export const RATES: Record<
  Zone,
  { baseNpr: number; perExtraItemNpr: number; freeOverNpr: number | null }
> = {
  VALLEY: { baseNpr: 500, perExtraItemNpr: 250, freeOverNpr: 150_000 },
  DOMESTIC: { baseNpr: 1_200, perExtraItemNpr: 600, freeOverNpr: 250_000 },
};

export function zoneFor(district: string): Zone {
  return (VALLEY_DISTRICTS as readonly string[]).includes(district)
    ? "VALLEY"
    : "DOMESTIC";
}

export type ShippingQuote = {
  zone: Zone;
  amountNpr: number;
  free: boolean;
  etaEn: string;
  etaNe: string;
};

/**
 * What delivery costs. Deliberately a pure function of (district, items,
 * subtotal) so the checkout page and the order action compute the identical
 * figure from the identical inputs.
 */
export function quoteShipping(
  district: string,
  itemCount: number,
  subtotalNpr: number,
): ShippingQuote {
  const zone = zoneFor(district);
  const rate = RATES[zone];
  const free = rate.freeOverNpr !== null && subtotalNpr >= rate.freeOverNpr;

  const amountNpr = free
    ? 0
    : rate.baseNpr + Math.max(0, itemCount - 1) * rate.perExtraItemNpr;

  return {
    zone,
    amountNpr,
    free,
    etaEn: zone === "VALLEY" ? "2–3 working days" : "4–7 working days",
    etaNe: zone === "VALLEY" ? "२–३ कार्य दिन" : "४–७ कार्य दिन",
  };
}

/**
 * Cash on delivery, which is now the only way to pay.
 *
 * It used to be refused outside the Kathmandu Valley and above Rs 50,000,
 * with bank transfer carrying everything else. Bank transfer has been
 * removed, so those bounds would no longer narrow a CHOICE — they would
 * decide whether a piece can be bought at all, and most of the catalogue
 * is over Rs 50,000. The restriction is gone on the gallery's instruction
 * (12/12/2026).
 *
 * The risk the ceiling controlled has not gone anywhere: an unpaid courier
 * returning a large original across the country is a loss the gallery
 * absorbs. That is now a matter for the courier contract and for who the
 * gallery agrees to ship to, not for this function.
 *
 * Kept as a function, called where it always was, so reinstating a bound
 * is one edit here rather than an archaeology exercise.
 */
export function codAvailable(): boolean {
  return true;
}

/** Nepali mobile numbers: 10 digits beginning 97/98, optionally +977. A
 *  landline is accepted too, since older buyers still give one. */
export function isValidNepaliPhone(raw: string): boolean {
  const digits = raw.replace(/[\s()-]/g, "").replace(/^\+?977/, "");
  return /^9[678]\d{8}$/.test(digits) || /^0?\d{7,9}$/.test(digits);
}
