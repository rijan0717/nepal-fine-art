import {
  LoadingShell,
  SkeletonHeading,
  SkeletonForm,
} from "@/components/ui/skeleton";

/**
 * The artist's own page.
 */
export default function AdminArtistLoading() {
  return (
    <LoadingShell>
      <SkeletonHeading />
      <SkeletonForm fields={5} />
    </LoadingShell>
  );
}
