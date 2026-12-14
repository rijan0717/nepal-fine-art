import {
  LoadingShell,
  SkeletonHeading,
  SkeletonRows,
} from "@/components/ui/skeleton";

/**
 * Orders.
 */
export default function AdminOrdersLoading() {
  return (
    <LoadingShell>
      <SkeletonHeading />
      <SkeletonRows count={6} />
    </LoadingShell>
  );
}
