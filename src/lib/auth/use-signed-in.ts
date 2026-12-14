"use client";

import { useEffect, useState } from "react";
import { getSession } from "@/lib/auth/actions";

/**
 * Whether anyone is signed in, asked from the browser.
 *
 * The session lives in an httpOnly cookie, so a client component cannot
 * read it and has to ask the server. Most of the site does not need this
 * — a page that renders differently for a signed-in visitor should do
 * that on the server, where the answer is already in hand — but a
 * control that only behaves differently WHEN PRESSED has nothing to
 * render differently, and threading a boolean down through the cart to
 * reach it is a prop every component in between has to carry.
 *
 * Three states, and the third matters: `null` means "not asked yet". A
 * hook that said `false` while it waited would flash a sign-in dialog at
 * people who are already signed in, which is the one outcome worse than
 * not asking at all.
 */
export function useSignedIn(): boolean | null {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;

    getSession()
      .then((user) => {
        if (!cancelled) setSignedIn(Boolean(user));
      })
      // A failed read is not a signed-out visitor, but it must not leave
      // the caller waiting forever either: treat it as "no account", which
      // at worst offers a dialog that can be dismissed.
      .catch(() => {
        if (!cancelled) setSignedIn(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return signedIn;
}
