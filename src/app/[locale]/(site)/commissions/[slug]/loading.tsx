import {
  LoadingShell,
  SkeletonHeading,
  SkeletonText,
} from "@/components/ui/skeleton";

/**
 * A commission's own page, which is reached by a private link and so
 * is never cached.
 */
export default function CommissionLoading() {
  return (
    <div className="container-page py-16">
      <LoadingShell label="Loading…">
        <SkeletonHeading width="w-2/3" />
        <SkeletonText lines={6} className="max-w-2xl" />
      </LoadingShell>
    </div>
  );
}
