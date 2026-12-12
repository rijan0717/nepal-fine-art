import {
  LoadingShell,
  SkeletonHeading,
  SkeletonRows,
} from "@/components/ui/skeleton";

/**
 * Frequently asked questions, in the order they are shown.
 */
export default function AdminFaqsLoading() {
  return (
    <LoadingShell>
      <SkeletonHeading />
      <SkeletonRows count={6} />
    </LoadingShell>
  );
}
