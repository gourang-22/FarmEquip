export type ImageAsset = { src: string; alt: string };
export type Listing = {
  id: string;
  name: string;
  category: string;
  category_label: string;
  brand: string;
  model: string;
  description: string;
  condition: string;
  village: string;
  taluka: string;
  district: string;
  rate: number;
  delivery: number | null;
  operator: number | null;
  deposit: number;
  fee: number;
  fee_label: string | null;
  verified: boolean;
  owner_name: string;
  service_area: string;
  specs: Record<string, string | number>;
  tasks: string[];
  crops: string[];
  accessories: string[];
  fuel: string;
  rating: number | null;
  review_count: number;
  distance: number | null;
  available: boolean;
  images: ImageAsset[];
};
export type Review = { rating: number; body: string; created: string };
export type Detail = Listing & {
 min_days?:number;pickup?:boolean;radius?:number|null;
  calendar: { day: string; reason: string }[];
  reviews: Review[];
  owner_completed: number;
  owner_rating: number | null;
};
export type Price = {
  days: number;
  rate: number;
  rental: number;
  delivery: number;
  operator: number;
  fee: number;
  fee_label: string | null;
  deposit: number;
  total: number;
};
export type Status =
  "Pending" | "Accepted" | "Active" | "Declined" | "Cancelled" | "Completed";
export type ParticipantContact = {
  phone?: string | null;
  email?: string | null;
  delivery_note?: string | null;
  locality?: string | null;
};
export type Booking = {
  id: string;
  item: string;
  equipment: Pick<
    Listing,
    "id" | "name" | "images" | "category" | "owner_name"
  >;
  status: Status;
  starts: string;
  ends: string;
  created: string;
  updated: string;
  delivery?: boolean;
  operator?: boolean;
  notes?: string;
  decision_note?: string;
  completed_on?: string | null;
  price: Price;
  review: Review | null;
  contact?: ParticipantContact | null;
};
export type Profile = {
  name: string;
  email: string;
  language: string;
  village?: string;
  taluka?: string;
  district?: string;
  state?: string;
  lat?: number;
  lng?: number;
  phone?: string;
  hectares?: number;
  crops?: string;
  notify?: boolean;
};
export type Notice = {
  id: string;
  event: string;
  seen: boolean;
  booking: string;
  created: string;
};
export type Results = { count: number; items: Listing[] };
export type Workspace = {
  profile: Profile;
  bookings: Booking[];
  notifications: Notice[];
  selected: { kind: "saved" | "compare" | "viewed"; item: Listing }[];
  comparison_calendar: { item: string; day: string }[];
  categories: { slug: string; label: string }[];
  detail: Detail | null;
  results: Results;
  nearby: Results;
  today: string;
};
export const money = (paise: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: paise % 100 ? 2 : 0,
  }).format(paise / 100);
export const dateLabel = (day: string) =>
  new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(day.slice(0, 10) + "T12:00:00Z"));
export const reference = (id: string) => "FE-" + id.toUpperCase();
export function quote(
  e: Listing,
  start: string,
  end: string,
  delivery: boolean,
  operator: boolean,
): Price | null {
  const days = (Date.parse(end) - Date.parse(start)) / 86400000 + 1;
  if (!Number.isInteger(days) || days < 1 || days > 366) return null;
  const rental = e.rate * days,
    d = delivery ? (e.delivery ?? 0) : 0,
    o = operator ? (e.operator ?? 0) * days : 0;
  return {
    days,
    rate: e.rate,
    rental,
    delivery: d,
    operator: o,
    deposit: e.deposit,
    fee: e.fee,
    fee_label: e.fee_label,
    total: rental + d + o + e.fee + e.deposit,
  };
}
export type Filters = Record<string, string>;
export const filterNames: Record<string, string> = {
  q: "Search",
  category: "Category",
  location: "Locality",
  km: "Distance",
  min: "Minimum ₹",
  max: "Maximum ₹",
  start: "Available from",
  end: "Available until",
  condition: "Condition",
  rating: "Minimum rating",
  delivery: "Delivery",
  operator: "Operator",
  verified: "Verified owner",
};
export function cleanFilters(
  input: Record<string, string | string[] | undefined>,
) {
  const out: Filters = {};
  for (const key of [...Object.keys(filterNames), "sort", "page", "view"]) {
    const val = input[key];
    if (typeof val !== "string" || !val || val.length > 180) continue;
    if (
      ["min", "max", "rating", "km"].includes(key) &&
      !/^\d{1,8}(\.\d{1,2})?$/.test(val)
    )
      continue;
    if (key === "page" && !/^[1-9]\d{0,5}$/.test(val)) continue;
    if (
      ["start", "end"].includes(key) &&
      (!/^\d{4}-\d\d-\d\d$/.test(val) ||
        !Number.isFinite(Date.parse(val)) ||
        new Date(val).toISOString().slice(0, 10) !== val)
    )
      continue;
    out[key] = val;
  }
  return out;
}
