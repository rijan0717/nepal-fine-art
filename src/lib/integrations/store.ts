import "server-only";
import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  scryptSync,
} from "node:crypto";
import { connectDb, Setting } from "@/lib/db";
import {
  INTEGRATION_FIELDS,
  integrationField,
  integrationSettingKey,
} from "./catalogue";

/**
 * Where the gallery's own keys are kept.
 *
 * ENCRYPTED AT REST, and deliberately so. A Resend key sends mail as the
 * gallery; a Google client secret is half of what is needed to sign in as
 * one of its customers. Those do not belong in a collection that is read
 * by a dozen queries, dumped by `mongodump`, and copied to a laptop
 * whenever somebody restores a backup to look at something.
 *
 * AES-256-GCM, with the key derived from AUTH_SECRET — which the
 * application already refuses to start without, so this adds no new
 * configuration. GCM rather than CBC because it authenticates as well as
 * encrypts: a ciphertext edited in the database fails to decrypt instead
 * of decrypting to something else.
 *
 * THE TRADE, STATED PLAINLY: this protects a leaked database dump, not a
 * compromised server. Anything that can read AUTH_SECRET can read these.
 * Rotating AUTH_SECRET makes every stored key undecryptable, and the
 * screen then reports them as needing to be entered again rather than
 * pretending they are still there.
 */

const SCHEME = "v1";

function encryptionKey(): Buffer {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error(
      "AUTH_SECRET is missing or too short, so integration keys cannot be encrypted.",
    );
  }
  // A fixed salt: the point is to stretch one long-lived application secret
  // into a distinct encryption key, not to resist a password guess.
  return scryptSync(secret, "integration-keys", 32);
}

function encrypt(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [
    SCHEME,
    iv.toString("base64"),
    cipher.getAuthTag().toString("base64"),
    body.toString("base64"),
  ].join(".");
}

/** Null for anything that is not a value this build wrote and can still read. */
function decrypt(stored: unknown): string | null {
  if (typeof stored !== "string") return null;
  const [scheme, iv, tag, body] = stored.split(".");
  if (scheme !== SCHEME || !iv || !tag || !body) return null;

  try {
    const decipher = createDecipheriv(
      "aes-256-gcm",
      encryptionKey(),
      Buffer.from(iv, "base64"),
    );
    decipher.setAuthTag(Buffer.from(tag, "base64"));
    return (
      decipher.update(Buffer.from(body, "base64")).toString("utf8") +
      decipher.final("utf8")
    );
  } catch {
    // A rotated AUTH_SECRET, or a value somebody edited by hand. Either way
    // this is no longer a key, and saying so is better than throwing inside
    // whatever happened to ask.
    return null;
  }
}

export type IntegrationValues = Record<string, string>;

/**
 * Every stored key, decrypted.
 *
 * Never cached. Next's cache is a store on disk, and these are secrets; a
 * provider key written into a cache entry outlives the request that read
 * it. The callers are a once-a-minute email worker and the OAuth routes,
 * so one indexed read is not worth the risk.
 */
export async function readIntegrationValues(): Promise<IntegrationValues> {
  await connectDb();

  const docs = await Setting.find({
    key: { $in: INTEGRATION_FIELDS.map((f) => integrationSettingKey(f.key)) },
  })
    .select("key value")
    .lean<{ key: string; value: unknown }[]>();

  const values: IntegrationValues = {};
  for (const doc of docs) {
    const key = doc.key.replace(/^integration:/, "");
    const plain = decrypt(doc.value);
    if (plain) values[key] = plain;
  }
  return values;
}

/**
 * One key, from the database first and the environment second.
 *
 * The order matters: the database is the one the gallery can edit, so a
 * value entered on the admin screen has to beat a stale one baked into a
 * deployment, or saving would appear to do nothing.
 */
export function resolveIntegration(
  values: IntegrationValues,
  key: string,
): string | null {
  const stored = values[key]?.trim();
  if (stored) return stored;

  const field = integrationField(key);
  const fromEnv = field ? process.env[field.env]?.trim() : undefined;
  return fromEnv || null;
}

/** Where a resolved value came from, for the admin screen to report. */
export function integrationSource(
  values: IntegrationValues,
  key: string,
): "database" | "environment" | null {
  if (values[key]?.trim()) return "database";
  const field = integrationField(key);
  return field && process.env[field.env]?.trim() ? "environment" : null;
}

export async function writeIntegration(
  key: string,
  value: string,
): Promise<void> {
  await connectDb();
  await Setting.updateOne(
    { key: integrationSettingKey(key) },
    { $set: { key: integrationSettingKey(key), value: encrypt(value) } },
    { upsert: true },
  );
}

/**
 * Clearing is a DELETE, not an empty string, so "not set" has exactly one
 * representation — and so that clearing a key in the database falls back
 * to the environment variable rather than overriding it with blank.
 */
export async function clearIntegration(key: string): Promise<void> {
  await connectDb();
  await Setting.deleteOne({ key: integrationSettingKey(key) });
}
