"use client";
import { useRef, useState, useTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Search,
  SlidersHorizontal,
  Grid2X2,
  List,
  ChevronRight,
  X,
  ChevronLeft,
} from "lucide-react";
import { Card, Empty, Heading } from "./shared";
import { AiDiscovery } from "./ai-discovery";
import { useFarm } from "./shell";
import { filterNames, type Filters } from "@/lib/farmer/types";
import {
  formatMsg,
  translateCategory,
  translateCondition,
} from "@/i18n";
export function Market({ filters }: { filters: Filters }) {
  const { data: w, demo, t } = useFarm(),
    m = t.farmer.market,
    router = useRouter(),
    [pending, transition] = useTransition(),
    dialog = useRef<HTMLDialogElement>(null),
    timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [query, setQuery] = useState(filters.q || "");
  const searchInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (document.activeElement === searchInput.current) return;
    const id = setTimeout(() => setQuery(filters.q || ""), 0);
    return () => clearTimeout(id);
  }, [filters.q]);
  useEffect(() => () => clearTimeout(timer.current), []);
  const url = (updates: Filters, resetPage = true) => {
    const values = { ...filters, ...updates };
    if (resetPage) delete values.page;
    return (
      "/farmer/equipment?" +
      new URLSearchParams(
        Object.entries(values).filter(([, v]) => !!v),
      ).toString()
    );
  };
  const go = (updates: Filters) => {
    clearTimeout(timer.current);
    const params = new URLSearchParams(window.location.search);
    for (const [name, value] of Object.entries(updates)) {
      if (value) params.set(name, value);
      else params.delete(name);
    }
    params.delete("page");
    transition(() =>
      router.replace("/farmer/equipment?" + params, { scroll: false }),
    );
  };
  const page = Number(filters.page || 1);
  const filterLabel = (k: string) =>
    m.filterNames[k as keyof typeof m.filterNames] ?? filterNames[k] ?? k;
  const chipValue = (k: string, v: string) => {
    if (k === "category") return translateCategory(t, v, v);
    if (k === "condition") return translateCondition(t, v);
    if (v === "yes") return t.common.yes;
    return v;
  };
  return (
    <>
      <Heading
        eyebrow={m.eyebrow}
        title={m.title}
        description={demo ? m.demoDesc : m.prodDesc}
      />
      <AiDiscovery
        today={w.today}
        categories={w.categories}
        onApplyFilters={go}
      />
      <div className="marketBar">
        <label className="marketSearch">
          <Search size={18} />
          <input
            aria-label={m.searchAria}
            ref={searchInput}
            value={query}
            placeholder={m.searchPlaceholder}
            onChange={(e) => {
              const v = e.target.value;
              setQuery(v);
              clearTimeout(timer.current);
              timer.current = setTimeout(() => go({ q: v }), 320);
            }}
          />
        </label>
        <button className="farmBtn" onClick={() => dialog.current?.showModal()}>
          <SlidersHorizontal size={17} /> {m.filtersButton}
        </button>
      </div>
      <div className="farmTabs" aria-label={m.categoriesAria}>
        {[{ slug: "", label: m.allEquipment }, ...w.categories].map((c) => (
          <Link
            className={(filters.category || "") === c.slug ? "selected" : ""}
            key={c.slug}
            href={url({ category: c.slug })}
            scroll={false}
          >
            {c.slug ? translateCategory(t, c.slug, c.label) : c.label}
          </Link>
        ))}
      </div>
      <div className="chips">
        {Object.entries(filters)
          .filter(([k]) => filterNames[k])
          .map(([k, v]) => (
            <Link key={k} href={url({ [k]: "" })} scroll={false}>
              {filterLabel(k)} · {chipValue(k, v)}
              <X size={12} />
            </Link>
          ))}
        {Object.keys(filters).length > 0 && (
          <Link href="/farmer/equipment">{m.resetAll}</Link>
        )}
      </div>
      <div className="resultBar">
        <strong role="status">
          {pending
            ? m.searching
            : formatMsg(
                w.results.count === 1 ? m.listingSingular : m.listingPlural,
                { n: w.results.count },
              )}
        </strong>
        <select
          aria-label={m.sortAria}
          value={filters.sort || "nearest"}
          onChange={(e) => go({ sort: e.target.value })}
        >
          {(
            [
              ["nearest", m.sortOptions.nearest],
              ["low", m.sortOptions.low],
              ["high", m.sortOptions.high],
              ["rating", m.sortOptions.rating],
              ["new", m.sortOptions.new],
            ] as const
          ).map(([k, text]) => (
            <option key={k} value={k}>
              {text}
            </option>
          ))}
        </select>
        <Link
          aria-label={m.gridView}
          aria-pressed={filters.view !== "list"}
          href={url({ view: "grid" }, false)}
        >
          <Grid2X2 size={17} />
        </Link>
        <Link
          aria-label={m.listView}
          aria-pressed={filters.view === "list"}
          href={url({ view: "list" }, false)}
        >
          <List size={18} />
        </Link>
      </div>
      {filters.km && w.profile.lat == null && <p>{m.coordsDistanceNote}</p>}
      {w.results.items.length ? (
        <div
          aria-busy={pending}
          className={
            "machineGrid " + (filters.view === "list" ? "listView" : "")
          }
        >
          {w.results.items.map((e) => (
            <Card key={e.id} item={e} />
          ))}
        </div>
      ) : (
        <Empty
          title={m.noMatchTitle}
          text={m.noMatchText}
          href="/farmer/equipment"
          label={m.clearFilters}
        />
      )}
      {w.results.count > 12 && (
        <nav className="pagination" aria-label="Results pages">
          {page > 1 && (
            <Link href={url({ page: String(page - 1) }, false)}>
              <ChevronLeft size={16} /> {t.common.previous}
            </Link>
          )}
          <span>
            {formatMsg(m.pageOf, {
              page,
              total: Math.ceil(w.results.count / 12),
            })}
          </span>
          {page * 12 < w.results.count && (
            <Link href={url({ page: String(page + 1) }, false)}>
              {t.common.next} <ChevronRight size={16} />
            </Link>
          )}
        </nav>
      )}
      <dialog
        key={JSON.stringify(filters)}
        ref={dialog}
        className="filterDialog"
        aria-label={m.filterDialogAria}
      >
        <div className="farmSectionHead">
          <h2>{m.filterTitle}</h2>
          <button
            className="iconbtn"
            aria-label={m.closeFilters}
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const vals = Object.fromEntries(new FormData(form)) as Filters;
            if (vals.start && vals.end && vals.end < vals.start) {
              (
                form.elements.namedItem("end") as HTMLInputElement
              ).setCustomValidity(m.endBeforeStart);
              form.reportValidity();
              return;
            }
            if (vals.min && vals.max && Number(vals.max) < Number(vals.min)) {
              (
                form.elements.namedItem("max") as HTMLInputElement
              ).setCustomValidity(m.maxBelowMin);
              form.reportValidity();
              return;
            }
            dialog.current?.close();
            go({
              ...vals,
              delivery: vals.delivery || "",
              operator: vals.operator || "",
              verified: vals.verified || "",
            });
          }}
          onInput={(e) => {
            const fields = e.currentTarget.elements;
            for (const k of ["end", "max"])
              (fields.namedItem(k) as HTMLInputElement).setCustomValidity("");
          }}
        >
          <div className="farmFields">
            <label>
              {m.localityLabel}
              <input name="location" defaultValue={filters.location} />
            </label>
            <label>
              {m.maxDistanceLabel}
              <input
                name="km"
                type="number"
                min="0"
                step=".1"
                defaultValue={filters.km}
              />
            </label>
            {["min", "max", "start", "end"].map((k) => (
              <label key={k}>
                {filterLabel(k)}
                <input
                  type={k === "start" || k === "end" ? "date" : "number"}
                  min={k === "start" || k === "end" ? w.today : "0"}
                  name={k}
                  defaultValue={filters[k]}
                />
              </label>
            ))}
            <label>
              {m.conditionLabel}
              <select name="condition" defaultValue={filters.condition}>
                <option value="">{m.anyCondition}</option>
                {["Excellent", "Good", "Fair"].map((s) => (
                  <option key={s} value={s}>
                    {translateCondition(t, s)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {m.minRatingLabel}
              <select name="rating" defaultValue={filters.rating}>
                <option value="">{m.anyRating}</option>
                {[1, 2, 3, 4, 5].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          </div>
          {["delivery", "operator", "verified"].map((k) => (
            <label className="farmCheck" key={k}>
              <input
                type="checkbox"
                name={k}
                value="yes"
                defaultChecked={filters[k] === "yes"}
              />
              {filterLabel(k)}
            </label>
          ))}
          <button className="btn forest">{m.applyFilters}</button>
        </form>
      </dialog>
    </>
  );
}
