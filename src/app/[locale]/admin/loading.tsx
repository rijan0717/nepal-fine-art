import {
  LoadingShell,
  SkeletonHeading,
  SkeletonRows,
} from "@/components/ui/skeleton";

/**
 * The admin shell, while the real page is being fetched.
 *
 * The fallback for any admin screen that has not specified its own —
 * the dashboard, and anything added later before somebody writes it a
 * shape. Sections whose layout differs materially (a form, a long log,
 * the media grid) carry their own `loading.tsx` beside their page.
 *
 * WHY THE ADMIN HAS THESE EVERYWHERE AND THE STOREFRONT DOES NOT
 *
 * Admin routes are fully dynamic: every one reads a session and queries
 * the database uncached, so there is genuinely nothing to show until the
 * server answers. Most storefront routes are partially prerendered —
 * their shell is already in the browser and only the dynamic holes
 * stream in — and wrapping one of those in a `loading.tsx` makes the
 * WHOLE page the dynamic part, replacing an instant real shell with a
 * placeholder. Those pages hold their shape with `<Suspense>` around the
 * holes instead. See `components/ui/skeleton.tsx`.
 *
 * Deliberately plain: grey blocks, no spinner. A spinner that appears
 * for 80ms is a flicker; a layout roughly the shape of what is coming
 * reads as the page arriving.
 */
export default function AdminLoading() {
  return (
    <LoadingShell>
      <SkeletonHeading width="w-48" />
      <SkeletonRows count={5} />
    </LoadingShell>
  );
}
