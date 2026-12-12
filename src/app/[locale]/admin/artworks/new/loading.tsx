import {
  LoadingShell,
  SkeletonHeading,
  SkeletonForm,
} from "@/components/ui/skeleton";

/**
 * A new work.
 */
export default function AdminArtworkNewLoading() {
  return (
    <LoadingShell>
      <SkeletonHeading />
      <SkeletonForm fields={8} />
    </LoadingShell>
  );
}
