"use client";

import { useEffect, useState } from "react";
import type { ComponentType } from "react";

type SceneProps = { onReady?: () => void };

function canRun3D(): boolean {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
  if (nav.connection?.saveData) return false;
  if ((nav.deviceMemory ?? 8) < 2) return false;
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    return false;
  }
}

/**
 * Loads the Three.js hero on first interaction or after the page has been idle, so the server-rendered headline stays the
 * largest paint. Reduced motion, Save-Data or no WebGL keep the static backdrop instead.
 */
export function HeroSceneLoader() {
  const [Scene, setScene] = useState<ComponentType<SceneProps> | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!canRun3D()) return;
    let cancelled = false;
    let started = false;
    const EVENTS = ["pointermove", "pointerdown", "wheel", "scroll", "touchstart", "keydown"] as const;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = () => {
      if (started || cancelled) return;
      started = true;
      EVENTS.forEach((e) => window.removeEventListener(e, load));
      clearTimeout(timer);
      void import("./HeroScene").then((m) => !cancelled && setScene(() => m.default));
    };
    // Start on the visitor's first interaction, or once the page has been idle for a moment,
    // so shader compilation never competes with the first tap or scroll.
    EVENTS.forEach((e) => window.addEventListener(e, load, { once: true, passive: true }));
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    const afterLoad = () => (timer = setTimeout(() => (w.requestIdleCallback ? w.requestIdleCallback(load, { timeout: 2000 }) : load()), 3500));
    if (document.readyState === "complete") afterLoad();
    else window.addEventListener("load", afterLoad, { once: true });
    return () => {
      cancelled = true;
      clearTimeout(timer);
      EVENTS.forEach((e) => window.removeEventListener(e, load));
    };
  }, []);

  return (
    <div className="absolute inset-0 transition-opacity duration-[1400ms]" style={{ opacity: ready ? 1 : 0 }}>
      {Scene && <Scene onReady={() => setTimeout(() => setReady(true), 120)} />}
    </div>
  );
}
