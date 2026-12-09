"use client";
import { useState, useEffect, useRef, useTransition } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Globe2, Menu, X, ArrowUpRight } from "lucide-react";
import { Brand } from "./brand";
import { locales, messages, type Locale } from "@/i18n";
import { setLanguage } from "@/app/actions";
export function Language({
  locale = "en",
  onChanged,
}: {
  locale?: Locale;
  onChanged?: (next: Locale) => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const t = messages(locale);
  return (
    <label className="language">
      <Globe2 size={16} />
      <select
        aria-label={t.common.languageLabel}
        value={locale}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.value as Locale;
          startTransition(async () => {
            await setLanguage(next);
            onChanged?.(next);
            router.refresh();
          });
        }}
      >
        {locales.map((l) => (
          <option key={l.code} value={l.code} disabled={!l.available}>
            {l.label}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Header({
  cinematic = false,
  locale = "en",
}: {
  cinematic?: boolean;
  locale?: Locale;
}) {
  const t = messages(locale);
  const nav = t.navigation;
  const [active, setActive] = useState("/");
  const toggle = useRef<HTMLButtonElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!cinematic) return;
    const sections = Array.from(
      document.querySelectorAll<HTMLElement>("main > section"),
    );
    const update = () => {
      const section = sections
        .filter((el) => el.getBoundingClientRect().top <= innerHeight * 0.36)
        .at(-1);
      setActive(
        section?.id ? "/#" + section.id : section === sections[0] ? "/" : "",
      );
    };
    const observer = new IntersectionObserver(update, {
      rootMargin: "-35% 0px -64% 0px",
    });
    sections.forEach((s) => observer.observe(s));
    update();
    return () => observer.disconnect();
  }, [cinematic]);
  const [open, setOpen] = useState(false),
    [scroll, setScroll] = useState(false);
  useEffect(() => {
    function update() {
      setScroll(window.scrollY > 16);
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  return (
    <header
      className={[
        "sticky",
        cinematic ? "cinematic" : "",
        scroll ? "scrolled" : "",
        open ? "menuOpen" : "",
      ].join(" ")}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          setOpen(false);
          toggle.current?.focus();
        }
      }}
    >
      <div className="navwrap">
        <Brand ariaLabel={t.common.homeAria} />
        <nav className="wideNav" aria-label="Main">
          {nav.map(([a, b]) => (
            <Link
              key={b}
              href={b}
              aria-current={cinematic && active === b ? "location" : undefined}
            >
              {a}
            </Link>
          ))}
        </nav>
        <div className="navend">
          <Language locale={locale} />
          <Link className="signin" href="/login">
            {t.common.signIn}
          </Link>
          <Link className="btn forest compact" href="/register">
            {t.common.getStarted} <ArrowUpRight size={15} />
          </Link>
          <button
            ref={toggle}
            className="menubtn"
            aria-label={open ? t.common.closeMenu : t.common.openMenu}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      <AnimatePresence>
        {open && (
          <motion.nav
            initial={{ opacity: 0, y: reduced ? 0 : -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reduced ? 0 : -8 }}
            transition={{ duration: reduced ? 0 : 0.18 }}
            className="mobileNav"
            aria-label="Mobile"
          >
            {[...nav, [t.common.signIn, "/login"]].map(([a, b]) => (
              <Link key={b + a} onClick={() => setOpen(false)} href={b}>
                {a}
              </Link>
            ))}
            <Language locale={locale} />
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
export function Footer({ locale = "en" }: { locale?: Locale }) {
  const t = messages(locale);
  const nav = t.navigation;
  return (
    <footer>
      <div className="wrap foot">
        <div>
          <Brand ariaLabel={t.common.homeAria} />
          <p>{t.common.brandTagline}</p>
          <small>{t.common.footerSubtitle}</small>
        </div>
        <nav aria-label="Footer">
          {[
            ...nav.slice(1),
            [t.footerNav.faq, "/#faq"],
            [t.footerNav.privacy, "/privacy"],
            [t.footerNav.terms, "/terms"],
          ].map(([a, b]) => (
            <Link key={b + a} href={b}>
              {a}
            </Link>
          ))}
        </nav>
      </div>
      <div className="wrap footline">
        <small>© {new Date().getFullYear()} FarmEquip</small>
        <Language locale={locale} />
      </div>
    </footer>
  );
}
