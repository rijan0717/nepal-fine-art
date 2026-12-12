import {
  LoadingShell,
  SkeletonHeading,
  SkeletonRows,
} from "@/components/ui/skeleton";

/**
 * An order's confirmation page.
 *
 * Authorised by a tracking token or a session, so it is read fresh every
 * time and never prerendered.
 */
export default function OrderLoading() {
  return (
    <div className="container-page py-16">
      <LoadingShell label="Loading your order…">
        <SkeletonHeading width="w-56" />
        <SkeletonRows count={4} height="h-14" />
      </LoadingShell>
    </div>
  );
}
