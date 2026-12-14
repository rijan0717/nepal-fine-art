import {
  LoadingShell,
  SkeletonHeading,
  SkeletonRows,
} from "@/components/ui/skeleton";

/**
 * Everything waiting for Nepali.
 */
export default function AdminTranslationsLoading() {
  return (
    <LoadingShell>
      <SkeletonHeading />
      <SkeletonRows count={6} />
    </LoadingShell>
  );
}
