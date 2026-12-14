import {
  LoadingShell,
  SkeletonHeading,
  SkeletonRows,
} from "@/components/ui/skeleton";

/**
 * One order: its lines, its address and its payment.
 */
export default function AdminOrderLoading() {
  return (
    <LoadingShell>
      <SkeletonHeading />
      <SkeletonRows count={4} />
    </LoadingShell>
  );
}
