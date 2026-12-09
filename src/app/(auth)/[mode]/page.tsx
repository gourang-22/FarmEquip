import Image from "next/image";
import { notFound, redirect } from "next/navigation";
import { Brand } from "@/components/brand";
import { AuthForm, type Mode } from "@/components/auth-form";
import { Language } from "@/components/navigation";
import { categorySlug } from "@/lib/content";
import { database } from "@/lib/supabase";
import { messages } from "@/i18n";
import { getLocale } from "@/i18n/server";
export default async function Auth({
  params,
  searchParams,
}: {
  params: Promise<{ mode: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { mode } = await params,
    q = await searchParams;
  if (!["register", "login", "forgot", "reset"].includes(mode)) notFound();
  if (mode === "reset") {
    const db = await database();
    if (!db || !(await db.auth.getUser()).data.user) redirect("/forgot");
  }
  const locale = await getLocale();
  const t = messages(locale);
  return (
    <main id="main" className="authLayout">
      <aside>
        <Image
          fill
          sizes="46vw"
          src="/images/field.webp"
          alt={t.auth.asideAlt}
        />
        <div>
          <h2>
            {t.hero.headline}
            <br />
            <em>{t.hero.emphasis}</em>
          </h2>
        </div>
      </aside>
      <section>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
            flexWrap: "wrap",
          }}
        >
          <Brand ariaLabel={t.common.homeAria} />
          <Language locale={locale} />
        </div>
        <AuthForm
          mode={mode as Mode}
          initialRole={q.role === "owner" ? "owner" : "farmer"}
          category={categorySlug(q.category)}
          notice={q.notice}
          locale={locale}
        />
      </section>
    </main>
  );
}
