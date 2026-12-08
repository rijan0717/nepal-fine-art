"use client";

import { MotionConfig } from "motion/react";

/**
 * The site-wide reduced-motion policy.
 *
 * THIS IS HOW THE PREFERENCE IS RESPECTED, and it is deliberately not
 * `useReducedMotion()` in each component. That hook reads a media query,
 * which does not exist while the page is being rendered on the server, so
 * it returns `false` there and `true` in the browser of anybody who has
 * the preference set. Branching on it to decide what to render therefore
 * produces markup that disagrees with itself: the server sends
 * `transform: translateY(24px)`, the client's first render says there
 * should be no transform at all, and React throws away the server's HTML
 * for that subtree. It also made every `Tap` grow a stray `tabindex` on
 * the server only.
 *
 * `reducedMotion="user"` moves the decision from render time to animation
 * time, where the preference can be read safely. Motion skips transform
 * and layout animations and keeps the others, which is exactly the policy
 * wanted here: no travel, no scaling, just the fade.
 *
 * The one component that still asks the hook directly is `Collapse`, and
 * it can: its panel is never rendered on the server, because it only
 * exists while open and everything starts closed.
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
