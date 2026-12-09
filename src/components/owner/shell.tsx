"use client";
import { useState, useRef, useEffect, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Tractor,
  Plus,
  CalendarDays,
  Inbox,
  KeyRound,
  History,
  ChartNoAxesCombined,
  Star,
  Bell,
  Settings,
  PanelLeftClose,
  Menu,
  X,
  ChevronDown,
  Leaf,
  LogOut,
} from "lucide-react";
import { Brand } from "../brand";
import { Language } from "../navigation";
import { DemoSwitch } from "../demo-switch";
import { logout } from "@/app/actions";
import { changeOwner } from "@/app/owner/actions";
import { OwnerContext } from "./context";
import type { OwnerData } from "@/lib/owner/model";
import { useDemoSync, publishDemoChange } from "../demo-sync";
import { formatMsg, messages, translateEvent, type Locale } from "@/i18n";
export const ownerNav = [
  ["dashboard", LayoutDashboard],
  ["equipment", Tractor],
  ["add", Plus],
  ["calendar", CalendarDays],
  ["requests", Inbox],
  ["active", KeyRound],
  ["history", History],
  ["analytics", ChartNoAxesCombined],
  ["reviews", Star],
  ["notifications", Bell],
  ["profile", Settings],
] as const;
export function OwnerShell({
  w,
  demo,
  locale = "en",
  children,
}: {
  w: OwnerData;
  demo: boolean;
  locale?: Locale;
  children: React.ReactNode;
}) {
  const t = messages(locale);
  const o = t.owner;
  const path = usePathname(),
    router = useRouter();
  useDemoSync(demo);
  const [narrow, N] = useState(false),
    [working, B] = useState(false),
    [pending, T] = useTransition(),
    [msg, M] = useState("");
  const lock = useRef(false),
    mobile = useRef<HTMLDialogElement>(null);
  const unread = w.notifications.filter((n) => !n.seen).length,
    requests = w.bookings.filter((b) => b.status === "Pending").length;
  useEffect(() => {
    const timer = setTimeout(
      () => N(localStorage.getItem("owner-sidebar") === "narrow"),
      0,
    );
    return () => clearTimeout(timer);
  }, []);
  async function change(
    action: string,
    p: Record<string, unknown>,
    message = t.common.savedToast,
  ) {
    if (lock.current) return { error: t.common.updateInProgress };
    lock.current = true;
    B(true);
    try {
      const r = await changeOwner(action, p);
      M(r.error || message);
      if (!r.error && action !== "draft") {
        if (demo) publishDemoChange();
        T(() => router.refresh());
      }
      return r;
    } catch {
      const error = demo
        ? t.common.demoOfflineError
        : t.common.offlineError;
      M(error);
      return { error };
    } finally {
      lock.current = false;
      B(false);
    }
  }
  useEffect(() => {
    if (!msg) return;
    const timer = setTimeout(() => M(""), 5500);
    return () => clearTimeout(timer);
  }, [msg]);
  const nav = ownerNav.map(([slug, Icon]) => {
    const title = o.nav[slug];
    return (
      <Link
        href={"/owner/" + slug}
        key={slug}
        aria-current={path.startsWith("/owner/" + slug) ? "page" : undefined}
        title={title}
        onClick={() => mobile.current?.close()}
      >
        <Icon size={17} />
        <span>{title}</span>
        {((slug === "requests" && requests > 0) ||
          (slug === "notifications" && unread > 0)) && (
          <small>{slug === "requests" ? requests : unread}</small>
        )}
      </Link>
    );
  });
  const activeNavKey = ownerNav.find(([k]) =>
    path.startsWith("/owner/" + k),
  )?.[0];
  return (
    <OwnerContext.Provider
      value={{ w, demo, locale, t, busy: working || pending, change }}
    >
      <div className={"farmApp ownerApp " + (narrow ? "narrow" : "")}>
        <aside className="farmSide">
          <Brand ariaLabel={t.common.homeAria} />
          <div className="ownerLabel">{o.workspaceLabel}</div>
          <nav aria-label={o.navAria}>{nav}</nav>
          <div className="sideBottom">
            {demo && <DemoSwitch role="farmer" locale={locale} />}
            <form action={logout}>
              <button title={t.common.signOut}>
                <LogOut size={16} />
                <span>{t.common.signOut}</span>
              </button>
            </form>
            <button
              aria-label={
                narrow ? t.common.expandSidebar : t.common.collapseSidebar
              }
              onClick={() => {
                N(!narrow);
                localStorage.setItem(
                  "owner-sidebar",
                  narrow ? "full" : "narrow",
                );
              }}
            >
              <PanelLeftClose size={16} />
              <span>{t.common.collapseSidebar}</span>
            </button>
          </div>
        </aside>
        <div className="farmBody">
          <header className="farmTop">
            <button
              className="mobileToggle"
              aria-label={o.openNav}
              onClick={() => mobile.current?.showModal()}
            >
              <Menu />
            </button>
            <span className="deskTitle">
              {activeNavKey ? o.nav[activeNavKey] : o.workspaceLabel}
            </span>
            {demo && (
              <span className="ownerDemo">
                <Leaf size={13} />
                {t.common.demoSession}
              </span>
            )}
            <span className="langLink">
              <Language locale={locale} />
            </span>
            <details className="farmDrop">
              <summary
                aria-label={formatMsg(o.notificationsAria, { count: unread })}
              >
                <Bell size={18} />
                {unread > 0 && <b>{unread}</b>}
              </summary>
              <section>
                {w.notifications.slice(0, 3).map((n) => (
                  <Link key={n.id} href={"/owner/history/" + n.booking}>
                    {translateEvent(t, n.event)}
                  </Link>
                ))}
                {!w.notifications.length && (
                  <p>{t.farmer.noNotificationsYet}</p>
                )}
                <Link href="/owner/notifications">{o.allNotifications}</Link>
              </section>
            </details>
            <details className="farmDrop">
              <summary aria-label={o.accountAria}>
                <span className="avatar">{w.profile.business.slice(0, 1)}</span>
                <ChevronDown size={14} />
              </summary>
              <section>
                <strong>{w.profile.business}</strong>
                <Link href="/owner/profile">{o.profileSettingsLink}</Link>
                <Link href="/">{t.common.publicWebsite}</Link>
                {demo && <DemoSwitch role="farmer" locale={locale} />}
              </section>
            </details>
          </header>
          <main id="main" className="farmMain ownerMain" key={path}>
            {children}
          </main>
        </div>
        <dialog ref={mobile} className="mobileFarmNav" aria-label={o.navAria}>
          <button
            aria-label={o.closeNav}
            className="closeNav"
            onClick={() => mobile.current?.close()}
          >
            <X />
          </button>
          <Brand ariaLabel={t.common.homeAria} />
          <nav>{nav}</nav>
          <Language locale={locale} />
          {demo && <DemoSwitch role="farmer" locale={locale} />}
          <form action={logout}>
            <button>{t.common.signOut}</button>
          </form>
          <Link href="/">{t.common.publicWebsite}</Link>
        </dialog>
        <div role="status" className={msg ? "farmToast" : ""}>
          {msg}
        </div>
      </div>
    </OwnerContext.Provider>
  );
}
