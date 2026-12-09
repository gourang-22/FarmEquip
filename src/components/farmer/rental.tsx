"use client";
import { useRef, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  X,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import { useFarm } from "./shell";
import { Heading, Photo, SelectItem, SectionTitle } from "./shared";
import {
  money,
  quote,
  type Price,
  type Detail,
} from "@/lib/farmer/types";
import { updateFarmer } from "@/app/farmer/actions";
import {
  formatDateForLocale,
  formatMonthForLocale,
  formatMsg,
  messages,
  resolveLocale,
  translateCategory,
  translateCondition,
} from "@/i18n";
export function PriceLines({ price: p }: { price: Price }) {
  const locale =
    typeof document !== "undefined"
      ? resolveLocale(document.documentElement.lang)
      : "en";
  const d = messages(locale).farmer.detail;
  return (
    <dl className="priceLines">
      <div>
        <dt>
          {formatMsg(d.rentalLineLabel, {
            days: p.days,
            unit: p.days === 1 ? d.daySingular : d.dayPlural,
          })}
        </dt>
        <dd>{money(p.rental)}</dd>
      </div>
      <div>
        <dt>{d.deliveryLabel}</dt>
        <dd>{money(p.delivery)}</dd>
      </div>
      <div>
        <dt>{d.operatorLabel}</dt>
        <dd>{money(p.operator)}</dd>
      </div>
      {p.fee > 0 && (
        <div>
          <dt>{p.fee_label}</dt>
          <dd>{money(p.fee)}</dd>
        </div>
      )}
      <div>
        <dt>{d.refundableDeposit}</dt>
        <dd>{money(p.deposit)}</dd>
      </div>
      <div className="total">
        <dt>{d.estimatedPayable}</dt>
        <dd>{money(p.total)}</dd>
      </div>
    </dl>
  );
}
function Calendar({
  e,
  today,
  start,
  end,
  select,
}: {
  e: Detail;
  today: string;
  start: string;
  end: string;
  select: (d: string) => void;
}) {
  const { locale, t } = useFarm();
  const d = t.farmer.detail;
  const [month, setMonth] = useState(today.slice(0, 7));
  const first = new Date(month + "-01T12:00:00Z");
  const shift = (n: number) => {
    const dt = new Date(first);
    dt.setUTCMonth(dt.getUTCMonth() + n);
    setMonth(dt.toISOString().slice(0, 7));
  };
  const last = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
  ).getUTCDate();
  return (
    <div className="calendar">
      <div className="monthNav">
        <button
          type="button"
          aria-label={d.prevMonth}
          disabled={month <= today.slice(0, 7)}
          onClick={() => shift(-1)}
        >
          <ChevronLeft size={16} />
        </button>
        <strong>{formatMonthForLocale(month, locale)}</strong>
        <button type="button" aria-label={d.nextMonth} onClick={() => shift(1)}>
          <ChevronRight size={16} />
        </button>
      </div>
      <div className="days">
        {d.weekdays.map((wd) => (
          <small key={wd}>{wd}</small>
        ))}
        {Array.from({ length: first.getUTCDay() }, (_, i) => (
          <span key={"b" + i} />
        ))}
        {Array.from({ length: last }, (_, i) => {
          const day = month + "-" + String(i + 1).padStart(2, "0");
          const reason = e.calendar.find((c) => c.day === day)?.reason;
          return (
            <button
              type="button"
              key={day}
              disabled={day < today || !!reason}
              aria-label={day + (reason ? " " + reason : "")}
              title={reason || day}
              aria-pressed={day >= start && day <= (end || start) && !!start}
              className={
                reason === "Reserved" ? "reserved" : reason ? "blocked" : ""
              }
              onClick={() => select(day)}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
      <div className="calLegend">
        <span>{d.legendAvailable}</span>
        <span>{d.legendOwnerBlock}</span>
        <span>{d.legendReserved}</span>
        <span>{d.legendSelected}</span>
      </div>
    </div>
  );
}
function BookingPanel({ e }: { e: Detail }) {
  const { data, locale, t, change, busy } = useFarm(),
    d = t.farmer.detail,
    router = useRouter();
  const [start, S] = useState(""),
    [end, E] = useState(""),
    [delivery, D] = useState(e.pickup === false),
    [operator, O] = useState(false),
    [notes, N] = useState(""),
    [error, fail] = useState(""),
    confirm = useRef<HTMLDialogElement>(null);
  const cost = quote(e, start, end, delivery, operator);
  const blocked = e.calendar.some((c) => c.day >= start && c.day <= end);
  const shortMin = !!cost && cost.days < (e.min_days ?? 1);
  const outOfRadius =
    delivery &&
    e.radius != null &&
    (e.distance == null || e.distance > e.radius);
  const valid =
    !!cost && !shortMin && start >= data.today && !blocked && !outOfRadius;
  function select(day: string) {
    if (!start || end || day < start) {
      S(day);
      E("");
    } else if (e.calendar.some((c) => c.day >= start && c.day <= day)) {
      fail(d.rangeBlockedError);
      S(day);
      E("");
    } else {
      E(day);
      fail("");
    }
  }
  async function submit() {
    if (!valid || !cost) return;
    const r = await change(
      "request",
      { id: e.id, start, end, notes, delivery, operator, estimate: cost.total },
      d.requestSubmittedToast,
    );
    if (r.error) {
      fail(r.error);
      confirm.current?.close();
    } else if (r.booking) {
      confirm.current?.close();
      router.push("/farmer/bookings/" + r.booking + "?submitted=1");
    }
  }
  return (
    <section className="rentalPanel" id="request">
      <h2>{d.requestHeading}</h2>
      <strong className="rate">
        {money(e.rate)} <small>{t.common.perDay}</small>
      </strong>
      {(e.min_days ?? 1) > 1 && (
        <p>{formatMsg(d.minRentalNote, { days: e.min_days ?? 1 })}</p>
      )}
      {e.radius != null && (
        <p>{formatMsg(d.deliveryRadiusNote, { km: e.radius })}</p>
      )}
      <Calendar
        e={e}
        today={data.today}
        start={start}
        end={end}
        select={select}
      />
      <div className="farmFields">
        <label>
          {d.startDate}
          <input
            type="date"
            min={data.today}
            value={start}
            onChange={(v) => S(v.target.value)}
          />
        </label>
        <label>
          {d.endDate}
          <input
            type="date"
            min={start || data.today}
            value={end}
            onChange={(v) => E(v.target.value)}
          />
        </label>
      </div>
      <p role="status">
        {blocked
          ? d.unavailableInRange
          : shortMin
            ? formatMsg(d.selectAtLeastMin, { days: e.min_days ?? 1 })
            : outOfRadius
              ? e.distance == null
                ? d.addCoordsForRadius
                : formatMsg(d.outsideRadius, { km: e.radius ?? 0 })
              : valid
                ? d.datesAvailable
                : d.chooseDatesHint}
      </p>
      <label>
        {d.collectionLabel}
        <select
          value={delivery ? "delivery" : "pickup"}
          onChange={(v) => D(v.target.value === "delivery")}
        >
          {e.pickup !== false && <option value="pickup">{d.pickupOption}</option>}
          {e.delivery != null && (
            <option value="delivery">
              {formatMsg(d.deliveryWithPrice, { price: money(e.delivery) })}
            </option>
          )}
        </select>
      </label>
      {e.operator != null && (
        <label className="farmCheck">
          <input
            type="checkbox"
            checked={operator}
            onChange={(v) => O(v.target.checked)}
          />
          {formatMsg(d.addOperatorWithPrice, { price: money(e.operator) })}
        </label>
      )}
      <label>
        {d.rentalNotesLabel}
        <textarea
          maxLength={1000}
          rows={2}
          value={notes}
          onChange={(v) => N(v.target.value)}
        />
      </label>
      {cost && <PriceLines price={cost} />}
      <p>{d.noPaymentTaken}</p>
      {error && <p role="alert">{error}</p>}
      <button
        className="btn forest"
        disabled={!valid || busy}
        onClick={() => confirm.current?.showModal()}
      >
        {d.reviewRequestBtn}
      </button>
      <dialog ref={confirm} aria-label={d.reviewDialogAria}>
        <SectionTitle title={d.reviewDialogTitle} />
        <h3>{e.name}</h3>
        {valid && cost && (
          <>
            <p>
              {formatDateForLocale(start, locale)} –{" "}
              {formatDateForLocale(end, locale)} ·{" "}
              {delivery
                ? t.owner.operations.deliveryValue
                : d.pickupOption}
              {operator ? d.withOperator : ""}
            </p>
            <PriceLines price={cost} />
          </>
        )}
        <p>{d.submittingNote}</p>
        <div className="farmActions">
          <button className="farmBtn" onClick={() => confirm.current?.close()}>
            {t.common.back}
          </button>
          <button
            className="btn forest"
            disabled={!valid || busy}
            onClick={submit}
          >
            {busy ? d.submittingBtn : d.submitRequestBtn}
          </button>
        </div>
      </dialog>
    </section>
  );
}
export function EquipmentDetail({ e }: { e: Detail }) {
  const { locale, t } = useFarm();
  const d = t.farmer.detail;
  const [photo, P] = useState(0),
    [sort, order] = useState("new");
  const gallery = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    void updateFarmer("viewed", { id: e.id, on: true });
  }, [e.id]);
  const image = e.images[photo];
  const step = (n: number) =>
    P((i) => (i + n + e.images.length) % Math.max(1, e.images.length));
  const reviews = [...e.reviews].sort((a, b) =>
    sort === "high"
      ? b.rating - a.rating
      : sort === "low"
        ? a.rating - b.rating
        : b.created.localeCompare(a.created),
  );
  return (
    <>
      <Link className="backLink" href="/farmer/equipment">
        {d.backToExplore}
      </Link>
      <Heading
        eyebrow={translateCategory(t, e.category, e.category_label)}
        title={e.name}
        description={
          e.brand +
          " · " +
          e.model +
          " · " +
          formatMsg(d.conditionSuffix, {
            condition: translateCondition(t, e.condition),
          })
        }
      >
        <div className="farmActions">
          <SelectItem item={e} kind="saved" />
          <SelectItem item={e} kind="compare" />
        </div>
      </Heading>
      <div className="detailLayout">
        <div>
          <button
            className="galleryMain"
            aria-label={d.enlargeImage}
            onClick={() => gallery.current?.showModal()}
          >
            <Photo key={photo} asset={image} category={e.category} />
            <Maximize2 size={19} />
          </button>
          <div className="thumbs">
            {e.images.map((img, i) => (
              <button
                aria-pressed={photo === i}
                key={img.src}
                aria-label={formatMsg(d.showImageN, { n: i + 1 })}
                onClick={() => P(i)}
              >
                <Photo asset={img} category={e.category} />
              </button>
            ))}
          </div>
          <dialog
            className="galleryModal"
            ref={gallery}
            aria-label={d.galleryAria}
            onKeyDown={(v) => {
              if (v.key === "ArrowLeft") step(-1);
              if (v.key === "ArrowRight") step(1);
            }}
          >
            <Photo key={photo} asset={image} category={e.category} />
            <div className="farmActions">
              <button aria-label={d.prevImage} onClick={() => step(-1)}>
                <ChevronLeft />
              </button>
              <button
                aria-label={d.closeGallery}
                onClick={() => gallery.current?.close()}
              >
                <X />
              </button>
              <button aria-label={d.nextImage} onClick={() => step(1)}>
                <ChevronRight />
              </button>
            </div>
          </dialog>
          <a href="#request" className="mobileBook btn forest">
            {d.chooseDatesCta}
          </a>
          <SectionTitle title={d.aboutTitle} />
          <p>{e.description}</p>
          <dl className="specList">
            {Object.entries({
              ...e.specs,
              [d.tasksLabel]: e.tasks.join(", "),
              [d.cropsLabel]: e.crops.join(", "),
              [d.accessoriesLabel]: e.accessories.join(", "),
              [d.fuelLabel]: e.fuel,
              [d.deliveryLabel]:
                e.delivery != null ? d.availableOption : d.pickupOnlyOption,
              [d.operatorLabel]:
                e.operator != null ? d.availableOption : d.selfOperatedOption,
            })
              .filter(([, v]) => v !== "")
              .map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
          </dl>
          <SectionTitle title={d.ownerAreaTitle} />
          <strong>
            {e.owner_name}{" "}
            {e.verified && (
              <span className="verified">
                <ShieldCheck size={15} /> {t.farmer.verifiedOwner}
              </span>
            )}
          </strong>
          <p>
            {e.service_area} ·{" "}
            {formatMsg(d.completedRentalsCount, { n: e.owner_completed })} ·{" "}
            {formatMsg(d.ownerRatingValue, {
              rating: e.owner_rating ?? d.noOwnerRating,
            })}
          </p>
          <p>
            <MapPin size={15} /> {e.village}, {e.taluka}, {e.district}
            {e.distance != null
              ? " · " +
                formatMsg(d.approxStraightLine, {
                  km: e.distance.toFixed(1),
                })
              : ""}
          </p>
          <SectionTitle title={d.reviewsTitle} />
          <p>
            {e.rating ?? d.noRatings} ·{" "}
            {formatMsg(d.reviewsCount, { n: e.review_count })}
          </p>
          {reviews.length > 0 && (
            <>
              <div className="distribution">
                {[5, 4, 3, 2, 1].map((n) => (
                  <span key={n}>
                    {n}★ · {reviews.filter((r) => r.rating === n).length}
                  </span>
                ))}
              </div>
              <select
                aria-label={d.reviewOrderAria}
                value={sort}
                onChange={(v) => order(v.target.value)}
              >
                <option value="new">{d.newestFirst}</option>
                <option value="high">{d.highestRated}</option>
                <option value="low">{d.lowestRated}</option>
              </select>
            </>
          )}
          {reviews.map((r, i) => (
            <article className="reviewLine" key={i}>
              <strong>{r.rating}/5</strong> ·{" "}
              {formatDateForLocale(r.created, locale)}
              <p>{r.body}</p>
            </article>
          ))}
        </div>
        <BookingPanel e={e} />
      </div>
    </>
  );
}
