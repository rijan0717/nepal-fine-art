/**
 * The admin shell, while the real page is being fetched.
 *
 * ONLY THE ADMIN HAS ONE, and that is deliberate. The storefront
 * routes are partially prerendered — the build marks them `◐`, so
 * their static shell is already in the browser and only the dynamic
 * holes stream in. Putting a `loading.tsx` in front of those would
 * REPLACE an instant real shell with a spinner, which is slower in
 * every way that matters even though it looks busier.
 *
 * Admin routes are fully dynamic (`ƒ`): they read a session and query
 * the database uncached on every request, so there is nothing to show
 * until the server answers. That is the case a loading state is for.
 *
 * Deliberately plain — three grey blocks, no spinner. A spinner that
 * appears for 80ms is a flicker; a layout that is roughly the shape of
 * what is coming reads as the page arriving.
 */
export default function AdminLoading() {
  return (
    <div aria-busy="true" aria-live="polite" className="animate-pulse">
      <span className="sr-only">Loading…</span>

      <div className="mb-8">
        <div className="h-7 w-48 bg-paper-deep" />
        <div className="mt-2 h-4 w-80 max-w-full bg-paper-sunk" />
      </div>

      <div className="space-y-3">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="h-16 border border-line bg-paper" />
        ))}
      </div>
    </div>
  );
}
