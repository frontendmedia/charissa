"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { Media } from "@/lib/types";
import { MediaView } from "./Editable";
import { sfx } from "@/lib/sfx";

type Open = (items: Media[], index: number, title?: string) => void;
const Ctx = createContext<Open>(() => {});
export const useLightbox = () => useContext(Ctx);

export function LightboxProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<{ items: Media[]; index: number; title?: string } | null>(null);
  const open = useCallback<Open>((items, index, title) => {
    sfx.shutter();
    setState({ items: items.filter((m) => m.url), index, title });
  }, []);
  const close = () => setState(null);
  const go = useCallback(
    (d: number) => setState((s) => (s ? { ...s, index: (s.index + d + s.items.length) % s.items.length } : s)),
    []
  );

  useEffect(() => {
    if (!state) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state, go]);

  const cur = state?.items[state.index];

  return (
    <Ctx.Provider value={open}>
      {children}
      <AnimatePresence>
        {state && cur && (
          <motion.div
            className="fixed inset-0 z-[90] flex flex-col items-center justify-center bg-black/95 p-4 backdrop-blur-xl"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={close}
          >
            <div className="absolute left-4 top-4 text-xs uppercase tracking-[0.3em] text-soft/70">
              {state.title} · {state.index + 1}/{state.items.length}
            </div>
            <button className="absolute right-4 top-4 text-2xl text-white" onClick={close} aria-label="Sluiten">
              ✕
            </button>
            <AnimatePresence mode="wait">
              <motion.div
                key={cur.id}
                initial={{ opacity: 0, scale: 0.92, rotate: -2 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ type: "spring", stiffness: 200, damping: 22 }}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                onDragEnd={(_, info) => {
                  if (info.offset.x < -80) go(1);
                  if (info.offset.x > 80) go(-1);
                }}
                onClick={(e) => e.stopPropagation()}
                className="max-h-[80vh] max-w-[92vw]"
              >
                <MediaView media={cur} controls size={1800} className="max-h-[80vh] max-w-[92vw] rounded-2xl object-contain" />
              </motion.div>
            </AnimatePresence>
            {cur.caption && <p className="mt-4 max-w-lg text-center font-hand text-3xl text-soft">{cur.caption}</p>}
            {state.items.length > 1 && (
              <>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    go(-1);
                  }}
                  className="absolute left-2 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white hover:bg-pink md:left-8"
                >
                  ←
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    go(1);
                  }}
                  className="absolute right-2 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white hover:bg-pink md:right-8"
                >
                  →
                </button>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </Ctx.Provider>
  );
}
