import { redirect } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { registerAction, getSession } from "@/lib/auth/actions";
import { CredentialsForm } from "@/components/auth/credentials-form";

export const metadata = { title: "Create an account" };

export default async function RegisterPage() {
  if (await getSession()) redirect("/");

  return (
    <div className="mx-auto max-w-sm px-4 py-20">
      <h1 className="text-3xl text-ink mb-2">Create an account</h1>
      <p className="text-sm text-ink-muted mb-8">
        Save favourites, follow a theme, and keep your orders in one place.
      </p>

      <CredentialsForm mode="register" action={registerAction} />

      <p className="mt-6 text-sm text-ink-muted">
        Already have one?{" "}
        <Link href="/login" className="text-ink underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </div>
  );
}

// Personalised: this route reads the session cookie, so it is rendered per
// request rather than prerendered. Required by cacheComponents.
export const instant = false;
