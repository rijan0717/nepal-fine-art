import {
  LoadingShell,
  SkeletonHeading,
  SkeletonForm,
} from "@/components/ui/skeleton";

/**
 * A new page.
 */
export default function AdminPageNewLoading() {
  return (
    <LoadingShell>
      <SkeletonHeading />
      <SkeletonForm fields={6} />
    </LoadingShell>
  );
}
