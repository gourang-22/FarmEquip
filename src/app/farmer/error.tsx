"use client";
import Link from "next/link";
import { messages, resolveLocale } from "@/i18n";
export default function ErrorView({ reset }: { reset: () => void }) {
  const lang =
    typeof document !== "undefined"
      ? resolveLocale(document.documentElement.lang)
      : "en";
  const t = messages(lang);
  return (
    <main id="main" className="wrap section">
      <h1>{t.farmer.errorView.title}</h1>
      <p>{t.farmer.errorView.text}</p>
      <button className="btn forest" onClick={reset}>
        {t.common.tryAgain}
      </button>
      <Link href="/">{t.common.backToHome}</Link>
    </main>
  );
}
