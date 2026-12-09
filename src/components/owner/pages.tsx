"use client";
import { useActionState, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Tractor,
  Inbox,
  CalendarCheck,
  Wallet,
  MapPin,
  ArrowUpRight,
} from "lucide-react";
import { useOwner } from "./context";
import { Analytics } from "./analytics";
import { RentalRow } from "./operations";
import { Heading, Empty, Photo, SectionTitle } from "../farmer/shared";
import { ListingPreview } from "./wizard";
import {
  newForm,
  dayOffset,
  earned,
  performance,
  type FleetItem,
  type Business,
} from "@/lib/owner/model";
import { money } from "@/lib/farmer/types";
import { startDemo } from "@/app/actions";
import {
  formatDateForLocale,
  formatMsg,
  locales,
  translateCategory,
  translateCondition,
  translateEvent,
  translateStatus,
} from "@/i18n";
export function Overview() {
  const { w, locale, t } = useOwner();
  const ov = t.owner.overview;
  const active = w.bookings.filter((b) => b.status === "Active"),
    pending = w.bookings.filter((b) => b.status === "Pending"),
    upcoming = w.bookings
      .filter((b) => b.status === "Accepted" && b.ends >= w.today)
      .sort((a, b) => a.starts.localeCompare(b.starts));
  const available = w.items.filter(
    (e) =>
      e.listed && !w.calendar.some((c) => c.day === w.today && c.item === e.id),
  );
  const values = performance(w, dayOffset(w.today, -29), w.today);
  const eligible = values.rows.reduce((a, b) => a + b.eligible, 0),
    rented = values.rows.reduce((a, b) => a + b.rented, 0);
  const total = w.bookings
    .filter((b) => b.status === "Completed")
    .reduce((s, b) => s + earned(b), 0);
  const review = w.bookings
    .filter((b) => b.review)
    .sort((a, b) => b.review!.created.localeCompare(a.review!.created))[0];
  const attention = w.items.filter(
    (e) =>
      e.listing_status !== "Published" ||
      w.calendar.some(
        (c) =>
          c.item === e.id && c.reason === "Maintenance" && c.day >= w.today,
      ),
  );
  return (
    <>
      <div className="ownerHero">
        <div>
          <div className="kicker">
            <span /> {ov.kicker}
          </div>
          <h1>{w.profile.business}</h1>
          <p>
            <MapPin size={15} />
            {[w.profile.area, formatDateForLocale(w.today, locale)]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <Link href="/owner/add" className="btn parchment">
            <Plus size={16} />
            {ov.addEquipment}
          </Link>
        </div>
      </div>
      <p className="ownerIntro">
        {formatMsg(ov.welcomeIntro, {
          name: w.profile.name,
          pending: pending.length,
          active: active.length,
        })}
      </p>
      <div className="farmMetrics ownerMetrics">
        {[
          [Tractor, ov.metrics.fleet, w.items.length],
          [CalendarCheck, ov.metrics.available, available.length],
          [Inbox, ov.metrics.pending, pending.length],
          [Wallet, ov.metrics.value, money(total)],
        ].map(([Icon, label, v]) => {
          const Symbol = Icon as typeof Tractor;
          return (
            <div key={String(label)}>
              <Symbol size={18} />
              <b key={String(v)}>{String(v)}</b>
              <small>{String(label)}</small>
            </div>
          );
        })}
      </div>
      <div className="ownerChartLayout">
        <Analytics compact />
        <section className="fleetPulse">
          <div className="kicker">
            <span /> {ov.pulseKicker}
          </div>
          <h2>{ov.pulseTitle}</h2>
          {[
            [ov.currentlyRented, new Set(active.map((b) => b.item)).size],
            [ov.upcomingAccepted, upcoming.length],
            [
              ov.utilization30,
              eligible
                ? ((100 * rented) / eligible).toFixed(1) + "%"
                : ov.noEligibleDays,
            ],
          ].map(([k, v]) => (
            <div key={k}>
              <span>{k}</span>
              <b>{v}</b>
            </div>
          ))}
          <Link href="/owner/analytics">
            {ov.viewAnalytics} <ArrowUpRight size={14} />
          </Link>
        </section>
      </div>
      <div className="ownerColumns">
        {[
          [ov.incomingRequests, "requests", pending],
          [ov.upcomingHandovers, "active", upcoming],
          [ov.activeRentals, "active", active],
        ].map(([label, path, list]) => (
          <section className="farmPanel" key={String(label)}>
            <SectionTitle title={String(label)} href={"/owner/" + path} />
            {(list as typeof active).slice(0, 3).map((b) => (
              <RentalRow key={b.id} b={b} />
            ))}
            {!(list as typeof active).length && <p>{ov.noRentalsInGroup}</p>}
          </section>
        ))}
        <section className="farmPanel">
          <SectionTitle title={ov.equipmentAttention} href="/owner/calendar" />
          {attention.map((e) => (
            <Link
              className="noticeLine"
              key={e.id}
              href={"/owner/calendar?item=" + e.id}
            >
              {e.name} ·{" "}
              {e.listed
                ? ov.maintenanceScheduled
                : translateStatus(t, e.listing_status)}
            </Link>
          ))}
          {!attention.length && <p>{ov.noAttention}</p>}
        </section>
        <section className="farmPanel">
          <SectionTitle title={ov.latestFeedback} href="/owner/reviews" />
          {review ? (
            <p>
              {review.review!.rating}/5 · {review.customer}
              <br />
              {review.review!.body}
            </p>
          ) : (
            <p>{ov.noReviewsYet}</p>
          )}
        </section>
        <section className="farmPanel">
          <SectionTitle
            title={ov.recentNotifications}
            href="/owner/notifications"
          />
          {w.notifications.slice(0, 2).map((n) => (
            <Link
              key={n.id}
              className="noticeLine"
              href={"/owner/history/" + n.booking}
            >
              {translateEvent(t, n.event)}
            </Link>
          ))}
          {!w.notifications.length && <p>{t.farmer.noNotificationsYet}</p>}
        </section>
      </div>
    </>
  );
}
export function Equipment() {
  const { w, t } = useOwner();
  const eq = t.owner.equipment;
  const [q, Q] = useState(""),
    [cat, C] = useState(""),
    [st, T] = useState(""),
    [av, A] = useState(""),
    [sort, S] = useState("new"),
    [grid, G] = useState(true);
  const perf = performance(w, dayOffset(w.today, -89), w.today);
  const available = (e: FleetItem) =>
    e.listed && !w.calendar.some((c) => c.item === e.id && c.day === w.today);
  const rows = perf.rows
    .filter(
      ({ e }) =>
        (!cat || e.category === cat) &&
        (!st || e.listing_status === st) &&
        (!av || (av === "yes") === available(e)) &&
        [e.name, e.brand, e.model]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "price"
        ? a.e.rate - b.e.rate
        : sort === "earn"
          ? b.value - a.value
          : sort === "use"
            ? (b.util ?? -1) - (a.util ?? -1)
            : b.e.created.localeCompare(a.e.created),
    );
  return (
    <>
      <Heading
        eyebrow={eq.eyebrow}
        title={eq.title}
        description={formatMsg(eq.fleetCount, { n: w.items.length })}
      >
        <Link className="btn forest" href="/owner/add">
          <Plus size={15} />
          {t.owner.overview.addEquipment}
        </Link>
      </Heading>
      <div className="ownerFilters">
        <label>
          {eq.searchLabel}
          <input
            value={q}
            onChange={(e) => Q(e.target.value)}
            placeholder={eq.searchPlaceholder}
          />
        </label>
        <label>
          {eq.categoryLabel}
          <select value={cat} onChange={(e) => C(e.target.value)}>
            <option value="">{eq.allCategories}</option>
            {w.categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {translateCategory(t, c.slug, c.label)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {eq.statusLabel}
          <select value={st} onChange={(e) => T(e.target.value)}>
            <option value="">{eq.allStatuses}</option>
            {["Published", "Paused", "Maintenance", "Archived"].map((s) => (
              <option key={s} value={s}>
                {translateStatus(t, s)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {eq.availabilityLabel}
          <select value={av} onChange={(e) => A(e.target.value)}>
            <option value="">{eq.anyAvailability}</option>
            <option value="yes">{eq.availableToday}</option>
            <option value="no">{eq.unavailableToday}</option>
          </select>
        </label>
        <label>
          {eq.sortLabel}
          <select value={sort} onChange={(e) => S(e.target.value)}>
            {(
              [
                ["new", eq.sortOptions.new],
                ["price", eq.sortOptions.price],
                ["earn", eq.sortOptions.earn],
                ["use", eq.sortOptions.use],
              ] as const
            ).map(([k, text]) => (
              <option key={k} value={k}>
                {text}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="farmTabs">
        {([
          [true, eq.grid],
          [false, eq.list],
        ] as const).map(([isGrid, label]) => (
          <button
            key={label}
            className={isGrid === grid ? "selected" : ""}
            onClick={() => G(isGrid)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className={"machineGrid " + (grid ? "" : "listView")}>
        {rows.map(({ e }) => (
          <article className="machine" key={e.id}>
            <Link className="machinePic" href={"/owner/equipment/" + e.id}>
              <Photo asset={e.images[0]} category={e.category} />
              <span className="machineTag">
                {translateCategory(t, e.category, e.category_label)}
              </span>
            </Link>
            <div className="machineText">
              <div className="machineMeta">
                <span>{translateStatus(t, e.listing_status)}</span>
                <span>{e.rating ?? eq.noRating} ★</span>
              </div>
              <h3>
                <Link href={"/owner/equipment/" + e.id}>{e.name}</Link>
              </h3>
              <small>
                {e.brand} · {e.model} · {translateCondition(t, e.condition)}
              </small>
              <p>
                {available(e) ? eq.availableToday : eq.unavailableToday} ·{" "}
                {formatMsg(eq.completedCount, {
                  n: w.bookings.filter(
                    (b) => b.item === e.id && b.status === "Completed",
                  ).length,
                })}
              </p>
              <div className="machineFoot">
                <b>{money(e.rate)}</b>
                {t.common.perDay}{" "}
                <Link className="textbtn" href={"/owner/equipment/" + e.id}>
                  {eq.manageLink}
                </Link>
              </div>
            </div>
          </article>
        ))}
      </div>
      {!rows.length && (
        <Empty title={eq.emptyTitle} text={eq.emptyText} />
      )}
    </>
  );
}
export function Manage({
  item: e,
  saved,
}: {
  item: FleetItem;
  saved: boolean;
}) {
  const { w, demo, t, change, busy } = useOwner(),
    eq = t.owner.equipment,
    [status, S] = useState(e.listing_status),
    [r, preview, pending] = useActionState(startDemo, { message: "" });
  const protectedRental = w.bookings.some(
    (b) => b.item === e.id && ["Accepted", "Active"].includes(b.status),
  );
  const translatedStatus = translateStatus(t, e.listing_status);
  return (
    <>
      <Link href="/owner/equipment">{eq.backToEquipment}</Link>
      <Heading
        title={e.name}
        eyebrow={eq.manageEyebrow}
        description={saved ? eq.savedPrefix + translatedStatus : translatedStatus}
      />
      <div className="ownerColumns">
        <ListingPreview f={newForm(w.profile, e)} />
        <div className="farmPanel managePanel">
          <h2>{eq.managePanelTitle}</h2>
          {protectedRental ? (
            <p>{eq.protectedNote}</p>
          ) : (
            <>
              <Link
                className="btn forest"
                href={"/owner/equipment/" + e.id + "/edit"}
              >
                {eq.editListing}
              </Link>
              <label>
                {eq.statusLabel}
                <select value={status} onChange={(v) => S(v.target.value)}>
                  {["Published", "Paused", "Maintenance", "Archived"].map(
                    (s) => (
                      <option key={s} value={s}>
                        {translateStatus(t, s)}
                      </option>
                    ),
                  )}
                </select>
              </label>
              <button
                className="farmBtn"
                disabled={busy || status === e.listing_status}
                onClick={() =>
                  change("status", { id: e.id, status }, eq.statusUpdatedToast)
                }
              >
                {eq.updateStatus}
              </button>
            </>
          )}
          <Link className="farmBtn" href={"/owner/calendar?item=" + e.id}>
            {eq.manageAvailability}
          </Link>
          {demo && e.listed && (
            <form action={preview}>
              <input type="hidden" name="role" value="farmer" />
              <input type="hidden" name="listing" value={e.id} />
              <button className="farmBtn" disabled={pending}>
                {eq.previewAsFarmer}
              </button>
              <p>{r.message}</p>
            </form>
          )}
        </div>
      </div>
    </>
  );
}
export function Feedback() {
  const { w, locale, t } = useOwner(),
    rv = t.owner.reviews,
    [item, I] = useState("");
  const all = w.bookings.filter((b) => b.review),
    rows = all
      .filter((b) => !item || b.item === item)
      .sort((a, b) => b.review!.created.localeCompare(a.review!.created));
  const avg = (rs: typeof rows) =>
    rs.length
      ? (rs.reduce((s, b) => s + b.review!.rating, 0) / rs.length).toFixed(1)
      : "—";
  return (
    <>
      <Heading
        eyebrow={rv.eyebrow}
        title={rv.title}
        description={formatMsg(rv.summary, {
          avg: avg(all),
          count: all.length,
        })}
      />
      <label>
        {rv.filterLabel}
        <select value={item} onChange={(e) => I(e.target.value)}>
          <option value="">{rv.allEquipment}</option>
          {w.items.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name} · {avg(all.filter((b) => b.item === e.id))} ★
            </option>
          ))}
        </select>
      </label>
      <div className="distribution">
        {[5, 4, 3, 2, 1].map((n) => (
          <span key={n}>
            {n}★ · {rows.filter((b) => b.review!.rating === n).length}
          </span>
        ))}
      </div>
      {rows.map((b) => (
        <article className="farmPanel" key={b.id}>
          <strong>
            {b.review!.rating}/5 · {b.customer}
          </strong>
          <p>{b.review!.body || rv.ratingOnly}</p>
          <small>
            {formatDateForLocale(b.review!.created, locale)} ·{" "}
            {w.items.find((e) => e.id === b.item)?.name}
          </small>
        </article>
      ))}
      {!rows.length && <Empty title={rv.emptyTitle} text={rv.emptyText} />}
    </>
  );
}
export function OwnerNotices() {
  const { w, locale, t, change, busy } = useOwner();
  const nt = t.owner.notifications;
  return (
    <>
      <Heading title={nt.title} eyebrow={nt.eyebrow}>
        <button
          className="farmBtn"
          disabled={busy || !w.notifications.some((n) => !n.seen)}
          onClick={() => change("read", { id: "all" }, nt.allReadToast)}
        >
          {nt.markAllRead}
        </button>
      </Heading>
      {w.notifications.map((n) => (
        <article
          key={n.id}
          className={"activityRow " + (!n.seen ? "unread" : "")}
        >
          <div>
            <strong>{translateEvent(t, n.event)}</strong>
            <small>
              {formatDateForLocale(n.created, locale)} ·{" "}
              {n.seen ? nt.readLabel : nt.unreadLabel}
            </small>
            <Link className="textbtn" href={"/owner/history/" + n.booking}>
              {nt.viewRental}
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
      {!w.notifications.length && (
        <Empty title={nt.emptyTitle} text={nt.emptyText} />
      )}
    </>
  );
}
export function OwnerProfile() {
  const { w, demo, locale, t, change, busy } = useOwner();
  const pr = t.owner.profile;
  const fields = [
    ["name", pr.fields.name],
    ["business", pr.fields.business],
    ["description", pr.fields.description],
    ["email", pr.fields.email],
    ["phone", pr.fields.phone],
    ["village", pr.fields.village],
    ["taluka", pr.fields.taluka],
    ["district", pr.fields.district],
    ["state", pr.fields.state],
    ["area", pr.fields.area],
    ["delivery_note", pr.fields.delivery_note],
  ] as const;
  return (
    <>
      <Heading
        title={pr.title}
        eyebrow={demo ? pr.demoEyebrow : pr.prodEyebrow}
      />
      <form
        className="farmPanel profileForm"
        onSubmit={(e) => {
          e.preventDefault();
          const p = Object.fromEntries(new FormData(e.currentTarget));
          void change("profile", { ...p, notify: p.notify === "on" }, pr.savedToast);
        }}
      >
        <div className="farmFields">
          {fields.map(([k, l]) => (
            <label key={k}>
              {l}
              <input
                name={k}
                defaultValue={String(w.profile[k as keyof Business] || "")}
                type={k === "email" ? "email" : k === "phone" ? "tel" : "text"}
                required={["name", "business", "area", "email"].includes(k)}
                minLength={["name", "business"].includes(k) ? 2 : undefined}
                maxLength={k === "description" ? 1000 : 200}
              />
            </label>
          ))}
          <label>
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
        <label className="farmCheck">
          <input
            name="notify"
            type="checkbox"
            defaultChecked={w.profile.notify}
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
