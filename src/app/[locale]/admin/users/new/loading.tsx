import {
  LoadingShell,
  SkeletonHeading,
  SkeletonForm,
} from "@/components/ui/skeleton";

/**
 * A new user.
 */
export default function AdminUserNewLoading() {
  return (
    <LoadingShell>
      <SkeletonHeading />
      <SkeletonForm fields={5} />
    </LoadingShell>
  );
}
