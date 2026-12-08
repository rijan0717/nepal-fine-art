import { NextResponse } from "next/server";
import { z } from "zod";
import { connectDb, Artwork, User } from "@/lib/db";
import { readSessionUser } from "@/lib/auth/session";
import type { CartLine } from "@/lib/cart/store";

/**
 * The signed-in cart, and the merge that happens when a guest signs in.
 *
 * THE MERGE IS THE POINT OF THIS FILE. Until now the cart lived only in
 * localStorage, so a visitor who filled a basket on their phone, signed in,
 * and opened the site on a laptop found it empty — and a visitor who signed
 * in on a machine that already held an account cart had whichever copy the
 * browser happened to have silently win. Neither loss was visible to them.
 *
 * The rule is a UNION, never a replacement. Both carts are things the same
 * person deliberately chose; dropping either is the behaviour that loses
 * work. Originals are one of a kind and the cart has no quantity, so two
 * entries for the same artwork collapse to one — the union needs no
 * arithmetic, only the earlier `addedAt`, so a piece kept for a fortnight
 * does not look newly added.
 *
 * Nothing here reserves stock. The reservation happens at checkout under a
 * row lock, for the reason set out in lib/cart/store.ts: holding a
 * one-of-a-kind painting the moment somebody idly clicks would make the
 * gallery unsellable.
 *
 * `readSessionUser`, NOT `peekSessionUser`. Peek stops at the access token,
 * which lapses after fifteen minutes, so a visitor who is genuinely signed
 * in but has been reading for a while would be treated as a guest and their
 * cart would never reach their account — silently, which is the worst kind.
 * `getCurrentUser` would be correct too and a route handler is allowed to
 * rotate, but this endpoint fires on load alongside the wishlist's, and two
 * concurrent rotations look exactly like a replayed token: reuse detection
 * would revoke every session the person has. Read validates the refresh
 * token and writes nothing.
 */

const OBJECT_ID = /^[a-f0-9]{24}$/i;

const mergeSchema = z.object({
  /** The guest cart as the browser holds it, oldest entry first. */
  lines: z
    .array(
      z.object({
        artworkId: z.string().regex(OBJECT_ID),
        addedAt: z.number().int().nonnegative().optional(),
      }),
    )
    .max(200),
  /** Replace rather than union. Only the cart page's own edits set this. */
  replace: z.boolean().optional(),
});

type StoredLine = { artwork: unknown; addedAt?: Date | null };

type LeanCartArtwork = {
  _id: unknown;
  slugEn: string;
  slugNe?: string | null;
  titleEn: string;
  titleNe?: string | null;
  priceNpr?: number | null;
  images?: { url: string }[];
};

/**
 * Rebuild display lines from the catalogue.
 *
 * Deliberately drops any artwork that has been unpublished, soft-deleted or
 * has simply vanished since it was added: a cart line pointing at a page
 * that 404s is worse than a cart that quietly got shorter, and checkout
 * would refuse it anyway.
 */
async function hydrate(
  ids: string[],
  addedAtById: Map<string, number>,
  locale: "en" | "ne",
): Promise<CartLine[]> {
  if (ids.length === 0) return [];

  const artworks = (await Artwork.find({
    _id: { $in: ids },
    deletedAt: null,
    publishedAt: { $ne: null },
  })
    .select("slugEn slugNe titleEn titleNe priceNpr images")
    .lean()) as LeanCartArtwork[];

  const byId = new Map(artworks.map((a) => [String(a._id), a]));

  return ids
    .map((id) => {
      const a = byId.get(id);
      if (!a) return null;
      return {
        artworkId: id,
        slug: locale === "ne" && a.slugNe ? a.slugNe : a.slugEn,
        titleEn: a.titleEn,
        titleNe: a.titleNe ?? null,
        priceNpr:
          a.priceNpr !== null && a.priceNpr !== undefined
            ? String(a.priceNpr)
            : null,
        imageUrl: a.images?.[0]?.url ?? null,
        addedAt: addedAtById.get(id) ?? Date.now(),
      } satisfies CartLine;
    })
    .filter((line): line is CartLine => line !== null);
}

/** The stored cart, oldest first, as display lines. */
export async function GET(request: Request) {
  const user = await readSessionUser();
  if (!user) return NextResponse.json({ signedIn: false, lines: [] });

  await connectDb();
  const doc = await User.findOne({ _id: user.id, deletedAt: null })
    .select("cart")
    .lean();

  const stored = ((doc?.cart as StoredLine[] | undefined) ?? []).map((l) => ({
    id: String(l.artwork),
    addedAt: l.addedAt ? new Date(l.addedAt).getTime() : Date.now(),
  }));

  const { searchParams } = new URL(request.url);
  const locale = searchParams.get("locale") === "ne" ? "ne" : "en";

  const lines = await hydrate(
    stored.map((l) => l.id),
    new Map(stored.map((l) => [l.id, l.addedAt])),
    locale,
  );

  return NextResponse.json({ signedIn: true, lines });
}

/**
 * Merge the browser's cart into the account's, and return the result.
 *
 * Returns `signedIn: false` rather than an error for a guest: the client
 * calls this on every sign-in attempt and on load, and a signed-out visitor
 * is the ordinary case, not a failure. The browser keeps its local cart and
 * nothing is written.
 */
export async function POST(request: Request) {
  const user = await readSessionUser();
  if (!user) return NextResponse.json({ signedIn: false, lines: [] });

  const parsed = mergeSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const { lines: incoming, replace = false } = parsed.data;
  await connectDb();

  const doc = await User.findOne({ _id: user.id, deletedAt: null })
    .select("cart")
    .lean();

  const addedAtById = new Map<string, number>();
  const order: string[] = [];

  const take = (id: string, addedAt: number) => {
    const existing = addedAtById.get(id);
    // The earlier timestamp wins, so a piece kept for a fortnight on one
    // device does not come back looking like it was added just now.
    if (existing === undefined) {
      addedAtById.set(id, addedAt);
      order.push(id);
    } else if (addedAt < existing) {
      addedAtById.set(id, addedAt);
    }
  };

  if (!replace) {
    for (const line of ((doc?.cart as StoredLine[] | undefined) ?? [])) {
      take(
        String(line.artwork),
        line.addedAt ? new Date(line.addedAt).getTime() : Date.now(),
      );
    }
  }
  for (const line of incoming) take(line.artworkId, line.addedAt ?? Date.now());

  // Only artworks that still exist and are still published are written back,
  // so a stale id cannot live in the account cart indefinitely.
  const live = await Artwork.find({
    _id: { $in: order },
    deletedAt: null,
    publishedAt: { $ne: null },
  })
    .select("_id")
    .lean();

  const liveIds = new Set(live.map((a) => String(a._id)));
  const keep = order.filter((id) => liveIds.has(id));

  await User.updateOne(
    { _id: user.id, deletedAt: null },
    {
      $set: {
        cart: keep.map((id) => ({
          artwork: id,
          addedAt: new Date(addedAtById.get(id) ?? Date.now()),
        })),
      },
    },
  );

  const { searchParams } = new URL(request.url);
  const locale = searchParams.get("locale") === "ne" ? "ne" : "en";

  return NextResponse.json({
    signedIn: true,
    lines: await hydrate(keep, addedAtById, locale),
  });
}
