"use client";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Tractor,
  Heart,
  CalendarDays,
  Star,
  Bell,
  Settings,
  LogOut,
  PanelLeftClose,
  Menu,
  X,
  Search,
  MapPin,
  ChevronDown,
  GitCompareArrows,
  ArrowRight,
  Leaf,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { Language } from "@/components/navigation";
import { DemoSwitch } from "../demo-switch";
import { useDemoSync, publishDemoChange } from "../demo-sync";
import { logout } from "@/app/actions";
import { updateFarmer } from "@/app/farmer/actions";
import type { Workspace } from "@/lib/farmer/types";
import {
  formatMsg,
  messages,
  translateEvent,
  type Locale,
  type Messages,
} from "@/i18n";
const navKeys = [
  ["dashboard", LayoutDashboard],
  ["equipment", Tractor],
  ["saved", Heart],
  ["bookings", CalendarDays],
  ["reviews", Star],
  ["notifications", Bell],
  ["profile", Settings],
] as const;
type Change = (
  action: string,
  data: Record<string, unknown>,
  success?: string,
) => Promise<{ error?: string; booking?: string }>;
const FarmContext = createContext<{
  data: Workspace;
  demo: boolean;
  locale: Locale;
  t: Messages;
  change: Change;
  busy: boolean;
} | null>(null);
export function useFarm() {
  const ctx = useContext(FarmContext);
  if (!ctx) throw new Error("Farmer workspace required");
  return ctx;
}
export function Shell({
  data,
  demo,
  locale = "en",
  children,
}: {
  data: Workspace;
  demo: boolean;
  locale?: Locale;
  children: React.ReactNode;
}) {
  const t = messages(locale);
  const f = t.farmer;
  const [collapsed, setCollapsed] = useState(false),
    [feedback, setFeedback] = useState(""),
    [working, setWorking] = useState(false),
    [refreshing, transition] = useTransition();
  const router = useRouter(),
    path = usePathname(),
    navDialog = useRef<HTMLDialogElement>(null),
    lock = useRef(false);
  useEffect(() => {
    const key = setTimeout(
      () => setCollapsed(localStorage.getItem("farm-sidebar") === "compact"),
      0,
    );
    return () => clearTimeout(key);
  }, []);
  useEffect(() => {
    if (!feedback) return;
    const id = setTimeout(() => setFeedback(""), 5000);
    return () => clearTimeout(id);
  }, [feedback]);
  const unread = data.notifications.filter((n) => !n.seen).length,
    compare = data.selected.filter((s) => s.kind === "compare");
  async function change(
    action: string,
    p: Record<string, unknown>,
    success = t.common.savedToast,
  ) {
    if (lock.current) return { error: t.common.updateInProgress };
    lock.current = true;
    setWorking(true);
    try {
      const result = await updateFarmer(action, p);
      setFeedback(result.error || success);
      if (!result.error) {
        if (demo) publishDemoChange();
        transition(() => router.refresh());
      }
      return result;
    } catch {
      const error = t.common.offlineError;
      setFeedback(error);
      return { error };
    } finally {
      lock.current = false;
      setWorking(false);
    }
  }
  const navItems = navKeys.map(([key, Icon]) => {
    const label = f.nav[key];
    return (
      <Link
        key={key}
        aria-current={path.startsWith("/farmer/" + key) ? "page" : undefined}
        title={label}
        href={"/farmer/" + key}
        onClick={() => navDialog.current?.close()}
      >
        <Icon size={19} />
        <span>{label}</span>
      </Link>
    );
  });
  useDemoSync(demo);
  const initials = data.profile.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0].toUpperCase())
    .join("");
  return (
    <FarmContext.Provider
      value={{
        data,
        demo,
        locale,
        t,
        change,
        busy: working || refreshing,
      }}
    >
      <div className={"farmApp " + (collapsed ? "narrow" : "")}>
        <aside className="farmSide">
          <Brand ariaLabel={t.common.homeAria} />
          <nav aria-label={f.navAria}>{navItems}</nav>
          <div className="sideBottom">
            {demo && <DemoSwitch role="owner" locale={locale} />}
            {demo && (
              <span className="demoMark">
                <Leaf size={15} />
                <span>{t.common.demoSession}</span>
              </span>
            )}
            <form action={logout}>
              <button title={t.common.signOut}>
                <LogOut size={18} />
                <span>{t.common.signOut}</span>
              </button>
            </form>
            <button
              onClick={() => {
                setCollapsed(!collapsed);
                localStorage.setItem(
                  "farm-sidebar",
                  collapsed ? "full" : "compact",
                );
              }}
              aria-label={
                collapsed ? t.common.expandSidebar : t.common.collapseSidebar
              }
            >
              <PanelLeftClose size={18} />
              <span>{t.common.collapseSidebar}</span>
            </button>
          </div>
        </aside>
        <div className="farmBody">
          <header className="farmTop">
            <button
              className="mobileToggle"
              aria-label={f.openNav}
              onClick={() => navDialog.current?.showModal()}
            >
              <Menu />
            </button>
            <form action="/farmer/equipment" className="globalSearch">
              <Search size={17} />
              <input
                name="q"
                aria-label={f.searchAria}
                placeholder={f.searchPlaceholder}
              />
            </form>
            <Link href="/farmer/profile" className="locationLink">
              <MapPin size={15} />
              {data.profile.village || f.setLocation}
            </Link>
            <span className="langLink">
              <Language locale={locale} />
            </span>
            <details className="farmDrop">
              <summary
                aria-label={formatMsg(f.notificationsAria, { count: unread })}
              >
                <Bell size={19} />
                {unread > 0 && <b>{unread}</b>}
              </summary>
              <section>
                <h3>{f.notificationsLabel}</h3>
                {data.notifications.slice(0, 3).map((n) => (
                  <Link key={n.id} href={"/farmer/bookings/" + n.booking}>
                    {translateEvent(t, n.event)}
                  </Link>
                ))}
                {!data.notifications.length && <p>{f.noNotificationsYet}</p>}
                <Link href="/farmer/notifications">{f.allNotifications}</Link>
              </section>
            </details>
            <details className="farmDrop">
              <summary aria-label={f.accountMenuAria}>
                <span className="avatar">{initials}</span>
                <ChevronDown size={13} />
              </summary>
              <section>
                <strong>{data.profile.name}</strong>
                <Link href="/farmer/profile">{f.nav.profile}</Link>
                <Link href="/">{t.common.publicWebsite}</Link>
                <form action={logout}>
                  <button>{t.common.logOut}</button>
                </form>
              </section>
            </details>
          </header>
          <main id="main" className="farmMain" key={path}>
            {demo && <div className="mobileDemo">{f.mobileDemoBanner}</div>}
            {children}
          </main>
        </div>
        {compare.length > 0 && path !== "/farmer/compare" && (
          <Link className="compareTray" href="/farmer/compare">
            <GitCompareArrows size={17} /> {f.compareEquipment}{" "}
            <b>{compare.length}/3</b>
            <ArrowRight size={16} />
          </Link>
        )}
        <dialog
          className="mobileFarmNav"
          ref={navDialog}
          aria-label={f.navAria}
        >
          <button
            className="closeNav"
            onClick={() => navDialog.current?.close()}
            aria-label={f.closeNav}
          >
            <X />
          </button>
          <Brand ariaLabel={t.common.homeAria} />
          <nav>{navItems}</nav>
          <Language locale={locale} />
          {demo && <DemoSwitch role="owner" locale={locale} />}
          <form action={logout}>
            <button>{t.common.signOut}</button>
          </form>
        </dialog>
        <div role="status" className={feedback ? "farmToast" : ""}>
          {feedback}
        </div>
      </div>
    </FarmContext.Provider>
  );
}
