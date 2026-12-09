import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import {
  english,
  type Messages,
} from "../src/i18n/en";
import { hindi } from "../src/i18n/hi";
import { marathi } from "../src/i18n/mr";
import {
  formatDateForLocale,
  formatMonthForLocale,
  formatMsg,
  intlLocale,
  locales,
  messages,
  resolveLocale,
  speechLocale,
  translateCategory,
  translateCondition,
  translateEvent,
  translateStatus,
} from "../src/i18n";
import { initialize } from "../src/lib/farmer/demo-store";
import type { Listing, Workspace } from "../src/lib/farmer/types";
import type { OwnerData } from "../src/lib/owner/model";
import { runAiSearch } from "../src/lib/ai/discovery";

function extractPlaceholders(value: string): string[] {
  return [...value.matchAll(/\{([a-zA-Z0-9_]+)\}/g)]
    .map((m) => m[1])
    .sort();
}

function walkAndCompare(
  base: unknown,
  target: unknown,
  lang: string,
  path: string,
) {
  if (typeof base === "string") {
    assert.equal(
      typeof target,
      "string",
      `${lang}.${path} must be a string`,
    );
    const str = target as string;
    assert.ok(str.trim().length > 0, `${lang}.${path} must not be empty`);
    assert.deepEqual(
      extractPlaceholders(str),
      extractPlaceholders(base),
      `${lang}.${path} placeholders mismatch`,
    );
    return;
  }

  if (Array.isArray(base)) {
    assert.ok(Array.isArray(target), `${lang}.${path} must be an array`);
    assert.equal(
      target.length,
      base.length,
      `${lang}.${path} array length mismatch`,
    );
    base.forEach((item, index) => {
      walkAndCompare(item, target[index], lang, `${path}[${index}]`);
    });
    return;
  }

  assert.ok(
    base && typeof base === "object" && target && typeof target === "object",
    `${lang}.${path} must be an object`,
  );
  const baseObj = base as Record<string, unknown>;
  const targetObj = target as Record<string, unknown>;
  assert.deepEqual(
    Object.keys(targetObj).sort(),
    Object.keys(baseObj).sort(),
    `${lang}.${path} keys mismatch`,
  );
  for (const key of Object.keys(baseObj)) {
    walkAndCompare(
      baseObj[key],
      targetObj[key],
      lang,
      path ? `${path}.${key}` : key,
    );
  }
}

test("locale registry and dictionary parity across English, Hindi and Marathi", () => {
  assert.deepEqual(
    locales.map((l) => [l.code, l.available]),
    [
      ["en", true],
      ["hi", true],
      ["mr", true],
    ],
  );
  assert.equal(resolveLocale("hi"), "hi");
  assert.equal(resolveLocale("mr"), "mr");
  assert.equal(resolveLocale("en"), "en");
  assert.equal(resolveLocale("fr"), "en");
  assert.equal(resolveLocale(null), "en");

  assert.equal(intlLocale("en"), "en-IN");
  assert.equal(intlLocale("hi"), "hi-IN");
  assert.equal(intlLocale("mr"), "mr-IN");
  assert.equal(speechLocale("hi"), "hi-IN");
  assert.equal(speechLocale("mr"), "mr-IN");

  walkAndCompare(english, hindi, "hi", "");
  walkAndCompare(english, marathi, "mr", "");

  for (const dict of [hindi, marathi] as Messages[]) {
    assert.notEqual(dict.common.brandTagline, english.common.brandTagline);
    assert.match(dict.navigation[0][0], /[\u0900-\u097F]/);
    assert.match(dict.farmer.nav.equipment, /[\u0900-\u097F]/);
    assert.match(dict.owner.nav.equipment, /[\u0900-\u097F]/);
    assert.match(dict.farmer.ai.tabSearch, /[\u0900-\u097F]/);
  }
});

test("translation helpers preserve user text and format locale dates cleanly", () => {
  const hi = messages("hi");
  const mr = messages("mr");

  assert.equal(translateCategory(hi, "tractors", "Tractors"), "ट्रैक्टर");
  assert.equal(translateCategory(mr, "tractors", "Tractors"), "ट्रॅक्टर");
  assert.equal(
    translateCategory(hi, "custom-slug", "Laser Leveller"),
    "Laser Leveller",
  );

  assert.equal(translateStatus(hi, "Pending"), hi.statuses.Pending);
  assert.equal(translateStatus(mr, "Completed"), mr.statuses.Completed);
  assert.equal(translateStatus(mr, "Unknown"), "Unknown");

  assert.equal(translateCondition(hi, "Excellent"), hi.conditions.Excellent);
  assert.equal(translateCondition(mr, "Good"), mr.conditions.Good);

  // Custom user notes/reasons after " · " remain verbatim without machine translation
  assert.equal(
    translateEvent(hi, "Rental declined · Machine sent for overhaul"),
    `${hi.events["Rental declined"]} · Machine sent for overhaul`,
  );
  assert.equal(
    translateEvent(mr, "Sample rental · Accepted"),
    `${mr.events["Sample rental"]} · ${mr.statuses.Accepted}`,
  );
  assert.equal(translateEvent(mr, "Unknown custom note"), "Unknown custom note");

  assert.equal(
    formatMsg(hi.farmer.market.listingPlural, {
      n: 12,
    }),
    formatMsg(hindi.farmer.market.listingPlural, { n: 12 }),
  );

  assert.ok(formatDateForLocale("2026-04-15", "hi").length > 0);
  assert.ok(formatMonthForLocale("2026-04-01", "mr").length > 0);
});

test("language preference persists in demo farmer/owner DB and public.profiles without altering equipment text", async () => {
  const db = new PGlite();
  try {
    await initialize(db);
    const scope = "00000000-0000-4000-8000-000000000011";
    await db.query("select farm.init_demo($1,now()+interval '1 hour')", [
      scope,
    ]);
    await db.query("select farm.prepare_owner($1)", [scope]);

    await db.query(
      "select set_config('request.jwt.claim.sub',$1,false),set_config('farm.demo_role','farmer',false)",
      [scope],
    );
    await db.exec("set role authenticated");

    const beforeWs = (
      await db.query<{ v: Workspace }>("select public.farmer_workspace($1::jsonb) v", [
        JSON.stringify({ search: {} }),
      ])
    ).rows[0].v;
    const sampleListingName = beforeWs.results.items[0].name;
    const sampleListingDesc = beforeWs.results.items[0].description;

    await db.query("select public.farmer_change($1,$2::jsonb)", [
      "profile",
      JSON.stringify({ ...beforeWs.profile, language: "hi" }),
    ]);
    const afterFarmerWs = (
      await db.query<{ v: Workspace }>("select public.farmer_workspace($1::jsonb) v", [
        JSON.stringify({ search: {} }),
      ])
    ).rows[0].v;
    assert.equal(afterFarmerWs.profile.language, "hi");
    // Stored user-generated equipment metadata remains untouched
    assert.equal(afterFarmerWs.results.items[0].name, sampleListingName);
    assert.equal(afterFarmerWs.results.items[0].description, sampleListingDesc);

    await db.exec("reset role");
    await db.query(
      "select set_config('request.jwt.claim.sub',$1,false),set_config('farm.demo_role','owner',false)",
      [scope],
    );
    await db.exec("set role authenticated");
    const ownerBefore = (
      await db.query<{ v: OwnerData }>("select public.demo_owner_workspace() v")
    ).rows[0].v;
    await db.query("select public.demo_owner_change($1,$2::jsonb)", [
      "profile",
      JSON.stringify({ ...ownerBefore.profile, language: "mr" }),
    ]);
    const ownerAfter = (
      await db.query<{ v: OwnerData }>("select public.demo_owner_workspace() v")
    ).rows[0].v;
    assert.equal(ownerAfter.profile.language, "mr");
  } finally {
    await db.close();
  }

  // Also check production public.profiles preferred_language constraint & persistence
  const prod = new PGlite();
  try {
    await prod.exec(`
      create role authenticated;
      create role anon;
      create schema auth;
      create table auth.users(id uuid primary key, raw_user_meta_data jsonb);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      grant usage on schema auth to authenticated;
    `);
    await prod.exec(
      await readFile("supabase/migrations/202612070001_profiles.sql", "utf8"),
    );
    const uid = "00000000-0000-4000-8000-000000000099";
    await prod.query("insert into auth.users values($1,$2)", [
      uid,
      JSON.stringify({ full_name: "Suresh", role: "farmer" }),
    ]);
    await prod.query("select set_config('request.jwt.claim.sub',$1,false)", [
      uid,
    ]);
    await prod.exec("set role authenticated");

    await prod.query(
      "update public.profiles set preferred_language = 'hi' where id = $1",
      [uid],
    );
    const rowHi = await prod.query<{ preferred_language: string }>(
      "select preferred_language from public.profiles where id = $1",
      [uid],
    );
    assert.equal(rowHi.rows[0].preferred_language, "hi");

    await assert.rejects(
      prod.query(
        "update public.profiles set preferred_language = 'de' where id = $1",
        [uid],
      ),
    );
  } finally {
    await prod.close();
  }
});

test("AI search synchronizes prompt response language with selected locale without translating listing records", async () => {
  let capturedSystem = "";
  const mockListing: Listing = {
    id: "11111111-1111-4111-8111-111111111111",
    name: "Mahindra 575 DI",
    category: "tractors",
    category_label: "Tractors",
    brand: "Mahindra",
    model: "575 DI",
    description: "45 HP tractor for ploughing.",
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
    specs: { Power: "45 hp" },
    tasks: ["Field preparation"],
    crops: ["Sugarcane"],
    accessories: ["Kit"],
    fuel: "Farmer supplies fuel",
    rating: 4.8,
    review_count: 3,
    distance: 4.2,
    available: true,
    images: [{ src: "/images/tractors.webp", alt: "Tractor" }],
  };

  const result = await runAiSearch({
    query: "बारामती मध्ये ऊस नांगरणीसाठी ट्रॅक्टर",
    today: "2026-12-10",
    locale: "mr",
    fetchMarketplace: async () => ({
      items: [mockListing],
      count: 1,
      page: 1,
      total: 1,
    }),
    generate: (async ({ system }: { system: string }) => {
      capturedSystem = system;
      return {
        ok: true,
        model: "gemini-test",
        data: {
          q: "tractor",
          category: "tractors",
          task: "ऊस नांगरणी",
          acreage: null,
          location: "बारामती",
          min: null,
          max: null,
          start: null,
          end: null,
          durationDays: null,
          delivery: null,
          operator: null,
          detectedLanguage: "mr",
          summary: "बारामतीजवळ ट्रॅक्टर शोधत आहोत.",
        },
      };
    }) as Parameters<typeof runAiSearch>[0]["generate"],
  });

  assert.equal(result.ok, true);
  assert.match(capturedSystem, /Marathi \(Devanagari script\)/);
  if (result.ok) {
    assert.equal(result.interpretation.summary, "बारामतीजवळ ट्रॅक्टर शोधत आहोत.");
    assert.equal(result.results.items[0].name, "Mahindra 575 DI");
  }
});
