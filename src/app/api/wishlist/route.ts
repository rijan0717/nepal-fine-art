import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { connectDb, Artwork, User } from "@/lib/db";
import { peekSessionUser } from "@/lib/auth/session";
import type { WishlistItem } from "@/lib/wishlist/store";

const bodySchema = z.object({
  artworkId: z.string().regex(/^[a-f0-9]{24}$/i),
  wanted: z.boolean(),
});

export async function GET(request: Request) {
  const user = await peekSessionUser();
  if (!user) {
    return NextResponse.json({ signedIn: false, ids: [], items: [] });
  }

  await connectDb();
  const doc = await User.findOne({ _id: user.id, deletedAt: null })
    .select("wishlist")
    .lean();

  const ids = ((doc?.wishlist as unknown[]) ?? []).map(String);
  const { searchParams } = new URL(request.url);
  if (searchParams.get("include") !== "items" || ids.length === 0) {
    return NextResponse.json({ signedIn: true, ids, items: [] });
  }

  type LeanWishlistArtwork = {
    _id: unknown;
    slugEn: string;
    slugNe?: string | null;
    titleEn: string;
    titleNe?: string | null;
    priceNpr?: number | null;
    images?: { url: string }[];
  };

  const locale = searchParams.get("locale") === "ne" ? "ne" : "en";
  const artworks = (await Artwork.find({
    _id: { $in: ids },
    deletedAt: null,
    publishedAt: { $ne: null },
  })
    .select("slugEn slugNe titleEn titleNe priceNpr images")
    .lean()) as LeanWishlistArtwork[];

  const byId = new Map(artworks.map((a) => [String(a._id), a]));
  const items: WishlistItem[] = ids
    .map((id) => byId.get(id))
    .filter((a): a is LeanWishlistArtwork => Boolean(a))
    .reverse()
    .map((a) => ({
      artworkId: String(a._id),
      slug: locale === "ne" && a.slugNe ? a.slugNe : a.slugEn,
      titleEn: a.titleEn,
      titleNe: a.titleNe ?? null,
      priceNpr: a.priceNpr !== null && a.priceNpr !== undefined ? String(a.priceNpr) : null,
      imageUrl: a.images?.[0]?.url ?? null,
    }));

  return NextResponse.json({ signedIn: true, ids, items });
}

export async function POST(request: Request) {
  const user = await peekSessionUser();
  if (!user) {
    return NextResponse.json({ ok: true, localOnly: true });
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const { artworkId, wanted } = parsed.data;
  await connectDb();

  if (wanted) {
    const exists = await Artwork.findById(artworkId).select("_id").lean();
    if (!exists) {
      return NextResponse.json({ error: "Artwork not found." }, { status: 404 });
    }
    await User.updateOne(
      { _id: user.id, deletedAt: null },
      { $addToSet: { wishlist: artworkId } },
    );
  } else {
    await User.updateOne(
      { _id: user.id, deletedAt: null },
      { $pull: { wishlist: artworkId } },
    );
  }

  revalidatePath("/account/wishlist");
  return NextResponse.json({ ok: true, saved: wanted });
}
