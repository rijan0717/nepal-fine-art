import {
  LoadingShell,
  SkeletonHeading,
  SkeletonForm,
} from "@/components/ui/skeleton";

/**
 * Finding an order by number and email.
 */
export default function TrackLoading() {
  return (
    <div className="container-page py-16">
      <LoadingShell label="Loading…">
        <SkeletonHeading width="w-52" />
        <SkeletonForm fields={2} />
      </LoadingShell>
    </div>
  );
}
