import { redirect } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { loginAction, getSession } from "@/lib/auth/actions";
import { CredentialsForm } from "@/components/auth/credentials-form";

export const metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await getSession()) redirect("/");

  return (
    <div className="mx-auto max-w-sm px-4 py-20">
      <h1 className="text-3xl text-ink mb-2">Sign in</h1>
      <p className="text-sm text-ink-muted mb-8">
        You do not need an account to buy. Signing in keeps your order history,
        wishlist and addresses together.
      </p>

      <CredentialsForm mode="login" action={loginAction} />

      <p className="mt-6 text-sm text-ink-muted">
        No account yet?{" "}
        <Link href="/register" className="text-ink underline underline-offset-4">
          Create one
        </Link>
      </p>
    </div>
  );
}

// Personalised: this route reads the session cookie, so it is rendered per
// request rather than prerendered. Required by cacheComponents.
export const instant = false;
