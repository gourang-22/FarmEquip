import { z } from "zod";
import { categories } from "@/lib/content";
import {
  cleanFilters,
  money,
  quote,
  type Filters,
  type Listing,
  type Price,
  type Results,
} from "@/lib/farmer/types";
import type { GeminiResult } from "./gemini";

const categorySlugs = [
  "tractors",
  "harvesters",
  "rotavators",
  "sprayers",
  "seed-drills",
  "water-pumps",
] as const;

const dateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((v) => {
    const ms = Date.parse(v + "T12:00:00Z");
    return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === v;
  });

export const aiRequestSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("search"),
    query: z.string().trim().min(2, "Enter at least 2 characters.").max(400),
    locale: z.enum(["en", "hi", "mr"]).optional(),
  }),
  z.object({
    mode: z.literal("assist"),
    task: z.string().trim().min(2, "Describe the farming task.").max(240),
    acreage: z.number().positive().max(10_000).nullable().optional(),
    budgetInr: z.number().positive().max(1_000_000).nullable().optional(),
    location: z.string().trim().max(120).nullable().optional(),
    start: dateString.nullable().optional(),
    end: dateString.nullable().optional(),
    durationDays: z.number().int().min(1).max(366).nullable().optional(),
    delivery: z.boolean().optional(),
    operator: z.boolean().optional(),
    notes: z.string().trim().max(300).nullable().optional(),
    locale: z.enum(["en", "hi", "mr"]).optional(),
  }),
]);

export type AiRequest = z.infer<typeof aiRequestSchema>;

const boundedText = (maxLen: number) =>
  z
    .string()
    .trim()
    .transform((v) => v.slice(0, maxLen));

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const nlSearchExtractionSchema = z.object({
  q: boundedText(80).nullable(),
  category: z.enum(categorySlugs).nullable(),
  task: boundedText(120).nullable(),
  acreage: z.number().positive().max(10_000).nullable(),
  location: boundedText(80).nullable(),
  min: z.number().nonnegative().max(1_000_000).nullable(),
  max: z.number().positive().max(1_000_000).nullable(),
  start: dateString.nullable(),
  end: dateString.nullable(),
  durationDays: z.number().int().min(1).max(366).nullable(),
  delivery: z.literal("yes").nullable(),
  operator: z.literal("yes").nullable(),
  detectedLanguage: z.enum(["en", "hi", "mr", "mixed"]),
  summary: z
    .string()
    .trim()
    .min(1)
    .transform((v) => v.slice(0, 260)),
});

export type NlSearchExtraction = z.infer<typeof nlSearchExtractionSchema>;

export const assistPlanSchema = z.object({
  categories: z
    .array(z.enum(categorySlugs))
    .min(1)
    .transform((arr) => arr.slice(0, 2)),
  keywords: z
    .array(z.string().trim().min(1))
    .transform((arr) => arr.slice(0, 3).map((s) => s.slice(0, 40))),
  missingInfo: z
    .array(z.string().trim().min(1))
    .transform((arr) => arr.slice(0, 3).map((s) => s.slice(0, 200))),
  reasoning: z
    .string()
    .trim()
    .min(1)
    .transform((v) => v.slice(0, 360)),
});

export type AssistPlan = z.infer<typeof assistPlanSchema>;

export const assistMatchSchema = z.object({
  recommendations: z
    .array(
      z.object({
        id: z.string().trim().min(1),
        reason: z
          .string()
          .trim()
          .min(5)
          .transform((v) => v.slice(0, 360)),
      }),
    )
    .transform((arr) => arr.filter((x) => uuidPattern.test(x.id)).slice(0, 3)),
  alternatives: z
    .array(
      z.object({
        id: z.string().trim().min(1),
        reason: z
          .string()
          .trim()
          .min(5)
          .transform((v) => v.slice(0, 360)),
      }),
    )
    .transform((arr) => arr.filter((x) => uuidPattern.test(x.id)).slice(0, 3)),
  missingInfo: z
    .array(z.string().trim().min(1))
    .transform((arr) => arr.slice(0, 3).map((s) => s.slice(0, 200))),
});

export type AssistMatch = z.infer<typeof assistMatchSchema>;

export const nlSearchGeminiSchema = {
  type: "OBJECT",
  properties: {
    q: { type: "STRING", nullable: true },
    category: {
      type: "STRING",
      enum: [...categorySlugs],
      nullable: true,
    },
    task: { type: "STRING", nullable: true },
    acreage: { type: "NUMBER", nullable: true },
    location: { type: "STRING", nullable: true },
    min: { type: "NUMBER", nullable: true },
    max: { type: "NUMBER", nullable: true },
    start: { type: "STRING", nullable: true },
    end: { type: "STRING", nullable: true },
    durationDays: { type: "INTEGER", nullable: true },
    delivery: { type: "STRING", enum: ["yes"], nullable: true },
    operator: { type: "STRING", enum: ["yes"], nullable: true },
    detectedLanguage: { type: "STRING", enum: ["en", "hi", "mr", "mixed"] },
    summary: { type: "STRING" },
  },
  required: [
    "q",
    "category",
    "task",
    "acreage",
    "location",
    "min",
    "max",
    "start",
    "end",
    "durationDays",
    "delivery",
    "operator",
    "detectedLanguage",
    "summary",
  ],
};

export const assistPlanGeminiSchema = {
  type: "OBJECT",
  properties: {
    categories: {
      type: "ARRAY",
      items: { type: "STRING", enum: [...categorySlugs] },
    },
    keywords: { type: "ARRAY", items: { type: "STRING" } },
    missingInfo: { type: "ARRAY", items: { type: "STRING" } },
    reasoning: { type: "STRING" },
  },
  required: ["categories", "keywords", "missingInfo", "reasoning"],
};

export const assistMatchGeminiSchema = {
  type: "OBJECT",
  properties: {
    recommendations: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          id: { type: "STRING" },
          reason: { type: "STRING" },
        },
        required: ["id", "reason"],
      },
    },
    alternatives: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          id: { type: "STRING" },
          reason: { type: "STRING" },
        },
        required: ["id", "reason"],
      },
    },
    missingInfo: { type: "ARRAY", items: { type: "STRING" } },
  },
  required: ["recommendations", "alternatives", "missingInfo"],
};

function addDays(day: string, offset: number): string {
  return new Date(Date.parse(day + "T12:00:00Z") + offset * 86_400_000)
    .toISOString()
    .slice(0, 10);
}

function sanitizeText(value: string | null | undefined, maxLen = 60): string | undefined {
  if (!value) return undefined;
  const cleaned = value
    .replace(/[\r\n\t]+/g, " ")
    .replace(/[;'"`]/g, "")
    .trim()
    .slice(0, maxLen);
  return cleaned || undefined;
}

export function buildSearchFilters(
  parsed: NlSearchExtraction,
  today: string,
): { filters: Filters; notes: string[] } {
  const raw: Record<string, string> = {};
  const notes: string[] = [];

  if (parsed.category) raw.category = parsed.category;
  const location = sanitizeText(parsed.location, 80);
  if (location) raw.location = location;

  const q = sanitizeText(parsed.q, 60);
  if (
    q &&
    q.toLowerCase() !== location?.toLowerCase() &&
    !categories.some((c) => c.name.toLowerCase() === q.toLowerCase() || c.slug === q.toLowerCase())
  ) {
    raw.q = q;
  }

  let min = parsed.min != null ? Math.round(parsed.min) : undefined;
  let max = parsed.max != null ? Math.round(parsed.max) : undefined;
  if (min != null && max != null && min > max) {
    [min, max] = [max, min];
  }
  if (min != null && min > 0) raw.min = String(min);
  if (max != null && max > 0) raw.max = String(max);

  const start = parsed.start && parsed.start >= today ? parsed.start : undefined;
  let end = parsed.end && parsed.end >= today ? parsed.end : undefined;
  if (parsed.start && parsed.start < today) {
    notes.push("Past start date was ignored.");
  }
  if (start && !end && parsed.durationDays) {
    end = addDays(start, Math.min(365, parsed.durationDays - 1));
  }
  if (start && end && end < start) {
    end = start;
  }
  if (start) raw.start = start;
  if (end) raw.end = end;

  if (parsed.delivery === "yes") raw.delivery = "yes";
  if (parsed.operator === "yes") raw.operator = "yes";

  return { filters: cleanFilters(raw), notes };
}

export function sanitizeCandidateForPrompt(item: Listing) {
  return {
    id: item.id,
    name: item.name,
    category: item.category,
    category_label: item.category_label,
    brand: item.brand,
    model: item.model,
    condition: item.condition,
    village: item.village,
    taluka: item.taluka,
    district: item.district,
    rate_inr: Math.round(item.rate / 100),
    delivery_inr: item.delivery != null ? Math.round(item.delivery / 100) : null,
    operator_inr: item.operator != null ? Math.round(item.operator / 100) : null,
    deposit_inr: Math.round(item.deposit / 100),
    specs: item.specs,
    tasks: item.tasks,
    crops: item.crops,
    rating: item.rating,
    review_count: item.review_count,
    available_today: item.available,
    distance_km: item.distance != null ? Number(item.distance.toFixed(1)) : null,
    verified: item.verified,
  };
}

export type GroundedRecommendation = {
  listing: Listing;
  reason: string;
  estimatedQuote: Price | null;
  quoteMode: "exact_dates" | "indicative_duration" | null;
  relaxedRequirements: string[];
};

export type AiSearchResponse = {
  ok: true;
  mode: "search";
  model: string;
  interpretation: NlSearchExtraction;
  filters: Filters;
  notes: string[];
  results: Results;
};

export type AiAssistResponse = {
  ok: true;
  mode: "assist";
  model: string;
  recommendedCategories: string[];
  reasoning: string;
  missingInfo: string[];
  recommendations: GroundedRecommendation[];
  alternatives: GroundedRecommendation[];
};

export type AiFailureResponse = {
  ok: false;
  fallback: true;
  code: string;
  error: string;
};

export type MarketplaceFetcher = (search: Filters) => Promise<Results>;
export type StructuredGenerator = <T>(opts: {
  system: string;
  prompt: string;
  schema: Record<string, unknown>;
  zodSchema: z.ZodType<T>;
}) => Promise<GeminiResult<T>>;

function responseLanguageName(locale: "en" | "hi" | "mr" = "en"): string {
  return locale === "hi"
    ? "natural, farmer-friendly Hindi (Devanagari script)"
    : locale === "mr"
      ? "natural, farmer-friendly Marathi (Devanagari script)"
      : "concise plain English";
}

export async function runAiSearch({
  query,
  today,
  locale = "en",
  fetchMarketplace,
  generate,
}: {
  query: string;
  today: string;
  locale?: "en" | "hi" | "mr";
  fetchMarketplace: MarketplaceFetcher;
  generate: StructuredGenerator;
}): Promise<AiSearchResponse | AiFailureResponse> {
  const categoryList = categories
    .map((c) => `${c.slug} (${c.name}: ${c.use})`)
    .join("; ");
  const responseLang = responseLanguageName(locale);

  const system = [
    "You parse natural-language agricultural equipment rental queries in English, Hindi, Marathi, or transliterated Hinglish/Marathlish into structured JSON filters.",
    `Today's date (Asia/Kolkata) is ${today}.`,
    `Valid category slugs: ${categoryList}.`,
    "Rules:",
    "- Only output fields supported by the schema; never write SQL.",
    "- Convert budgets to daily INR numbers (e.g., '2000 rupees' -> max: 2000).",
    "- Resolve relative dates like 'tomorrow' or 'udya'/'kal' to YYYY-MM-DD based on today.",
    "- If duration like '3 days'/'3 divas'/'3 din' is mentioned, set durationDays; only set start/end when specific dates are given or implied.",
    "- Do not repeat location or category names in q; keep q only for specific machine names, brands, models, horsepower, or tasks not captured by category.",
    `- Write summary in ${responseLang} describing the extracted requirements.`,
  ].join("\n");

  const ai = await generate({
    system,
    prompt: `Farmer query: ${query}`,
    schema: nlSearchGeminiSchema,
    zodSchema: nlSearchExtractionSchema,
  });

  if (!ai.ok) {
    return {
      ok: false,
      fallback: true,
      code: ai.code,
      error: ai.message,
    };
  }

  const { filters, notes } = buildSearchFilters(ai.data, today);
  const results = await fetchMarketplace(filters);

  return {
    ok: true,
    mode: "search",
    model: ai.model,
    interpretation: ai.data,
    filters,
    notes,
    results,
  };
}

function computeRelaxedRequirements(
  item: Listing,
  input: Extract<AiRequest, { mode: "assist" }>,
  preferredCategories: string[],
  exactIds: Set<string>,
  dateAvailableIds: Set<string>,
  locale: "en" | "hi" | "mr" = "en",
): string[] {
  if (exactIds.has(item.id)) return [];
  const relaxed: string[] = [];

  if (!preferredCategories.includes(item.category)) {
    relaxed.push(
      locale === "hi"
        ? `वैकल्पिक श्रेणी: ${item.category_label}`
        : locale === "mr"
          ? `पर्यायी प्रकार: ${item.category_label}`
          : `Alternative category: ${item.category_label}`,
    );
  }
  if (input.budgetInr && item.rate > Math.round(input.budgetInr * 100)) {
    const diff = item.rate - Math.round(input.budgetInr * 100);
    const budgetText = Math.round(input.budgetInr).toLocaleString("en-IN");
    relaxed.push(
      locale === "hi"
        ? `₹${budgetText}/दिन बजट से ${money(diff)} अधिक`
        : locale === "mr"
          ? `₹${budgetText}/दिवस बजेटपेक्षा ${money(diff)} जास्त`
          : `Exceeds ₹${budgetText}/day budget by ${money(diff)}`,
    );
  }
  if (input.location) {
    const needle = input.location.trim().toLowerCase();
    const locText = [item.village, item.taluka, item.district]
      .join(" ")
      .toLowerCase();
    if (!locText.includes(needle)) {
      relaxed.push(
        locale === "hi"
          ? `नज़दीकी/अन्य स्थान: ${item.village}, ${item.district}`
          : locale === "mr"
            ? `जवळचे/इतर ठिकाण: ${item.village}, ${item.district}`
            : `Nearby/other locality: ${item.village}, ${item.district}`,
      );
    }
  }
  if ((input.start || input.end) && !dateAvailableIds.has(item.id)) {
    relaxed.push(
      locale === "hi"
        ? "चुनी तिथियों पर अनुपलब्ध — कैलेंडर जांचें"
        : locale === "mr"
          ? "निवडलेल्या तारखांना उपलब्ध नाही — दिनदर्शिका पहा"
          : "Unavailable on requested dates — check listing calendar",
    );
  }
  if (input.delivery && item.delivery == null) {
    relaxed.push(
      locale === "hi"
        ? "केवल पिकअप (डिलीवरी अनुपलब्ध)"
        : locale === "mr"
          ? "फक्त पिकअप (डिलिव्हरी उपलब्ध नाही)"
          : "Pickup only (delivery unavailable)",
    );
  }
  if (input.operator && item.operator == null) {
    relaxed.push(
      locale === "hi"
        ? "स्वयं चालित (ऑपरेटर अनुपलब्ध)"
        : locale === "mr"
          ? "स्वयं चालित (ऑपरेटर उपलब्ध नाही)"
          : "Self-operated (operator unavailable)",
    );
  }
  if (!relaxed.length) {
    relaxed.push(
      locale === "hi"
        ? "सबसे नज़दीकी उपलब्ध विकल्प"
        : locale === "mr"
          ? "सर्वात जवळचा उपलब्ध पर्याय"
          : "Closest available marketplace match",
    );
  }
  return relaxed;
}

function quoteForListing(
  item: Listing,
  input: Extract<AiRequest, { mode: "assist" }>,
  today: string,
): { estimatedQuote: Price | null; quoteMode: GroundedRecommendation["quoteMode"] } {
  const useDelivery = !!input.delivery && item.delivery != null;
  const useOperator = !!input.operator && item.operator != null;
  if (input.start && input.end && input.end >= input.start) {
    return {
      estimatedQuote: quote(item, input.start, input.end, useDelivery, useOperator),
      quoteMode: "exact_dates",
    };
  }
  if (input.start && !input.end) {
    const end = input.durationDays
      ? addDays(input.start, input.durationDays - 1)
      : input.start;
    return {
      estimatedQuote: quote(item, input.start, end, useDelivery, useOperator),
      quoteMode: "exact_dates",
    };
  }
  if (input.durationDays) {
    const end = addDays(today, input.durationDays - 1);
    return {
      estimatedQuote: quote(item, today, end, useDelivery, useOperator),
      quoteMode: "indicative_duration",
    };
  }
  return { estimatedQuote: null, quoteMode: null };
}

export async function runAiAssistant({
  input,
  today,
  locale = "en",
  fetchMarketplace,
  generate,
}: {
  input: Extract<AiRequest, { mode: "assist" }>;
  today: string;
  locale?: "en" | "hi" | "mr";
  fetchMarketplace: MarketplaceFetcher;
  generate: StructuredGenerator;
}): Promise<AiAssistResponse | AiFailureResponse> {
  const categoryList = categories
    .map((c) => `${c.slug} (${c.name}: ${c.use})`)
    .join("; ");
  const responseLang = responseLanguageName(locale);

  const planRes = await generate({
    system: [
      "You are an agricultural machinery advisor for FarmEquip.",
      `Valid equipment categories: ${categoryList}.`,
      "Recommend 1 or 2 most suitable category slugs for the farmer's task.",
      "If important information like soil type, crop stage, tractor HP compatibility, or exact dates is missing, list concise notes in missingInfo rather than guessing.",
      "Never fabricate specifications or prices.",
      `Write reasoning and missingInfo in ${responseLang}.`,
    ].join("\n"),
    prompt: JSON.stringify({
      task: input.task,
      acreage: input.acreage ?? null,
      budget_inr_per_day: input.budgetInr ?? null,
      location: input.location ?? null,
      duration_days: input.durationDays ?? null,
      delivery_needed: !!input.delivery,
      operator_needed: !!input.operator,
      notes: input.notes ?? null,
    }),
    schema: assistPlanGeminiSchema,
    zodSchema: assistPlanSchema,
  });

  if (!planRes.ok) {
    return {
      ok: false,
      fallback: true,
      code: planRes.code,
      error: planRes.message,
    };
  }

  const plan = planRes.data;
  const primaryCat = plan.categories[0];
  const secondaryCat = plan.categories[1];

  const baseDateEnd =
    input.start && !input.end && input.durationDays
      ? addDays(input.start, Math.min(365, input.durationDays - 1))
      : input.end ?? undefined;

  const exactBase: Filters = cleanFilters({
    category: primaryCat,
    location: input.location ?? "",
    max: input.budgetInr ? String(Math.round(input.budgetInr)) : "",
    start: input.start ?? "",
    end: baseDateEnd ?? "",
    delivery: input.delivery ? "yes" : "",
    operator: input.operator ? "yes" : "",
    sort: "nearest",
  });

  const exactResults = await fetchMarketplace(exactBase);
  const candidateMap = new Map<string, Listing>();
  const exactIds = new Set<string>();
  const dateAvailableIds = new Set<string>();

  for (const item of exactResults.items) {
    candidateMap.set(item.id, item);
    exactIds.add(item.id);
    dateAvailableIds.add(item.id);
  }

  if (secondaryCat) {
    const secExact = await fetchMarketplace({ ...exactBase, category: secondaryCat });
    for (const item of secExact.items) {
      candidateMap.set(item.id, item);
      exactIds.add(item.id);
      dateAvailableIds.add(item.id);
    }
  }

  // Fetch grounded smart alternatives when exact matches are sparse or zero
  if (exactIds.size < 3) {
    const altQueries: Filters[] = [];
    if (input.location) {
      altQueries.push(
        cleanFilters({ ...exactBase, location: "", sort: "nearest" }),
      );
    }
    if (input.start || baseDateEnd) {
      altQueries.push(
        cleanFilters({ ...exactBase, start: "", end: "", sort: "nearest" }),
      );
    }
    if (input.budgetInr) {
      altQueries.push(
        cleanFilters({
          ...exactBase,
          max: "",
          sort: "low",
        }),
      );
    }
    if (input.delivery || input.operator) {
      altQueries.push(
        cleanFilters({
          ...exactBase,
          delivery: "",
          operator: "",
          sort: "nearest",
        }),
      );
    }
    altQueries.push(cleanFilters({ sort: "nearest" }));

    const altResults = await Promise.all(altQueries.map((q) => fetchMarketplace(q)));
    for (let i = 0; i < altResults.length; i++) {
      const q = altQueries[i];
      const hasDateFilter = !!(q.start || q.end);
      for (const item of altResults[i].items) {
        if (!candidateMap.has(item.id) && candidateMap.size < 18) {
          candidateMap.set(item.id, item);
        }
        if (hasDateFilter && (!input.start || q.start === exactBase.start)) {
          dateAvailableIds.add(item.id);
        }
      }
    }
  }

  if (!candidateMap.size) {
    return {
      ok: true,
      mode: "assist",
      model: planRes.model,
      recommendedCategories: plan.categories,
      reasoning: plan.reasoning,
      missingInfo: [
        ...plan.missingInfo,
        "No published listings are currently available in this marketplace.",
      ].slice(0, 3),
      recommendations: [],
      alternatives: [],
    };
  }

  const exactCandidates = Array.from(exactIds)
    .map((id) => candidateMap.get(id)!)
    .slice(0, 8)
    .map(sanitizeCandidateForPrompt);
  const altCandidates = Array.from(candidateMap.values())
    .filter((item) => !exactIds.has(item.id))
    .slice(0, 10)
    .map(sanitizeCandidateForPrompt);

  const matchRes = await generate({
    system: [
      "You match a farmer's requirements strictly against provided authorized marketplace listings.",
      "Rules:",
      "- ONLY use listing UUIDs present in exact_candidates or alternative_candidates.",
      "- Put exact_candidates matches into recommendations (up to 3).",
      "- Only put alternative_candidates into alternatives when exact_candidates are missing or insufficient (up to 3).",
      "- Explain suitability using ONLY attributes actually present in that candidate's JSON (specs, tasks, crops, condition, location, rate_inr, delivery_inr, operator_inr).",
      "- Never invent specifications, availability, or prices. If required info (e.g., acreage capacity or soil type) is missing, add a concise caveat in missingInfo.",
      `- Write every reason and missingInfo string in ${responseLang}, preserving exact equipment names, brands, models, and villages verbatim.`,
    ].join("\n"),
    prompt: JSON.stringify({
      farmer_requirements: {
        task: input.task,
        acreage: input.acreage ?? null,
        budget_inr_per_day: input.budgetInr ?? null,
        location: input.location ?? null,
        dates_requested:
          input.start || baseDateEnd
            ? { start: input.start ?? null, end: baseDateEnd ?? null }
            : null,
        duration_days: input.durationDays ?? null,
        delivery_needed: !!input.delivery,
        operator_needed: !!input.operator,
      },
      exact_candidates: exactCandidates,
      alternative_candidates: altCandidates,
    }),
    schema: assistMatchGeminiSchema,
    zodSchema: assistMatchSchema,
  });

  if (!matchRes.ok) {
    return {
      ok: false,
      fallback: true,
      code: matchRes.code,
      error: matchRes.message,
    };
  }

  const seenIds = new Set<string>();
  const recommendations: GroundedRecommendation[] = [];
  for (const rec of matchRes.data.recommendations) {
    if (!exactIds.has(rec.id) || seenIds.has(rec.id)) continue;
    const listing = candidateMap.get(rec.id);
    if (!listing) continue;
    seenIds.add(rec.id);
    const { estimatedQuote, quoteMode } = quoteForListing(listing, input, today);
    recommendations.push({
      listing,
      reason: rec.reason,
      estimatedQuote,
      quoteMode,
      relaxedRequirements: [],
    });
  }

  const alternatives: GroundedRecommendation[] = [];
  for (const alt of matchRes.data.alternatives) {
    if (seenIds.has(alt.id)) continue;
    const listing = candidateMap.get(alt.id);
    if (!listing) continue;
    seenIds.add(alt.id);
    const { estimatedQuote, quoteMode } = quoteForListing(listing, input, today);
    alternatives.push({
      listing,
      reason: alt.reason,
      estimatedQuote,
      quoteMode,
      relaxedRequirements: computeRelaxedRequirements(
        listing,
        input,
        plan.categories,
        exactIds,
        dateAvailableIds,
        locale,
      ),
    });
  }

  const combinedMissing = Array.from(
    new Set([...plan.missingInfo, ...matchRes.data.missingInfo]),
  ).slice(0, 3);

  return {
    ok: true,
    mode: "assist",
    model: matchRes.model,
    recommendedCategories: plan.categories,
    reasoning: plan.reasoning,
    missingInfo: combinedMissing,
    recommendations,
    alternatives,
  };
}
