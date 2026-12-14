import {
  LoadingShell,
  SkeletonHeading,
  SkeletonForm,
} from "@/components/ui/skeleton";

/**
 * The gallery's contact details.
 */
export default function AdminSiteLoading() {
  return (
    <LoadingShell>
      <SkeletonHeading />
      <SkeletonForm fields={5} />
    </LoadingShell>
  );
}
