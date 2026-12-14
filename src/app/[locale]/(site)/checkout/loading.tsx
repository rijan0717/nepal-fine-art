import {
  LoadingShell,
  SkeletonHeading,
  SkeletonForm,
  SkeletonRows,
} from "@/components/ui/skeleton";

/**
 * Checkout.
 *
 * Two columns, as the real page has: the address form and the summary.
 * Holding both means the summary does not drop in beside the form a
 * moment later and move the Place order button under the reader's thumb.
 */
export default function CheckoutLoading() {
  return (
    <div className="container-page py-16">
      <LoadingShell label="Loading checkout…">
        <SkeletonHeading width="w-48" />
        <div className="grid gap-10 lg:grid-cols-[1fr_22rem]">
          <SkeletonForm fields={6} />
          <SkeletonRows count={2} height="h-40" />
        </div>
      </LoadingShell>
    </div>
  );
}
