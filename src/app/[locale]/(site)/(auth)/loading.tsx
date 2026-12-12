import {
  LoadingShell,
  SkeletonForm,
} from "@/components/ui/skeleton";

/**
 * Sign in, create an account, reset a password.
 *
 * These read the session — to bounce somebody who is already signed in —
 * and now also read whether Google credentials exist, so there is nothing
 * to show until the server answers.
 */
export default function AuthLoading() {
  return (
    <div className="container-page py-16">
      <LoadingShell label="Loading…">
        <SkeletonForm fields={2} />
      </LoadingShell>
    </div>
  );
}
