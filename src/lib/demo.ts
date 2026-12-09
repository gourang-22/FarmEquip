import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { roleSchema } from "./validation";
import type { Role } from "./content";
export const demoCookie = "fe_demo";
export const demoLifetime = 3600;
function secret() {
  const configured = process.env.DEMO_SESSION_SECRET;
  if (configured && configured.length >= 32) return configured;
  if (process.env.NODE_ENV === "production") return null;
  const cache = globalThis as typeof globalThis & { feLocalKey?: string };
  return (cache.feLocalKey ??= randomBytes(32).toString("hex"));
}
const sign = (s: string, key: string) =>
  createHmac("sha256", key).update(s).digest("base64url");
export function issueDemo(role: Role, previous?: string) {
  const key = secret();
  if (!key) return null;
  const existing = previous && readDemo(previous) ? previous.split(".") : null;
  const payload = [
    role,
    existing?.[1] ?? Date.now() + demoLifetime * 1000,
    existing?.[2] ?? randomBytes(16).toString("hex"),
  ].join(".");
  return payload + "." + sign(payload, key);
}
export function readDemo(token?: string): Role | null {
  const key = secret();
  if (!key || !token) return null;
  const parts = token.split(".");
  if (parts.length !== 4) return null;
  const [r, expiry, , signature] = parts;
  const expected = Buffer.from(sign(parts.slice(0, 3).join("."), key)),
    given = Buffer.from(signature);
  if (
    given.length !== expected.length ||
    !timingSafeEqual(given, expected) ||
    !Number.isSafeInteger(Number(expiry)) ||
    Number(expiry) <= Date.now()
  )
    return null;
  return roleSchema.safeParse(r).data ?? null;
}
