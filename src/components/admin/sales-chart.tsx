import Link from "next/link";

/**
 * Confirmed revenue, by day.
 *
 * Inline SVG rather than a charting library. One series of at most ninety
 * numbers does not justify a dependency that would land in the bundle, and
 * a server-rendered chart needs no hydration at all — this whole component
 * ships zero JavaScript.
 *
 * It plots CONFIRMED payments: money that arrived. A chart of orders
 * placed would be a larger, more flattering line and nobody could spend it.
 *
 * Empty days are filled in. A gallery can go a week without a sale, and a
 * chart that simply omits those days silently compresses time — a flat
 * stretch is information, and it is the information most worth seeing.
 */
export function SalesChart({
  data,
  days,
  currentHref,
}: {
  data: { date: string; totalNpr: number }[];
  days: number;
  /** Builds the window links, keeping whatever else is in the URL. */
  currentHref: (days: number) => string;
}) {
  const filled = fillDays(data, days);
  const max = Math.max(...filled.map((d) => d.totalNpr), 1);
  const total = filled.reduce((sum, d) => sum + d.totalNpr, 0);

  // A viewBox with no fixed width: the SVG stretches to its container and
  // the bars stretch with it, which is all the responsiveness a bar chart
  // of one series needs.
  const width = 100;
  const height = 28;
  const gap = filled.length > 45 ? 0.15 : 0.4;
  const barWidth = width / filled.length;

  return (
    <div className="border border-line bg-paper p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-3 mb-4">
        <h3 className="text-xs uppercase tracking-wider text-ink-faint">
          Confirmed revenue
        </h3>
        <nav aria-label="Chart period" className="flex gap-3 text-xs">
          {[7, 30, 90].map((option) => (
            <Link
              key={option}
              href={currentHref(option)}
              aria-current={option === days ? "page" : undefined}
              className={
                option === days
                  ? "text-ink border-b border-ink"
                  : "text-ink-muted hover:text-ink transition-colors"
              }
            >
              {option}d
            </Link>
          ))}
        </nav>
      </div>

      {total === 0 ? (
        <p className="py-8 text-center text-sm text-ink-muted">
          No payments confirmed in the last {days} days.
        </p>
      ) : (
        <>
          <svg
            viewBox={`0 0 ${width} ${height}`}
            preserveAspectRatio="none"
            className="w-full h-24 text-ink"
            role="img"
            aria-label={`Confirmed revenue per day over the last ${days} days. Highest day: NPR ${max.toLocaleString("en-IN")}.`}
          >
            {filled.map((day, i) => {
              const barHeight = (day.totalNpr / max) * height;
              return (
                <rect
                  key={day.date}
                  x={i * barWidth + gap / 2}
                  y={height - barHeight}
                  width={Math.max(barWidth - gap, 0.2)}
                  height={barHeight}
                  fill="currentColor"
                  // Native tooltip: no JavaScript, and it works on a
                  // keyboard-free desktop hover, which is who reads this.
                >
                  <title>
                    {day.date}: NPR {day.totalNpr.toLocaleString("en-IN")}
                  </title>
                </rect>
              );
            })}
          </svg>

          {/* The data as text, for anybody the chart does not serve. */}
          <table className="sr-only">
            <caption>Confirmed revenue per day</caption>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Revenue in NPR</th>
              </tr>
            </thead>
            <tbody>
              {filled
                .filter((day) => day.totalNpr > 0)
                .map((day) => (
                  <tr key={day.date}>
                    <th scope="row">{day.date}</th>
                    <td>{day.totalNpr}</td>
                  </tr>
                ))}
            </tbody>
          </table>

          <div className="mt-3 flex justify-between text-xs text-ink-faint tabular-nums">
            <span>{filled[0]?.date}</span>
            <span>{filled[filled.length - 1]?.date}</span>
          </div>
        </>
      )}
    </div>
  );
}

/** One entry per day in the window, zero where nothing was confirmed. */
function fillDays(
  data: { date: string; totalNpr: number }[],
  days: number,
): { date: string; totalNpr: number }[] {
  const byDate = new Map(data.map((row) => [row.date, row.totalNpr]));
  const out: { date: string; totalNpr: number }[] = [];
  const msPerDay = 24 * 60 * 60 * 1000;

  for (let i = days - 1; i >= 0; i -= 1) {
    const date = new Date(Date.now() - i * msPerDay).toISOString().slice(0, 10);
    out.push({ date, totalNpr: byDate.get(date) ?? 0 });
  }

  return out;
}
