"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { toggleWishlistAction } from "@/lib/account/actions";

/**
 * Save a work, or take it off the list.
 *
 * Optimistic in the simplest sense: the label flips immediately and the
 * action runs behind it. If the action fails the state is put back — a
 * button that silently claims to have saved something is worse than one that
 * flickers.
 *
 * Signed out, this is a link to the sign-in page rather than a button that
 * fails. The wishlist is stored against the account, so there is nothing
 * honest to do with a click from a visitor who has not got one; the cart
 * works without an account precisely because it is kept in the browser.
 */
export function WishlistButton({
  artworkId,
  initiallySaved,
  signedIn,
}: {
  artworkId: string;
  initiallySaved: boolean;
  signedIn: boolean;
}) {
  const t = useTranslations("account");
  const [saved, setSaved] = useState(initiallySaved);
  const [pending, startTransition] = useTransition();

  if (!signedIn) {
    return (
      <Link
        href={{ pathname: "/login", query: { next: "wishlist" } }}
        className="text-sm text-ink-muted hover:text-ink transition-colors underline underline-offset-4"
      >
        {t("signInToSave")}
      </Link>
    );
  }

  return (
    <button
      type="button"
      aria-pressed={saved}
      disabled={pending}
      onClick={() => {
        const next = !saved;
        setSaved(next);
        startTransition(async () => {
          try {
            await toggleWishlistAction(artworkId, next);
          } catch {
            setSaved(!next);
          }
        });
      }}
      className="text-sm text-ink-muted hover:text-ink transition-colors underline underline-offset-4 disabled:opacity-60"
    >
      {saved ? t("savedToWishlist") : t("saveToWishlist")}
    </button>
  );
}
