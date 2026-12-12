import {
  LoadingShell,
  SkeletonHeading,
  SkeletonText,
} from "@/components/ui/skeleton";

/**
 * One journal article.
 *
 * Read from the CMS per request rather than prerendered, so that
 * unpublishing a post takes it down immediately.
 */
export default function PostLoading() {
  return (
    <div className="container-page py-16">
      <LoadingShell label="Loading this article…">
        <SkeletonHeading width="w-3/4" />
        <div className="mb-8 aspect-[16/9] w-full bg-paper-deep" />
        <SkeletonText lines={8} className="max-w-2xl" />
      </LoadingShell>
    </div>
  );
}
