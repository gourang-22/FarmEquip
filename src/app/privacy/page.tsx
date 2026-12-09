import { Header, Footer } from "@/components/navigation";
import { messages } from "@/i18n";
import { getLocale } from "@/i18n/server";
export default async function Policy() {
  const locale = await getLocale();
  const t = messages(locale).legal;
  return (
    <>
      <Header locale={locale} />
      <main id="main" className="wrap section policy">
        <div className="kicker">{t.draftKicker}</div>
        <h1>{t.privacyTitle}</h1>
        <p>{t.privacyP1}</p>
        <p>{t.reviewNote}</p>
      </main>
      <Footer locale={locale} />
    </>
  );
}
