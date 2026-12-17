"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useInView, animate } from "framer-motion";
import { T, ListControls, AddButton } from "./Editable";
import { useEdit } from "./EditContext";
import { SectionTitle } from "./Effects";
import { daysBetween, uid } from "@/lib/utils";
import { sfx } from "@/lib/sfx";
import type { Content, SlideColor } from "@/lib/types";

const THEMES: Record<SlideColor, { bg: string; fg: string; accent: string }> = {
  pink: { bg: "bg-pink", fg: "text-white", accent: "#ffe3f1" },
  lilac: { bg: "bg-lilac", fg: "text-night", accent: "#2a1233" },
  acid: { bg: "bg-acid", fg: "text-night", accent: "#ff2e93" },
  red: { bg: "bg-[#ff3b5c]", fg: "text-white", accent: "#ffd6ea" },
  night: { bg: "bg-night", fg: "text-white", accent: "#ff2e93" },
  chrome: { bg: "bg-gradient-to-br from-[#f5f0f7] via-[#ffc4e2] to-[#b69cff]", fg: "text-night", accent: "#ff2e93" },
};
const COLORS = Object.keys(THEMES) as SlideColor[];

export function useStats(c: Content) {
  return useMemo(() => {
    const days = daysBetween(c.meta.togetherSince);
    const moments = c.timeline.items.filter((i) => i.kind === "moment").length;
    const raves = c.timeline.items.filter((i) => i.tag === "Rave").length;
    const photos = c.timeline.items.reduce((n, i) => n + i.media.length, 0);
    const fill = (s: string) =>
      s
        .replaceAll("{dagen}", String(days))
        .replaceAll("{uren}", (days * 24).toLocaleString("nl-NL"))
        .replaceAll("{momenten}", String(moments))
        .replaceAll("{raves}", String(raves))
        .replaceAll("{fotos}", String(photos))
        .replaceAll("{naam}", c.meta.herName);
    return { days, moments, raves, photos, fill };
  }, [c]);
}

function HeartShape({ className = "", color }: { className?: string; color: string }) {
  return (
    <svg viewBox="0 0 32 29" className={className} fill={color}>
      <path d="M16 28.5S0 18.6 0 8.6C0 3.8 3.8 0 8.4 0c3.1 0 5.9 1.7 7.6 4.3C17.7 1.7 20.5 0 23.6 0 28.2 0 32 3.8 32 8.6c0 10-16 19.9-16 19.9z" />
    </svg>
  );
}

function Story({ start, onClose }: { start: number; onClose: () => void }) {
  const { content, editing, update } = useEdit();
  const slides = content.wrapped.slides;
  const [i, setI] = useState(start);
  const [paused, setPaused] = useState(false);
  const { fill } = useStats(content);
  const DURATION = 6000;

  const go = useCallback(
    (d: number) => {
      setI((cur) => {
        const n = cur + d;
        if (n < 0) return 0;
        if (n >= slides.length) {
          onClose();
          return cur;
        }
        sfx.slide(n);
        return n;
      });
    },
    [slides.length, onClose]
  );

  useEffect(() => {
    if (paused || editing) return;
    const t = setTimeout(() => go(1), DURATION);
    return () => clearTimeout(t);
  }, [i, paused, editing, go]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [go, onClose]);

  const s = slides[i];
  if (!s) return null;
  const th = THEMES[s.color] || THEMES.pink;
  const base = `wrapped.slides.${i}`;

  return (
    <motion.div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/90 backdrop-blur"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <div className="relative h-[100svh] w-full max-w-[480px] overflow-hidden md:h-[88vh] md:rounded-[28px]">
        <AnimatePresence mode="popLayout">
          <motion.div
            key={s.id}
            className={`absolute inset-0 ${th.bg} ${th.fg}`}
            initial={{ clipPath: "circle(0% at 50% 50%)" }}
            animate={{ clipPath: "circle(150% at 50% 50%)" }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.7, ease: [0.7, 0, 0.2, 1] }}
          >
            {/* decoratie */}
            <motion.div
              className="absolute -right-24 -top-24 opacity-25"
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, duration: 30, ease: "linear" }}
            >
              <HeartShape className="h-80 w-80" color={th.accent} />
            </motion.div>
            <motion.div
              className="absolute -bottom-32 -left-20 h-96 w-96 rounded-full border-[40px] opacity-20"
              style={{ borderColor: th.accent }}
              animate={{ scale: [1, 1.15, 1] }}
              transition={{ repeat: Infinity, duration: 3 }}
            />
            <div className="absolute inset-x-0 top-[18%] overflow-hidden whitespace-nowrap opacity-10">
              <div className="marquee inline-block font-display text-7xl font-black uppercase" style={{ ["--speed" as string]: "18s" }}>
                {Array(8).fill(fill(s.big)).join(" · ")} · {Array(8).fill(fill(s.big)).join(" · ")}
              </div>
            </div>

            <div className="relative flex h-full flex-col justify-center px-8 pb-24 pt-20">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="mb-5 font-display text-xs font-bold uppercase tracking-[0.25em] opacity-80"
              >
                <T path={`${base}.kicker`} />
              </motion.div>
              <motion.div
                initial={{ opacity: 0, scale: 0.6, rotate: -4 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                transition={{ delay: 0.55, type: "spring", stiffness: 140, damping: 11 }}
                className="font-display text-[15vw] font-black uppercase leading-[0.9] tracking-tight md:text-7xl"
                style={{ wordBreak: "break-word" }}
              >
                <T path={`${base}.big`} format={fill} />
              </motion.div>
              <motion.p
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.9 }}
                className="mt-6 font-serif text-2xl italic leading-snug md:text-[26px]"
              >
                <T path={`${base}.caption`} format={fill} />
              </motion.p>
              {editing && (
                <div className="mt-6 flex flex-wrap items-center gap-2 rounded-xl bg-black/60 p-3 text-xs text-white">
                  <span className="opacity-70">Kleur:</span>
                  {COLORS.map((c) => (
                    <button
                      key={c}
                      onClick={() => update(`${base}.color`, c)}
                      className={`h-6 w-6 rounded-full border-2 ${THEMES[c].bg} ${s.color === c ? "border-white" : "border-transparent"}`}
                      title={c}
                    />
                  ))}
                  <ListControls path="wrapped.slides" index={i} className="ml-auto" />
                  <p className="w-full opacity-60">
                    Tip: gebruik {"{dagen}"}, {"{uren}"}, {"{momenten}"}, {"{raves}"} of {"{fotos}"}; die worden automatisch ingevuld.
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        </AnimatePresence>

        {/* tikzones */}
        {!editing && (
          <>
            <button
              className="absolute inset-y-0 left-0 z-10 w-1/3"
              onClick={() => go(-1)}
              onPointerDown={() => setPaused(true)}
              onPointerUp={() => setPaused(false)}
              aria-label="Vorige"
            />
            <button
              className="absolute inset-y-0 right-0 z-10 w-2/3"
              onClick={() => go(1)}
              onPointerDown={() => setPaused(true)}
              onPointerUp={() => setPaused(false)}
              aria-label="Volgende"
            />
          </>
        )}

        {/* voortgang */}
        <div className="absolute inset-x-3 top-3 z-20 flex gap-1">
          {slides.map((sl, j) => (
            <div key={sl.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/30">
              <motion.div
                key={`${sl.id}-${i}`}
                className="h-full bg-white"
                initial={{ width: j < i ? "100%" : "0%" }}
                animate={{ width: j < i ? "100%" : j === i ? (editing ? "100%" : "100%") : "0%" }}
                transition={{ duration: j === i && !editing ? DURATION / 1000 : 0, ease: "linear" }}
              />
            </div>
          ))}
        </div>
        <div className="absolute inset-x-4 top-7 z-20 flex items-center justify-between text-xs font-bold text-white/90 drop-shadow">
          <span className="font-display tracking-widest">WRAPPED · 2026</span>
          <button onClick={onClose} className="text-lg" aria-label="Sluiten">
            ✕
          </button>
        </div>
        {editing && (
          <div className="absolute inset-x-0 bottom-4 z-20 flex justify-center gap-3">
            <button onClick={() => go(-1)} className="rounded-full bg-black/70 px-4 py-2 text-xs text-white">
              ← vorige
            </button>
            <button onClick={() => go(1)} className="rounded-full bg-black/70 px-4 py-2 text-xs text-white">
              volgende →
            </button>
          </div>
        )}
      </div>
    </motion.div>
  );
}

function CountUp({ value }: { value: number | string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  useEffect(() => {
    if (!inView || typeof value !== "number" || !ref.current) return;
    const ctrl = animate(0, value, {
      duration: 1.6,
      ease: [0.2, 0.8, 0.2, 1],
      onUpdate: (v) => ref.current && (ref.current.textContent = String(Math.round(v))),
    });
    return () => ctrl.stop();
  }, [inView, value]);
  return <span ref={ref}>{typeof value === "number" ? 0 : value}</span>;
}

export default function Wrapped() {
  const { content, editing, update } = useEdit();
  const [open, setOpen] = useState<number | null>(null);
  const stats = useStats(content);
  const tiles = [
    { n: stats.days, l: "dagen samen", c: "from-pink to-hot" },
    { n: stats.moments, l: "grote momenten", c: "from-lilac to-[#7d5cff]" },
    { n: stats.raves, l: "raves", c: "from-acid to-[#9be000] text-night" },
    { n: "∞", l: "kleine momenten", c: "from-soft to-pink" },
  ];

  return (
    <section id="wrapped" className="relative px-6 py-28">
      <SectionTitle eyebrow="Jouw jaar in cijfers">
        <T path="wrapped.title" />
      </SectionTitle>
      <p className="mx-auto -mt-4 mb-12 max-w-lg text-center text-soft/80">
        <T path="wrapped.intro" />
      </p>

      <div className="mx-auto grid max-w-4xl grid-cols-2 gap-4 md:grid-cols-4" style={{ perspective: 1000 }}>
        {tiles.map((t, i) => (
          <motion.div
            key={t.l}
            initial={{ opacity: 0, y: 80, rotateX: 60, rotate: i % 2 ? 8 : -8 }}
            whileInView={{ opacity: 1, y: 0, rotateX: 0, rotate: i % 2 ? 2 : -2 }}
            whileHover={{ rotate: 0, scale: 1.05 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.1, type: "spring", stiffness: 100 }}
            className={`aspect-[4/5] rounded-3xl bg-gradient-to-br p-5 ${t.c} flex flex-col justify-between shadow-2xl shadow-pink/10`}
          >
            <span className="font-display text-[10px] font-bold uppercase tracking-widest opacity-80">#{i + 1}</span>
            <div>
              <div className="font-display text-5xl font-black md:text-6xl"><CountUp value={t.n} /></div>
              <div className="mt-1 text-sm font-semibold opacity-90">{t.l}</div>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="mt-14 flex justify-center">
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => {
            sfx.wrappedStart();
            setOpen(0);
          }}
          className="group relative overflow-hidden rounded-full bg-white px-9 py-5 font-display text-sm font-bold uppercase tracking-widest text-night"
        >
          <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-pink via-soft to-lilac transition-transform duration-500 group-hover:translate-x-0" />
          <span className="relative flex items-center gap-3">
            ▶ <T path="wrapped.button" />
          </span>
        </motion.button>
      </div>

      {editing && (
        <AddButton
          onClick={() =>
            update("wrapped.slides", [
              ...content.wrapped.slides,
              { id: uid(), kicker: "Nieuw", big: "Grote tekst", caption: "Onderschrift", color: "pink" },
            ])
          }
        >
          Wrapped-slide toevoegen ({content.wrapped.slides.length} nu)
        </AddButton>
      )}

      <AnimatePresence>{open !== null && <Story start={open} onClose={() => setOpen(null)} />}</AnimatePresence>
    </section>
  );
}
