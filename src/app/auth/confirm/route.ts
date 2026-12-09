import { NextResponse, type NextRequest } from "next/server";
import { database } from "@/lib/supabase";
import { categorySlug } from "@/lib/content";
import { demoCookie } from "@/lib/demo";
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams,
    code = params.get("code"),
    token = params.get("token_hash"),
    type = params.get("type"),
    db = await database();
  let ok = false;
  if (
    db &&
    token &&
    (type === "email" || type === "signup" || type === "recovery")
  )
    ok = !(await db.auth.verifyOtp({ token_hash: token, type })).error;
  else if (db && code) ok = !(await db.auth.exchangeCodeForSession(code)).error;
  const category = categorySlug(params.get("category"));
  const next = ok
    ? type === "recovery" || params.get("recovery") === "1"
      ? "/reset"
      : "/account" + (category ? "?category=" + category : "")
    : "/login?notice=expired";
  const res = NextResponse.redirect(new URL(next, request.url));
  if (ok) res.cookies.delete(demoCookie);
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}
