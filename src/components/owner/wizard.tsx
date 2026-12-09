"use client";
import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Upload, ArrowLeft, ArrowRight, X, ImagePlus } from "lucide-react";
import { useOwner } from "./context";
import { Heading, Photo } from "../farmer/shared";
import {
  newForm,
  specFields,
  categoryPhoto,
  listingSchema,
  type FleetItem,
  type ListingForm,
} from "@/lib/owner/model";
import { money } from "@/lib/farmer/types";
import {
  formatMsg,
  translateCategory,
  translateCondition,
  translateStatus,
} from "@/i18n";
export function ListingPreview({ f }: { f: ListingForm }) {
  const { t } = useOwner();
  const wz = t.owner.wizard;
  return (
    <div className="wizardPreview">
      <Photo asset={f.images[0]} category={f.category} />
      <div className="kicker">
        {translateCategory(t, f.category, f.category)} ·{" "}
        {translateCondition(t, f.condition)}
      </div>
      <h2>{f.name || wz.previewDefaultTitle}</h2>
      <p>
        {f.brand} · {f.model} {f.year} · {f.village}, {f.district}
      </p>
      <p>{f.description}</p>
      <dl className="specList">
        {Object.entries({
          ...f.specs,
          [wz.rentalRateLabel]: money(f.rate) + " " + t.common.perDay,
          [wz.minRentalLabel]: f.min_days + " " + wz.daysSuffix,
          [wz.depositLabel]: money(f.deposit),
          [wz.fuelLabel]: f.fuel,
          [wz.operatorLabel]:
            f.operator == null
              ? wz.selfOperated
              : money(f.operator) + " " + t.common.perDay,
          [wz.collectionLabel]:
            (f.pickup ? wz.pickupWord : "") +
            (f.delivery != null ? wz.deliveryWord + money(f.delivery) : ""),
          [wz.serviceAreaLabel]: [f.taluka, f.district, f.state].join(", "),
          [wz.listingStatusLabel]: translateStatus(t, f.listing_status),
          ...(f.start ? { [wz.blockedDatesLabel]: f.start + " – " + f.end } : {}),
        }).map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
export function Wizard({ item }: { item?: FleetItem }) {
  const { w, demo, t, change, busy } = useOwner(),
    wz = t.owner.wizard,
    router = useRouter();
  const slot = item?.id || "new",
    key = "fe-draft:" + w.profile.owner + ":" + slot;
  const saved = w.drafts[slot];
  const [f, F] = useState<ListingForm>(saved?.form ?? newForm(w.profile, item)),
    [step, S] = useState(saved?.step ?? 0),
    [err, E] = useState(""),
    [upload, U] = useState(false),
    [ready, R] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const d = JSON.parse(localStorage.getItem(key) || "null");
        if (d?.form && typeof d.step === "number") {
          F(d.form);
          S(d.step);
        }
      } catch {}
      R(true);
    }, 0);
    return () => clearTimeout(timer);
  }, [key]);
  useEffect(() => {
    if (ready) localStorage.setItem(key, JSON.stringify({ form: f, step }));
  }, [key, f, step, ready]);
  function set<K extends keyof ListingForm>(k: K, v: ListingForm[K]) {
    F((p) => ({ ...p, [k]: v }));
    E("");
  }
  const text = (
    k:
      | "name"
      | "brand"
      | "model"
      | "year"
      | "village"
      | "taluka"
      | "district"
      | "state"
      | "lat"
      | "lng"
      | "fuel"
      | "radius",
    label: string,
    required = true,
    type = "text",
  ) => (
    <label key={k}>
      {label}
      <input
        required={required}
        type={type}
        step={type === "number" ? "any" : undefined}
        maxLength={200}
        value={f[k]}
        onChange={(e) => set(k, e.target.value)}
      />
    </label>
  );
  const price = (
    k: "rate" | "deposit" | "delivery" | "operator",
    label: string,
  ) => (
    <label>
      {label}
      <input
        required={k === "rate"}
        type="number"
        min={k === "rate" ? 0.01 : 0}
        step=".01"
        value={(f[k] ?? 0) / 100 || ""}
        placeholder="0"
        onChange={(e) => set(k, Math.round(Number(e.target.value) * 100))}
      />
    </label>
  );
  async function photos(files: FileList | null) {
    if (!files) return;
    if (files.length + f.images.length > 6) {
      E(wz.errors.maxPhotos);
      return;
    }
    U(true);
    E("");
    try {
      for (const blob of Array.from(files)) {
        if (
          blob.size > 4 * 1024 * 1024 ||
          !["image/jpeg", "image/png", "image/webp"].includes(blob.type)
        )
          throw Error(wz.errors.invalidFile);
        const response = await fetch(
          demo ? "/api/demo-images" : "/api/owner-images",
          {
            method: "POST",
            body: blob,
          },
        );
        const r = await response.json();
        if (!response.ok) throw Error(r.error);
        F((prev) => ({
          ...prev,
          images: [
            ...prev.images,
            { src: r.src, alt: prev.name + " equipment photograph" },
          ],
        }));
      }
    } catch (e) {
      E(e instanceof Error ? e.message : wz.errors.uploadFailed);
    } finally {
      U(false);
      if (file.current) file.current.value = "";
    }
  }
  async function advance() {
    if (step === 1 && !Object.values(f.specs).some(Boolean))
      return E(wz.errors.enterSpecs);
    if (step === 2 && !f.images.length) return E(wz.errors.choosePhoto);
    if (step === 3 && !f.pickup && f.delivery == null)
      return E(wz.errors.offerCollection);
    if (step === 6) {
      const valid = listingSchema.safeParse(f);
      if (!valid.success)
        return E(
          valid.error.issues
            .map((i) => i.path.join(" ") + ": " + i.message)
            .join(" · "),
        );
      const r = await change(
        "listing",
        { id: item?.id, body: f },
        item ? wz.listingUpdatedToast : wz.listingPublishedToast,
      );
      if (r.error) return E(r.error);
      localStorage.removeItem(key);
      router.push("/owner/equipment/" + r.id + "?saved=1");
      return;
    }
    const next = step + 1;
    const r = await change(
      "draft",
      { slot, body: { form: f, step: next } },
      wz.draftSavedToast,
    );
    if (!r.error) {
      S(next);
      E("");
    } else E(r.error);
  }
  return (
    <>
      <Heading
        eyebrow={wz.eyebrow}
        title={item ? wz.editTitle : wz.addTitle}
        description={formatMsg(wz.stepDesc, {
          step: step + 1,
          label: wz.steps[step],
        })}
      />
      <nav className="wizardSteps" aria-label={wz.progressAria}>
        {wz.steps.map((s, i) => (
          <button
            type="button"
            disabled={i > step || busy}
            aria-current={i === step ? "step" : undefined}
            onClick={() => {
              S(i);
              E("");
            }}
            key={s}
          >
            {s}
          </button>
        ))}
      </nav>
      <form
        className="farmPanel wizard"
        onSubmit={(e) => {
          e.preventDefault();
          void advance();
        }}
      >
        <div className="wizardStep" key={step}>
          <h2>{wz.steps[step]}</h2>
          {step === 0 && (
            <div className="farmFields">
              {text("name", wz.nameLabel)}
              <label>
                {wz.categoryLabel}
                <select
                  value={f.category}
                  onChange={(e) =>
                    F({ ...f, category: e.target.value, specs: {} })
                  }
                >
                  {w.categories.map((c) => (
                    <option value={c.slug} key={c.slug}>
                      {translateCategory(t, c.slug, c.label)}
                    </option>
                  ))}
                </select>
              </label>
              {text("brand", wz.brandLabel)}
              {text("model", wz.modelLabel)}
              {text("year", wz.yearLabel, false, "number")}
              <label>
                {wz.conditionLabel}
                <select
                  value={f.condition}
                  onChange={(e) =>
                    set("condition", e.target.value as ListingForm["condition"])
                  }
                >
                  {["Good", "Excellent", "Fair"].map((v) => (
                    <option key={v} value={v}>
                      {translateCondition(t, v)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="fullField">
                {wz.descriptionLabel}
                <textarea
                  required
                  minLength={5}
                  maxLength={3000}
                  value={f.description}
                  onChange={(e) => set("description", e.target.value)}
                />
              </label>
            </div>
          )}
          {step === 1 && (
            <div className="farmFields">
              {(item && item.category === f.category
                ? Object.keys(item.specs)
                : specFields[f.category] || [wz.specPlaceholder]
              ).map((k) => (
                <label key={k}>
                  {k}
                  <input
                    required
                    maxLength={150}
                    type={k.includes("(") || k === "Rows" ? "number" : "text"}
                    min=".01"
                    step={k === "Rows" ? "1" : "any"}
                    value={f.specs[k] || ""}
                    onChange={(e) =>
                      set("specs", { ...f.specs, [k]: e.target.value })
                    }
                  />
                </label>
              ))}
            </div>
          )}
          {step === 2 && (
            <>
              <div
                className="photoDrop"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (!upload) void photos(e.dataTransfer.files);
                }}
              >
                <Upload />
                <strong>{upload ? wz.storingPhotos : wz.dropPhotos}</strong>
                <small>{demo ? wz.demoStorageHint : wz.prodStorageHint}</small>
                <input
                  ref={file}
                  aria-label={wz.uploadAria}
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  disabled={upload}
                  onChange={(e) => photos(e.target.files)}
                />
              </div>
              <button
                type="button"
                className="farmBtn"
                disabled={upload || f.images.length >= 6}
                onClick={() =>
                  set("images", [...f.images, categoryPhoto(f.category)])
                }
              >
                <ImagePlus size={16} />
                {wz.useCategoryPhoto}
              </button>
              <div className="uploadGrid">
                {f.images.map((im, i) => (
                  <div key={im.src + i}>
                    <Photo asset={im} category={f.category} />
                    <small>
                      {i === 0
                        ? wz.coverPhoto
                        : formatMsg(wz.photoN, { n: i + 1 })}
                    </small>
                    <div className="farmActions">
                      <button
                        type="button"
                        disabled={!i}
                        aria-label={formatMsg(wz.moveEarlierAria, { n: i + 1 })}
                        onClick={() => {
                          const a = [...f.images];
                          [a[i - 1], a[i]] = [a[i], a[i - 1]];
                          set("images", a);
                        }}
                      >
                        <ArrowLeft size={15} />
                      </button>
                      <button
                        type="button"
                        disabled={i === 0}
                        onClick={() =>
                          set("images", [
                            im,
                            ...f.images.filter((_, j) => j !== i),
                          ])
                        }
                      >
                        {wz.setCover}
                      </button>
                      <button
                        type="button"
                        aria-label={formatMsg(wz.removePhotoAria, { n: i + 1 })}
                        onClick={() => {
                          set(
                            "images",
                            f.images.filter((_, j) => j !== i),
                          );
                          if (
                            !demo &&
                            im.src.startsWith("https://") &&
                            !item?.images.some((orig) => orig.src === im.src)
                          ) {
                            void fetch("/api/owner-images", {
                              method: "DELETE",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ src: im.src }),
                            });
                          }
                        }}
                      >
                        <X size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
          {step === 3 && (
            <>
              <div className="farmFields">
                {price("rate", wz.dailyRateInr)}
                {price("deposit", wz.depositInr)}
                <label>
                  {wz.minDaysLabel}
                  <input
                    type="number"
                    min="1"
                    max="366"
                    required
                    value={f.min_days || ""}
                    onChange={(e) => set("min_days", +e.target.value)}
                  />
                </label>
                {text("fuel", wz.fuelRespLabel)}
              </div>
              {(["pickup", "delivery", "operator"] as const).map((k) => (
                <div key={k}>
                  <label className="farmCheck">
                    <input
                      type="checkbox"
                      checked={k === "pickup" ? f.pickup : f[k] != null}
                      onChange={(e) =>
                        k === "pickup"
                          ? set(k, e.target.checked)
                          : set(k, e.target.checked ? 0 : null)
                      }
                    />
                    {k === "pickup"
                      ? wz.pickupAvailable
                      : k === "delivery"
                        ? wz.offerDelivery
                        : wz.offerOperator}
                  </label>
                  {k !== "pickup" &&
                    f[k] != null &&
                    price(
                      k,
                      k === "operator"
                        ? wz.operatorChargeInr
                        : wz.deliveryChargeInr,
                    )}
                </div>
              ))}
            </>
          )}
          {step === 4 && (
            <div className="farmFields">
              {text("village", wz.villageLabel)}
              {text("taluka", wz.talukaLabel)}
              {text("district", wz.districtLabel)}
              {text("state", wz.stateLabel)}
              {text("lat", wz.latLabel, false, "number")}
              {text("lng", wz.lngLabel, false, "number")}
              {f.delivery != null &&
                text("radius", wz.radiusLabel, false, "number")}
            </div>
          )}
          {step === 5 && (
            <>
              <label>
                {wz.availabilityLabel}
                <select
                  value={f.listing_status}
                  onChange={(e) =>
                    set(
                      "listing_status",
                      e.target.value as ListingForm["listing_status"],
                    )
                  }
                >
                  {["Published", "Paused", "Maintenance", "Archived"].map(
                    (s) => (
                      <option key={s} value={s}>
                        {translateStatus(t, s)}
                      </option>
                    ),
                  )}
                </select>
              </label>
              <div className="farmFields">
                <label>
                  {wz.blockFromLabel}
                  <input
                    type="date"
                    min={w.today}
                    value={f.start}
                    onChange={(e) => set("start", e.target.value)}
                  />
                </label>
                <label>
                  {wz.blockUntilLabel}
                  <input
                    type="date"
                    required={!!f.start}
                    min={f.start || w.today}
                    value={f.end}
                    onChange={(e) => set("end", e.target.value)}
                  />
                </label>
              </div>
              <label>
                {wz.blockReasonLabel}
                <select
                  value={f.block_reason}
                  onChange={(e) =>
                    set(
                      "block_reason",
                      e.target.value as ListingForm["block_reason"],
                    )
                  }
                >
                  <option value="Owner block">{wz.ownerBlockOption}</option>
                  <option value="Maintenance">{wz.maintenanceOption}</option>
                </select>
              </label>
              {item && (
                <Link href={"/owner/calendar?item=" + item.id}>
                  {wz.reviewReservations}
                </Link>
              )}
            </>
          )}
          {step === 6 && <ListingPreview f={f} />}
        </div>
        {err && <p role="alert">{err}</p>}
        <div className="wizardControls">
          <button
            type="button"
            className="farmBtn"
            disabled={!step || busy}
            onClick={() => S(step - 1)}
          >
            {t.common.back}
          </button>
          <button
            type="button"
            className="farmBtn"
            disabled={busy || upload}
            onClick={() =>
              change("draft", { slot, body: { form: f, step } }, wz.draftSavedToast)
            }
          >
            {wz.saveDraft}
          </button>
          <button className="btn forest" disabled={busy || upload}>
            {step === 6
              ? item
                ? wz.saveListing
                : wz.publishListing
              : wz.continueBtn}
            <ArrowRight size={15} />
          </button>
        </div>
      </form>
    </>
  );
}
