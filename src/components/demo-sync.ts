"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
export function publishDemoChange() {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel("farmequip-demo");
  channel.postMessage("refresh");
  channel.close();
}
export function useDemoSync(demo: boolean) {
  const router = useRouter();
  const last = useRef(0);
  useEffect(() => {
    const refresh = (force = false) => {
      const now = Date.now();
      if (!force && now - last.current < 2500) return;
      last.current = now;
      router.refresh();
    };
    const onFocus = () => refresh(demo);
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh(false);
    };
    const channel =
      demo && typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel("farmequip-demo")
        : null;
    if (channel) channel.onmessage = () => refresh(true);
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      channel?.close();
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [demo, router]);
}
