import {
  LoadingShell,
  SkeletonHeading,
  SkeletonRows,
} from "@/components/ui/skeleton";

/**
 * The activity log, which is long and is read in pages.
 */
export default function AdminAuditLoading() {
  return (
    <LoadingShell>
      <SkeletonHeading />
      <SkeletonRows count={10} />
    </LoadingShell>
  );
}
