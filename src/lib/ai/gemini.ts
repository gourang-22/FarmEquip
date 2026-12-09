import { z } from "zod";

export const defaultGeminiModel = "gemini-3.5-flash-lite";

export function geminiModel(): string {
  const configured = process.env.GEMINI_MODEL?.trim();
  if (configured && /^[a-zA-Z0-9._-]{3,80}$/.test(configured)) {
    return configured;
  }
  return defaultGeminiModel;
}

type RateBucket = { timestamps: number[] };

const rateStore = globalThis as typeof globalThis & {
  feAiRateLimits?: Map<string, RateBucket>;
};

export function checkAiRateLimit(
  actorKey: string,
  limit = 15,
  windowMs = 60_000,
  now = Date.now(),
): { allowed: boolean; retryAfterSeconds: number } {
  const map = (rateStore.feAiRateLimits ??= new Map());
  if (map.size > 2000) {
    for (const [k, v] of map.entries()) {
      if (!v.timestamps.length || v.timestamps[v.timestamps.length - 1] < now - windowMs) {
        map.delete(k);
      }
    }
  }
  const bucket: RateBucket = map.get(actorKey) ?? { timestamps: [] };
  const recent = bucket.timestamps.filter((t: number) => now - t < windowMs);
  if (recent.length >= limit) {
    bucket.timestamps = recent;
    map.set(actorKey, bucket);
    const oldest = recent[0];
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)),
    };
  }
  recent.push(now);
  bucket.timestamps = recent;
  map.set(actorKey, bucket);
  return { allowed: true, retryAfterSeconds: 0 };
}

export type GeminiFailureCode =
  | "unconfigured"
  | "rate_limited"
  | "unavailable"
  | "timeout"
  | "invalid_output";

export type GeminiResult<T> =
  | { ok: true; data: T; model: string }
  | { ok: false; code: GeminiFailureCode; message: string };

export async function generateStructuredJson<T>({
  system,
  prompt,
  schema,
  zodSchema,
  timeoutMs = 9000,
  temperature = 0,
  maxOutputTokens = 1024,
  fetchImpl = fetch,
}: {
  system: string;
  prompt: string;
  schema: Record<string, unknown>;
  zodSchema: z.ZodType<T>;
  timeoutMs?: number;
  temperature?: number;
  maxOutputTokens?: number;
  fetchImpl?: typeof fetch;
}): Promise<GeminiResult<T>> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return {
      ok: false,
      code: "unconfigured",
      message: "AI discovery is not configured on this server.",
    };
  }

  const model = geminiModel();
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  let res: Response;
  try {
    res = await fetchImpl(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature,
          maxOutputTokens,
          responseMimeType: "application/json",
          responseSchema: schema,
        },
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    const isTimeout =
      err instanceof Error &&
      (err.name === "TimeoutError" || err.name === "AbortError");
    return {
      ok: false,
      code: isTimeout ? "timeout" : "unavailable",
      message: isTimeout
        ? "AI discovery timed out. Please use standard marketplace search or retry."
        : "AI discovery is temporarily unreachable. Please use standard marketplace search.",
    };
  }

  if (res.status === 429) {
    return {
      ok: false,
      code: "rate_limited",
      message:
        "AI search quota is temporarily busy. Standard marketplace search remains available.",
    };
  }

  if (!res.ok) {
    return {
      ok: false,
      code: "unavailable",
      message:
        "AI discovery is temporarily unavailable. Standard marketplace search remains available.",
    };
  }

  let body: {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  try {
    body = (await res.json()) as typeof body;
  } catch {
    return {
      ok: false,
      code: "invalid_output",
      message: "AI returned an unreadable response.",
    };
  }

  const rawText = body?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    return {
      ok: false,
      code: "invalid_output",
      message: "AI returned an empty response.",
    };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      code: "invalid_output",
      message: "AI returned invalid structured JSON.",
    };
  }

  const validated = zodSchema.safeParse(parsedJson);
  if (!validated.success) {
    return {
      ok: false,
      code: "invalid_output",
      message: "AI output failed schema validation.",
    };
  }

  return { ok: true, data: validated.data, model };
}
