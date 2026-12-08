"use client";

import type { ComponentProps } from "react";
import { Stagger, StaggerItem } from "./stagger";

/**
 * A stagger that runs on first paint instead of on scroll.
 *
 * For content that is above the fold on every screen — the hero, the
 * header — where there is no scroll to wait for and `whileInView` would
 * either fire instantly anyway or, on a short viewport, never fire at all.
 *
 * Thin wrappers rather than a second implementation: the timing, the
 * reduced-motion handling and the variant names are the ones in
 * `Stagger`, so the two can never drift apart.
 */
export function LoadIn(props: Omit<ComponentProps<typeof Stagger>, "trigger">) {
  return <Stagger {...props} trigger="load" />;
}

export { StaggerItem as LoadInItem };
