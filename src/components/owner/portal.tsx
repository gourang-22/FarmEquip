import { notFound } from "next/navigation";
import { ownerAccess, ownerWorkspace } from "@/lib/owner/server";
import { getLocale } from "@/i18n/server";
import { OwnerShell } from "./shell";
import {
  Overview,
  Equipment,
  Manage,
  Feedback,
  OwnerNotices,
  OwnerProfile,
} from "./pages";
import { Wizard } from "./wizard";
import { Availability, Rentals, RentalDetail } from "./operations";
import { Analytics } from "./analytics";
export async function OwnerPortal({
  parts,
  query,
}: {
  parts: string[];
  query: Record<string, string | undefined>;
}) {
  const actor = await ownerAccess();
  const w = await ownerWorkspace();
  const locale = await getLocale(w.profile.language);
  const [page, id, edit] = parts;
  if (
    parts.length > 3 ||
    (id && !["equipment", "history"].includes(page)) ||
    (edit && (page !== "equipment" || edit !== "edit"))
  )
    notFound();
  let body;
  switch (page) {
    case "dashboard":
      body = <Overview />;
      break;
    case "add":
      body = <Wizard />;
      break;
    case "equipment": {
      const e = w.items.find((e) => e.id === id);
      if (id && !e) notFound();
      body = e ? (
        edit ? (
          <Wizard item={e} />
        ) : (
          <Manage item={e} saved={query.saved === "1"} />
        )
      ) : (
        <Equipment />
      );
      break;
    }
    case "calendar":
      body = <Availability initial={query.item} />;
      break;
    case "history":
    case "requests":
    case "active": {
      const b = w.bookings.find((b) => b.id === id);
      if (id && !b) notFound();
      body = b ? <RentalDetail b={b} /> : <Rentals mode={page} />;
      break;
    }
    case "analytics":
      body = <Analytics />;
      break;
    case "reviews":
      body = <Feedback />;
      break;
    case "notifications":
      body = <OwnerNotices />;
      break;
    case "profile":
      body = <OwnerProfile />;
      break;
    default:
      notFound();
  }
  return (
    <OwnerShell w={w} demo={actor.demo} locale={locale}>
      {body}
    </OwnerShell>
  );
}
