import {
  LoadingShell,
  SkeletonHeading,
  SkeletonForm,
} from "@/components/ui/skeleton";

/**
 * Keys and services. Two groups of boxes, so it holds two.
 */
export default function AdminIntegrationsLoading() {
  return (
    <LoadingShell>
      <SkeletonHeading />
      <SkeletonForm fields={4} />
    </LoadingShell>
  );
}
