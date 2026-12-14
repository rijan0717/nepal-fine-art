import {
  LoadingShell,
  SkeletonHeading,
  SkeletonRows,
} from "@/components/ui/skeleton";

/**
 * Certificates of authenticity.
 */
export default function AdminCertificatesLoading() {
  return (
    <LoadingShell>
      <SkeletonHeading />
      <SkeletonRows count={6} />
    </LoadingShell>
  );
}
