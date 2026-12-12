import {
  LoadingShell,
  SkeletonHeading,
  SkeletonRows,
} from "@/components/ui/skeleton";

/**
 * The catalogue list.
 *
 * Taller rows than the default, because each one carries a thumbnail.
 */
export default function AdminArtworksLoading() {
  return (
    <LoadingShell>
      <SkeletonHeading />
      <SkeletonRows count={8} />
    </LoadingShell>
  );
}
