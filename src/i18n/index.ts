import { english, type Messages } from "./en";
import { hindi } from "./hi";
import { marathi } from "./mr";

export type { Messages };

export const langCookie = "fe_lang";

export const locales = [
  { code: "en", label: "English", available: true },
  { code: "hi", label: "हिन्दी", available: true },
  { code: "mr", label: "मराठी", available: true },
] as const;

export type Locale = (typeof locales)[number]["code"];

const resources: Record<Locale, Messages> = {
  en: english,
  hi: hindi,
  mr: marathi,
};

export function resolveLocale(value?: unknown): Locale {
  return value === "hi" || value === "mr" ? value : "en";
}

export function messages(locale: Locale = "en"): Messages {
  return resources[locale] ?? english;
}

export function intlLocale(locale: Locale): string {
  return locale === "hi" ? "hi-IN" : locale === "mr" ? "mr-IN" : "en-IN";
}

export function speechLocale(locale: Locale): string {
  return intlLocale(locale);
}

export function formatMsg(
  template: string,
  vars: Record<string, string | number>,
): string {
  return Object.entries(vars).reduce(
    (out, [k, v]) => out.replaceAll("{" + k + "}", String(v)),
    template,
  );
}

export function translateCategory(
  t: Messages,
  slug: string,
  fallback: string,
): string {
  const entry = t.categories[slug as keyof typeof t.categories];
  return entry ? entry.name : fallback;
}

export function translateStatus(t: Messages, status: string): string {
  return t.statuses[status as keyof typeof t.statuses] ?? status;
}

export function translateCondition(t: Messages, condition: string): string {
  return t.conditions[condition as keyof typeof t.conditions] ?? condition;
}

export function translateEvent(t: Messages, event: string): string {
  for (const [prefix, translated] of Object.entries(t.events)) {
    if (event === prefix) return translated;
    if (event.startsWith(prefix + " · ")) {
      const rest = event.slice(prefix.length + 3);
      if (prefix === "Sample rental") {
        return translated + " · " + translateStatus(t, rest);
      }
      return translated + " · " + rest;
    }
  }
  return event;
}

const shortMonths: Record<Locale, readonly string[]> = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  hi: ["जन", "फ़र", "मार्च", "अप्रै", "मई", "जून", "जुला", "अग", "सित", "अक्टू", "नव", "दिस"],
  mr: ["जाने", "फेब्रु", "मार्च", "एप्रि", "मे", "जून", "जुलै", "ऑग", "सप्टें", "ऑक्टो", "नोव्हें", "डिसें"],
};

const longMonths: Record<Locale, readonly string[]> = {
  en: [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ],
  hi: [
    "जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून",
    "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर",
  ],
  mr: [
    "जानेवारी", "फेब्रुवारी", "मार्च", "एप्रिल", "मे", "जून",
    "जुलै", "ऑगस्ट", "सप्टेंबर", "ऑक्टोबर", "नोव्हेंबर", "डिसेंबर",
  ],
};

export function formatDateForLocale(day: string, locale: Locale): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(day);
  if (!m) return day;
  const monthIdx = Number(m[2]) - 1;
  const month = shortMonths[locale][monthIdx];
  if (!month) return day;
  return `${Number(m[3])} ${month} ${m[1]}`;
}

export function formatMonthForLocale(month: string, locale: Locale): string {
  const m = /^(\d{4})-(\d{2})/.exec(month);
  if (!m) return month;
  const monthIdx = Number(m[2]) - 1;
  const label = longMonths[locale][monthIdx];
  if (!label) return month;
  return `${label} ${m[1]}`;
}
