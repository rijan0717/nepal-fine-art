"use client";

import { useCallback, useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import { PROVINCES } from "@/lib/shipping/nepal";
import {
  deleteAddressAction,
  setDefaultAddressAction,
} from "@/lib/account/actions";
import type { AccountAddress } from "@/lib/account/queries";
import { AddressForm } from "./address-form";

/**
 * The address book.
 *
 * One editor open at a time, inline, rather than a page per address. There
 * are rarely more than two or three of these and a round trip to an edit
 * page for a changed phone number is more ceremony than the task deserves.
 *
 * "Remove" is a form posting to a server action, not a link, and there is no
 * `confirm()` dialog: a browser dialog blocks the page and is the kind of
 * thing that gets clicked through anyway. Removing an address is also not
 * destructive in any way that matters — orders keep their own copy of the
 * address they were delivered to.
 */
export function AddressBook({ addresses }: { addresses: AccountAddress[] }) {
  const t = useTranslations("account");
  const locale = useLocale();
  const [editing, setEditing] = useState<string | null>(null);
  const [adding, setAdding] = useState(addresses.length === 0);

  const closeEditor = useCallback(() => setEditing(null), []);
  const closeAdder = useCallback(() => setAdding(false), []);

  const provinceName = (code: string | null) => {
    const province = PROVINCES.find((p) => p.code === code);
    if (!province) return code ?? "";
    return locale === "ne" ? province.nameNe : province.nameEn;
  };

  return (
    <div className="space-y-10">
      {addresses.length === 0 && !adding && (
        <p className="text-ink-muted">{t("addressesEmpty")}</p>
      )}

      {addresses.length > 0 && (
        <ul className="grid gap-6 sm:grid-cols-2">
          {addresses.map((address) => (
            <li key={address.id} className="border border-line p-6">
              {editing === address.id ? (
                <AddressForm address={address} onDone={closeEditor} />
              ) : (
                <>
                  {address.isDefault && (
                    <p className="text-[11px] uppercase tracking-wider text-accent mb-2">
                      {t("defaultLabel")}
                    </p>
                  )}
                  <p className="text-ink">{address.fullName}</p>
                  <p className="text-sm text-ink-muted">{address.phone}</p>
                  <address className="mt-2 text-sm text-ink-muted not-italic">
                    {address.line1}
                    {address.line2 && (
                      <>
                        <br />
                        {address.line2}
                      </>
                    )}
                    <br />
                    {[address.municipality, address.district]
                      .filter(Boolean)
                      .join(", ")}
                    <br />
                    {provinceName(address.province)}
                    {address.postalCode ? ` ${address.postalCode}` : ""}
                  </address>

                  <div className="mt-4 flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      onClick={() => setEditing(address.id)}
                      className="text-sm text-ink-muted hover:text-ink transition-colors underline underline-offset-4"
                    >
                      {t("edit")}
                    </button>

                    {!address.isDefault && (
                      <form
                        action={setDefaultAddressAction.bind(null, address.id)}
                      >
                        <button
                          type="submit"
                          className="text-sm text-ink-muted hover:text-ink transition-colors underline underline-offset-4"
                        >
                          {t("makeDefault")}
                        </button>
                      </form>
                    )}

                    <form action={deleteAddressAction.bind(null, address.id)}>
                      <button
                        type="submit"
                        className="text-sm text-danger hover:underline underline-offset-4"
                      >
                        {t("remove")}
                      </button>
                    </form>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      {adding ? (
        <div className="border border-line p-6">
          <AddressForm onDone={closeAdder} />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="border border-line px-6 py-3 text-sm text-ink hover:border-ink transition-colors"
        >
          {t("addNew")}
        </button>
      )}
    </div>
  );
}
