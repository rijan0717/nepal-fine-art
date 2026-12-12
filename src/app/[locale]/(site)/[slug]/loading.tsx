import {
  LoadingShell,
  SkeletonHeading,
  SkeletonText,
} from "@/components/ui/skeleton";

/**
 * A standalone page from the CMS.
 *
 * Read per request rather than prerendered, so that unpublishing one
 * takes it down immediately rather than when a cache happens to lapse.
 */
export default function PageLoading() {
  return (
    <div className="container-page py-16">
      <LoadingShell label="Loading this page…">
        <SkeletonHeading width="w-2/3" />
        <SkeletonText lines={10} className="max-w-2xl" />
      </LoadingShell>
    </div>
  );
}
