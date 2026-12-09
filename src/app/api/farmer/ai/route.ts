import { NextRequest, NextResponse } from "next/server";
import { demoCookie, readDemo } from "@/lib/demo";
import { identity } from "@/lib/identity";
import { database } from "@/lib/supabase";
import { farmerRpc } from "@/lib/farmer/server";
import { getLocale } from "@/i18n/server";
import type { Filters, Workspace } from "@/lib/farmer/types";
import {
  checkAiRateLimit,
  generateStructuredJson,
} from "@/lib/ai/gemini";
import {
  aiRequestSchema,
  runAiAssistant,
  runAiSearch,
} from "@/lib/ai/discovery";

const maxPayloadBytes = 4096;

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (
    !origin ||
    !URL.canParse(origin) ||
    new URL(origin).host !== req.headers.get("host")
  ) {
    return NextResponse.json(
      { ok: false, fallback: true, code: "forbidden", error: "Origin rejected." },
      { status: 403 },
    );
  }

  const demoToken = req.cookies.get(demoCookie)?.value;
  const demoRole = readDemo(demoToken);
  if (demoRole && demoRole !== "farmer") {
    return NextResponse.json(
      { ok: false, fallback: true, code: "forbidden", error: "Farmer access required." },
      { status: 403 },
    );
  }

  let actorKey = "";
  if (demoRole === "farmer" && demoToken) {
    actorKey = "demo:" + (demoToken.split(".")[2] || "unknown");
  } else {
    const actor = await identity();
    if (!actor || actor.role !== "farmer") {
      return NextResponse.json(
        { ok: false, fallback: true, code: "forbidden", error: "Farmer sign-in required." },
        { status: 403 },
      );
    }
    const db = await database();
    const userId = db ? (await db.auth.getUser()).data.user?.id : null;
    actorKey = "farmer:" + (userId || "session");
  }

  const limit = checkAiRateLimit(actorKey);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        fallback: true,
        code: "rate_limited",
        error:
          "Too many AI requests right now. Please wait a moment or use standard marketplace filters.",
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(limit.retryAfterSeconds),
          "Cache-Control": "private, no-store",
        },
      },
    );
  }

  const len = Number(req.headers.get("content-length"));
  if (Number.isFinite(len) && len > maxPayloadBytes) {
    return NextResponse.json(
      { ok: false, fallback: true, code: "too_large", error: "Request is too long." },
      { status: 413 },
    );
  }

  let rawBody: unknown;
  try {
    const text = await req.text();
    if (!text || Buffer.byteLength(text, "utf8") > maxPayloadBytes) {
      return NextResponse.json(
        { ok: false, fallback: true, code: "too_large", error: "Request is too long." },
        { status: 413 },
      );
    }
    rawBody = JSON.parse(text);
  } catch {
    return NextResponse.json(
      { ok: false, fallback: true, code: "bad_request", error: "Invalid request payload." },
      { status: 400 },
    );
  }

  const parsed = aiRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        fallback: true,
        code: "bad_request",
        error: parsed.error.issues[0]?.message || "Check your search input.",
      },
      { status: 400 },
    );
  }

  let today: string;
  try {
    const base = (await farmerRpc(null, {})) as Workspace;
    today = base.today;
  } catch {
    return NextResponse.json(
      { ok: false, fallback: true, code: "forbidden", error: "Farmer sign-in required." },
      { status: 403 },
    );
  }

  const fetchMarketplace = async (search: Filters) =>
    ((await farmerRpc(null, { search })) as Workspace).results;
  const activeLocale = parsed.data.locale ?? (await getLocale());

  const result =
    parsed.data.mode === "search"
      ? await runAiSearch({
          query: parsed.data.query,
          today,
          locale: activeLocale,
          fetchMarketplace,
          generate: generateStructuredJson,
        })
      : await runAiAssistant({
          input: parsed.data,
          today,
          locale: activeLocale,
          fetchMarketplace,
          generate: generateStructuredJson,
        });

  if (!result.ok) {
    const status =
      result.code === "rate_limited"
        ? 429
        : result.code === "invalid_output"
          ? 502
          : 503;
    return NextResponse.json(result, {
      status,
      headers: { "Cache-Control": "private, no-store" },
    });
  }

  return NextResponse.json(result, {
    status: 200,
    headers: { "Cache-Control": "private, no-store" },
  });
}
