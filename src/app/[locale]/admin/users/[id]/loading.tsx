import {
  LoadingShell,
  SkeletonHeading,
  SkeletonForm,
} from "@/components/ui/skeleton";

/**
 * One user.
 */
export default function AdminUserLoading() {
  return (
    <LoadingShell>
      <SkeletonHeading />
      <SkeletonForm fields={5} />
    </LoadingShell>
  );
}
