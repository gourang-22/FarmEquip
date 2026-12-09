"use client";
import { useState } from "react";
import Link from "next/link";
import { useFarm } from "./shell";
import {
  Heading,
  Empty,
  Card,
  Photo,
  SelectItem,
  StatusPill,
  SectionTitle,
} from "./shared";
import { BookingLine } from "./home";
import { PriceLines } from "./rental";
import {
  money,
  quote,
  reference,
  type Booking,
  type Listing,
} from "@/lib/farmer/types";
import {
  formatDateForLocale,
  formatMsg,
  locales,
  translateCategory,
  translateCondition,
  translateEvent,
} from "@/i18n";
export function Saved() {
  const { data, t } = useFarm();
  const s = t.farmer.shortlist;
  const items = data.selected.filter((x) => x.kind === "saved");
  return (
    <>
      <Heading
        eyebrow={s.eyebrow}
        title={s.savedTitle}
        description={formatMsg(s.savedCount, { n: items.length })}
      />
      {items.length ? (
        <div className="machineGrid">
          {items.map((x) => (
            <Card key={x.item.id} item={x.item} />
          ))}
        </div>
      ) : (
        <Empty
          title={s.emptySavedTitle}
          text={s.emptySavedText}
          href="/farmer/equipment"
          label={t.farmer.exploreEquipmentCta}
        />
      )}
    </>
  );
}
export function Compare() {
  const { data, t, change, busy } = useFarm(),
    s = t.farmer.shortlist,
    d = t.farmer.detail,
    items = data.selected
      .filter((x) => x.kind === "compare")
      .map((x) => x.item);
  const [start, S] = useState(data.today),
    [end, E] = useState(data.today);
  const same = new Set(items.map((e) => e.category)).size === 1;
  const specs = Array.from(new Set(items.flatMap((e) => Object.keys(e.specs))));
  const prices = items.map((e) => e.rate),
    distances = items.flatMap((e) => (e.distance == null ? [] : [e.distance]));
  const fields: [string, (e: Listing) => React.ReactNode][] = [
    [
      s.categoryRow,
      (e) => translateCategory(t, e.category, e.category_label),
    ],
    [
      s.dailyRateRow,
      (e) => (
        <span
          className={
            prices.length > 1 &&
            Math.min(...prices) < Math.max(...prices) &&
            e.rate === Math.min(...prices)
              ? "best"
              : ""
          }
        >
          {money(e.rate)}
        </span>
      ),
    ],
    [
      s.estimateRow,
      (e) => {
        const p = quote(e, start, end, false, false);
        return p && start >= data.today
          ? money(p.total)
          : s.chooseValidDates;
      },
    ],
    [s.conditionRow, (e) => translateCondition(t, e.condition)],
    [
      s.distanceRow,
      (e) => (
        <span
          className={
            distances.length > 1 &&
            Math.min(...distances) < Math.max(...distances) &&
            e.distance === Math.min(...distances)
              ? "best"
              : ""
          }
        >
          {e.distance == null
            ? s.unknown
            : e.distance.toFixed(1) + " km"}
        </span>
      ),
    ],
    [
      s.ratingRow,
      (e) =>
        e.rating
          ? formatMsg(s.ratingSummary, {
              rating: e.rating,
              count: e.review_count,
            })
          : s.noReviews,
    ],
    [
      s.deliveryRow,
      (e) => (e.delivery == null ? d.pickupOnlyOption : money(e.delivery)),
    ],
    [
      s.operatorRow,
      (e) =>
        e.operator == null
          ? s.unavailable
          : money(e.operator) + " " + t.common.perDay,
    ],
    [
      s.availabilityRow,
      (e) =>
        !quote(e, start, end, false, false) || start < data.today
          ? s.chooseValidDates
          : data.comparison_calendar.some(
                (c) => c.item === e.id && c.day >= start && c.day <= end,
              )
            ? s.unavailable
            : s.available,
    ],
  ];
  return (
    <>
      <Heading
        eyebrow={s.eyebrow}
        title={s.compareTitle}
        description={s.compareDesc}
      >
        {items.length > 0 && (
          <button
            className="farmBtn"
            disabled={busy}
            onClick={() => change("clear_compare", {}, s.clearedToast)}
          >
            {s.clearCompare}
          </button>
        )}
      </Heading>
      {!items.length ? (
        <Empty
          title={s.emptyCompareTitle}
          text={s.emptyCompareText}
          href="/farmer/equipment"
          label={t.farmer.exploreEquipmentCta}
        />
      ) : (
        <>
          <div className="farmFields compareDates">
            <label>
              {s.compareFrom}
              <input
                type="date"
                min={data.today}
                value={start}
                onChange={(e) => S(e.target.value)}
              />
            </label>
            <label>
              {s.compareUntil}
              <input
                type="date"
                min={start}
                value={end}
                onChange={(e) => E(e.target.value)}
              />
            </label>
          </div>
          {!same && <p>{s.differentCatsNote}</p>}
          <div
            className="compareScroll"
            tabIndex={0}
            aria-label={s.tableAria}
          >
            <table>
              <thead>
                <tr>
                  <th>{s.equipmentCol}</th>
                  {items.map((e) => (
                    <th key={e.id}>
                      <Photo asset={e.images[0]} category={e.category} />
                      <Link href={"/farmer/equipment/" + e.id}>{e.name}</Link>
                      <small>{e.model}</small>
                      <SelectItem item={e} kind="compare" />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {fields.map(([k, fn]) => (
                  <tr key={k}>
                    <th>{k}</th>
                    {items.map((e) => (
                      <td key={e.id}>{fn(e)}</td>
                    ))}
                  </tr>
                ))}
                {specs.map((k) => (
                  <tr key={k}>
                    <th>{k}</th>
                    {items.map((e) => (
                      <td key={e.id}>{e.specs[k] ?? "—"}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
export function Bookings() {
  const { data, t } = useFarm(),
    bk = t.farmer.bookings,
    [filter, F] = useState<keyof typeof bk.tabs>("All");
  const matches = data.bookings.filter(
    (b) =>
      filter === "All" ||
      (filter === "Upcoming"
        ? b.status === "Accepted" && b.starts >= data.today
        : filter === "Cancelled / declined"
          ? ["Cancelled", "Declined"].includes(b.status)
          : b.status === filter),
  );
  return (
    <>
      <Heading eyebrow={bk.eyebrow} title={bk.title} description={bk.desc} />
      <div className="farmTabs">
        {(Object.keys(bk.tabs) as (keyof typeof bk.tabs)[]).map((s) => (
          <button
            key={s}
            aria-pressed={filter === s}
            className={filter === s ? "selected" : ""}
            onClick={() => F(s)}
          >
            {bk.tabs[s]}
          </button>
        ))}
      </div>
      {matches.map((b) => (
        <article className="bookingBox" key={b.id}>
          <BookingLine b={b} />
          <div>
            <small>{reference(b.id)}</small>
            <strong>{money(b.price.total)}</strong>
          </div>
        </article>
      ))}
      {!matches.length && (
        <Empty
          title={bk.emptyTitle}
          text={bk.emptyText}
          href="/farmer/equipment"
          label={t.farmer.exploreEquipmentCta}
        />
      )}
    </>
  );
}
export function BookingDetail({
  b,
  submitted,
}: {
  b: Booking;
  submitted: boolean;
}) {
  const { locale, t, change, busy } = useFarm(),
    bk = t.farmer.bookings,
    d = t.farmer.detail,
    [confirm, C] = useState(false);
  return (
    <>
      <Link href="/farmer/bookings" className="backLink">
        {bk.backToBookings}
      </Link>
      <Heading
        eyebrow={bk.recordEyebrow}
        title={
          submitted && b.status === "Pending" ? bk.submittedTitle : bk.detailTitle
        }
        description={reference(b.id)}
      >
        <StatusPill status={b.status} />
      </Heading>
      <div className="bookingDetail">
        <section>
          <Photo
            asset={b.equipment.images[0]}
            category={b.equipment.category}
          />
          <h2>{b.equipment.name}</h2>
          <p>{b.equipment.owner_name}</p>
          <p>
            {formatDateForLocale(b.starts, locale)} –{" "}
            {formatDateForLocale(b.ends, locale)}
          </p>
          {(b.delivery != null ||
            b.operator != null ||
            b.notes ||
            b.decision_note ||
            b.completed_on) && (
            <dl className="specList">
              {b.delivery != null && (
                <div>
                  <dt>{d.collectionLabel}</dt>
                  <dd>
                    {b.delivery
                      ? t.owner.operations.deliveryValue
                      : d.pickupOption}
                  </dd>
                </div>
              )}
              {b.operator != null && (
                <div>
                  <dt>{d.operatorLabel}</dt>
                  <dd>
                    {b.operator
                      ? t.owner.operations.operatorRequested
                      : d.selfOperatedOption}
                  </dd>
                </div>
              )}
              {b.notes && (
                <div>
                  <dt>{bk.rentalNotesLabel}</dt>
                  <dd>{b.notes}</dd>
                </div>
              )}
              {b.decision_note && (
                <div>
                  <dt>{bk.decisionNoteLabel}</dt>
                  <dd>{b.decision_note}</dd>
                </div>
              )}
              {b.completed_on && (
                <div>
                  <dt>{bk.completedOnLabel}</dt>
                  <dd>{formatDateForLocale(b.completed_on, locale)}</dd>
                </div>
              )}
            </dl>
          )}
          {b.status === "Pending" && <p>{bk.pendingInfo}</p>}
          {b.contact && (
            <div className="farmPanel">
              <h3>{bk.ownerContactTitle}</h3>
              <dl className="specList">
                {b.contact.phone && (
                  <div>
                    <dt>{bk.phoneLabel}</dt>
                    <dd>{b.contact.phone}</dd>
                  </div>
                )}
                {b.contact.email && (
                  <div>
                    <dt>{bk.emailLabel}</dt>
                    <dd>{b.contact.email}</dd>
                  </div>
                )}
                {b.contact.locality && (
                  <div>
                    <dt>{bk.locationLabel}</dt>
                    <dd>{b.contact.locality}</dd>
                  </div>
                )}
                {b.contact.delivery_note && (
                  <div>
                    <dt>{bk.coordinationNoteLabel}</dt>
                    <dd>{b.contact.delivery_note}</dd>
                  </div>
                )}
              </dl>
            </div>
          )}
          <Link className="textbtn" href={"/farmer/equipment/" + b.item}>
            {bk.viewListing}
          </Link>
        </section>
        <section className="farmPanel">
          <h2>{bk.estimateHeading}</h2>
          <PriceLines price={b.price} />
          {b.status === "Pending" && (
            <>
              {confirm && <p>{bk.cancelPrompt}</p>}
              <button
                className="farmBtn"
                disabled={busy}
                onClick={() =>
                  confirm
                    ? change("cancel", { id: b.id }, bk.cancelledToast).then(
                        () => C(false),
                      )
                    : C(true)
                }
              >
                {confirm ? bk.confirmCancelBtn : bk.cancelBtn}
              </button>
              {confirm && (
                <button className="farmBtn" onClick={() => C(false)}>
                  {bk.keepRequestBtn}
                </button>
              )}
            </>
          )}
          {b.status === "Completed" && (
            <Link className="textbtn" href="/farmer/reviews">
              {bk.manageReviewLink}
            </Link>
          )}
        </section>
      </div>
    </>
  );
}
export function Notifications() {
  const { data, change, busy, demo, locale, t } = useFarm();
  const nt = t.farmer.notifications;
  return (
    <>
      <Heading
        eyebrow={nt.eyebrow}
        title={nt.title}
        description={demo ? nt.demoDesc : nt.prodDesc}
      >
        <button
          className="farmBtn"
          disabled={busy || !data.notifications.some((n) => !n.seen)}
          onClick={() => change("read", { id: "all" }, nt.allReadToast)}
        >
          {nt.markAllRead}
        </button>
      </Heading>
      {data.notifications.map((n) => (
        <article
          className={"activityRow " + (!n.seen ? "unread" : "")}
          key={n.id}
        >
          <div>
            <strong>{translateEvent(t, n.event)}</strong>
            <small>
              {formatDateForLocale(n.created, locale)} ·{" "}
              {n.seen ? nt.readLabel : nt.unreadLabel}
            </small>
            <Link className="textbtn" href={"/farmer/bookings/" + n.booking}>
              {nt.viewBooking}
            </Link>
          </div>
          {!n.seen && (
            <button
              className="farmBtn"
              disabled={busy}
              onClick={() => change("read", { id: n.id }, nt.readToast)}
            >
              {nt.markRead}
            </button>
          )}
        </article>
      ))}
      {!data.notifications.length && (
        <Empty title={nt.emptyTitle} text={nt.emptyText} />
      )}
    </>
  );
}
function ReviewForm({ b }: { b: Booking }) {
  const { locale, t, change, busy } = useFarm();
  const rv = t.farmer.reviews;
  const [rating, R] = useState(b.review?.rating || 5),
    [body, B] = useState(b.review?.body || "");
  return (
    <article className="farmPanel">
      <BookingLine b={b} />
      {b.review && (
        <small>
          {formatMsg(rv.submittedOn, {
            date: formatDateForLocale(b.review.created, locale),
          })}
        </small>
      )}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          await change(
            "review",
            { id: b.id, rating, body, edit: !!b.review },
            rv.savedToast,
          );
        }}
      >
        <label>
          {rv.ratingLabel}
          <select value={rating} onChange={(e) => R(+e.target.value)}>
            {[5, 4, 3, 2, 1].map((n) => (
              <option value={n} key={n}>
                {n} / 5
              </option>
            ))}
          </select>
        </label>
        <label>
          {rv.feedbackLabel}
          <textarea
            value={body}
            maxLength={1500}
            onChange={(e) => B(e.target.value)}
          />
        </label>
        <div className="farmActions">
          <button disabled={busy} className="btn forest">
            {b.review ? rv.updateBtn : rv.submitBtn}
          </button>
          {b.review && (
            <button
              className="farmBtn"
              type="button"
              disabled={busy}
              onClick={() => change("delete_review", { id: b.id }, rv.deletedToast)}
            >
              {rv.deleteBtn}
            </button>
          )}
        </div>
      </form>
    </article>
  );
}
export function Reviews() {
  const { data, t } = useFarm();
  const rv = t.farmer.reviews;
  const eligible = data.bookings.filter((b) => b.status === "Completed");
  return (
    <>
      <Heading eyebrow={rv.eyebrow} title={rv.title} description={rv.desc} />
      {eligible.map((b) => (
        <ReviewForm key={b.id + (b.review ? "reviewed" : "new")} b={b} />
      ))}
      {!eligible.length && (
        <Empty title={rv.emptyTitle} text={rv.emptyText} />
      )}
    </>
  );
}
export function ProfilePage() {
  const { data, locale, t, change, busy } = useFarm(),
    p = data.profile,
    pr = t.farmer.profile;
  const fields = [
    ["village", pr.fields.village],
    ["taluka", pr.fields.taluka],
    ["district", pr.fields.district],
    ["state", pr.fields.state],
    ["lat", pr.fields.lat],
    ["lng", pr.fields.lng],
    ["phone", pr.fields.phone],
    ["hectares", pr.fields.hectares],
    ["crops", pr.fields.crops],
  ] as const;
  return (
    <>
      <Heading eyebrow={pr.eyebrow} title={pr.title} description={pr.desc} />
      <form
        className="farmPanel profileForm"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const v = Object.fromEntries(new FormData(form));
          if (!!v.lat !== !!v.lng) {
            const el = form.elements.namedItem(
              v.lat ? "lng" : "lat",
            ) as HTMLInputElement;
            el.setCustomValidity(pr.coordsPairError);
            el.reportValidity();
            return;
          }
          await change(
            "profile",
            { ...v, notify: v.notify === "on" },
            pr.savedToast,
          );
        }}
        onInput={(e) => {
          for (const k of ["lat", "lng"])
            (
              e.currentTarget.elements.namedItem(k) as HTMLInputElement
            )?.setCustomValidity("");
        }}
      >
        <SectionTitle title={pr.sectionTitle} />
        <div className="farmFields">
          <label>
            {pr.fullName}
            <input
              name="name"
              required
              minLength={2}
              maxLength={100}
              defaultValue={p.name}
            />
          </label>
          <label>
            {pr.email}
            <input readOnly value={p.email || ""} />
          </label>
          {fields.map(([k, label]) => (
            <label key={k}>
              {label}
              {pr.optionalSuffix}
              <input
                name={k}
                type={
                  ["lat", "lng", "hectares"].includes(k)
                    ? "number"
                    : k === "phone"
                      ? "tel"
                      : "text"
                }
                step="any"
                min={
                  k === "lat"
                    ? -90
                    : k === "lng"
                      ? -180
                      : k === "hectares"
                        ? 0
                        : undefined
                }
                max={k === "lat" ? 90 : k === "lng" ? 180 : undefined}
                maxLength={k === "phone" ? 24 : k === "crops" ? 300 : 120}
                defaultValue={p[k] ?? ""}
              />
            </label>
          ))}
          <label id="language">
            {pr.preferredLanguage}
            <select name="language" defaultValue={locale}>
              {locales.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p>{pr.coordsNote}</p>
        <label className="farmCheck">
          <input
            name="notify"
            type="checkbox"
            defaultChecked={p.notify !== false}
          />
          {pr.notifyLabel}
        </label>
        <button className="btn forest" disabled={busy}>
          {pr.saveBtn}
        </button>
      </form>
    </>
  );
}
