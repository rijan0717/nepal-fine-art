/**
 * Plotting places on the map.
 *
 * Pure data and pure maths, no database: the map is a client component and
 * needs this in the browser, while the page needs it on the server to place
 * the same pins in the server-rendered HTML.
 *
 * WHAT THIS IS NOT. There is no outline of Nepal here. Drawing a border from
 * memory would produce a shape that is confidently wrong — wrong where the
 * Mahakali runs, wrong in Humla, wrong along a border that is still disputed
 * in places — and a gallery selling Nepali landscape cannot afford to print a
 * made-up map of Nepal. What this does instead is honest and useful: it plots
 * real coordinates in a real bounding box, so the relative positions are
 * correct even though the country is not drawn around them.
 *
 * To add the outline later, drop a GeoJSON or a licensed SVG path into the
 * map component and keep this projection: the pins will line up, because the
 * box below is the box the outline has to be fitted to.
 *
 * Bounding box: the extreme coordinates of Nepal, rounded outward slightly so
 * a pin on the border is not drawn on the frame.
 */

export const NEPAL_BOUNDS = {
  west: 80.0,
  east: 88.25,
  south: 26.3,
  north: 30.5,
} as const;

export type Point = { x: number; y: number };

/**
 * Longitude and latitude to a percentage position inside the box.
 *
 * An equirectangular projection — x from longitude, y from latitude, no
 * correction. Over a country four degrees of latitude deep the distortion is
 * small, and the alternative is pretending to a precision the rest of this
 * map does not have.
 *
 * Returns null for a place with no coordinates, which is a real case: a place
 * can be created in the admin before anyone has looked up where it is.
 */
export function project(
  longitude: number | null,
  latitude: number | null,
): Point | null {
  if (longitude === null || latitude === null) return null;
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) return null;

  const { west, east, south, north } = NEPAL_BOUNDS;

  const x = ((longitude - west) / (east - west)) * 100;
  // Inverted: latitude increases northward, CSS `top` increases downward.
  const y = ((north - latitude) / (north - south)) * 100;

  // A coordinate outside Nepal is a data error, not something to render
  // halfway off the frame. Clamped so it stays visible and obviously odd.
  return { x: clamp(x), y: clamp(y) };
}

function clamp(value: number): number {
  return Math.min(100, Math.max(0, Math.round(value * 100) / 100));
}
