// @ts-nocheck
import { createContext, useContext, useEffect, useMemo, useState } from "react";

export type DeviceKind = "mobile" | "tablet" | "desktop";

type DeviceCtx = {
  kind: DeviceKind;
  width: number;
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  isTouch: boolean;
};

const Ctx = createContext<DeviceCtx | null>(null);

function detect(): DeviceCtx {
  const width = typeof window !== "undefined" ? window.innerWidth : 1280;
  const isTouch = typeof window !== "undefined" && ("ontouchstart" in window || navigator.maxTouchPoints > 0);
  const kind: DeviceKind = width < 768 ? "mobile" : width < 1200 ? "tablet" : "desktop";
  return { kind, width, isMobile: kind === "mobile", isTablet: kind === "tablet", isDesktop: kind === "desktop", isTouch };
}

export function DeviceProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<DeviceCtx>(detect);
  useEffect(() => {
    const onResize = () => setState(detect());
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  useEffect(() => {
    document.documentElement.classList.remove("mobile", "tablet", "desktop");
    document.documentElement.classList.add(state.kind);
  }, [state.kind]);
  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}

export function useDevice() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useDevice must be used inside DeviceProvider");
  return ctx;
}

