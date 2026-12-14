import {
  LoadingShell,
  SkeletonHeading,
  SkeletonRows,
} from "@/components/ui/skeleton";

/**
 * The cart.
 *
 * The lines live in the browser, so the real contents cannot be rendered
 * on the server at all — this holds their shape for the moment between
 * the page arriving and the store being read.
 */
export default function CartLoading() {
  return (
    <div className="container-page py-16">
      <LoadingShell label="Loading your cart…">
        <SkeletonHeading width="w-40" />
        <SkeletonRows count={3} height="h-24" />
      </LoadingShell>
    </div>
  );
}
