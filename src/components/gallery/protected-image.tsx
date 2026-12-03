"use client";

import Image, { type ImageProps } from "next/image";
import { useEffect, useState } from "react";

/**
 * Artwork imagery, with the casual-copying routes closed off.
 *
 * READ THIS BEFORE RELYING ON IT.
 *
 * A web browser cannot be prevented from screenshotting a page. The pixels
 * have to reach the screen to be looked at, and once they are on screen the
 * operating system's own screenshot tool, a phone camera, or a reader-mode
 * extension will capture them. Anyone claiming otherwise is selling
 * something. What this component does is close the EASY routes — right
 * click and save, drag to desktop, print the page, long-press on mobile —
 * which is the great majority of real-world copying, and signal clearly
 * that the work is not free to take.
 *
 * The protection that actually holds is NOT in this file. It is:
 *
 *   1. **Never serving a usable resolution.** A 1200px wide JPEG is fine on
 *      screen and useless for printing a 90cm canvas. The media pipeline
 *      (still to be built) must downscale on upload and keep the master
 *      file out of the web root entirely.
 *   2. **Visible watermarking** of anything above a modest size.
 *   3. **Copyright notice and takedown process**, because the remedy for
 *      serious infringement is legal, not technical.
 *
 * This component covers (1)'s front end and nothing more. See PROGRESS.md.
 */

type ProtectedImageProps = Omit<ImageProps, "onContextMenu" | "draggable"> & {
  /**
   * Where to crop from, as fractions of the frame. The site shows one
   * photograph at several shapes, and a centre crop takes the top off a
   * portrait. Set on upload and adjustable in the admin.
   */
  focalX?: number;
  focalY?: number;
  /** Dims the image while the tab is not focused. A deterrent against
   *  screen-capture tools that work from another window, and a visible
   *  signal that the image is protected. Off for thumbnails, where it is
   *  just distracting. */
  dimWhenUnfocused?: boolean;
};

export function ProtectedImage({
  dimWhenUnfocused = false,
  focalX,
  focalY,
  className = "",
  style,
  // Pulled out rather than spread. `ImageProps` already requires it, but
  // the a11y lint rule only sees an explicit prop, and alt text on artwork
  // is not something to let a linter lose track of.
  alt,
  ...props
}: ProtectedImageProps) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (!dimWhenUnfocused) return;

    const onBlur = () => setHidden(true);
    const onFocus = () => setHidden(false);
    const onVisibility = () => setHidden(document.visibilityState !== "visible");

    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [dimWhenUnfocused]);

  return (
    <>
      <Image
        {...props}
        alt={alt}
        style={
          focalX !== undefined || focalY !== undefined
            ? {
                ...style,
                objectPosition: `${((focalX ?? 0.5) * 100).toFixed(1)}% ${((focalY ?? 0.5) * 100).toFixed(1)}%`,
              }
            : style
        }
        draggable={false}
        onContextMenu={(event) => event.preventDefault()}
        onDragStart={(event) => event.preventDefault()}
        className={`protected-image ${hidden ? "protected-image--hidden" : ""} ${className}`}
      />

      {/*
        A transparent layer over the image.

        On a desktop browser a right click or a drag lands on this div, not
        on the <img>, so "Save image as…" does not appear in the menu and
        there is nothing to drag to the desktop. It is aria-hidden and has
        no pointer semantics, so it is invisible to assistive technology and
        does not interfere with the link wrapping the image.
      */}
      <span
        aria-hidden="true"
        className="protected-image__shield"
        onContextMenu={(event) => event.preventDefault()}
        onDragStart={(event) => event.preventDefault()}
      />
    </>
  );
}
