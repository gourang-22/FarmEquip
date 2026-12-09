"use client";
import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowUpRight,
  Heart,
  GitCompareArrows,
  Star,
  MapPin,
  Tractor,
} from "lucide-react";
import { useFarm } from "./shell";
import { money, type Listing, type ImageAsset } from "@/lib/farmer/types";
import {
  formatMsg,
  messages,
  resolveLocale,
  translateCategory,
  translateCondition,
  translateStatus,
} from "@/i18n";
function safeLocale() {
  return typeof document !== "undefined"
    ? resolveLocale(document.documentElement.lang)
    : "en";
}
export function Photo({
  asset,
  category,
  className = "",
}: {
  asset?: ImageAsset;
  category: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const t = messages(safeLocale());
  const path = asset?.src || "";
  if (
    failed ||
    !asset ||
    !/^\/api\/demo-images\/[a-f0-9-]{36}$|^\/images\/[\w.-]+$|^https:\/\//.test(
      path,
    )
  )
    return (
      <span className={"farmPhoto fallback " + className}>
        <Tractor />
        <small>
          {translateCategory(t, category, category)} ·{" "}
          {t.farmer.imageUnavailable}
        </small>
      </span>
    );
  return (
    <span className={"farmPhoto " + className}>
      <Image
        src={path}
        unoptimized={
          path.startsWith("https:") || path.startsWith("/api/demo-images/")
        }
        alt={asset.alt}
        fill
        sizes="(max-width:650px) 90vw,(max-width:1050px) 48vw,32vw"
        onError={() => setFailed(true)}
      />
    </span>
  );
}
export function Heading({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="farmHeading">
      <div>
        {eyebrow && (
          <div className="kicker">
            <span />
            {eyebrow}
          </div>
        )}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {children}
    </div>
  );
}
export function Empty({
  title,
  text,
  href,
  label,
}: {
  title: string;
  text: string;
  href?: string;
  label?: string;
}) {
  return (
    <div className="farmEmpty">
      <h3>{title}</h3>
      <p>{text}</p>
      {href && (
        <Link className="textbtn" href={href}>
          {label} <ArrowUpRight size={15} />
        </Link>
      )}
    </div>
  );
}
export function SelectItem({
  item,
  kind,
}: {
  item: Listing;
  kind: "saved" | "compare";
}) {
  const { data, t, change, busy } = useFarm();
  const f = t.farmer;
  const yes = data.selected.some(
    (s) => s.kind === kind && s.item.id === item.id,
  );
  const Icon = kind === "saved" ? Heart : GitCompareArrows;
  const title =
    kind === "saved"
      ? yes
        ? f.unsave
        : f.save
      : yes
        ? f.removeFromComparison
        : f.compare;
  return (
    <button
      className={"selectItem " + (yes ? "chosen" : "")}
      aria-label={title + " " + item.name}
      title={title}
      aria-pressed={yes}
      disabled={busy}
      onClick={() =>
        change(
          kind,
          { id: item.id, on: !yes },
          kind === "saved"
            ? yes
              ? f.equipmentUnsavedToast
              : f.equipmentSavedToast
            : f.comparisonUpdatedToast,
        )
      }
    >
      <Icon
        size={17}
        fill={yes && kind === "saved" ? "currentColor" : "none"}
      />
    </button>
  );
}
export function Card({ item: e }: { item: Listing }) {
  const { t } = useFarm();
  const f = t.farmer;
  return (
    <article className="machine">
      <div className="machinePic">
        <Link href={"/farmer/equipment/" + e.id} aria-label={e.name}>
          <Photo asset={e.images[0]} category={e.category} />
        </Link>
        <SelectItem item={e} kind="saved" />
        <span className="machineTag">
          {translateCategory(t, e.category, e.category_label)}
        </span>
      </div>
      <div className="machineText">
        <div className="machineMeta">
          <span>{translateCondition(t, e.condition)}</span>
          <span>
            <Star size={12} />
            {e.rating ?? f.newRating}{" "}
            {e.review_count > 0 ? "(" + e.review_count + ")" : ""}
          </span>
        </div>
        <h3>
          <Link href={"/farmer/equipment/" + e.id}>{e.name}</Link>
        </h3>
        <small>
          {e.brand} · {e.model}{" "}
          {Object.entries(e.specs)
            .slice(0, 1)
            .map(([label, value]) => (
              <span key={label}>
                · {label} {value}
              </span>
            ))}
        </small>
        <p>
          <MapPin size={14} />
          {e.village}
          {e.distance != null
            ? " · " + formatMsg(f.approxKm, { km: e.distance.toFixed(1) })
            : ""}
        </p>
        <small>
          {e.available ? f.availableToday : f.unavailableToday}
          {e.verified ? " · " + f.verifiedOwner : ""}
        </small>
        <div className="machineFoot">
          <span>
            <b>{money(e.rate)}</b> {t.common.perDay}
          </span>
          <SelectItem item={e} kind="compare" />
          <Link
            className="roundLink"
            aria-label={e.name}
            href={"/farmer/equipment/" + e.id}
          >
            <ArrowUpRight size={16} />
          </Link>
        </div>
      </div>
    </article>
  );
}
export function SectionTitle({
  title,
  href,
  label,
}: {
  title: string;
  href?: string;
  label?: string;
}) {
  const t = messages(safeLocale());
  return (
    <div className="farmSectionHead">
      <h2>{title}</h2>
      {href && (
        <Link href={href}>
          {label ?? t.common.viewAll} <ArrowUpRight size={14} />
        </Link>
      )}
    </div>
  );
}
export function StatusPill({ status }: { status: string }) {
  const t = messages(safeLocale());
  return (
    <span className={"statusPill " + status.toLowerCase()}>
      {translateStatus(t, status)}
    </span>
  );
}
