"use client";
import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Plus,
  Play,
  Tractor,
  Sprout,
  X,
  Check,
  CalendarDays,
} from "lucide-react";
import { Reveal } from "./field-motion";
import { useInView, useReducedMotion, animate } from "motion/react";
import { categories, type Role } from "@/lib/content";
import { DemoButton } from "./session-buttons";
import { formatMsg, intlLocale, messages, type Locale } from "@/i18n";
export function Equipment({ locale = "en" }: { locale?: Locale }) {
  const [all, setAll] = useState(false);
  const t = messages(locale);
  const m = t.marketing;
  return (
    <section id="equipment" className="wrap section">
      <Reveal className="sectionHead">
        <div>
          <div className="kicker">
            <span /> {m.directoryKicker}
          </div>
          <h2>{m.directoryTitle}</h2>
          <p>{m.directorySubtitle}</p>
        </div>
        <button
          className="textbtn"
          aria-expanded={all}
          onClick={() => setAll(!all)}
        >
          {all ? m.showFeatured : m.viewAllCategories}{" "}
          <ArrowRight size={16} />
        </button>
      </Reveal>
      <div className="catalog">
        {categories.slice(0, all ? 6 : 3).map((c, i) => {
          const cat = t.categories[c.slug];
          return (
            <Reveal kind="image" key={c.slug} delay={(i % 3) * 65}>
              <Link
                className="equipmentCard"
                href={"/register?role=farmer&category=" + c.slug}
              >
                <div className="cardphoto">
                  <Image
                    src={"/images/" + c.slug + ".webp"}
                    fill
                    sizes="(max-width:650px) 94vw, 33vw"
                    alt={cat.name + " " + m.onLandSuffix}
                  />
                  <span className="photoTag">{cat.group}</span>
                </div>
                <div className="cardbody">
                  <div>
                    <h3>{cat.name}</h3>
                    <p>{cat.use}</p>
                  </div>
                  <ArrowUpRight aria-label={m.exploreLabel} />
                </div>
              </Link>
            </Reveal>
          );
        })}
      </div>
      <noscript>
        <nav
          aria-label="Additional equipment categories"
          className="fallbackLinks"
        >
          {categories.slice(3).map((c) => (
            <Link
              key={c.slug}
              href={"/register?role=farmer&category=" + c.slug}
            >
              {t.categories[c.slug].name}
            </Link>
          ))}
        </nav>
      </noscript>
    </section>
  );
}
function Choices({
  role,
  change,
  locale,
}: {
  role: Role;
  change: (r: Role) => void;
  locale: Locale;
}) {
  const m = messages(locale).marketing;
  const roleLabel = { farmer: m.farmerRole, owner: m.ownerRole };
  return (
    <div className="choices" aria-label={m.walkthroughAria}>
      {(["farmer", "owner"] as const).map((r) => (
        <button key={r} aria-pressed={r === role} onClick={() => change(r)}>
          {roleLabel[r]}
        </button>
      ))}
    </div>
  );
}
export function Journey({ locale = "en" }: { locale?: Locale }) {
  const [role, setRole] = useState<Role>("farmer"),
    [step, setStep] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const reduce = useReducedMotion();
  const t = messages(locale);
  const m = t.marketing;
  function choose(r: Role) {
    setRole(r);
    setStep(0);
  }
  function close() {
    const el = dialog.current;
    if (!el || !el.open) return;
    if (reduce || !el.animate) {
      el.close();
      return;
    }
    const animation = el.animate(
      [
        { opacity: 1, transform: "translateY(0)" },
        { opacity: 0, transform: "translateY(6px)" },
      ],
      { duration: 160, easing: "ease-in" },
    );
    animation.onfinish = () => el.close();
  }
  const change = (amount: number) =>
    setStep((s) => Math.max(0, Math.min(4, s + amount)));
  return (
    <section id="how" className="wrap section split">
      <div>
        <div className="kicker">
          <span /> {m.howKicker}
        </div>
        <h2>{m.howTitle}</h2>
        <p>{m.howSubtitle}</p>
        <Choices role={role} change={choose} locale={locale} />
        <button
          className="btn forest"
          onClick={() => {
            setStep(0);
            dialog.current?.showModal();
          }}
        >
          <Play size={15} /> {m.startWalkthrough}
        </button>
      </div>
      <ol key={role} className="timeline">
        {m.journeys[role].map(([a, b], i) => (
          <li key={a}>
            <Reveal kind="line" delay={i * 50}>
              <b>0{i + 1}</b>
              <div>
                <h3>{a}</h3>
                <p>{b}</p>
              </div>
            </Reveal>
          </li>
        ))}
      </ol>
      <noscript>
        <details>
          <summary>{m.ownerRole}</summary>
          <ol>
            {m.journeys.owner.map(([title, description]) => (
              <li key={title}>
                <strong>{title}</strong> — {description}
              </li>
            ))}
          </ol>
        </details>
      </noscript>
      <dialog
        ref={dialog}
        aria-labelledby="tour-title"
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") change(1);
          if (e.key === "ArrowLeft") change(-1);
        }}
      >
        <div className="dialoghead">
          <div className="kicker">{m.demoPreviewKicker}</div>
          <button
            className="iconbtn"
            aria-label={m.closeWalkthrough}
            onClick={close}
          >
            <X />
          </button>
        </div>
        <Choices role={role} change={choose} locale={locale} />
        <div key={role + step} className="preview">
          <Image
            src="/images/tractors.webp"
            width={130}
            height={100}
            alt={m.tourMachineAlt}
          />
          <div>
            <small>{m.tourStageLabels[step]}</small>
            <h3>{m.tourMachine}</h3>
            <span>
              {
                (role === "farmer"
                  ? m.tourFarmerPreview
                  : m.tourOwnerPreview)[step]
              }
            </span>
          </div>
          {step === 4 ? <Check /> : <CalendarDays />}
        </div>
        <div aria-live="polite">
          <small>{formatMsg(m.stepOfFive, { n: step + 1 })}</small>
          <h2 id="tour-title">{m.journeys[role][step][0]}</h2>
          <p>{m.journeys[role][step][1]}</p>
        </div>
        <progress value={step + 1} max={5} aria-label={m.tourProgress} />
        <div className="tourControls">
          <button
            className="btn outline"
            disabled={!step}
            onClick={() => change(-1)}
          >
            <ChevronLeft size={16} /> {t.common.previous}
          </button>
          <button
            className="btn forest"
            onClick={() => (step === 4 ? close() : change(1))}
          >
            {step === 4 ? t.common.finish : t.common.next}
            <ChevronRight size={16} />
          </button>
        </div>
      </dialog>
    </section>
  );
}
function Counter({
  value,
  prefix = "",
  locale = "en",
}: {
  value: number;
  prefix?: string;
  locale?: Locale;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const visible = useInView(ref, { once: true });
  const reduced = useReducedMotion();
  const fmt = intlLocale(locale);
  useEffect(() => {
    if (!visible || !ref.current) return;
    const el = ref.current;
    const set = (n: number) => {
      el.textContent = prefix + Math.round(n).toLocaleString(fmt);
    };
    if (reduced) {
      set(value);
      return;
    }
    const anim = animate(0, value, {
      duration: 0.95,
      ease: "easeOut",
      onUpdate: set,
    });
    return () => anim.stop();
  }, [visible, value, prefix, reduced, fmt]);
  return (
    <span ref={ref}>
      {prefix}
      {value.toLocaleString(fmt)}
    </span>
  );
}
export function Impact({ locale = "en" }: { locale?: Locale }) {
  const m = messages(locale).marketing;
  return (
    <section className="impact">
      <div className="wrap">
        <div className="kicker">
          <span /> {m.impactKicker}
        </div>
        <h2>{m.impactTitle}</h2>
        <strong>{m.impactBadge}</strong>
        <p>{m.impactSubtitle}</p>
        <div className="metrics">
          {m.impactMetrics.map((s, i) => (
            <div key={s}>
              <Counter
                value={[240, 85, 12, 180000][i]}
                prefix={i === 3 ? "₹" : ""}
                locale={locale}
              />
              <small>{s}</small>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
export function Demos({ locale = "en" }: { locale?: Locale }) {
  const m = messages(locale).marketing;
  return (
    <section className="section wrap" id="demo">
      <div className="kicker">
        <span /> {m.demoKicker}
      </div>
      <h2>{m.demoTitle}</h2>
      <p>{m.demoSubtitle}</p>
      <div className="demoGrid">
        {(["farmer", "owner"] as const).map((r) => (
          <article key={r}>
            {r === "farmer" ? <Sprout /> : <Tractor />}
            <h3>{r === "farmer" ? m.demoFarmerTitle : m.demoOwnerTitle}</h3>
            <p>{r === "farmer" ? m.demoFarmerText : m.demoOwnerText}</p>
            <DemoButton role={r} locale={locale} />
          </article>
        ))}
      </div>
    </section>
  );
}
export function FAQ({ locale = "en" }: { locale?: Locale }) {
  const [open, setOpen] = useState(-1);
  const m = messages(locale).marketing;
  return (
    <section className="faq wrap section" id="faq">
      <div className="faqTitle">
        <div className="kicker">
          <span /> {m.faqKicker}
        </div>
        <h2>{m.faqTitle}</h2>
      </div>
      <noscript>
        <style>{".faqInteractive{display:none}"}</style>
        <div>
          {m.faqs.map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </noscript>
      <div className="faqInteractive">
        {m.faqs.map(([q, a], i) => (
          <div className="question" key={q}>
            <h3>
              <button
                aria-expanded={open === i}
                aria-controls={"answer-" + i}
                onClick={() => setOpen(open === i ? -1 : i)}
              >
                {q}
                <Plus className="faqPlus" />
              </button>
            </h3>
            <div
              id={"answer-" + i}
              aria-hidden={open !== i}
              className={"answer " + (open === i ? "expanded" : "")}
            >
              <div>
                <p>{a}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
