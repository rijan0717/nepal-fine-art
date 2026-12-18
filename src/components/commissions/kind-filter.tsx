import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { CommissionKind } from "@/lib/commissions/kinds";

/**
 * The row of chips above the custom-work portfolio.
 *
 * A ROW, NOT THE CATALOGUE'S PANEL. The gallery filters on four
 * dimensions at once and needs a column of groups for it; this filters on
 * one, over a dozen or so pieces, and a sidebar for six options would be
 * furniture around a wardrobe. A row also puts the words "wall painting"
 * and "portrait" in front of somebody who has not thought to ask whether
 * the artist does those — which is most of the value here, ahead of the
 * filtering itself.
 *
 * PLAIN LINKS, SERVER-RENDERED. Each chip is a URL a crawler can follow
 * and a visitor can share, the choice survives a refresh, and none of
 * this reaches the bundle. The count is shown because "Sketch (1)" sets
 * an expectation that "Sketch" does not.
 *
 * Only kinds the portfolio actually holds are passed in — see
 * `listCommissionKinds`.
 */
export async function KindFilter({
  kinds,
  active,
  total,
}: {
  kinds: { kind: CommissionKind; count: number }[];
  active: CommissionKind | null;
  total: number;
}) {
  const t = await getTranslations("commissions");

  // One kind is not a choice, it is a label. Showing the row anyway would
  // offer a filter that cannot change anything.
  if (kinds.length < 2) return null;

  const chips = [
    { key: "__all", label: t("kindAll"), count: total, href: undefined },
    ...kinds.map(({ kind, count }) => ({
      key: kind,
      label: t(`kinds.${kind}`),
      count,
      href: kind as string | undefined,
    })),
  ];

  return (
    <nav aria-label={t("kindFilterLabel")} className="mb-10">
      <ul className="flex flex-wrap gap-2">
        {chips.map((chip) => {
          const isActive = (active ?? "__all") === chip.key;

          return (
            <li key={chip.key}>
              <Link
                href={{
                  pathname: "/commissions",
                  query: chip.href ? { kind: chip.href } : {},
                }}
                aria-current={isActive ? "true" : undefined}
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  isActive
                    ? "border-ink bg-ink text-paper"
                    : "border-line text-ink-muted hover:border-ink hover:text-ink"
                }`}
              >
                {chip.label}
                {/* Decorative: the count is read from the list that
                    follows, and "Portrait 3" announced as a sentence is
                    noise beside the three pieces themselves. */}
                <span
                  aria-hidden="true"
                  className={isActive ? "text-paper/70" : "text-ink-faint"}
                >
                  {chip.count}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
