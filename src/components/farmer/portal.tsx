import { notFound } from "next/navigation";
import { farmerAccess, workspace } from "@/lib/farmer/server";
import { cleanFilters } from "@/lib/farmer/types";
import { getLocale } from "@/i18n/server";
import { Shell } from "./shell";
import { Home } from "./home";
import { Market } from "./market";
import { EquipmentDetail } from "./rental";
import {
  Bookings,
  BookingDetail,
  Saved,
  ProfilePage,
  Reviews,
  Compare,
  Notifications,
} from "./account-pages";
export async function Portal({
  segments,
  query,
}: {
  segments: string[];
  query: Record<string, string | string[] | undefined>;
}) {
  const user = await farmerAccess();
  const [page, id] = segments;
  if (
    ![
      "dashboard",
      "equipment",
      "bookings",
      "saved",
      "compare",
      "notifications",
      "reviews",
      "profile",
    ].includes(page) ||
    segments.length > 2 ||
    (id &&
      (!["equipment", "bookings"].includes(page) ||
        !/^([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i.test(
          id,
        )))
  )
    notFound();
  const filters = cleanFilters(query);
  const w = await workspace(
    page === "equipment" ? (id ? { id } : { search: filters }) : {},
  );
  const locale = await getLocale(w.profile.language);
  let body;
  switch (page) {
    case "dashboard":
      body = <Home category={filters.category} />;
      break;
    case "equipment":
      if (id && !w.detail) notFound();
      body = w.detail ? (
        <EquipmentDetail e={w.detail} />
      ) : (
        <Market filters={filters} />
      );
      break;
    case "bookings": {
      const b = w.bookings.find((b) => b.id === id);
      if (id && !b) notFound();
      body = b ? (
        <BookingDetail b={b} submitted={query.submitted === "1"} />
      ) : (
        <Bookings />
      );
      break;
    }
    case "saved":
      body = <Saved />;
      break;
    case "compare":
      body = <Compare />;
      break;
    case "reviews":
      body = <Reviews />;
      break;
    case "profile":
      body = <ProfilePage />;
      break;
    case "notifications":
      body = <Notifications />;
  }
  return (
    <Shell data={w} demo={user.demo} locale={locale}>
      {body}
    </Shell>
  );
}
