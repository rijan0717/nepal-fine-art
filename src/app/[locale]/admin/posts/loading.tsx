import {
  LoadingShell,
  SkeletonHeading,
  SkeletonRows,
} from "@/components/ui/skeleton";

/**
 * Journal posts.
 */
export default function AdminPostsLoading() {
  return (
    <LoadingShell>
      <SkeletonHeading />
      <SkeletonRows count={6} />
    </LoadingShell>
  );
}
