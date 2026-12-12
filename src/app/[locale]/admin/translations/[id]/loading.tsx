import {
  LoadingShell,
  SkeletonHeading,
  SkeletonForm,
} from "@/components/ui/skeleton";

/**
 * One record, English beside Nepali.
 */
export default function AdminTranslationLoading() {
  return (
    <LoadingShell>
      <SkeletonHeading />
      <SkeletonForm fields={5} />
    </LoadingShell>
  );
}
