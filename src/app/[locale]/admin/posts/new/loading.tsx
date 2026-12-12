import {
  LoadingShell,
  SkeletonHeading,
  SkeletonForm,
} from "@/components/ui/skeleton";

/**
 * A new post.
 */
export default function AdminPostNewLoading() {
  return (
    <LoadingShell>
      <SkeletonHeading />
      <SkeletonForm fields={6} />
    </LoadingShell>
  );
}
