"use client";
import { useMemo, useState } from "react";
import { useOwner } from "./context";
import { Heading, SectionTitle, Empty } from "../farmer/shared";
import { money } from "@/lib/farmer/types";
import { dayOffset, earned, performance } from "@/lib/owner/model";
import { formatDateForLocale, formatMsg } from "@/i18n";
export function Analytics({ compact = false }: { compact?: boolean }) {
  const { w, demo, locale, t } = useOwner();
  const an = t.owner.analytics;
  const [period, P] = useState("30"),
    [id, I] = useState(""),
    [start, S] = useState(dayOffset(w.today, -29)),
    [end, E] = useState(w.today),
    [point, F] = useState<number | null>(null);
  const from =
      period === "custom" ? start : dayOffset(w.today, 1 - Number(period)),
    until = period === "custom" ? end : w.today;
  const valid =
    from &&
    until &&
    from <= until &&
    until <= w.today &&
    (Date.parse(until) - Date.parse(from)) / 86400000 <= 365;
  const a = useMemo(
    () => (valid ? performance(w, from, until, id) : null),
    [valid, w, from, until, id],
  );
  const days = [] as { day: string; value: number }[];
  if (a)
    for (let d = from; d <= until; d = dayOffset(d, 1))
      days.push({
        day: d,
        value: a.transactions
          .filter((b) => b.completed_on === d)
          .reduce((n, b) => n + earned(b), 0),
      });
  const max = Math.max(1, ...days.map((d) => d.value)),
    coords = days.map((d, i) => [
      10 + (580 * i) / Math.max(1, days.length - 1),
      115 - (100 * d.value) / max,
    ]);
  const line = coords.map((p) => p.join(",")).join(" ");
  const chosen = point != null && days[point] ? days[point] : null;
  return (
    <>
      {!compact && (
        <Heading eyebrow={an.eyebrow} title={an.title} description={an.desc} />
      )}
      <section className="chartPanel">
        <div className="chartHead">
          <div>
            <div className="kicker">
              <span /> {an.completedValueKicker}
            </div>
            <h2>{money(a?.total || 0)}</h2>
          </div>
          <div className="chartTools">
            <select
              aria-label={an.equipmentAria}
              value={id}
              onChange={(e) => I(e.target.value)}
            >
              <option value="">{an.allEquipment}</option>
              {w.items.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </select>
            <select
              aria-label={an.periodAria}
              value={period}
              onChange={(e) => {
                P(e.target.value);
                F(null);
              }}
            >
              {[7, 30, 90].map((n) => (
                <option value={n} key={n}>
                  {formatMsg(an.lastNDays, { n })}
                </option>
              ))}
              <option value="custom">{an.customRange}</option>
            </select>
          </div>
        </div>
        {period === "custom" && (
          <div className="farmFields">
            <label>
              {an.periodStart}
              <input
                type="date"
                value={start}
                max={end}
                onChange={(e) => S(e.target.value)}
              />
            </label>
            <label>
              {an.periodEnd}
              <input
                type="date"
                value={end}
                max={w.today}
                onChange={(e) => E(e.target.value)}
              />
            </label>
          </div>
        )}
        {!a ? (
          <p>{demo ? an.invalidRangeDemo : an.invalidRangeToday}</p>
        ) : (
          <>
            <svg
              className="trend"
              viewBox="0 0 600 130"
              role="img"
              aria-label={
                an.completedValueKicker +
                " " +
                from +
                " – " +
                until +
                ", " +
                money(a.total)
              }
              onMouseLeave={() => F(null)}
            >
              {[15, 65, 115].map((y) => (
                <line
                  key={y}
                  x1="10"
                  y1={y}
                  x2="590"
                  y2={y}
                  stroke="#d8ddcf"
                  strokeDasharray="3 5"
                />
              ))}
              <polygon points={"10,115 " + line + " 590,115"} fill="#e2eada" />
              <polyline
                points={line}
                fill="none"
                stroke="#4b694d"
                strokeWidth="2.5"
              />
              {coords.map(([x], i) => (
                <rect
                  key={i}
                  x={x - 290 / days.length}
                  width={580 / days.length}
                  y="3"
                  height="120"
                  fill="transparent"
                  onMouseEnter={() => F(i)}
                >
                  <title>
                    {formatDateForLocale(days[i].day, locale)} ·{" "}
                    {money(days[i].value)}
                  </title>
                </rect>
              ))}
              {chosen && point != null && (
                <circle
                  cx={coords[point][0]}
                  cy={coords[point][1]}
                  r="4"
                  fill="#324f37"
                />
              )}
            </svg>
            <div className="chartAxis">
              <span>{formatDateForLocale(from, locale)}</span>
              <strong>
                {chosen
                  ? formatDateForLocale(chosen.day, locale) +
                    " · " +
                    money(chosen.value)
                  : formatMsg(an.completedCount, { n: a.transactions.length })}
              </strong>
              <span>{formatDateForLocale(until, locale)}</span>
            </div>
            <details className="chartData">
              <summary>{an.dailyValues}</summary>
              {days.map((d) => (
                <div key={d.day}>
                  {formatDateForLocale(d.day, locale)} <b>{money(d.value)}</b>
                </div>
              ))}
            </details>
          </>
        )}
      </section>
      {!compact && a && (
        <>
          <div className="summaryStrip">
            <div>
              <small>{an.allTimeValue}</small>
              <b>
                {money(
                  w.bookings
                    .filter(
                      (b) => b.status === "Completed" && (!id || b.item === id),
                    )
                    .reduce((n, b) => n + earned(b), 0),
                )}
              </b>
            </div>
            <div>
              <small>{an.avgInPeriod}</small>
              <b>
                {money(
                  a.transactions.length
                    ? Math.round(a.total / a.transactions.length)
                    : 0,
                )}
              </b>
            </div>
            <div>
              <small>{an.acceptedValue}</small>
              <b>
                {money(
                  w.bookings
                    .filter(
                      (b) => b.status === "Accepted" && (!id || b.item === id),
                    )
                    .reduce((n, b) => n + earned(b), 0),
                )}
              </b>
            </div>
          </div>
          <div className="ownerColumns">
            {[an.byMachineTitle, an.utilizationTitle].map((title, j) => (
              <section className="farmPanel" key={title}>
                <SectionTitle title={title} />
                {a.rows.map((r) => (
                  <div className="barRow" key={r.e.id}>
                    <span>{r.e.name}</span>
                    <strong>
                      {j
                        ? r.util == null
                          ? an.noEligibleDays
                          : r.util.toFixed(1) + "%"
                        : money(r.value)}
                    </strong>
                    <i
                      style={{
                        width:
                          (j
                            ? (r.util ?? 0)
                            : (100 * r.value) /
                              Math.max(1, ...a.rows.map((x) => x.value))) +
                          "%",
                      }}
                    />
                  </div>
                ))}
              </section>
            ))}
          </div>
          <SectionTitle
            title={an.performanceTitle}
            href="/owner/calendar"
            label={an.viewCalendar}
          />
          <div className="ownerTable">
            <table>
              <thead>
                <tr>
                  {an.tableCols.map((col) => (
                    <th key={col}>{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {a.rows.map((r) => (
                  <tr key={r.e.id}>
                    <th>{r.e.name}</th>
                    <td>{r.rented}</td>
                    <td>{r.available}</td>
                    <td>{r.blocked}</td>
                    <td>{r.count}</td>
                    <td>{money(r.value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {a.rows.length > 0 && (
            <p className="sectionNote">
              {formatMsg(an.summaryNote, {
                most: [...a.rows].sort((x, y) => y.count - x.count)[0].e.name,
                lowest:
                  [...a.rows]
                    .filter((r) => r.util != null)
                    .sort((x, y) => x.util! - y.util!)[0]?.e.name ||
                  an.noEligibleDays,
              })}
            </p>
          )}
          <SectionTitle title={an.completedRecordsTitle} />
          {a.transactions.length ? (
            a.transactions.map((b) => (
              <div className="activityRow" key={b.id}>
                <span>
                  {w.items.find((e) => e.id === b.item)?.name} ·{" "}
                  {formatDateForLocale(b.completed_on!, locale)}
                </span>
                <strong>{money(earned(b))}</strong>
              </div>
            ))
          ) : (
            <Empty
              title={an.emptyRecordsTitle}
              text={an.emptyRecordsText}
            />
          )}
        </>
      )}
    </>
  );
}
