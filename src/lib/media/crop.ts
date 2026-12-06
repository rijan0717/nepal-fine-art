/**
 * Pure image crop and artwork orientation aspect-ratio math.
 *
 * Kept database- and sharp-free so unit tests can verify pixel clamping,
 * aspect-locked crops, and consistent storefront ratios.
 */

export const ARTWORK_ORIENTATIONS = [
  "AUTO",
  "PORTRAIT",
  "LANDSCAPE",
  "SQUARE",
] as const;

export type ArtworkOrientation = (typeof ARTWORK_ORIENTATIONS)[number];

export type NormalizedCrop = {
  /** Left edge 0..1 */
  x: number;
  /** Top edge 0..1 */
  y: number;
  /** Width fraction 0.05..1 */
  width: number;
  /** Height fraction 0.05..1 */
  height: number;
};

/**
 * Converts normalized 0..1 crop coordinates into valid sharp pixel bounds.
 */
export function computePixelCrop(
  imageWidth: number,
  imageHeight: number,
  crop: NormalizedCrop,
): { left: number; top: number; width: number; height: number } {
  const safeW = Math.max(1, Math.trunc(imageWidth));
  const safeH = Math.max(1, Math.trunc(imageHeight));

  const nx = Math.min(0.95, Math.max(0, crop.x));
  const ny = Math.min(0.95, Math.max(0, crop.y));
  const nw = Math.min(1 - nx, Math.max(0.05, crop.width));
  const nh = Math.min(1 - ny, Math.max(0.05, crop.height));

  const left = Math.min(safeW - 1, Math.max(0, Math.round(nx * safeW)));
  const top = Math.min(safeH - 1, Math.max(0, Math.round(ny * safeH)));
  const width = Math.max(1, Math.min(safeW - left, Math.round(nw * safeW)));
  const height = Math.max(1, Math.min(safeH - top, Math.round(nh * safeH)));

  return { left, top, width, height };
}

/**
 * Computes a centered crop inside `imageWidth x imageHeight` matching `targetRatio`.
 */
export function computeCenteredAspectCrop(
  imageWidth: number,
  imageHeight: number,
  targetRatio: number,
): NormalizedCrop {
  const currentRatio = imageWidth / Math.max(1, imageHeight);
  if (currentRatio > targetRatio) {
    const width = Math.min(1, targetRatio / currentRatio);
    return {
      x: Number(((1 - width) / 2).toFixed(4)),
      y: 0,
      width: Number(width.toFixed(4)),
      height: 1,
    };
  }
  const height = Math.min(1, currentRatio / targetRatio);
  return {
    x: 0,
    y: Number(((1 - height) / 2).toFixed(4)),
    width: 1,
    height: Number(height.toFixed(4)),
  };
}

/**
 * Resolves the single consistent aspect ratio string (`"w / h"`) used for all
 * images of an artwork so switching thumbnails never jumps container sizes.
 */
export function resolveArtworkAspectRatio(
  orientation: ArtworkOrientation | string | null | undefined,
  firstImage?: { width?: number | null; height?: number | null } | null,
  dimensions?: { widthCm?: number | null; heightCm?: number | null } | null,
): string {
  switch (orientation) {
    case "PORTRAIT":
      return "4 / 5";
    case "LANDSCAPE":
      return "4 / 3";
    case "SQUARE":
      return "1 / 1";
    default: {
      if (firstImage?.width && firstImage?.height) {
        return `${firstImage.width} / ${firstImage.height}`;
      }
      if (dimensions?.widthCm && dimensions?.heightCm) {
        return `${dimensions.widthCm} / ${dimensions.heightCm}`;
      }
      return "4 / 5";
    }
  }
}

export function orientationToRatio(
  orientation: ArtworkOrientation | string | null | undefined,
): number | null {
  switch (orientation) {
    case "PORTRAIT":
      return 4 / 5;
    case "LANDSCAPE":
      return 4 / 3;
    case "SQUARE":
      return 1;
    default:
      return null;
  }
}
