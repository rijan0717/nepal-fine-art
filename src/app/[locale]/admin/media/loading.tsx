import {
  LoadingShell,
  SkeletonHeading,
  SkeletonRows,
} from "@/components/ui/skeleton";

/**
 * The media library.
 */
export default function AdminMediaLoading() {
  return (
    <LoadingShell>
      <SkeletonHeading />
      <SkeletonRows count={4} />
    </LoadingShell>
  );
}
