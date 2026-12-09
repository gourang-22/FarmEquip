"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  Mic,
  Square,
  X,
  ArrowUpRight,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Search,
} from "lucide-react";
import { Photo } from "./shared";
import { useFarm } from "./shell";
import { money, type Filters } from "@/lib/farmer/types";
import {
  formatMsg,
  speechLocale,
  translateCategory,
  translateCondition,
} from "@/i18n";
import type {
  AiAssistResponse,
  AiFailureResponse,
  AiSearchResponse,
  GroundedRecommendation,
} from "@/lib/ai/discovery";

type SpeechRecInstance = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type SpeechRecCtor = new () => SpeechRecInstance;

const speechLanguages = [
  { code: "en-IN", label: "English (India)" },
  { code: "hi-IN", label: "हिन्दी (Hindi)" },
  { code: "mr-IN", label: "मराठी (Marathi)" },
] as const;

function RecommendationCard({
  rec,
  isAlternative,
}: {
  rec: GroundedRecommendation;
  isAlternative?: boolean;
}) {
  const { t } = useFarm();
  const ai = t.farmer.ai;
  const e = rec.listing;
  return (
    <article className="aiRecCard">
      <div className="aiRecHead">
        <Photo asset={e.images[0]} category={e.category} />
        <div>
          <small>
            {translateCategory(t, e.category, e.category_label)} · {e.village},{" "}
            {e.district}
          </small>
          <h3>
            <Link href={"/farmer/equipment/" + e.id}>{e.name}</Link>
          </h3>
          <small>
            {e.brand} · {e.model} · {translateCondition(t, e.condition)}
            {e.rating != null ? ` · ${e.rating} ★ (${e.review_count})` : ""}
          </small>
        </div>
        <div className="aiRecPrice">
          <b>{money(e.rate)}</b>
          <small>{t.common.perDay}</small>
        </div>
      </div>

      <p className="aiRecReason">{rec.reason}</p>

      {isAlternative && rec.relaxedRequirements.length > 0 && (
        <div className="aiRelaxed" aria-label={ai.relaxedAria}>
          {rec.relaxedRequirements.map((note) => (
            <span key={note}>{note}</span>
          ))}
        </div>
      )}

      <div className="aiRecFoot">
        <small>
          {e.available ? t.farmer.availableToday : ai.checkCalendar}
          {rec.estimatedQuote && (
            <>
              {" · "}
              {formatMsg(
                rec.quoteMode === "indicative_duration"
                  ? ai.indicativeTotal
                  : ai.exactTotal,
                { days: rec.estimatedQuote.days },
              )}{" "}
              <strong>{money(rec.estimatedQuote.total)}</strong>
            </>
          )}
        </small>
        <Link className="textbtn" href={"/farmer/equipment/" + e.id}>
          {ai.viewAndRequest} <ArrowUpRight size={14} />
        </Link>
      </div>
    </article>
  );
}

export function AiDiscovery({
  today,
  categories,
  onApplyFilters,
}: {
  today: string;
  categories: { slug: string; label: string }[];
  onApplyFilters: (updates: Filters) => void;
}) {
  const { locale, t } = useFarm();
  const ai = t.farmer.ai;
  const m = t.farmer.market;

  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"search" | "assist">("search");

  const [query, setQuery] = useState("");
  const [speechLang, setSpeechLang] = useState<string>(speechLocale(locale));
  const [speechSupported, setSpeechSupported] = useState<boolean | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const recognitionRef = useRef<SpeechRecInstance | null>(null);
  const priorQueryRef = useRef("");

  const [searchBusy, setSearchBusy] = useState(false);
  const [searchRes, setSearchRes] = useState<AiSearchResponse | null>(null);
  const [searchFail, setSearchFail] = useState<AiFailureResponse | null>(null);
  const [editedFilters, setEditedFilters] = useState<Filters>({});

  const [task, setTask] = useState("");
  const [acreage, setAcreage] = useState("");
  const [budget, setBudget] = useState("");
  const [location, setLocation] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [duration, setDuration] = useState("");
  const [delivery, setDelivery] = useState(false);
  const [operator, setOperator] = useState(false);
  const [assistBusy, setAssistBusy] = useState(false);
  const [assistRes, setAssistRes] = useState<AiAssistResponse | null>(null);
  const [assistFail, setAssistFail] = useState<AiFailureResponse | null>(null);

  useEffect(() => {
    const id = setTimeout(() => setSpeechLang(speechLocale(locale)), 0);
    return () => clearTimeout(id);
  }, [locale]);

  useEffect(() => {
    const win = window as Window & {
      SpeechRecognition?: SpeechRecCtor;
      webkitSpeechRecognition?: SpeechRecCtor;
    };
    const supported = !!(win.SpeechRecognition || win.webkitSpeechRecognition);
    const id = setTimeout(() => setSpeechSupported(supported), 0);
    return () => {
      clearTimeout(id);
      recognitionRef.current?.abort();
    };
  }, []);

  function startVoice() {
    setVoiceError("");
    const win = window as Window & {
      SpeechRecognition?: SpeechRecCtor;
      webkitSpeechRecognition?: SpeechRecCtor;
    };
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Ctor) {
      setSpeechSupported(false);
      return;
    }
    try {
      recognitionRef.current?.abort();
      const rec = new Ctor();
      rec.lang = speechLang;
      rec.interimResults = true;
      rec.continuous = false;
      priorQueryRef.current = query;
      rec.onresult = (ev) => {
        const parts: string[] = [];
        for (let i = 0; i < ev.results.length; i++) {
          parts.push(ev.results[i][0]?.transcript || "");
        }
        const transcript = parts.join(" ").trim();
        if (transcript) setQuery(transcript);
      };
      rec.onerror = (ev) => {
        setListening(false);
        const map: Record<string, string> = {
          "not-allowed": ai.micDenied,
          "service-not-allowed": ai.speechDenied,
          "no-speech": ai.noSpeech,
          "audio-capture": ai.noMic,
          network: ai.speechNetwork,
        };
        if (ev.error !== "aborted") {
          setVoiceError(map[ev.error] || ai.speechGeneric);
        }
      };
      rec.onend = () => {
        setListening(false);
      };
      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      setVoiceError(ai.micStartFailed);
    }
  }

  function stopVoice(cancel: boolean) {
    const rec = recognitionRef.current;
    if (!rec) return;
    if (cancel) {
      rec.abort();
      setQuery(priorQueryRef.current);
    } else {
      rec.stop();
    }
    setListening(false);
  }

  async function runSearch(inputQuery = query) {
    const trimmed = inputQuery.trim();
    if (trimmed.length < 2) {
      setSearchFail({
        ok: false,
        fallback: true,
        code: "bad_request",
        error: ai.minCharsError,
      });
      return;
    }
    setSearchBusy(true);
    setSearchFail(null);
    try {
      const res = await fetch("/api/farmer/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "search", query: trimmed, locale }),
      });
      const data = (await res.json()) as AiSearchResponse | AiFailureResponse;
      if (!res.ok || !data.ok) {
        setSearchRes(null);
        setSearchFail(
          !data.ok
            ? data
            : {
                ok: false,
                fallback: true,
                code: "unavailable",
                error: ai.unavailableSearch,
              },
        );
        return;
      }
      setSearchRes(data);
      setEditedFilters(data.filters);
      onApplyFilters({
        q: "",
        category: "",
        location: "",
        min: "",
        max: "",
        start: "",
        end: "",
        delivery: "",
        operator: "",
        ...data.filters,
      });
    } catch {
      setSearchRes(null);
      setSearchFail({
        ok: false,
        fallback: true,
        code: "unavailable",
        error: ai.unreachableSearch,
      });
    } finally {
      setSearchBusy(false);
    }
  }

  function removeInterpretedFilter(key: string) {
    const next = { ...editedFilters };
    delete next[key];
    setEditedFilters(next);
    onApplyFilters({ ...next, [key]: "" });
  }

  async function runAssist(e: React.FormEvent) {
    e.preventDefault();
    if (task.trim().length < 2) return;
    setAssistBusy(true);
    setAssistFail(null);
    try {
      const res = await fetch("/api/farmer/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "assist",
          task: task.trim(),
          acreage: acreage ? Number(acreage) : null,
          budgetInr: budget ? Number(budget) : null,
          location: location.trim() || null,
          start: start || null,
          end: end || null,
          durationDays: duration ? Number(duration) : null,
          delivery,
          operator,
          locale,
        }),
      });
      const data = (await res.json()) as AiAssistResponse | AiFailureResponse;
      if (!res.ok || !data.ok) {
        setAssistRes(null);
        setAssistFail(
          !data.ok
            ? data
            : {
                ok: false,
                fallback: true,
                code: "unavailable",
                error: ai.assistUnavailable,
              },
        );
        return;
      }
      setAssistRes(data);
    } catch {
      setAssistRes(null);
      setAssistFail({
        ok: false,
        fallback: true,
        code: "unavailable",
        error: ai.assistUnreachable,
      });
    } finally {
      setAssistBusy(false);
    }
  }

  return (
    <section className="aiDiscovery" aria-label={ai.sectionAria}>
      <div className="aiBanner">
        <div>
          <span className="aiBadge">
            <Sparkles size={14} /> {ai.badge}
          </span>
          <p>{ai.bannerText}</p>
        </div>
        <button
          type="button"
          className="farmBtn aiToggle"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <Sparkles size={15} />
          {open ? ai.hideButton : ai.showButton}
          {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </button>
      </div>

      {open && (
        <div className="aiWorkspace">
          <div className="farmTabs" role="tablist" aria-label={ai.modeAria}>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "search"}
              className={tab === "search" ? "selected" : ""}
              onClick={() => setTab("search")}
            >
              {ai.tabSearch}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "assist"}
              className={tab === "assist" ? "selected" : ""}
              onClick={() => setTab("assist")}
            >
              {ai.tabAssist}
            </button>
          </div>

          {tab === "search" ? (
            <div className="aiSearchBox">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void runSearch();
                }}
              >
                <label>
                  {ai.queryLabel}
                  <textarea
                    rows={2}
                    maxLength={400}
                    value={query}
                    placeholder={ai.queryPlaceholder}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </label>

                <div className="aiControls">
                  <div className="aiVoiceBar">
                    <label className="aiInlineLabel">
                      {ai.voiceLangLabel}
                      <select
                        aria-label={ai.voiceLangAria}
                        value={speechLang}
                        disabled={listening || speechSupported === false}
                        onChange={(e) => setSpeechLang(e.target.value)}
                      >
                        {speechLanguages.map((l) => (
                          <option key={l.code} value={l.code}>
                            {l.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    {speechSupported === true && !listening && (
                      <button
                        type="button"
                        className="farmBtn"
                        onClick={startVoice}
                      >
                        <Mic size={16} /> {ai.speak}
                      </button>
                    )}

                    {listening && (
                      <>
                        <span className="aiListening" role="status">
                          <i /> {ai.listening}
                        </span>
                        <button
                          type="button"
                          className="farmBtn"
                          onClick={() => stopVoice(false)}
                        >
                          <Square size={14} /> {ai.stop}
                        </button>
                        <button
                          type="button"
                          className="farmBtn"
                          onClick={() => stopVoice(true)}
                        >
                          <X size={14} /> {ai.cancel}
                        </button>
                      </>
                    )}
                  </div>

                  <button
                    className="btn forest"
                    disabled={searchBusy || query.trim().length < 2}
                  >
                    <Sparkles size={15} />
                    {searchBusy ? ai.interpreting : ai.searchWithAi}
                  </button>
                </div>
              </form>

              {speechSupported === false && (
                <p className="aiNote">{ai.unsupportedVoice}</p>
              )}

              {voiceError && (
                <p className="aiAlert" role="alert">
                  <AlertCircle size={15} /> {voiceError}
                </p>
              )}

              <div className="aiExamples" aria-label="Example searches">
                <small>{ai.tryLabel}</small>
                {ai.examples.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    className="aiExamplePill"
                    onClick={() => {
                      setQuery(ex);
                      void runSearch(ex);
                    }}
                  >
                    {ex}
                  </button>
                ))}
              </div>

              {searchBusy && (
                <div className="aiLoading" aria-busy="true" role="status">
                  <span /> {ai.loadingSearch}
                </div>
              )}

              {searchFail && (
                <div className="aiFallback" role="alert">
                  <div>
                    <AlertCircle size={16} />
                    <span>{searchFail.error}</span>
                  </div>
                  {query.trim() && (
                    <button
                      type="button"
                      className="farmBtn"
                      onClick={() => onApplyFilters({ q: query.trim() })}
                    >
                      <Search size={14} /> {ai.standardSearchBtn}
                    </button>
                  )}
                </div>
              )}

              {searchRes && (
                <div className="aiInterpreted" aria-live="polite">
                  <div className="aiInterpretedHead">
                    <strong>
                      {ai.interpretedPrefix} (
                      {ai.languages[searchRes.interpretation.detectedLanguage]}
                      ): {searchRes.interpretation.summary}
                    </strong>
                    <small>
                      {formatMsg(
                        searchRes.results.count === 1
                          ? ai.matchedSingular
                          : ai.matchedPlural,
                        { n: searchRes.results.count },
                      )}
                    </small>
                  </div>

                  <div className="chips">
                    {Object.entries(editedFilters).map(([k, v]) => {
                      const label =
                        k === "category"
                          ? translateCategory(
                              t,
                              v,
                              categories.find((c) => c.slug === v)?.label || v,
                            )
                          : v === "yes"
                            ? t.common.yes
                            : v;
                      const keyName =
                        m.filterNames[k as keyof typeof m.filterNames] ?? k;
                      return (
                        <button
                          type="button"
                          key={k}
                          className="aiChipBtn"
                          onClick={() => removeInterpretedFilter(k)}
                          title={keyName}
                        >
                          {keyName} · {label} <X size={12} />
                        </button>
                      );
                    })}
                    {searchRes.interpretation.task && (
                      <span className="aiInfoChip">
                        {ai.taskChip} · {searchRes.interpretation.task}
                      </span>
                    )}
                    {searchRes.interpretation.acreage != null && (
                      <span className="aiInfoChip">
                        {ai.areaChip} · {searchRes.interpretation.acreage}{" "}
                        {ai.acresUnit}
                      </span>
                    )}
                    {searchRes.interpretation.durationDays != null && (
                      <span className="aiInfoChip">
                        {ai.durationChip} ·{" "}
                        {searchRes.interpretation.durationDays} {ai.daysUnit}
                      </span>
                    )}
                  </div>
                  {searchRes.notes.map((n) => (
                    <small key={n}>{n}</small>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="aiAssistBox">
              <form onSubmit={runAssist}>
                <div className="farmFields">
                  <label className="fullField">
                    {ai.taskLabel}
                    <input
                      required
                      minLength={2}
                      maxLength={240}
                      value={task}
                      placeholder={ai.taskPlaceholder}
                      onChange={(e) => setTask(e.target.value)}
                    />
                  </label>
                  <label>
                    {ai.acreageLabel}
                    <input
                      type="number"
                      min="0.1"
                      step="0.1"
                      value={acreage}
                      placeholder="5"
                      onChange={(e) => setAcreage(e.target.value)}
                    />
                  </label>
                  <label>
                    {ai.budgetLabel}
                    <input
                      type="number"
                      min="1"
                      step="50"
                      value={budget}
                      placeholder="2000"
                      onChange={(e) => setBudget(e.target.value)}
                    />
                  </label>
                  <label>
                    {ai.locationLabel}
                    <input
                      maxLength={120}
                      value={location}
                      placeholder={ai.locationPlaceholder}
                      onChange={(e) => setLocation(e.target.value)}
                    />
                  </label>
                  <label>
                    {ai.durationLabel}
                    <input
                      type="number"
                      min="1"
                      max="366"
                      value={duration}
                      placeholder="2"
                      onChange={(e) => setDuration(e.target.value)}
                    />
                  </label>
                  <label>
                    {ai.startLabel}
                    <input
                      type="date"
                      min={today}
                      value={start}
                      onChange={(e) => setStart(e.target.value)}
                    />
                  </label>
                  <label>
                    {ai.endLabel}
                    <input
                      type="date"
                      min={start || today}
                      value={end}
                      onChange={(e) => setEnd(e.target.value)}
                    />
                  </label>
                </div>

                <div className="farmActions">
                  <label className="farmCheck">
                    <input
                      type="checkbox"
                      checked={delivery}
                      onChange={(e) => setDelivery(e.target.checked)}
                    />
                    {ai.deliveryNeeded}
                  </label>
                  <label className="farmCheck">
                    <input
                      type="checkbox"
                      checked={operator}
                      onChange={(e) => setOperator(e.target.checked)}
                    />
                    {ai.operatorNeeded}
                  </label>
                </div>

                <div className="aiControls">
                  <button
                    type="button"
                    className="farmBtn"
                    onClick={() => {
                      setTask(ai.sampleTaskValue);
                      setAcreage("4");
                      setBudget("1200");
                      setLocation("Baramati");
                      setDuration("2");
                    }}
                  >
                    {ai.fillSample}
                  </button>
                  <button
                    className="btn forest"
                    disabled={assistBusy || task.trim().length < 2}
                  >
                    <Sparkles size={15} />
                    {assistBusy ? ai.matchingFleet : ai.findSuitable}
                  </button>
                </div>
              </form>

              {assistBusy && (
                <div className="aiLoading" aria-busy="true" role="status">
                  <span /> {ai.loadingAssist}
                </div>
              )}

              {assistFail && (
                <div className="aiFallback" role="alert">
                  <div>
                    <AlertCircle size={16} />
                    <span>{assistFail.error}</span>
                  </div>
                </div>
              )}

              {assistRes && (
                <div className="aiAssistResults" aria-live="polite">
                  <p>
                    <strong>{ai.recommendedCategories}</strong>{" "}
                    {assistRes.recommendedCategories
                      .map((slug) =>
                        translateCategory(
                          t,
                          slug,
                          categories.find((c) => c.slug === slug)?.label ||
                            slug,
                        ),
                      )
                      .join(", ")}{" "}
                    — {assistRes.reasoning}
                  </p>

                  {assistRes.missingInfo.length > 0 && (
                    <div className="aiNote">
                      <strong>{ai.missingDetailsNote}</strong>{" "}
                      {assistRes.missingInfo.join(" · ")}
                    </div>
                  )}

                  {assistRes.recommendations.length > 0 ? (
                    <div className="aiRecGrid">
                      {assistRes.recommendations.map((rec) => (
                        <RecommendationCard key={rec.listing.id} rec={rec} />
                      ))}
                    </div>
                  ) : (
                    <p className="aiNote">{ai.noExactMatchNote}</p>
                  )}

                  {assistRes.alternatives.length > 0 && (
                    <>
                      <h3 className="minorTitle">{ai.smartAlternatives}</h3>
                      <div className="aiRecGrid">
                        {assistRes.alternatives.map((rec) => (
                          <RecommendationCard
                            key={rec.listing.id}
                            rec={rec}
                            isAlternative
                          />
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
