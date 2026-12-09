"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";

/**
 * "How big is this on my wall."
 *
 * The whole drawing is one SVG whose viewBox is measured in CENTIMETRES, so
 * the work and the reference object cannot stop sharing a scale: the browser
 * scales the single coordinate system uniformly to whatever width it is
 * given. A layout that sized the two separately would drift apart at exactly
 * the widths where the comparison matters most, which is the one failure
 * this component exists to avoid.
 *
 * Nothing here is fetched or measured client side — the dimensions come off
 * the record — so it costs one small component and no round trip.
 */

/** Reference objects, in centimetres, as a buyer would picture them: an
 *  interior door, a three-seat sofa, and an adult of roughly average height.
 *  Approximations on purpose — this answers "will it dominate the wall",
 *  not "will it fit the alcove". */
const REFERENCES = [
  { key: "person", widthCm: 45, heightCm: 170 },
  { key: "door", widthCm: 80, heightCm: 200 },
  { key: "sofa", widthCm: 200, heightCm: 85 },
] as const;

type ReferenceKey = (typeof REFERENCES)[number]["key"];

/** Gallery practice is to hang so the centre of the work sits about 145 cm
 *  above the floor, which is roughly eye level. Hanging the drawing the same
 *  way is what makes the comparison legible — a work floated arbitrarily on
 *  the wall tells the reader nothing about how it will feel in a room. */
const CENTRE_HEIGHT_CM = 145;

/** Breathing room around the scene, also in centimetres. */
const GAP_CM = 60;
const MARGIN_CM = 30;

export function ScaleVisualiser({
  widthCm,
  heightCm,
  imageUrl,
  title,
}: {
  widthCm: number;
  heightCm: number;
  imageUrl?: string | null;
  title: string;
}) {
  const t = useTranslations("gallery");
  const [reference, setReference] = useState<ReferenceKey>("person");
  const clipId = useId();

  const ref = REFERENCES.find((r) => r.key === reference) ?? REFERENCES[0];

  // The scene, in centimetres. Tall work pushes the ceiling up rather than
  // being cropped, so a 2 m canvas reads as the wall-filling thing it is.
  const artworkTopCm = CENTRE_HEIGHT_CM + heightCm / 2;
  const sceneHeight =
    Math.max(ref.heightCm, artworkTopCm) + MARGIN_CM;
  const sceneWidth = ref.widthCm + GAP_CM + widthCm + MARGIN_CM * 2;

  // Both stand on the same floor line, at the bottom of the scene.
  const floorY = sceneHeight;
  const refX = MARGIN_CM;
  const refY = floorY - ref.heightCm;
  const artX = MARGIN_CM + ref.widthCm + GAP_CM;
  const artY = floorY - artworkTopCm;

  const summary = t("scaleSummary", {
    title,
    width: widthCm,
    height: heightCm,
    reference: t(`scaleRef_${ref.key}`),
  });

  return (
    <div>
      <p className="mb-4">{t("scaleIntro")}</p>

      <svg
        viewBox={`0 0 ${sceneWidth} ${sceneHeight}`}
        // Uniform scaling, which is the guarantee the whole component rests
        // on. Never swap this for `none`.
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={summary}
        className="w-full h-auto max-h-[22rem] bg-paper-sunk"
      >
        {/* The floor, so both objects are visibly standing on one surface
            rather than floating at unrelated heights. */}
        <line
          x1="0"
          y1={floorY - 0.5}
          x2={sceneWidth}
          y2={floorY - 0.5}
          stroke="var(--color-line-strong)"
          strokeWidth="1.5"
        />

        <Reference shape={ref.key} x={refX} y={refY} />

        {/* The work itself. The rectangle is the real aspect ratio, so the
            photograph is stretched to it deliberately — the point of the
            drawing is the footprint on the wall, not a faithful crop. */}
        <g>
          {imageUrl ? (
            <>
              <clipPath id={clipId}>
                <rect x={artX} y={artY} width={widthCm} height={heightCm} />
              </clipPath>
              <image
                href={imageUrl}
                x={artX}
                y={artY}
                width={widthCm}
                height={heightCm}
                preserveAspectRatio="none"
                clipPath={`url(#${clipId})`}
              />
            </>
          ) : (
            <rect
              x={artX}
              y={artY}
              width={widthCm}
              height={heightCm}
              fill="var(--color-paper-deep)"
            />
          )}
          <rect
            x={artX}
            y={artY}
            width={widthCm}
            height={heightCm}
            fill="none"
            stroke="var(--color-ink)"
            strokeWidth="1.5"
          />
        </g>
      </svg>

      {/* The switch. Real buttons with `aria-pressed`, so the chosen
          reference is announced rather than only coloured in. */}
      <div className="mt-4">
        <p id={`${clipId}-label`} className="mb-2 text-ink-faint">
          {t("scaleCompareWith")}
        </p>
        <div
          role="group"
          aria-labelledby={`${clipId}-label`}
          className="flex flex-wrap gap-2"
        >
          {REFERENCES.map((option) => {
            const isActive = option.key === reference;
            return (
              <button
                key={option.key}
                type="button"
                aria-pressed={isActive}
                onClick={() => setReference(option.key)}
                className={`rounded-lg border px-3 py-1.5 text-xs sm:text-sm whitespace-nowrap transition-colors ${
                  isActive
                    ? "border-[#0a0a0a] bg-[#0a0a0a] text-white"
                    : "border-stone-300 bg-white text-ink-muted hover:border-[#0a0a0a] hover:text-ink"
                }`}
              >
                {t(`scaleRef_${option.key}`)}
              </button>
            );
          })}
        </div>
      </div>

      <p className="mt-3 text-ink-faint">
        {t("scaleCaption", { height: ref.heightCm })}
      </p>
    </div>
  );
}

/**
 * The silhouettes.
 *
 * Drawn in the scene's centimetre units from the object's top-left corner,
 * flat and grey on purpose: a detailed drawing competes with the work for
 * attention, and the reference only has to be recognisable at a glance.
 */
function Reference({
  shape,
  x,
  y,
}: {
  shape: ReferenceKey;
  x: number;
  y: number;
}) {
  const fill = "var(--color-line-strong)";

  if (shape === "door") {
    return (
      <g transform={`translate(${x} ${y})`}>
        <rect width="80" height="200" fill={fill} />
        <rect x="6" y="6" width="68" height="188" fill="var(--color-paper-sunk)" />
        <rect x="12" y="14" width="56" height="78" fill={fill} opacity="0.45" />
        <rect x="12" y="104" width="56" height="78" fill={fill} opacity="0.45" />
        <circle cx="66" cy="100" r="3.5" fill={fill} />
      </g>
    );
  }

  if (shape === "sofa") {
    return (
      <g transform={`translate(${x} ${y})`} fill={fill}>
        {/* Back, then the seat, then the arms in front of both, then the
            legs — stacked in that order so the silhouette reads as a sofa
            rather than one rounded block. */}
        <rect y="0" width="200" height="50" rx="8" />
        <rect x="20" y="45" width="160" height="25" rx="5" opacity="0.7" />
        <rect x="0" y="25" width="22" height="50" rx="7" />
        <rect x="178" y="25" width="22" height="50" rx="7" />
        <rect x="14" y="74" width="8" height="11" />
        <rect x="178" y="74" width="8" height="11" />
      </g>
    );
  }

  // A person, 170 cm: head, torso, arms, legs. Proportioned off the total
  // height rather than drawn to taste, so it reads as a believable adult.
  // The legs are set 5 cm apart, because a narrower gap closes up into a
  // single column once the scene is scaled down to a phone.
  return (
    <g transform={`translate(${x} ${y})`} fill={fill}>
      <circle cx="22.5" cy="11" r="11" />
      <rect x="12" y="24" width="21" height="46" rx="7" />
      <rect x="2" y="27" width="9" height="40" rx="4.5" />
      <rect x="34" y="27" width="9" height="40" rx="4.5" />
      <rect x="12" y="68" width="8" height="102" rx="4" />
      <rect x="25" y="68" width="8" height="102" rx="4" />
    </g>
  );
}
