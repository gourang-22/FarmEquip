"use client";
import { useEffect, useRef } from "react";
import type { ReactNode } from "react";

// Apply a one-shot entrance only after intersection. The server-rendered
// content is visible before hydration and when motion is disabled.
export function Reveal({
  children,
  kind = "rise",
  className = "",
  delay = 0,
}: {
  children: ReactNode;
  kind?: "rise" | "image" | "line";
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (
      !node ||
      !window.IntersectionObserver ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        node.dataset.entered = "true";
        observer.disconnect();
      },
      { threshold: 0.06 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <div
      ref={ref}
      className={className}
      data-reveal={kind}
      style={{ animationDelay: delay + "ms" }}
    >
      {children}
    </div>
  );
}
export function HeroMotion({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const media = matchMedia(
      "(min-width: 991px) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
    );
    let frame = 0;
    function draw() {
      frame = 0;
      const y = window.scrollY;
      if (node && y < node.offsetHeight + 150)
        node.style.setProperty("--drift", Math.min(48, y * 0.1) + "px");
    }
    function scroll() {
      if (!frame) frame = requestAnimationFrame(draw);
    }
    function sync() {
      window.removeEventListener("scroll", scroll);
      cancelAnimationFrame(frame);
      frame = 0;
      if (media.matches) {
        draw();
        window.addEventListener("scroll", scroll, { passive: true });
      } else node?.style.removeProperty("--drift");
    }
    sync();
    media.addEventListener("change", sync);
    return () => {
      media.removeEventListener("change", sync);
      window.removeEventListener("scroll", scroll);
      cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <div ref={ref} className="heroVisual">
      {children}
    </div>
  );
}
