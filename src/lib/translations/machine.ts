import "server-only";
import { GLOSSARY } from "@/lib/glossary/terms";

/**
 * Machine translation — English to Nepali, as a DRAFT only.
 *
 * WHY THIS IS NOT "THE TRANSLATION". Section 6.4 makes a person's review a
 * gate before Nepali copy is published, and nothing here changes that. What
 * this does is remove the blank page: a translator opens a record and finds
 * a draft to correct instead of an empty box, which is the difference
 * between a queue that gets worked through and one that does not.
 *
 * So every call site treats the result as untrusted text that a human will
 * edit. It is never written straight into a record, never marks anything
 * TRANSLATED, and certainly never REVIEWED.
 *
 * PROVIDERS. Pluggable, exactly like the email transport, and `none` by
 * default so a deployment without a key behaves predictably rather than
 * erroring in a form:
 *
 *   - `anthropic` — the default where ANTHROPIC_API_KEY is set. Preferred
 *     because the hard part of this particular job is vocabulary, not
 *     grammar: a generic engine renders "paubha" as "scroll", "price on
 *     request" as a literal phrase, and "reservation" as a hotel booking.
 *     A model can be handed the glossary and the house tone, and this one
 *     is.
 *   - `google` — Google Cloud Translation v2, for a deployment that already
 *     has a Google key. It does support Nepali.
 *   - `none` — no provider configured. Returns null and the button that
 *     calls it is not rendered.
 *
 *   - `nllb` — NLLB-200 running locally behind a small HTTP service. No
 *     key, no cost, nothing leaves the machine, and 200 languages. Set
 *     NLLB_ENDPOINT to where it is listening. This is the recommendation
 *     for a gallery that does not want a third-party bill or a third party
 *     reading unpublished copy.
 *
 * DeepL is deliberately absent: it does not support Nepali at all.
 */

export type MachineProvider = "anthropic" | "google" | "nllb" | "none";

/**
 * A language this site can draft into.
 *
 * Three names because three different systems need three different spellings
 * of the same language, and conflating them is how a translation ends up
 * tagged as the wrong language in the HTML:
 *
 *   - `bcp47` is what goes in `lang`, `hreflang` and Google's API;
 *   - `nllb` is NLLB-200's own code, which carries the SCRIPT as well as
 *     the language — "npi_Deva", not "ne" — because the same language can
 *     be written in more than one script and NLLB will give you whichever
 *     you ask for;
 *   - `englishName` is what an LLM prompt reads best.
 */
export type TargetLanguage = {
  bcp47: string;
  nllb: string;
  englishName: string;
  /** True for right-to-left scripts, so the renderer can set `dir`. */
  rtl?: boolean;
};

export function machineProvider(): MachineProvider {
  const explicit = process.env.TRANSLATE_PROVIDER?.trim().toLowerCase();
  if (
    explicit === "anthropic" ||
    explicit === "google" ||
    explicit === "nllb" ||
    explicit === "none"
  ) {
    return explicit;
  }
  if (process.env.NLLB_ENDPOINT) return "nllb";
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  if (process.env.GOOGLE_TRANSLATE_API_KEY) return "google";
  return "none";
}

export function machineTranslationEnabled(): boolean {
  return machineProvider() !== "none";
}

export type DraftResult =
  | { ok: true; text: string; provider: MachineProvider }
  | { ok: false; error: string };

/**
 * The house glossary, as instruction.
 *
 * Only the terms that actually appear, and only their Devanagari form —
 * handing the model the whole file would spend the context window on
 * definitions it does not need. This is what stops "paubha" coming back as
 * "painting".
 */
function glossaryLines(source: string): string {
  const lower = source.toLowerCase();
  return GLOSSARY.filter(
    (term) => term.devanagari && lower.includes(term.termEn.toLowerCase()),
  )
    .map((term) => `- ${term.termEn} → ${term.devanagari}`)
    .join("\n");
}

const HOUSE_RULES = [
  "Write Nepali as a Nepali gallery would write it, not as a translation of English word order.",
  "Keep the gallery's own name and any artist's name in Latin script.",
  "Keep numbers, measurements and currency figures exactly as given.",
  "Do not add, explain or soften anything that is not in the source.",
  "Return only the translation. No preamble, no quotes, no notes.",
].join("\n");

/**
 * One field, drafted.
 *
 * `context` says what the text IS — "the title of a painting", "a refund
 * term" — because the same English sentence is translated differently in a
 * caption and in a contract, and the model cannot see the page.
 */
export async function draftTranslation(
  source: string,
  context: string,
  target: TargetLanguage,
): Promise<DraftResult> {
  const text = source.trim();
  if (!text) return { ok: false, error: "There is nothing to translate." };
  if (text.length > 6000) {
    return { ok: false, error: "That text is too long to draft in one go." };
  }

  const provider = machineProvider();

  try {
    switch (provider) {
      case "anthropic":
        return {
          ok: true,
          text: await viaAnthropic(text, context, target),
          provider,
        };
      case "google":
        return { ok: true, text: await viaGoogle(text, target), provider };
      case "nllb":
        return { ok: true, text: await viaNllb(text, target), provider };
      default:
        return { ok: false, error: "No translation provider is configured." };
    }
  } catch (error) {
    // Never throw into a form. A draft is a convenience; failing to produce
    // one must leave the translator exactly where they were.
    return {
      ok: false,
      error:
        error instanceof Error
          ? `The draft could not be produced: ${error.message}`
          : "The draft could not be produced.",
    };
  }
}

async function viaAnthropic(
  text: string,
  context: string,
  target: TargetLanguage,
): Promise<string> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("ANTHROPIC_API_KEY is not set.");

  const glossary = glossaryLines(text);

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
    },
    // A translator is waiting on this with a form open, so it fails fast
    // rather than hanging the page.
    signal: AbortSignal.timeout(30_000),
    body: JSON.stringify({
      model: process.env.TRANSLATE_MODEL?.trim() || "claude-sonnet-5",
      max_tokens: 4000,
      system: [
        `You translate gallery copy from English into ${target.englishName} for a fine art gallery in Kathmandu.`,
        HOUSE_RULES,
        glossary ? `Use these established terms:\n${glossary}` : "",
      ]
        .filter(Boolean)
        .join("\n\n"),
      messages: [
        {
          role: "user",
          content: `This text is ${context}. Translate it into Nepali.\n\n${text}`,
        },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`the API answered ${response.status}`);
  }

  const body = (await response.json()) as {
    content?: { type: string; text?: string }[];
  };

  const out = (body.content ?? [])
    .filter((block) => block.type === "text")
    .map((block) => block.text ?? "")
    .join("")
    .trim();

  if (!out) throw new Error("the API returned nothing");
  return out;
}

async function viaGoogle(
  text: string,
  target: TargetLanguage,
): Promise<string> {
  const key = process.env.GOOGLE_TRANSLATE_API_KEY;
  if (!key) throw new Error("GOOGLE_TRANSLATE_API_KEY is not set.");

  const response = await fetch(
    `https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(key)}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      signal: AbortSignal.timeout(30_000),
      body: JSON.stringify({
        q: text,
        source: "en",
        target: target.bcp47,
        format: "text",
      }),
    },
  );

  if (!response.ok) throw new Error(`the API answered ${response.status}`);

  const body = (await response.json()) as {
    data?: { translations?: { translatedText?: string }[] };
  };

  const out = body.data?.translations?.[0]?.translatedText?.trim();
  if (!out) throw new Error("the API returned nothing");
  return out;
}

/**
 * NLLB-200, over a local HTTP service.
 *
 * The model is PyTorch and this application is Node, so it is not loaded in
 * process. `scripts/nllb-server.py` is a twenty-line FastAPI wrapper around
 * the published weights; NLLB_ENDPOINT points at it. Keeping it behind HTTP
 * also means the gallery can move it to a machine with a GPU later without
 * anything here changing.
 *
 * It takes NLLB's own language codes, which include the script. Sending
 * "ne" where it expects "npi_Deva" does not error — it quietly translates
 * into something else, which is the worst failure an MT call can have, so
 * the code comes from the language table rather than from a caller.
 */
async function viaNllb(text: string, target: TargetLanguage): Promise<string> {
  let endpoint = process.env.NLLB_ENDPOINT?.trim();
  while (endpoint?.endsWith("/")) endpoint = endpoint.slice(0, -1);
  if (!endpoint) throw new Error("NLLB_ENDPOINT is not set.");

  const response = await fetch(`${endpoint}/translate`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    // Local inference on CPU is slow — a long story can take most of a
    // minute — so this is more patient than the hosted providers.
    signal: AbortSignal.timeout(120_000),
    body: JSON.stringify({ text, source: "eng_Latn", target: target.nllb }),
  });

  if (!response.ok) throw new Error(`the service answered ${response.status}`);

  const body = (await response.json()) as { translation?: string };
  const out = body.translation?.trim();
  if (!out) throw new Error("the service returned nothing");
  return out;
}
