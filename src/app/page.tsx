import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ArrowDown,
  ArrowUpRight,
  Tractor,
  MapPin,
  Layers3,
  Handshake,
  Wheat,
} from "lucide-react";
import { Header, Footer } from "@/components/navigation";
import { Equipment, Journey, Impact, FAQ, Demos } from "@/components/marketing";
import { HeroMotion, Reveal } from "@/components/field-motion";
import { messages } from "@/i18n";
import { getLocale } from "@/i18n/server";
export default async function Home() {
  const locale = await getLocale();
  const t = messages(locale);
  const hero = t.hero;
  const m = t.marketing;
  return (
    <>
      <Header cinematic locale={locale} />
      <main id="main">
        <section className="hero">
          <HeroMotion>
            <picture>
              <source
                media="(max-width:650px)"
                srcSet="/images/harvest-mobile.webp"
              />
              <Image
                src="/images/harvest-light.webp"
                alt="A red tractor cultivating a field in the late afternoon light"
                fill
                loading="eager"
                fetchPriority="high"
                sizes="100vw"
              />
            </picture>
          </HeroMotion>
          <div className="shade" />
          <div className="wrap heroInner">
            <div className="kicker heroK">
              <Wheat size={16} /> {hero.kicker}
            </div>
            <h1>
              <span className="lineMask">
                <span>{hero.headline}</span>
              </span>
              <span className="lineMask">
                <em>{hero.emphasis}</em>
              </span>
            </h1>
            <p>{hero.description}</p>
            <div className="actions">
              <Link href="#equipment" className="btn parchment">
                <Tractor size={19} />
                {hero.rent}
                <ArrowRight size={16} />
              </Link>
              <Link href="/register?role=owner" className="btn glass">
                {hero.list}
                <ArrowUpRight size={16} />
              </Link>
            </div>
          </div>
          <a
            className="scrollCue"
            href="#equipment"
            aria-label={hero.scrollCue}
          >
            <ArrowDown size={16} />
          </a>
        </section>
        <div className="band">
          <div className="wrap bandinner">
            <span>
              <MapPin />
              {t.band[0]}
            </span>
            <span>
              <Layers3 />
              {t.band[1]}
            </span>
            <span>
              <Handshake />
              {t.band[2]}
            </span>
          </div>
        </div>
        <Equipment locale={locale} />
        <section id="about" className="story">
          <div className="wrap storyLayout">
            <Reveal kind="image" className="storyPortrait">
              <Image
                src="/images/field-portrait.webp"
                alt="A farmer steering a tractor through a cut field"
                fill
                sizes="(max-width:650px) 90vw, 43vw"
              />
            </Reveal>
            <div className="storyText">
              <div>
                <div className="kicker">
                  <Wheat /> {m.storyKicker}
                </div>
                <h2>
                  {m.storyTitleLine1}
                  <br />
                  <em>{m.storyTitleLine2}</em>
                </h2>
              </div>
              <div>
                <p>{m.storyP1}</p>
                <p>{m.storyP2}</p>
              </div>
            </div>
          </div>
        </section>
        <Journey locale={locale} />
        <section className="benefits wrap">
          <div className="kicker">
            <span /> {m.benefitsKicker}
          </div>
          <h2>{m.benefitsTitle}</h2>
          <p>{m.benefitsSubtitle}</p>
          <ul>
            {m.benefits.map((x) => (
              <li key={x}>
                <Wheat size={18} />
                {x}
              </li>
            ))}
          </ul>
        </section>
        <Impact locale={locale} />
        <Demos locale={locale} />
        <FAQ locale={locale} />
      </main>
      <Footer locale={locale} />
    </>
  );
}
