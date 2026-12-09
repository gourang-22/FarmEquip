"use client";
import Link from "next/link";
import { messages, resolveLocale } from "@/i18n";
export default function OwnerError({ reset }: { reset: () => void }) {
  const lang =
    typeof document !== "undefined"
      ? resolveLocale(document.documentElement.lang)
      : "en";
  const t = messages(lang);
  return (
    <main id="main" className="wrap section">
      <h1>{t.owner.errorView.title}</h1>
      <p>{t.owner.errorView.text}</p>
      <button className="btn forest" onClick={reset}>
        {t.common.tryAgain}
      </button>
      <Link href="/">{t.common.publicWebsite}</Link>
    </main>
  );
}
