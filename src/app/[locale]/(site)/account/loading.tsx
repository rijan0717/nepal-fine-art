import {
  LoadingShell,
  SkeletonRows,
} from "@/components/ui/skeleton";

/**
 * The account area, while the session is being read.
 *
 * The heading and the tab row live in the LAYOUT, which renders
 * immediately, so this stands in for the panel beneath them only — one
 * boundary covering profile, addresses, orders and wishlist, because
 * moving between those tabs is the same wait every time.
 */
export default function AccountLoading() {
  return (
    <LoadingShell label="Loading your account…">
      <SkeletonRows count={4} />
    </LoadingShell>
  );
}
