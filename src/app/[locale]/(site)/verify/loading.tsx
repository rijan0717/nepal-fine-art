import {
  LoadingShell,
  SkeletonHeading,
  SkeletonText,
} from "@/components/ui/skeleton";

/**
 * Checking a certificate of authenticity.
 *
 * The answer is a database lookup against a code that cannot be cached,
 * because a withdrawn certificate must stop verifying immediately.
 */
export default function VerifyLoading() {
  return (
    <div className="container-page py-16">
      <LoadingShell label="Checking this certificate…">
        <SkeletonHeading width="w-72" />
        <SkeletonText lines={4} className="max-w-xl" />
      </LoadingShell>
    </div>
  );
}
