"use client";
import { useEffect, useState } from "react";

export const isCoarse = () => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
/** Maximale pixeldichtheid voor 3D: lager op telefoons voor snelheid */
export const MAX_DPR = () => (isCoarse() ? 1.25 : 1.75);

/** near: binnenkort in beeld (dan pas 3D laden); visible: nu in beeld (dan pas animeren) */
export function useNear(ref: React.RefObject<HTMLElement | null>) {
  const [near, setNear] = useState(false);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const a = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "120% 0px" });
    const b = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: "80px 0px" });
    a.observe(el);
    b.observe(el);
    return () => {
      a.disconnect();
      b.disconnect();
    };
  }, [ref]);
  return { near, visible };
}
