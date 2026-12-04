"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { connectDb, User } from "@/lib/db";
import { currentLocale } from "@/i18n/server";
import { localePath } from "@/lib/seo/urls";
import { requireAccount } from "@/lib/auth/guards";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import {
  createSession,
  destroyAllSessions,
  type SessionUser,
} from "@/lib/auth/session";
import {
  ALL_DISTRICTS,
  isValidNepaliPhone,
  provinceOf,
  PROVINCES,
} from "@/lib/shipping/nepal";

/**
 * What a customer may change about their own account.
 *
 * Every action re-establishes who is asking with `requireAccount()` and then
 * scopes the write to that id. None of them accepts a user id as an
 * argument: a server action is reachable directly over HTTP, so an id taken
 * from the form would be an invitation to edit somebody else's addresses.
 *
 * The email address is deliberately NOT editable here. Changing it is an
 * account takeover in one step if it can be done without proving control of
 * the new address, and the verification email that would prove it has no
 * transport configured yet (see PROGRESS.md). Until it does, a change of
 * address goes through the gallery.
 */

export type AccountState = {
  error?: string;
  ok?: string;
  fieldErrors?: Record<string, string[]>;
};

const provinceCodes = PROVINCES.map((p) => p.code) as [string, ...string[]];

const profileSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  preferredLocale: z.enum(["en", "ne"]),
  marketingConsent: z.boolean(),
});

export async function updateProfileAction(
  _prev: AccountState,
  formData: FormData,
): Promise<AccountState> {
  const session = await requireAccount();

  const parsed = profileSchema.safeParse({
    name: formData.get("name"),
    preferredLocale: formData.get("preferredLocale") ?? "en",
    // An unchecked checkbox submits nothing at all, which is not the same as
    // false to Zod unless it is converted here.
    marketingConsent: formData.get("marketingConsent") === "on",
  });

  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  await connectDb();

  const before = await User.findById(session.id).select("marketingConsent").lean();

  await User.updateOne(
    { _id: session.id, deletedAt: null },
    {
      $set: {
        name: parsed.data.name,
        preferredLocale: parsed.data.preferredLocale,
        marketingConsent: parsed.data.marketingConsent,
        // The date consent was given is what makes it evidence later. Only
        // written when consent is newly granted, so re-saving the form does
        // not keep moving the date forward.
        ...(parsed.data.marketingConsent && !before?.marketingConsent
          ? { marketingConsentAt: new Date() }
          : {}),
      },
    },
  );

  revalidatePath("/account");
  return { ok: "saved" };
}

const passwordSchema = z
  .object({
    current: z.string().optional(),
    next: z
      .string()
      .min(10, "Use at least 10 characters")
      .max(200, "That password is too long"),
    confirm: z.string(),
  })
  .refine((v) => v.next === v.confirm, {
    path: ["confirm"],
    message: "Those passwords do not match",
  });

/**
 * Change, or first set, the password.
 *
 * Every other session is revoked on success. A password change is what
 * someone does when they think a session is not theirs, and leaving the
 * others alive makes it ceremony rather than a remedy. The current session
 * is then re-issued, so the person who made the change is not signed out of
 * the page they are standing on.
 */
export async function changePasswordAction(
  _prev: AccountState,
  formData: FormData,
): Promise<AccountState> {
  const session = await requireAccount();

  const parsed = passwordSchema.safeParse({
    current: formData.get("current"),
    next: formData.get("next"),
    confirm: formData.get("confirm"),
  });

  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  await connectDb();
  const user = await User.findOne({ _id: session.id, deletedAt: null }).lean();
  if (!user) return { error: "Could not change the password." };

  // An account created through Google has no password yet, so there is
  // nothing to verify and this sets the first one.
  if (user.passwordHash) {
    const current = parsed.data.current ?? "";
    if (!current || !(await verifyPassword(user.passwordHash, current))) {
      return { fieldErrors: { current: ["That is not your current password"] } };
    }
  }

  await User.updateOne(
    { _id: session.id },
    { $set: { passwordHash: await hashPassword(parsed.data.next) } },
  );

  const identity: SessionUser = {
    id: String(user._id),
    email: user.email,
    name: user.name,
    role: user.role as SessionUser["role"],
  };

  await destroyAllSessions(identity.id);
  await createSession(identity, await requestMeta());

  revalidatePath("/account");
  return { ok: "password" };
}

async function requestMeta() {
  const h = await headers();
  return {
    userAgent: h.get("user-agent") ?? undefined,
    ipAddress:
      h.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      h.get("x-real-ip") ??
      undefined,
  };
}

/** Signs out of every device, this one included. */
export async function signOutEverywhereAction(): Promise<void> {
  const session = await requireAccount();
  const locale = await currentLocale();
  await destroyAllSessions(session.id);
  redirect(localePath(locale, "/"));
}

// ---------------------------------------------------------------------------
// Addresses
// ---------------------------------------------------------------------------

const addressSchema = z.object({
  id: z.string().trim().max(64).optional(),
  fullName: z.string().trim().min(2, "Enter the recipient's full name").max(120),
  phone: z
    .string()
    .trim()
    .min(1, "A phone number is required for delivery")
    .max(40)
    .refine(isValidNepaliPhone, "Enter a Nepali phone number, e.g. 98XXXXXXXX"),
  line1: z.string().trim().min(3, "Enter the street address").max(200),
  line2: z.string().trim().max(200).optional(),
  municipality: z.string().trim().min(1, "Enter the municipality or ward").max(120),
  district: z
    .string()
    .trim()
    .refine((v) => ALL_DISTRICTS.includes(v), "Choose a district"),
  province: z.enum(provinceCodes),
  postalCode: z.string().trim().max(20).optional(),
  isDefault: z.boolean().default(false),
});

/**
 * Create or update one address.
 *
 * The same validation the checkout applies, including the district-belongs-
 * to-province check. A saved address is offered at checkout, so an address
 * that could not have been typed into the checkout must not be creatable
 * here either — otherwise the book becomes a way round the validation.
 */
export async function saveAddressAction(
  _prev: AccountState,
  formData: FormData,
): Promise<AccountState> {
  const session = await requireAccount("addresses");

  const parsed = addressSchema.safeParse({
    id: formData.get("id") || undefined,
    fullName: formData.get("fullName"),
    phone: formData.get("phone"),
    line1: formData.get("line1"),
    line2: formData.get("line2") || undefined,
    municipality: formData.get("municipality"),
    district: formData.get("district"),
    province: formData.get("province"),
    postalCode: formData.get("postalCode") || undefined,
    isDefault: formData.get("isDefault") === "on",
  });

  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  const data = parsed.data;

  if (provinceOf(data.district) !== data.province) {
    return {
      error: "That district is not in the selected province.",
      fieldErrors: { district: ["Choose a district in this province"] },
    };
  }

  await connectDb();

  const fields = {
    fullName: data.fullName,
    phone: data.phone,
    line1: data.line1,
    line2: data.line2 ?? null,
    municipality: data.municipality,
    district: data.district,
    province: data.province,
    postalCode: data.postalCode ?? null,
    isDefault: data.isDefault,
  };

  if (data.id) {
    // Scoped by user AND by address id, so a forged id belonging to someone
    // else matches no document rather than editing theirs.
    const result = await User.updateOne(
      { _id: session.id, deletedAt: null, "addresses._id": data.id },
      {
        $set: Object.fromEntries(
          Object.entries(fields).map(([k, v]) => [`addresses.$.${k}`, v]),
        ),
      },
    );
    if (result.matchedCount === 0) return { error: "That address no longer exists." };
  } else {
    await User.updateOne(
      { _id: session.id, deletedAt: null },
      { $push: { addresses: fields } },
    );
  }

  if (data.isDefault) await makeOnlyDefault(session.id, data.id);

  revalidatePath("/account/addresses");
  return { ok: "saved" };
}

/**
 * Exactly one default.
 *
 * Mongo cannot express "one true per embedded array" as a constraint, so it
 * is enforced here: clear every flag, then set the one. Run in that order a
 * failure between the two leaves no default, which the pages handle; the
 * other order would leave two, which they do not.
 */
async function makeOnlyDefault(userId: string, addressId?: string) {
  await User.updateOne(
    { _id: userId },
    { $set: { "addresses.$[].isDefault": false } },
  );

  if (addressId) {
    await User.updateOne(
      { _id: userId, "addresses._id": addressId },
      { $set: { "addresses.$.isDefault": true } },
    );
    return;
  }

  // A new address: it is the last one pushed.
  const user = await User.findById(userId).select("addresses").lean();
  const last = user?.addresses?.[user.addresses.length - 1];
  if (last) {
    await User.updateOne(
      { _id: userId, "addresses._id": last._id },
      { $set: { "addresses.$.isDefault": true } },
    );
  }
}

export async function setDefaultAddressAction(addressId: string): Promise<void> {
  const session = await requireAccount("addresses");
  await connectDb();
  await makeOnlyDefault(session.id, addressId);
  revalidatePath("/account/addresses");
}

export async function deleteAddressAction(addressId: string): Promise<void> {
  const session = await requireAccount("addresses");
  await connectDb();

  await User.updateOne(
    { _id: session.id, deletedAt: null },
    { $pull: { addresses: { _id: addressId } } },
  );

  revalidatePath("/account/addresses");
}

// ---------------------------------------------------------------------------
// Wishlist
// ---------------------------------------------------------------------------

/**
 * Add or remove one artwork.
 *
 * `$addToSet` rather than `$push`, so saving the same piece twice is a no-op
 * instead of a duplicate card. The artwork is checked to exist first: the id
 * comes from a form, and an unchecked id would let anyone write arbitrary
 * values into their own user document.
 */
export async function toggleWishlistAction(
  artworkId: string,
  wanted: boolean,
): Promise<void> {
  const session = await requireAccount("wishlist");

  if (!/^[a-f0-9]{24}$/i.test(artworkId)) return;

  await connectDb();

  if (wanted) {
    const { Artwork } = await import("@/lib/db");
    const exists = await Artwork.findById(artworkId).select("_id").lean();
    if (!exists) return;
    await User.updateOne(
      { _id: session.id, deletedAt: null },
      { $addToSet: { wishlist: artworkId } },
    );
  } else {
    await User.updateOne(
      { _id: session.id, deletedAt: null },
      { $pull: { wishlist: artworkId } },
    );
  }

  revalidatePath("/account/wishlist");
}
