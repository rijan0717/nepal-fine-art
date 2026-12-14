"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useLocale } from "next-intl";
import {
  DISTRICTS,
  PROVINCES,
  type ProvinceCode,
} from "@/lib/shipping/nepal";
import { saveAddressAction, type AccountState } from "@/lib/account/actions";
import {
  Field,
  FormError,
  SelectShell,
  fieldAria,
  inputClass,
  selectClass,
} from "@/components/ui/field";
import { useKeepTypedValues } from "@/lib/forms/keep-values";
import {
  minLength,
  nepaliPhone,
  required,
  useFieldErrors,
} from "@/lib/forms/validation";
import type { AccountAddress } from "@/lib/account/queries";

/**
 * Add or edit one delivery address.
 *
 * The district list is driven by the province, exactly as it is at
 * checkout: choosing a province clears the district rather than leaving one
 * that belongs somewhere else. The server checks the pairing again, because
 * a form can be submitted without ever running this code.
 */
export function AddressForm({
  address,
  onDone,
}: {
  address?: AccountAddress;
  onDone?: () => void;
}) {
  const t = useTranslations("account");
  const checkout = useTranslations("checkout");
  const forms = useTranslations("forms");
  const locale = useLocale();

  const [state, formAction, pending] = useActionState<AccountState, FormData>(
    saveAddressAction,
    {},
  );

  const [province, setProvince] = useState<ProvinceCode | "">(
    (address?.province as ProvinceCode) ?? "",
  );
  const [district, setDistrict] = useState(address?.district ?? "");

  const districts = province ? DISTRICTS[province] : [];

  /*
    The shop's address rules, applied in the address book as well.

    The same fields are being asked for here, so a looser rule in this
    form would let somebody save an address that checkout then refuses —
    and they would find that out at the till, with a piece reserved and
    fifteen minutes on the clock.
  */
  const v = useFieldErrors(
    {
      fullName: [
        required(forms("nameRequired")),
        minLength(2, forms("nameShort")),
      ],
      phone: [
        required(forms("phoneFormat")),
        nepaliPhone(forms("phoneFormat")),
      ],
      line1: [required(forms("lineRequired")), minLength(3, forms("lineRequired"))],
      province: [required(checkout("invalidProvince"))],
      district: [required(checkout("invalidDistrict"))],
      municipality: [required(forms("municipalityRequired"))],
    },
    {
      fullName: "ad-fullName",
      phone: "ad-phone",
      line1: "ad-line1",
      province: "ad-province",
      district: "ad-district",
      municipality: "ad-municipality",
    },
  );

  /* React empties an uncontrolled form once its action finishes,
     including when the answer is a refusal — see keep-values.ts. */
  const formRef = useRef<HTMLFormElement>(null);
  const remember = useKeepTypedValues(formRef, Boolean(state.error ?? state.fieldErrors));

  const err = (field: string) => v.errors[field] ?? state.fieldErrors?.[field];

  // The action revalidates and the list re-renders; this closes the editor
  // once the save has actually succeeded rather than on submit. In an
  // effect, not during the render: closing the editor sets state in the
  // parent, and React will not accept that from inside a child render.
  useEffect(() => {
    if (state.ok === "saved") onDone?.();
  }, [state.ok, onDone]);

  return (
    <form
      ref={formRef}
      action={formAction}
      /* The submission is driven here rather than left to React.
      
         React resets an uncontrolled form once its action finishes,
         including when the action returns an error — so a message
         about one field used to arrive with every other field
         emptied behind it. Preventing the default stops the reset;
         the action is then dispatched by hand, and only when there
         is something worth sending. The `action` above stays as
         the path for a browser with no JavaScript, where this
         handler never runs. */
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        if (!v.passes(data)) return;

        // Kept, in case the server refuses what the browser allowed.
        remember(data);
        formAction(data);
      }}
      className="space-y-5 max-w-xl"
      noValidate
    >
      <FormError message={state.error} />

      {address && <input type="hidden" name="id" value={address.id} />}

      <Field
        label={checkout("fullName")}
        htmlFor="ad-fullName"
        errors={err("fullName")}
      >
        <input
          id="ad-fullName"
          name="fullName"
          defaultValue={address?.fullName}
          autoComplete="name"
          required
          className={inputClass}
          onBlur={(e) => v.handleBlur("fullName", e.target.value)}
          {...fieldAria("ad-fullName", Boolean(err("fullName")))}
        />
      </Field>

      <Field label={checkout("phone")} htmlFor="ad-phone" errors={err("phone")}>
        <input
          id="ad-phone"
          name="phone"
          type="tel"
          defaultValue={address?.phone}
          autoComplete="tel"
          required
          className={inputClass}
          onBlur={(e) => v.handleBlur("phone", e.target.value)}
          {...fieldAria("ad-phone", Boolean(err("phone")))}
        />
      </Field>

      <Field label={checkout("line1")} htmlFor="ad-line1" errors={err("line1")}>
        <input
          id="ad-line1"
          name="line1"
          defaultValue={address?.line1}
          autoComplete="address-line1"
          required
          className={inputClass}
          onBlur={(e) => v.handleBlur("line1", e.target.value)}
          {...fieldAria("ad-line1", Boolean(err("line1")))}
        />
      </Field>

      <Field label={checkout("line2")} htmlFor="ad-line2" errors={err("line2")}>
        <input
          id="ad-line2"
          name="line2"
          defaultValue={address?.line2 ?? ""}
          autoComplete="address-line2"
          className={inputClass}
        />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <Field
            label={checkout("province")}
            htmlFor="ad-province"
            errors={err("province")}
          >
            <SelectShell>
              <select
                id="ad-province"
                name="province"
                required
                value={province}
                onChange={(e) => {
                  setProvince(e.target.value as ProvinceCode);
                  setDistrict("");
                  v.check("province", e.target.value);
                  // The district list is about to change under it, so its
                  // message goes with it rather than standing over a list
                  // the reader has not had a chance to answer yet.
                  v.clear("district");
                }}
                className={selectClass}
                {...fieldAria("ad-province", Boolean(err("province")))}
              >
                <option value="">{checkout("chooseProvince")}</option>
                {PROVINCES.map((p) => (
                  <option key={p.code} value={p.code}>
                    {locale === "ne" ? p.nameNe : p.nameEn}
                  </option>
                ))}
              </select>
            </SelectShell>
          </Field>
        </div>

        <Field
          label={checkout("district")}
          htmlFor="ad-district"
          errors={err("district")}
        >
          <SelectShell>
            <select
              id="ad-district"
              name="district"
              required
              disabled={!province}
              value={district}
              onChange={(e) => {
                setDistrict(e.target.value);
                v.check("district", e.target.value);
              }}
              className={selectClass}
              {...fieldAria("ad-district", Boolean(err("district")))}
            >
              <option value="">{checkout("chooseDistrict")}</option>
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </SelectShell>
        </Field>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label={checkout("municipality")}
          htmlFor="ad-municipality"
          errors={err("municipality")}
        >
          <input
            id="ad-municipality"
            name="municipality"
            defaultValue={address?.municipality ?? ""}
            autoComplete="address-level2"
            required
            className={inputClass}
            onBlur={(e) => v.handleBlur("municipality", e.target.value)}
          {...fieldAria("ad-municipality", Boolean(err("municipality")))}
          />
        </Field>

        <Field
          label={checkout("postalCode")}
          htmlFor="ad-postalCode"
          errors={err("postalCode")}
        >
          <input
            id="ad-postalCode"
            name="postalCode"
            defaultValue={address?.postalCode ?? ""}
            autoComplete="postal-code"
            className={inputClass}
          />
        </Field>
      </div>

      <label className="flex items-start gap-3 text-sm text-ink-muted">
        <input
          type="checkbox"
          name="isDefault"
          defaultChecked={address?.isDefault}
          className="mt-1"
        />
        <span>{t("makeDefault")}</span>
      </label>

      <div className="flex items-center gap-4">
        <button
          type="submit"
          disabled={pending}
          className="bg-ink text-paper px-6 py-3 text-sm hover:bg-deep transition-colors disabled:opacity-60"
        >
          {pending ? t("saving") : t("save")}
        </button>
        {onDone && (
          <button
            type="button"
            onClick={onDone}
            className="text-sm text-ink-muted hover:text-ink transition-colors"
          >
            {t("cancel")}
          </button>
        )}
      </div>
    </form>
  );
}
