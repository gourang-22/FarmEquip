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

export function formatDateForLocale(day: string, locale: Locale): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(day.slice(0, 10) + "T12:00:00Z"));
}

export function formatMonthForLocale(month: string, locale: Locale): string {
  return new Date(month + "-01T12:00:00Z").toLocaleDateString(
    intlLocale(locale),
    {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    },
  );
}
