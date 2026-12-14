import {
  LoadingShell,
  SkeletonHeading,
  SkeletonForm,
} from "@/components/ui/skeleton";

/**
 * Editing a page.
 */
export default function AdminPageEditLoading() {
  return (
    <LoadingShell>
      <SkeletonHeading />
      <SkeletonForm fields={6} />
    </LoadingShell>
  );
}
