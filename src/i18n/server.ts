import { cookies } from "next/headers";
import { langCookie, resolveLocale, type Locale } from "./index";

export async function getLocale(preferred?: string | null): Promise<Locale> {
  const cookieVal = (await cookies()).get(langCookie)?.value;
  if (cookieVal === "en" || cookieVal === "hi" || cookieVal === "mr") {
    return cookieVal;
  }
  return resolveLocale(preferred);
}
