import { z } from "zod";
import type {
  Listing,
  Booking,
  Notice,
  ImageAsset,
  ParticipantContact,
} from "../farmer/types";
export type FleetItem = Listing & {
  listed: boolean;
  listing_status: string;
  created: string;
  year: number | null;
  min_days: number;
  pickup: boolean;
  state: string;
  radius: number | null;
  lat: number | null;
  lng: number | null;
};
export type Rental = Booking & {
  customer: string;
  delivery: boolean;
  operator: boolean;
  notes: string;
  decision_note: string;
  completed_on: string | null;
  demo_milestone: boolean;
  contact?: ParticipantContact | null;
};
export type Business = {
  owner: string;
  name: string;
  business: string;
  area: string;
  language: string;
  description: string;
  email: string;
  phone: string;
  village: string;
  taluka: string;
  district: string;
  state: string;
  delivery_note: string;
  notify: boolean;
};
export type OwnerData = {
  profile: Business;
  today: string;
  items: FleetItem[];
  bookings: Rental[];
  categories: { slug: string; label: string }[];
  calendar: { item: string; day: string; reason: string }[];
  states: { item: string; since: string; state: string }[];
  notifications: Notice[];
  drafts: Record<string, { form: ListingForm; step: number }>;
};
export const specFields: Record<string, string[]> = {
  tractors: ["Power (hp)", "Drive", "Fuel type"],
  harvesters: ["Cutting width (m)", "Supported crops", "Capacity (t/h)"],
  rotavators: ["Working width (m)", "Required power (hp)"],
  sprayers: ["Tank capacity (L)", "Spraying mechanism"],
  "seed-drills": ["Rows", "Working width (m)"],
  "water-pumps": ["Power source", "Flow (L/min)"],
};
const text = z.string().trim().min(1).max(200),
  money = z.number().int().min(0).max(100000000),
  date = z.string().regex(/^$|^\d{4}-\d\d-\d\d$/);
export const listingSchema = z
  .object({
    name: text,
    category: text,
    brand: text,
    model: text,
    year: z
      .string()
      .refine(
        (v) =>
          !v ||
          (/^\d{4}$/.test(v) &&
            +v >= 1900 &&
            +v <= new Date().getUTCFullYear() + 1),
        "Check manufacturing year",
      ),
    condition: z.enum(["Excellent", "Good", "Fair"]),
    description: z.string().trim().min(5).max(3000),
    specs: z.record(z.string().max(80), z.string().trim().min(1).max(150)),
    images: z
      .array(z.object({ src: z.string().max(500), alt: text }))
      .min(1)
      .max(6),
    rate: money.positive(),
    deposit: money,
    delivery: money.nullable(),
    operator: money.nullable(),
    fuel: text,
    min_days: z.number().int().min(1).max(366),
    pickup: z.boolean(),
    village: text,
    taluka: text,
    district: text,
    state: text,
    lat: z.string(),
    lng: z.string(),
    radius: z.string(),
    listing_status: z.enum(["Published", "Paused", "Maintenance", "Archived"]),
    start: date,
    end: date,
    block_reason: z.enum(["Maintenance", "Owner block"]),
  })
  .superRefine((v, ctx) => {
    const issue = (m: string) => ctx.addIssue({ code: "custom", message: m });
    if (!v.pickup && v.delivery == null) issue("Offer pickup or delivery.");
    if (
      !!v.lat !== !!v.lng ||
      (v.lat &&
        (!Number.isFinite(+v.lat) ||
          Math.abs(+v.lat) > 90 ||
          !Number.isFinite(+v.lng) ||
          Math.abs(+v.lng) > 180))
    )
      issue("Check both coordinates.");
    if (
      v.radius &&
      (!v.lat ||
        !Number.isFinite(+v.radius) ||
        +v.radius <= 0 ||
        v.delivery === null)
    )
      issue("A delivery radius needs coordinates and a delivery rate.");
    if (!!v.start !== !!v.end || v.end < v.start)
      issue("Check the availability range.");
    if (!Object.keys(v.specs).length) issue("Enter equipment specifications.");
    for (const [k, val] of Object.entries(v.specs))
      if (
        (k.includes("(") || k === "Rows") &&
        (!Number.isFinite(+val) ||
          +val <= 0 ||
          (k === "Rows" && !Number.isInteger(+val)))
      )
        issue("Enter a positive number for " + k);
  });
export type ListingForm = z.infer<typeof listingSchema>;
export function newForm(profile: Business, e?: FleetItem): ListingForm {
  return {
    name: e?.name || "",
    category: e?.category || "tractors",
    brand: e?.brand || "",
    model: e?.model || "",
    year: String(e?.year ?? ""),
    condition: (e?.condition || "Good") as ListingForm["condition"],
    description: e?.description || "",
    specs: e
      ? Object.fromEntries(
          Object.entries(e.specs).map(([k, v]) => [k, String(v)]),
        )
      : {},
    images: e?.images || [],
    rate: e?.rate ?? 0,
    deposit: e?.deposit ?? 0,
    delivery: e?.delivery ?? null,
    operator: e?.operator ?? null,
    min_days: e?.min_days ?? 1,
    fuel: e?.fuel || "Farmer supplies fuel",
    pickup: e?.pickup ?? true,
    village: e?.village || profile.village,
    taluka: e?.taluka || profile.taluka,
    district: e?.district || profile.district,
    state: e?.state || profile.state,
    lat: String(e?.lat ?? ""),
    lng: String(e?.lng ?? ""),
    radius: String(e?.radius ?? ""),
    listing_status: (e?.listing_status ||
      "Published") as ListingForm["listing_status"],
    start: "",
    end: "",
    block_reason: "Owner block",
  };
}
export function categoryPhoto(category: string): ImageAsset {
  return {
    src: "/images/" + category + ".webp",
    alt: "Illustrative " + category + " category photograph",
  };
}
export const dayOffset = (s: string, n: number) =>
  new Date(Date.parse(s + "T12:00Z") + n * 86400000).toISOString().slice(0, 10);
export const earned = (b: Rental) => b.price.total - b.price.deposit;
export function performance(w: OwnerData, start: string, end: string, id = "") {
  const entries = w.items.filter((e) => !id || e.id === id);
  const transactions = w.bookings.filter(
    (b) =>
      b.status === "Completed" &&
      b.completed_on &&
      b.completed_on >= start &&
      b.completed_on <= end &&
      (!id || b.item === id),
  );
  const rows = entries.map((e) => {
    const rentals = w.bookings.filter(
      (b) => b.item === e.id && ["Active", "Completed"].includes(b.status),
    );
    const blocks = new Set(
      w.calendar
        .filter(
          (c) =>
            c.item === e.id &&
            ["Owner block", "Maintenance"].includes(c.reason),
        )
        .map((c) => c.day),
    );
    const states = w.states.filter((s) => s.item === e.id);
    let eligible = 0,
      rented = 0,
      blocked = 0;
    for (let day = start; day <= end; day = dayOffset(day, 1)) {
      if (day < e.created.slice(0, 10)) continue;
      const occupied = rentals.some((b) => day >= b.starts && day <= b.ends);
      if (occupied) {
        eligible++;
        rented++;
      } else if (
        blocks.has(day) ||
        (states.filter((s) => s.since <= day).at(-1)?.state ?? "Published") !==
          "Published"
      )
        blocked++;
      else eligible++;
    }
    const tx = transactions.filter((b) => b.item === e.id);
    return {
      e,
      eligible,
      rented,
      blocked,
      available: eligible - rented,
      util: eligible ? (100 * rented) / eligible : null,
      count: tx.length,
      value: tx.reduce((n, b) => n + earned(b), 0),
    };
  });
  return {
    rows,
    transactions,
    total: transactions.reduce((n, b) => n + earned(b), 0),
  };
}
