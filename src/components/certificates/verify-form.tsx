"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Field, fieldAria, inputClass } from "@/components/ui/field";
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
  const forms = useTranslations("forms");
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  return (
    <form
      className="space-y-5 max-w-sm"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();

        /* An empty box used to return silently: the button did nothing
           and said nothing, which reads as a broken page rather than as
           a form waiting for something. */
        if (!code.trim()) {
          setProblem(forms("certificateRequired"));
          document.getElementById("verify-code")?.focus();
          return;
        }

        setProblem(null);
        setPending(true);
        router.push({
          pathname: "/verify/[code]",
          params: { code: normaliseVerificationCode(code) },
        });
      }}
    >
      <Field
        label={t("codeLabel")}
        htmlFor="verify-code"
        errors={problem ? [problem] : undefined}
      >
        <input
          id="verify-code"
          name="code"
          required
          value={code}
          onChange={(event) => {
            setCode(event.target.value);
            if (problem && event.target.value.trim()) setProblem(null);
          }}
          placeholder="NFA-C-XXXX-XXXX"
          autoComplete="off"
          spellCheck={false}
          className={`${inputClass} font-mono uppercase`}
          {...fieldAria("verify-code", Boolean(problem))}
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
