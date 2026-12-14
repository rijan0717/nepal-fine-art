import Link from "next/link";

/**
 * Confirmed revenue, by day.
 *
 * Inline SVG rather than a charting library. Empty days remain visible as
 * quiet baseline ticks so stretches between studio sales read honestly.
 */
export function SalesChart({
  data,
  days,
  endDate,
  currentHref,
}: {
  data: { date: string; totalNpr: number }[];
  days: number;
  /** Last day of the window, YYYY-MM-DD. See `fillDays`. */
  endDate: string;
  currentHref: (days: number) => string;
}) {
  const filled = fillDays(data, days, endDate);
  const max = Math.max(...filled.map((d) => d.totalNpr), 1);
  const total = filled.reduce((sum, d) => sum + d.totalNpr, 0);
  const activeDays = filled.filter((d) => d.totalNpr > 0);
  const peak = filled.reduce(
    (best, day) => (day.totalNpr > best.totalNpr ? day : best),
    filled[0] ?? { date: "", totalNpr: 0 },
  );

  const width = 100;
  const height = 34;
  const gap = filled.length > 45 ? 0.18 : 0.45;
  const barWidth = width / filled.length;

  return (
    <div className="border border-line bg-white p-6 flex flex-col justify-between">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
          <div>
            <h3 className="text-xs uppercase tracking-[0.12em] text-ink-muted">
              Confirmed payments · {days} days
            </h3>
            <p className="mt-1 font-display text-2xl text-ink tabular-nums">
              NPR {total.toLocaleString("en-IN")}
            </p>
          </div>

          <nav aria-label="Chart period" className="flex items-center gap-1 text-xs">
            {[7, 30, 90].map((option) => {
              const active = option === days;
              return (
                <Link
                  key={option}
                  href={currentHref(option)}
                  aria-current={active ? "page" : undefined}
                  className={`px-2.5 py-1 transition-colors ${
                    active
                      ? "border-b-2 border-[#1E2557] font-semibold text-[#1E2557]"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {option}d
                </Link>
              );
            })}
          </nav>
        </div>

        {total === 0 ? (
          <div className="border-y border-line py-10 text-center">
            <p className="text-sm text-ink-muted">
              No payments confirmed in the last {days} days.
            </p>
            <p className="mt-1 text-xs text-ink-faint">
              Try a 90-day view, or review orders awaiting payment under Orders.
            </p>
          </div>
        ) : (
          <>
            <div className="pt-1">
              <div className="mb-1.5 flex justify-between text-[11px] text-ink-faint tabular-nums">
                <span>Best day · NPR {max.toLocaleString("en-IN")}</span>
                <span>Daily breakdown</span>
              </div>

              <svg
                viewBox={`0 0 ${width} ${height}`}
                preserveAspectRatio="none"
                className="w-full h-36"
                role="img"
                aria-label={`Confirmed revenue per day over the last ${days} days. Highest day: NPR ${max.toLocaleString("en-IN")}.`}
              >
                {[0.33, 0.66, 1].map((ratio) => {
                  const y = height - ratio * (height - 2);
                  return (
                    <line
                      key={ratio}
                      x1={0}
                      x2={width}
                      y1={y}
                      y2={y}
                      stroke="#ece7df"
                      strokeWidth="0.25"
                    />
                  );
                })}

                {filled.map((day, i) => {
                  const isZero = day.totalNpr <= 0;
                  const isPeak = !isZero && day.date === peak.date;
                  const barHeight = isZero
                    ? 0.55
                    : Math.max((day.totalNpr / max) * (height - 2), 1.4);
                  const x = i * barWidth + gap / 2;
                  const w = Math.max(barWidth - gap, 0.25);

                  return (
                    <rect
                      key={day.date}
                      x={x}
                      y={height - barHeight}
                      width={w}
                      height={barHeight}
                      fill={
                        isZero ? "#ddd6cb" : isPeak ? "#E2A23B" : "#1E2557"
                      }
                    >
                      {/* One interpolated string, not three children.
                          `<title>` takes a single text child; given several
                          React rendered it empty on the server and filled
                          it on the client, which failed hydration and threw
                          away the server's markup for the whole chart. */}
                      <title>{`${day.date}: NPR ${day.totalNpr.toLocaleString("en-IN")}`}</title>
                    </rect>
                  );
                })}
              </svg>
            </div>

            <table className="sr-only">
              <caption>Confirmed revenue per day</caption>
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Revenue in NPR</th>
                </tr>
              </thead>
              <tbody>
                {activeDays.map((day) => (
                  <tr key={day.date}>
                    <th scope="row">{day.date}</th>
                    <td>{day.totalNpr}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-2 flex justify-between text-[11px] text-ink-faint tabular-nums">
              <span>{filled[0]?.date}</span>
              <span>{filled[filled.length - 1]?.date}</span>
            </div>
          </>
        )}
      </div>

      <div className="mt-5 pt-3 border-t border-line flex flex-wrap items-center justify-between gap-4 text-xs text-ink-muted">
        <span className="tabular-nums">
          {activeDays.length} active {activeDays.length === 1 ? "day" : "days"}{" "}
          of {days}
        </span>
        {peak.totalNpr > 0 && (
          <span className="tabular-nums">
            Peak on <strong className="font-medium text-ink">{peak.date}</strong>{" "}
            (NPR {peak.totalNpr.toLocaleString("en-IN")})
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * One entry per day in the window, zero where nothing was confirmed.
 *
 * `endDate` is a parameter rather than today's date read from the clock.
 * Reading the clock here made the axis labels depend on WHEN each half of
 * the render ran, and this page is partially prerendered, so the HTML and
 * the payload the browser hydrates from are produced at different moments.
 * Crossing midnight between them shifted every label by a day and React
 * threw out the server's markup. The date now arrives decided.
 */
export function fillDays(
  data: { date: string; totalNpr: number }[],
  days: number,
  endDate: string,
): { date: string; totalNpr: number }[] {
  const byDate = new Map(data.map((row) => [row.date, row.totalNpr]));
  const out: { date: string; totalNpr: number }[] = [];
  const msPerDay = 24 * 60 * 60 * 1000;
  const end = Date.parse(`${endDate}T00:00:00Z`);

  for (let i = days - 1; i >= 0; i -= 1) {
    const date = new Date(end - i * msPerDay).toISOString().slice(0, 10);
    out.push({ date, totalNpr: byDate.get(date) ?? 0 });
  }

  return out;
}
