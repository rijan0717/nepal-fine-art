import {
  LoadingShell,
  SkeletonHeading,
  SkeletonForm,
} from "@/components/ui/skeleton";

/**
 * Editing one work. The longest form in the admin, so it holds more
 * fields than the shared default — a form that grows as it loads pushes
 * the Save button down the page while somebody is reaching for it.
 */
export default function AdminArtworkEditLoading() {
  return (
    <LoadingShell>
      <SkeletonHeading />
      <SkeletonForm fields={8} />
    </LoadingShell>
  );
}
