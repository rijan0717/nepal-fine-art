"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Field, inputClass } from "@/components/ui/field";
import { normaliseVerificationCode } from "@/lib/certificates/codes";

/**
 * The entry point for someone holding a printed certificate.
 *
 * Navigates to /verify/<code> rather than fetching, so the result is a
 * real URL. Somebody checking a certificate is often doing it on behalf
 * of a buyer or an insurer and needs a link they can send on.
 *
 * The code is normalised in the browser before navigating, so the URL is
 * canonical whatever the person typed. The server normalises again — this
 * is for the shape of the link, not for trust.
 */
export function VerifyForm() {
  const t = useTranslations("verify");
  const router = useRouter();
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);

  return (
    <form
      className="space-y-5 max-w-sm"
      onSubmit={(event) => {
        event.preventDefault();
        if (!code.trim()) return;
        setPending(true);
        router.push({
          pathname: "/verify/[code]",
          params: { code: normaliseVerificationCode(code) },
        });
      }}
    >
      <Field label={t("codeLabel")} htmlFor="verify-code">
        <input
          id="verify-code"
          name="code"
          required
          value={code}
          onChange={(event) => setCode(event.target.value)}
          placeholder="NFA-C-XXXX-XXXX"
          autoComplete="off"
          spellCheck={false}
          className={`${inputClass} font-mono uppercase`}
        />
      </Field>

      <button
        type="submit"
        disabled={pending}
        className="bg-ink text-paper px-7 py-3 text-sm hover:bg-deep transition-colors disabled:opacity-50"
      >
        {pending ? t("checking") : t("submit")}
      </button>
    </form>
  );
}
