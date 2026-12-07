"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import {
  createUserAction,
  type CreateUserState,
} from "@/lib/admin/user-actions";
// From lib/auth/roles.ts, NOT from the model file. The model imports
// mongoose, and a client component importing it drags the MongoDB
// driver into the browser bundle — which is a build failure, not a
// slow page.
import { ROLES } from "@/lib/auth/roles";
import { Field, FormError, fieldAria, inputClass } from "@/components/ui/field";

const ROLE_LABELS: Record<(typeof ROLES)[number], string> = {
  CUSTOMER: "Customer — standard storefront account",
  TRANSLATOR: "Translator — Nepali copy and translations",
  EDITOR: "Editor — catalogue, commissions and CMS",
  ADMIN: "Admin — full access including orders and users",
};

/**
 * Admin form to create a new user account with email, password, user name,
 * and role (including a direct "Make admin" option).
 */
export function CreateUserForm() {
  const [state, formAction, pending] = useActionState<
    CreateUserState,
    FormData
  >(createUserAction, {});

  const [role, setRole] = useState<(typeof ROLES)[number]>("CUSTOMER");
  const [showPassword, setShowPassword] = useState(false);

  const err = (field: string) => state.fieldErrors?.[field];
  const isAdmin = role === "ADMIN";

  return (
    <form action={formAction} className="max-w-xl space-y-6">
      <FormError message={state.error} />

      <Field label="User name" htmlFor="user-name" errors={err("name")}>
        <input
          id="user-name"
          name="name"
          type="text"
          required
          maxLength={120}
          autoComplete="name"
          placeholder="e.g. Aarav Sharma"
          className={inputClass}
          {...fieldAria("user-name", Boolean(err("name")))}
        />
      </Field>

      <Field label="Email" htmlFor="user-email" errors={err("email")}>
        <input
          id="user-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="name@example.com"
          className={inputClass}
          {...fieldAria("user-email", Boolean(err("email")))}
        />
      </Field>

      <Field
        label="Password"
        htmlFor="user-password"
        errors={err("password")}
        hint="At least 10 characters."
      >
        <div className="relative">
          <input
            id="user-password"
            name="password"
            type={showPassword ? "text" : "password"}
            required
            minLength={10}
            maxLength={200}
            autoComplete="new-password"
            className={`${inputClass} pr-20`}
            {...fieldAria("user-password", Boolean(err("password")), true)}
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute inset-y-0 right-0 px-3 text-xs uppercase tracking-[0.08em] text-ink-muted hover:text-ink transition-colors"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        </div>
      </Field>

      <Field label="Role" htmlFor="user-role" errors={err("role")}>
        <select
          id="user-role"
          name="role"
          value={role}
          onChange={(e) => setRole(e.target.value as (typeof ROLES)[number])}
          className={inputClass}
          {...fieldAria("user-role", Boolean(err("role")))}
        >
          {ROLES.map((value) => (
            <option key={value} value={value}>
              {ROLE_LABELS[value]}
            </option>
          ))}
        </select>
      </Field>

      <label
        htmlFor="user-make-admin"
        className={`flex items-start gap-3 border p-4 cursor-pointer transition-colors ${
          isAdmin
            ? "border-[#1E2557] bg-[#1E2557]/5"
            : "border-line bg-paper hover:border-line-strong"
        }`}
      >
        <input
          id="user-make-admin"
          name="makeAdmin"
          type="checkbox"
          checked={isAdmin}
          onChange={(e) => setRole(e.target.checked ? "ADMIN" : "CUSTOMER")}
          className="mt-1 h-4 w-4 accent-[#1E2557]"
        />
        <span>
          <span className="block text-sm font-medium text-ink">
            Make admin
          </span>
          <span className="block text-xs text-ink-muted mt-0.5">
            Grants full administrator access to orders, users, settings, and
            catalogue management.
          </span>
        </span>
      </label>

      <div className="flex flex-wrap items-center gap-4 pt-2">
        <button
          type="submit"
          disabled={pending}
          className="bg-[#1E2557] text-white px-6 py-2.5 text-sm font-medium hover:bg-[#171d45] transition-colors disabled:opacity-60"
        >
          {pending ? "Creating…" : "Create user"}
        </button>

        <Link
          href="/admin/users"
          className="border border-line px-5 py-2.5 text-sm text-ink-muted hover:border-ink hover:text-ink transition-colors"
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}
