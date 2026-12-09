"use client";
import { useState } from "react";
import Link from "next/link";
import { useOwner } from "./context";
import {
  Empty,
  Heading,
  Photo,
  SectionTitle,
  StatusPill,
} from "../farmer/shared";
import { PriceLines } from "../farmer/rental";
import { money, reference } from "@/lib/farmer/types";
import { dayOffset, earned, type Rental } from "@/lib/owner/model";
import {
  formatDateForLocale,
  formatMonthForLocale,
  formatMsg,
  intlLocale,
  translateStatus,
} from "@/i18n";
export function RentalRow({ b }: { b: Rental }) {
  const { w, locale } = useOwner();
  const e = w.items.find((e) => e.id === b.item)!;
  return (
    <Link className="bookingLine" href={"/owner/history/" + b.id}>
      <Photo asset={e.images[0]} category={e.category} />
      <div>
        <strong>{e.name}</strong>
        <small>
          {b.customer} · {formatDateForLocale(b.starts, locale)} –{" "}
          {formatDateForLocale(b.ends, locale)}
        </small>
      </div>
      <StatusPill status={b.status} />
    </Link>
  );
}
export function Rentals({ mode }: { mode: "requests" | "active" | "history" }) {
  const { w, t } = useOwner();
  const op = t.owner.operations;
  const [q, Q] = useState(""),
    [status, S] = useState(mode === "requests" ? "Pending" : ""),
    [item, I] = useState(""),
    [start, A] = useState(""),
    [end, Z] = useState(""),
    [sort, O] = useState("created");
  const statuses =
    mode === "active"
      ? ["Accepted", "Active"]
      : mode === "requests"
        ? ["Pending", "Accepted", "Declined", "Cancelled"]
        : [
            "Pending",
            "Accepted",
            "Active",
            "Completed",
            "Declined",
            "Cancelled",
          ];
  const rows = w.bookings
    .filter(
      (b) =>
        statuses.includes(b.status) &&
        (!status || b.status === status) &&
        (!item || b.item === item) &&
        (!start || b.ends >= start) &&
        (!end || b.starts <= end) &&
        [
          reference(b.id),
          b.customer,
          w.items.find((e) => e.id === b.item)?.name,
        ]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "created"
        ? b.created.localeCompare(a.created)
        : a.starts.localeCompare(b.starts),
    );
  function csv() {
    const escape = (v: string) =>
      '"' + (/^[=+@\-\t\r]/.test(v) ? "'" : "") + v.replaceAll('"', '""') + '"';
    const lines = [
      [
        "Reference",
        "Farmer",
        "Equipment",
        "Start",
        "End",
        "Status",
        "Rental value INR",
        "Completed on",
        "Notes",
      ],
      ...rows.map((b) => [
        reference(b.id),
        b.customer,
        w.items.find((e) => e.id === b.item)!.name,
        b.starts,
        b.ends,
        b.status,
        (earned(b) / 100).toFixed(2),
        b.completed_on || "",
        b.notes,
      ]),
    ];
    const u = URL.createObjectURL(
      new Blob(
        ["\ufeff" + lines.map((row) => row.map(escape).join(",")).join("\r\n")],
        { type: "text/csv;charset=utf-8" },
      ),
    );
    const a = document.createElement("a");
    a.href = u;
    a.download = "farmequip-owner-rentals.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(u), 1000);
  }
  return (
    <>
      <Heading
        eyebrow={op.eyebrow}
        title={op.titles[mode]}
        description={mode === "active" ? op.activeDesc : op.otherDesc}
      >
        {mode === "history" && (
          <button className="farmBtn" onClick={csv}>
            {op.exportCsv}
          </button>
        )}
      </Heading>
      <div className="ownerFilters">
        <label>
          {op.searchRentals}
          <input
            value={q}
            onChange={(e) => Q(e.target.value)}
            placeholder={op.searchPlaceholder}
          />
        </label>
        <label>
          {op.equipmentLabel}
          <select value={item} onChange={(e) => I(e.target.value)}>
            <option value="">{op.allEquipment}</option>
            {w.items.map((e) => (
              <option value={e.id} key={e.id}>
                {e.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          {op.statusLabel}
          <select value={status} onChange={(e) => S(e.target.value)}>
            <option value="">{op.allStatuses}</option>
            {statuses.map((s) => (
              <option key={s} value={s}>
                {translateStatus(t, s)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {op.orderLabel}
          <select value={sort} onChange={(e) => O(e.target.value)}>
            <option value="created">{op.recentlyRequested}</option>
            <option value="start">{op.rentalStart}</option>
          </select>
        </label>
        {mode === "history" && (
          <>
            <label>
              {op.fromLabel}
              <input
                type="date"
                value={start}
                onChange={(e) => A(e.target.value)}
              />
            </label>
            <label>
              {op.untilLabel}
              <input
                type="date"
                value={end}
                min={start}
                onChange={(e) => Z(e.target.value)}
              />
            </label>
          </>
        )}
      </div>
      <div className="recordList">
        {rows.map((b) => (
          <article key={b.id}>
            <RentalRow b={b} />
            <div className="recordMeta">
              <small>{reference(b.id)}</small>
              <span>
                {b.delivery ? op.deliveryValue : op.pickupValue} ·{" "}
                {money(earned(b))}
              </span>
            </div>
          </article>
        ))}
      </div>
      {!rows.length && <Empty title={op.emptyTitle} text={op.emptyText} />}
    </>
  );
}
export function RentalDetail({ b }: { b: Rental }) {
  const { w, demo, locale, t, change, busy } = useOwner();
  const op = t.owner.operations;
  const [next, N] = useState(""),
    [reason, R] = useState(""),
    [sim, M] = useState(false),
    [error, E] = useState("");
  const item = w.items.find((e) => e.id === b.item)!;
  const outOfWindow =
    (next === "Active" && (w.today < b.starts || w.today > b.ends)) ||
    (next === "Completed" && w.today < b.ends);
  const needsSimulation = demo && outOfWindow;
  const blockedByDate = !demo && outOfWindow;
  async function submit() {
    const r = await change(
      "transition",
      { id: b.id, status: next, reason, simulate: sim && needsSimulation },
      translateStatus(t, next),
    );
    if (r.error) {
      E(r.error);
      return;
    }
    N("");
    E("");
    M(false);
  }
  return (
    <>
      <Link href="/owner/history" className="backLink">
        {op.backToHistory}
      </Link>
      <Heading
        title={item.name}
        eyebrow={op.recordEyebrow}
        description={reference(b.id)}
      >
        <StatusPill status={b.status} />
      </Heading>
      <div className="ownerColumns">
        <section className="farmPanel">
          <Photo
            className="operPhoto"
            asset={item.images[0]}
            category={item.category}
          />
          <SectionTitle title={op.rentalDetailsTitle} />
          <dl className="specList">
            {Object.entries({
              [op.farmerLabel]: b.customer,
              ...(b.contact
                ? {
                    [op.farmerPhoneLabel]:
                      b.contact.phone || t.common.notProvided,
                    [op.farmerEmailLabel]:
                      b.contact.email || t.common.notProvided,
                    [op.farmerLocationLabel]:
                      b.contact.locality || t.common.notProvided,
                  }
                : b.status === "Pending"
                  ? { [op.farmerContactLabel]: op.sharedAfterAcceptance }
                  : {}),
              [op.requestedLabel]:
                new Date(b.created).toLocaleString(intlLocale(locale), {
                  timeZone: "Asia/Kolkata",
                }) + " IST",
              [op.rentalDatesLabel]:
                formatDateForLocale(b.starts, locale) +
                " – " +
                formatDateForLocale(b.ends, locale),
              [op.collectionLabel]: b.delivery
                ? op.deliveryValue
                : op.pickupValue,
              [op.operatorLabel]: b.operator
                ? op.operatorRequested
                : op.selfOperated,
              [op.notesLabel]: b.notes || t.common.none,
              [op.decisionNoteLabel]: b.decision_note || t.common.none,
              ...(b.completed_on
                ? {
                    [op.completedOnLabel]: formatDateForLocale(
                      b.completed_on,
                      locale,
                    ),
                  }
                : {}),
            }).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="farmPanel">
          <h2>{op.estimateHeading}</h2>
          <PriceLines price={b.price} />
          <p>{op.snapshotNote}</p>
          <div className="farmActions">
            {(b.status === "Pending"
              ? ["Accepted", "Declined"]
              : b.status === "Accepted"
                ? ["Active"]
                : b.status === "Active"
                  ? ["Completed"]
                  : []
            ).map((s) => (
              <button
                className={s === "Declined" ? "farmBtn" : "btn forest"}
                key={s}
                onClick={() => {
                  N(s);
                  E("");
                  M(false);
                }}
              >
                {op.actions[s as keyof typeof op.actions]}
              </button>
            ))}
          </div>
          {next && (
            <div className="decisionBox">
              <h3>
                {formatMsg(op.confirmTitle, {
                  status: translateStatus(t, next).toLowerCase(),
                })}
              </h3>
              {next === "Declined" && (
                <label>
                  {op.declineReasonLabel}
                  <textarea
                    maxLength={500}
                    value={reason}
                    onChange={(e) => R(e.target.value)}
                  />
                </label>
              )}
              {needsSimulation && (
                <label className="farmCheck">
                  <input
                    type="checkbox"
                    checked={sim}
                    onChange={(e) => M(e.target.checked)}
                  />
                  {op.simulateCheck}
                </label>
              )}
              {blockedByDate && (
                <p role="alert">
                  {next === "Active"
                    ? op.handoverWindowError
                    : op.returnWindowError}
                </p>
              )}
              <p>{op.bothPortalsNote}</p>
              <div className="farmActions">
                <button
                  className="btn forest"
                  disabled={busy || (!!needsSimulation && !sim) || blockedByDate}
                  onClick={submit}
                >
                  {formatMsg(op.confirmAction, {
                    status: translateStatus(t, next).toLowerCase(),
                  })}
                </button>
                <button className="farmBtn" onClick={() => N("")}>
                  {t.common.back}
                </button>
              </div>
              {error && <p role="alert">{error}</p>}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
export function Availability({ initial = "" }: { initial?: string }) {
  const { w, demo, locale, t, change, busy } = useOwner();
  const op = t.owner.operations;
  const [item, I] = useState(initial),
    [month, M] = useState(w.today.slice(0, 7)),
    [start, S] = useState(""),
    [end, E] = useState(""),
    [reason, R] = useState("Owner block"),
    [err, F] = useState("");
  const days = new Date(
    Date.UTC(+month.slice(0, 4), +month.slice(5), 0),
  ).getUTCDate();
  const shift = (n: number) => {
    const d = new Date(month + "-01T12:00Z");
    d.setUTCMonth(d.getUTCMonth() + n);
    M(d.toISOString().slice(0, 7));
  };
  async function apply(action: string) {
    const r = await change(
      action,
      { id: item, start, end, reason },
      action === "block" ? op.blockedToast : op.unblockedToast,
    );
    F(r.error || "");
  }
  const calLabel = (l: string) =>
    op.calStates[l as keyof typeof op.calStates] ?? l;
  return (
    <>
      <Heading
        eyebrow={op.calendarEyebrow}
        title={op.calendarTitle}
        description={
          (demo ? op.sharedDemoDate : op.todayPrefix) +
          formatDateForLocale(w.today, locale)
        }
      />
      <label>
        {op.equipmentLabel}
        <select value={item} onChange={(e) => I(e.target.value)}>
          <option value="">{op.allEquipment}</option>
          {w.items.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
        </select>
      </label>
      <div className="ownerCalendar">
        <div className="monthNav">
          <button aria-label={op.prevMonth} onClick={() => shift(-1)}>
            ←
          </button>
          <strong>{formatMonthForLocale(month, locale)}</strong>
          <button aria-label={op.nextMonth} onClick={() => shift(1)}>
            →
          </button>
        </div>
        <div className="weekGrid">
          {op.weekdays.map((d) => (
            <small key={d}>{d}</small>
          ))}
          {Array.from(
            { length: new Date(month + "-01T12:00Z").getUTCDay() },
            (_, i) => (
              <span key={"pad" + i} />
            ),
          )}
          {Array.from({ length: days }, (_, i) => {
            const d = dayOffset(month + "-01", i),
              states = w.calendar.filter(
                (c) => c.day === d && (!item || c.item === item),
              );
            const labels = [...new Set(states.map((c) => c.reason))];
            const offline = w.items.filter(
              (e) =>
                (!item || e.id === item) && e.listing_status !== "Published",
            );
            if (offline.length) labels.push("Offline");
            const shown = labels.length ? labels : ["Available"];
            return (
              <button
                key={d}
                disabled={d < w.today}
                title={d + " · " + shown.map(calLabel).join(", ")}
                aria-pressed={!!start && d >= start && d <= (end || start)}
                onClick={() => {
                  if (!start || end || d < start) {
                    S(d);
                    E("");
                  } else E(d);
                }}
              >
                <b>{i + 1}</b>
                {shown.map((l) => (
                  <small
                    className={
                      "calState " + l.toLowerCase().replaceAll(" ", "-")
                    }
                    key={l}
                  >
                    {calLabel(l)}
                  </small>
                ))}
              </button>
            );
          })}
        </div>
      </div>
      <section className="farmPanel">
        <h2>{op.manageDatesTitle}</h2>
        <p>{item ? op.protectedDatesNote : op.chooseMachineNote}</p>
        <div className="ownerFilters">
          <label>
            {op.fromLabel}
            <input
              type="date"
              min={w.today}
              value={start}
              onChange={(e) => S(e.target.value)}
            />
          </label>
          <label>
            {op.untilLabel}
            <input
              type="date"
              min={start || w.today}
              value={end}
              onChange={(e) => E(e.target.value)}
            />
          </label>
          <label>
            {op.reasonLabel}
            <select value={reason} onChange={(e) => R(e.target.value)}>
              <option value="Owner block">{calLabel("Owner block")}</option>
              <option value="Maintenance">{calLabel("Maintenance")}</option>
            </select>
          </label>
        </div>
        <div className="farmActions">
          {["block", "unblock"].map((a) => (
            <button
              key={a}
              className="farmBtn"
              disabled={!item || !start || !end || busy}
              onClick={() => apply(a)}
            >
              {a === "block" ? op.blockDates : op.unblockDates}
            </button>
          ))}
        </div>
        {err && <p role="alert">{err}</p>}
      </section>
    </>
  );
}
