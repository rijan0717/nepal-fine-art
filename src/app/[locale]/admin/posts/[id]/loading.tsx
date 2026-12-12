import {
  LoadingShell,
  SkeletonHeading,
  SkeletonForm,
} from "@/components/ui/skeleton";

/**
 * Editing a post. The editor itself is heavy, so this holds its height.
 */
export default function AdminPostEditLoading() {
  return (
    <LoadingShell>
      <SkeletonHeading />
      <SkeletonForm fields={6} />
    </LoadingShell>
  );
}
