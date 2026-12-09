"use client";
import Link from "next/link";
import {
  Tractor,
  Clock3,
  CalendarCheck,
  Wallet,
  ArrowRight,
  MapPin,
} from "lucide-react";
import { useFarm } from "./shell";
import { Card, Empty, Photo, SectionTitle, StatusPill } from "./shared";
import { money, type Booking } from "@/lib/farmer/types";
import { Reveal } from "@/components/field-motion";
import {
  formatDateForLocale,
  formatMsg,
  translateCategory,
  translateEvent,
  translateStatus,
} from "@/i18n";
export function BookingLine({ b }: { b: Booking }) {
  const { locale } = useFarm();
  return (
    <Link href={"/farmer/bookings/" + b.id} className="bookingLine">
      <Photo asset={b.equipment.images[0]} category={b.equipment.category} />
      <div>
        <strong>{b.equipment.name}</strong>
        <small>
          {b.equipment.owner_name} · {formatDateForLocale(b.starts, locale)} –{" "}
          {formatDateForLocale(b.ends, locale)}
        </small>
      </div>
      <StatusPill status={b.status} />
    </Link>
  );
}
export function Home({ category }: { category?: string }) {
  const { data: w, demo, locale, t } = useFarm();
  const f = t.farmer;
  const selected = w.categories.find((c) => c.slug === category);
  const market =
    "/farmer/equipment" + (selected ? "?category=" + selected.slug : "");
  const metrics = [
    [Tractor, f.metrics.nearby, w.nearby.count],
    [
      Clock3,
      f.metrics.pending,
      w.bookings.filter((b) => b.status === "Pending").length,
    ],
    [
      CalendarCheck,
      f.metrics.active,
      w.bookings.filter((b) => ["Active", "Accepted"].includes(b.status))
        .length,
    ],
    [
      Wallet,
      f.metrics.spend,
      money(
        w.bookings
          .filter((b) => b.status === "Completed")
          .reduce((n, b) => n + b.price.total - b.price.deposit, 0),
      ),
    ],
  ] as const;
  return (
    <>
      <div className="dashHero">
        <div>
          <div className="kicker">
            <span /> {f.dashboardKicker}
          </div>
          <h1>{formatMsg(f.welcomeUser, { name: w.profile.name })}</h1>
          <p>
            <MapPin size={16} />
            {[w.profile.village, w.profile.district]
              .filter(Boolean)
              .join(", ") || f.chooseLocationPrompt}
          </p>
          <Link className="btn parchment" href={market}>
            {f.exploreEquipmentCta} <ArrowRight size={16} />
          </Link>
          {selected && (
            <small>
              {f.selectedCategory} ·{" "}
              {translateCategory(t, selected.slug, selected.label)}
            </small>
          )}
        </div>
      </div>
      <div className="farmMetrics">
        {metrics.map(([Icon, title, value]) => (
          <div key={title}>
            <Icon size={19} />
            <b>{value}</b>
            <small>{title}</small>
          </div>
        ))}
      </div>
      <Reveal>
        <SectionTitle
          title={f.nearYouTitle}
          href={market}
          label={f.nearYouCta}
        />
        <p className="sectionNote">
          {w.profile.lat != null
            ? f.nearYouCoordsNote
            : w.profile.village
              ? f.nearYouLocalityNote
              : f.nearYouEmptyNote}
          {demo ? f.syntheticListingsTag : ""}
        </p>
        <div className="machineGrid">
          {w.nearby.items.slice(0, 3).map((e) => (
            <Card key={e.id} item={e} />
          ))}
        </div>
        {!w.nearby.count && (
          <Empty
            title={f.noNearbyTitle}
            text={f.noNearbyText}
            href="/farmer/profile"
            label={f.editLocation}
          />
        )}
      </Reveal>
      <div className="dashColumns">
        <section>
          <SectionTitle title={f.rentalOverview} href="/farmer/bookings" />
          {(["Active", "Accepted", "Pending"] as const).map((s) => (
            <div key={s}>
              <h3 className="minorTitle">
                {s === "Active"
                  ? f.currentRentals
                  : s === "Accepted"
                    ? f.acceptedRentals
                    : f.pendingRequests}
              </h3>
              {w.bookings
                .filter((b) => b.status === s)
                .slice(0, 2)
                .map((b) => (
                  <BookingLine key={b.id} b={b} />
                ))}
              {!w.bookings.some((b) => b.status === s) && (
                <p>
                  {formatMsg(f.noRentalsInGroup, {
                    status: translateStatus(t, s).toLowerCase(),
                  })}
                </p>
              )}
            </div>
          ))}
        </section>
        <section>
          <SectionTitle
            title={f.recentNotifications}
            href="/farmer/notifications"
          />
          {w.notifications.slice(0, 3).map((n) => (
            <Link
              key={n.id}
              className="noticeLine"
              href={"/farmer/bookings/" + n.booking}
            >
              <strong>{translateEvent(t, n.event)}</strong>
              <small>{formatDateForLocale(n.created, locale)}</small>
            </Link>
          ))}
          {!w.notifications.length && <p>{f.rentalUpdatesPlaceholder}</p>}
          <SectionTitle
            title={f.recentBookingActivity}
            href="/farmer/bookings"
          />
          {w.bookings[0] ? (
            <BookingLine b={w.bookings[0]} />
          ) : (
            <p>{f.firstRequestPlaceholder}</p>
          )}
        </section>
      </div>
      {(["saved", "viewed"] as const).map((k) => (
        <section key={k}>
          <SectionTitle
            title={k === "saved" ? f.savedEquipmentTitle : f.recentlyViewedTitle}
            href={k === "saved" ? "/farmer/saved" : undefined}
          />
          {w.selected.some((s) => s.kind === k) ? (
            <div className="machineGrid">
              {w.selected
                .filter((s) => s.kind === k)
                .slice(0, 3)
                .map((s) => (
                  <Card item={s.item} key={s.item.id} />
                ))}
            </div>
          ) : (
            <Empty
              title={k === "saved" ? f.noSavedTitle : f.noHistoryTitle}
              text={f.shortlistHint}
              href={market}
              label={f.browseEquipment}
            />
          )}
        </section>
      ))}
    </>
  );
}
