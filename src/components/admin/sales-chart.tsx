import Link from "next/link";

/**
 * Confirmed revenue, by day.
 *
 * Inline SVG rather than a charting library. One series of at most ninety
 * numbers does not justify a dependency that would land in the bundle, and
 * a server-rendered chart needs no hydration at all — this whole component
 * ships zero JavaScript.
 *
 * It plots CONFIRMED payments: money that arrived. Empty days are filled in
 * so flat stretches remain visible rather than compressing time.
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
    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">
              Confirmed revenue trend
            </h3>
            <p className="mt-1 text-xl font-semibold text-[#1E2557] tabular-nums">
              NPR {total.toLocaleString("en-IN")}
            </p>
          </div>

          <nav
            aria-label="Chart period"
            className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 text-xs"
          >
            {[7, 30, 90].map((option) => {
              const active = option === days;
              return (
                <Link
                  key={option}
                  href={currentHref(option)}
                  aria-current={active ? "page" : undefined}
                  className={`rounded px-2.5 py-1 font-medium transition-colors ${
                    active
                      ? "bg-[#1E2557] text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {option}d
                </Link>
              );
            })}
          </nav>
        </div>

        {total === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-slate-200 bg-slate-50/60 py-10 px-4 text-center">
            <p className="text-sm font-medium text-slate-700">
              No confirmed payments in the last {days} days
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Switch to a wider window or verify pending bank receipts in Orders.
            </p>
          </div>
        ) : (
          <>
            <div className="relative pt-2">
              <div className="mb-1 flex justify-between text-[11px] text-slate-400 tabular-nums">
                <span>Peak: NPR {max.toLocaleString("en-IN")}</span>
                <span>{days}-day timeline</span>
              </div>

              <svg
                viewBox={`0 0 ${width} ${height}`}
                preserveAspectRatio="none"
                className="w-full h-36"
                role="img"
                aria-label={`Confirmed revenue per day over the last ${days} days. Highest day: NPR ${max.toLocaleString("en-IN")}.`}
              >
                {[0.25, 0.5, 0.75, 1].map((ratio) => {
                  const y = height - ratio * (height - 2);
                  return (
                    <line
                      key={ratio}
                      x1={0}
                      x2={width}
                      y1={y}
                      y2={y}
                      stroke="#e2e8f0"
                      strokeWidth="0.25"
                      strokeDasharray="1 1"
                    />
                  );
                })}

                {filled.map((day, i) => {
                  const isZero = day.totalNpr <= 0;
                  const isPeak = !isZero && day.date === peak.date;
                  const barHeight = isZero
                    ? 0.7
                    : Math.max((day.totalNpr / max) * (height - 2), 1.5);
                  const x = i * barWidth + gap / 2;
                  const w = Math.max(barWidth - gap, 0.25);

                  return (
                    <rect
                      key={day.date}
                      x={x}
                      y={height - barHeight}
                      width={w}
                      height={barHeight}
                      rx={0.2}
                      fill={
                        isZero ? "#cbd5e1" : isPeak ? "#E2A23B" : "#1E2557"
                      }
                    >
                      <title>
                        {day.date}: NPR {day.totalNpr.toLocaleString("en-IN")}
                      </title>
                    </rect>
                  );
                })}
              </svg>
            </div>

            {/* Screen-reader table for full accessibility */}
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

            <div className="mt-2 flex justify-between text-[11px] text-slate-400 tabular-nums">
              <span>{filled[0]?.date}</span>
              <span>{filled[filled.length - 1]?.date}</span>
            </div>
          </>
        )}
      </div>

      <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-3 gap-3 text-xs">
        <div>
          <span className="block text-slate-400">Active days</span>
          <span className="font-semibold text-slate-800 tabular-nums">
            {activeDays.length} / {days}
          </span>
        </div>
        <div>
          <span className="block text-slate-400">Peak day</span>
          <span className="font-semibold text-slate-800 tabular-nums">
            {peak.totalNpr > 0 ? peak.date.slice(5) : "—"}
          </span>
        </div>
        <div className="text-right">
          <span className="block text-slate-400">Peak amount</span>
          <span className="font-semibold text-[#1E2557] tabular-nums">
            {peak.totalNpr > 0
              ? `NPR ${peak.totalNpr.toLocaleString("en-IN")}`
              : "—"}
          </span>
        </div>
      </div>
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
