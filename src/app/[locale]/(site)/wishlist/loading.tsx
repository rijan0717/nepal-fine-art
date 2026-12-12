import {
  LoadingShell,
  SkeletonHeading,
  SkeletonCardGrid,
} from "@/components/ui/skeleton";

/**
 * A saved list, which belongs to one visitor and is read per request.
 */
export default function WishlistLoading() {
  return (
    <div className="container-page py-16">
      <LoadingShell label="Loading your saved pieces…">
        <SkeletonHeading width="w-44" />
        <SkeletonCardGrid count={4} />
      </LoadingShell>
    </div>
  );
}
