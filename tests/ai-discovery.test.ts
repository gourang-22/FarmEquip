import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { initialize } from "../src/lib/farmer/demo-store";
import type { Filters, Listing, Workspace } from "../src/lib/farmer/types";
import {
  checkAiRateLimit,
  generateStructuredJson,
} from "../src/lib/ai/gemini";
import {
  aiRequestSchema,
  buildSearchFilters,
  nlSearchExtractionSchema,
  runAiAssistant,
  runAiSearch,
  sanitizeCandidateForPrompt,
} from "../src/lib/ai/discovery";

function sampleListing(overrides: Partial<Listing> = {}): Listing {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    name: "Mahindra 575 DI",
    category: "tractors",
    category_label: "Tractors",
    brand: "Mahindra",
    model: "575 DI",
    description: "45 HP tractor for ploughing and seedbed work.",
    condition: "Excellent",
    village: "Baramati",
    taluka: "Baramati",
    district: "Pune",
    rate: 187500,
    delivery: 35000,
    operator: 50000,
    deposit: 100000,
    fee: 0,
    fee_label: null,
    verified: true,
    owner_name: "Nira Farm Services",
    service_area: "Baramati",
    specs: { Power: "45 hp", Drive: "2WD" },
    tasks: ["Field preparation"],
    crops: ["Wheat", "Sugarcane"],
    accessories: ["Standard operating kit"],
    fuel: "Farmer supplies fuel",
    rating: 4.8,
    review_count: 3,
    distance: 4.2,
    available: true,
    images: [{ src: "/images/tractors.webp", alt: "Tractor" }],
    ...overrides,
  };
}

test("AI request and search filter validation strips unsafe and past-date fields", () => {
  assert.equal(
    aiRequestSchema.safeParse({ mode: "search", query: "a" }).success,
    false,
  );
  assert.equal(
    aiRequestSchema.safeParse({ mode: "search", query: "x".repeat(401) }).success,
    false,
  );
  assert.ok(
    aiRequestSchema.safeParse({
      mode: "assist",
      task: "Sugarcane ploughing",
      acreage: 4,
      budgetInr: 2000,
    }).success,
  );

  const { filters, notes } = buildSearchFilters(
    {
      q: "tractors",
      category: "tractors",
      task: "ploughing",
      acreage: 5,
      location: "Baramati; drop table",
      min: 2500,
      max: 1500,
      start: "2020-01-01",
      end: null,
      durationDays: 3,
      delivery: "yes",
      operator: null,
      detectedLanguage: "en",
      summary: "Tractor near Baramati",
    },
    "2026-12-09",
  );
  assert.equal(filters.category, "tractors");
  assert.equal(filters.q, undefined); // redundant category name removed
  assert.equal(filters.location, "Baramati drop table"); // stripped semicolon
  assert.equal(filters.min, "1500"); // swapped min/max safely
  assert.equal(filters.max, "2500");
  assert.equal(filters.start, undefined); // past date ignored
  assert.equal(filters.delivery, "yes");
  assert.ok(notes.some((n) => n.includes("Past start date")));

  const future = buildSearchFilters(
    {
      q: "Swaraj",
      category: null,
      task: null,
      acreage: null,
      location: null,
      min: null,
      max: null,
      start: "2026-12-15",
      end: null,
      durationDays: 3,
      delivery: null,
      operator: "yes",
      detectedLanguage: "mr",
      summary: "Swaraj with operator for 3 days",
    },
    "2026-12-09",
  );
  assert.equal(future.filters.start, "2026-12-15");
  assert.equal(future.filters.end, "2026-12-17");
  assert.equal(future.filters.operator, "yes");
});

test("generateStructuredJson handles missing key, timeouts, API failures, and invalid JSON without leaking secrets", async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  try {
    delete process.env.GEMINI_API_KEY;
    const unconf = await generateStructuredJson({
      system: "sys",
      prompt: "q",
      schema: {},
      zodSchema: nlSearchExtractionSchema,
    });
    assert.equal(unconf.ok, false);
    if (!unconf.ok) assert.equal(unconf.code, "unconfigured");

    const secretMarker = "SECRET_TEST_KEY_DO_NOT_LEAK_12345";
    process.env.GEMINI_API_KEY = secretMarker;

    const rateLimited = await generateStructuredJson({
      system: "sys",
      prompt: "q",
      schema: {},
      zodSchema: nlSearchExtractionSchema,
      fetchImpl: async () => new Response("rate limited", { status: 429 }),
    });
    assert.equal(rateLimited.ok, false);
    if (!rateLimited.ok) {
      assert.equal(rateLimited.code, "rate_limited");
      assert.equal(rateLimited.message.includes(secretMarker), false);
    }

    const badJson = await generateStructuredJson({
      system: "sys",
      prompt: "q",
      schema: {},
      zodSchema: nlSearchExtractionSchema,
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: "{not-json" }] } }],
          }),
          { status: 200 },
        ),
    });
    assert.equal(badJson.ok, false);
    if (!badJson.ok) assert.equal(badJson.code, "invalid_output");

    const badSchema = await generateStructuredJson({
      system: "sys",
      prompt: "q",
      schema: {},
      zodSchema: nlSearchExtractionSchema,
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        category: "airplanes",
                        detectedLanguage: "fr",
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200 },
        ),
    });
    assert.equal(badSchema.ok, false);
    if (!badSchema.ok) assert.equal(badSchema.code, "invalid_output");

    const timedOut = await generateStructuredJson({
      system: "sys",
      prompt: "q",
      schema: {},
      zodSchema: nlSearchExtractionSchema,
      fetchImpl: async () => {
        const err = new Error("aborted");
        err.name = "TimeoutError";
        throw err;
      },
    });
    assert.equal(timedOut.ok, false);
    if (!timedOut.ok) assert.equal(timedOut.code, "timeout");
  } finally {
    if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevKey;
  }
});

test("rate limiter enforces per-actor quotas", () => {
  const actor = "test-actor-" + Date.now();
  for (let i = 0; i < 3; i++) {
    assert.equal(checkAiRateLimit(actor, 3, 60_000, 1000 + i).allowed, true);
  }
  const blocked = checkAiRateLimit(actor, 3, 60_000, 2000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds >= 1);
});

test("multilingual AI search and assistant reject hallucinated IDs, preserve budgets, and omit PII", async () => {
  const tractor = sampleListing({
    id: "11111111-1111-4111-8111-111111111111",
    rate: 180000,
    village: "Baramati",
  });
  const harvester = sampleListing({
    id: "22222222-2222-4222-8222-222222222222",
    name: "Fieldcraft Combine Harvester",
    category: "harvesters",
    category_label: "Harvesters",
    rate: 560000,
    village: "Malegaon Budruk",
    delivery: null,
  });

  const sanitized = sanitizeCandidateForPrompt(tractor) as Record<string, unknown>;
  assert.equal("owner_name" in sanitized, false);
  assert.equal("phone" in sanitized, false);
  assert.equal("email" in sanitized, false);

  const searchRes = await runAiSearch({
    query: "5 एकर गव्हाच्या कापणीसाठी मालेगाव मध्ये हार्वेस्टर हवा",
    today: "2026-12-09",
    fetchMarketplace: async (f: Filters) => ({
      count: f.category === "harvesters" ? 1 : 0,
      items: f.category === "harvesters" ? [harvester] : [],
    }),
    generate: async () =>
      ({
        ok: true,
        model: "gemini-3.5-flash-lite",
        data: {
          q: null,
          category: "harvesters",
          task: "Wheat harvesting",
          acreage: 5,
          location: "Malegaon",
          min: null,
          max: null,
          start: null,
          end: null,
          durationDays: null,
          delivery: null,
          operator: null,
          detectedLanguage: "mr",
          summary: "Combine harvester near Malegaon for 5 acres of wheat harvesting.",
        },
      }) as never,
  });

  assert.equal(searchRes.ok, true);
  if (searchRes.ok) {
    assert.equal(searchRes.interpretation.detectedLanguage, "mr");
    assert.equal(searchRes.filters.category, "harvesters");
    assert.equal(searchRes.results.count, 1);
  }

  // Test hallucinated ID filtering and smart alternatives when exact budget excludes harvester
  let step = 0;
  const assistRes = await runAiAssistant({
    input: {
      mode: "assist",
      task: "Wheat harvesting",
      acreage: 5,
      budgetInr: 4000,
      location: "Baramati",
      durationDays: 2,
      delivery: true,
      operator: false,
    },
    today: "2026-12-09",
    fetchMarketplace: async (f: Filters) => {
      if (f.category === "harvesters" && !f.max && !f.location && !f.delivery) {
        return { count: 1, items: [harvester] };
      }
      if (!f.category && !f.max && !f.location) {
        return { count: 2, items: [harvester, tractor] };
      }
      return { count: 0, items: [] };
    },
    generate: async () => {
      step++;
      if (step === 1) {
        return {
          ok: true,
          model: "gemini-3.5-flash-lite",
          data: {
            categories: ["harvesters"],
            keywords: ["wheat"],
            missingInfo: ["Moisture level at harvest not specified."],
            reasoning: "A combine harvester fits 5-acre wheat harvesting.",
          },
        } as never;
      }
      return {
        ok: true,
        model: "gemini-3.5-flash-lite",
        data: {
          recommendations: [
            {
              id: "99999999-9999-4999-8999-999999999999", // hallucinated ID
              reason: "Invented listing",
            },
          ],
          alternatives: [
            {
              id: "99999999-9999-4999-8999-999999999999", // hallucinated ID
              reason: "Invented alternative",
            },
            {
              id: harvester.id,
              reason: "Matches wheat harvesting task but exceeds daily budget.",
            },
          ],
          missingInfo: [],
        },
      } as never;
    },
  });

  assert.equal(assistRes.ok, true);
  if (assistRes.ok) {
    assert.equal(assistRes.recommendations.length, 0);
    assert.equal(assistRes.alternatives.length, 1);
    assert.equal(assistRes.alternatives[0].listing.id, harvester.id);
    assert.equal(assistRes.alternatives[0].quoteMode, "indicative_duration");
    assert.equal(assistRes.alternatives[0].estimatedQuote?.rental, 560000 * 2);
    assert.ok(
      assistRes.alternatives[0].relaxedRequirements.some((r) =>
        r.includes("Exceeds ₹4,000/day budget"),
      ),
    );
    assert.ok(
      assistRes.alternatives[0].relaxedRequirements.some((r) =>
        r.includes("Pickup only"),
      ),
    );
  }
});

test("AI discovery preserves strict demo and production marketplace isolation in PGlite", async () => {
  // 1. Demo isolation between two separate demo sessions
  const demoDb = new PGlite();
  try {
    await initialize(demoDb);
    const scopeA = "00000000-0000-4000-8000-0000000000a1";
    const scopeB = "00000000-0000-4000-8000-0000000000b2";
    await demoDb.query("select farm.init_demo($1, now()+interval '1 hour')", [scopeA]);
    await demoDb.query("select farm.init_demo($1, now()+interval '1 hour')", [scopeB]);

    await demoDb.query("select set_config('request.jwt.claim.sub',$1,false)", [scopeA]);
    await demoDb.exec("set role authenticated");
    const scopeARes = await runAiSearch({
      query: "Swaraj tractor",
      today: "2026-12-09",
      fetchMarketplace: async (search) =>
        (
          await demoDb.query<{ w: Workspace }>(
            "select public.farmer_workspace($1::jsonb) w",
            [JSON.stringify({ search })],
          )
        ).rows[0].w.results,
      generate: async () =>
        ({
          ok: true,
          model: "gemini-3.5-flash-lite",
          data: {
            q: "Swaraj",
            category: "tractors",
            task: null,
            acreage: null,
            location: null,
            min: null,
            max: null,
            start: null,
            end: null,
            durationDays: null,
            delivery: null,
            operator: null,
            detectedLanguage: "en",
            summary: "Swaraj tractor",
          },
        }) as never,
    });
    assert.equal(scopeARes.ok, true);
    assert.ok(scopeARes.ok && scopeARes.results.count === 1);
    const idInA = scopeARes.ok ? scopeARes.results.items[0].id : "";

    // Scope B cannot be matched against Scope A's listing ID
    await demoDb.exec("reset role");
    await demoDb.query("select set_config('request.jwt.claim.sub',$1,false)", [scopeB]);
    await demoDb.exec("set role authenticated");
    const crossScopeAssist = await runAiAssistant({
      input: { mode: "assist", task: "Ploughing" },
      today: "2026-12-09",
      fetchMarketplace: async (search) =>
        (
          await demoDb.query<{ w: Workspace }>(
            "select public.farmer_workspace($1::jsonb) w",
            [JSON.stringify({ search })],
          )
        ).rows[0].w.results,
      generate: async () =>
        ({
          ok: true,
          model: "gemini-3.5-flash-lite",
          data: {
            categories: ["tractors"],
            keywords: [],
            missingInfo: [],
            reasoning: "Tractor",
            recommendations: [{ id: idInA, reason: "Scope A ID" }],
            alternatives: [],
          },
        }) as never,
    });
    assert.equal(crossScopeAssist.ok, true);
    if (crossScopeAssist.ok) {
      assert.equal(crossScopeAssist.recommendations.length, 0);
      assert.ok(
        !crossScopeAssist.alternatives.some((a) => a.listing.id === idInA),
      );
    }
  } finally {
    await demoDb.close();
  }

  // 2. Production database sees only real owner listings (demo_scope is null)
  const prodDb = new PGlite();
  try {
    await prodDb.exec(`
      create role anon; create role authenticated;
      create schema auth;
      create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      grant usage on schema auth to authenticated;
    `);
    for (const f of [
      "supabase/migrations/202612070001_profiles.sql",
      "supabase/migrations/202612070002_farmer_market.sql",
      "supabase/migrations/202612070003_farmer_api.sql",
      "supabase/migrations/202612090001_owner_portal.sql",
      "supabase/migrations/202612090002_owner_api.sql",
    ]) {
      await prodDb.exec(await readFile(f, "utf8"));
    }
    const ownerId = "00000000-0000-4000-8000-0000000000c1";
    const farmerId = "00000000-0000-4000-8000-0000000000c2";
    await prodDb.query("insert into auth.users values($1,$2,$3),($4,$5,$6)", [
      ownerId,
      "o@prod.test",
      JSON.stringify({ full_name: "Prod Owner", role: "owner" }),
      farmerId,
      "f@prod.test",
      JSON.stringify({ full_name: "Prod Farmer", role: "farmer" }),
    ]);

    await prodDb.query("select set_config('request.jwt.claim.sub',$1,false)", [farmerId]);
    await prodDb.exec("set role authenticated");
    const emptyProd = await runAiSearch({
      query: "tractor chahiye",
      today: "2026-12-09",
      fetchMarketplace: async (search) =>
        (
          await prodDb.query<{ w: Workspace }>(
            "select public.farmer_workspace($1::jsonb) w",
            [JSON.stringify({ search })],
          )
        ).rows[0].w.results,
      generate: async () =>
        ({
          ok: true,
          model: "gemini-3.5-flash-lite",
          data: {
            q: null,
            category: "tractors",
            task: "ploughing",
            acreage: null,
            location: null,
            min: null,
            max: null,
            start: null,
            end: null,
            durationDays: null,
            delivery: null,
            operator: null,
            detectedLanguage: "mixed",
            summary: "Tractor needed",
          },
        }) as never,
    });
    assert.equal(emptyProd.ok, true);
    if (emptyProd.ok) assert.equal(emptyProd.results.count, 0);
  } finally {
    await prodDb.close();
  }
});
