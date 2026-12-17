"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValue, useTransform, animate } from "framer-motion";
import { T, ListControls, AddButton } from "./Editable";
import { useEdit } from "./EditContext";
import { SectionTitle } from "./Effects";
import { sfx, audio } from "@/lib/sfx";

function HoldEnvelope({ onOpen }: { onOpen: () => void }) {
  const p = useMotionValue(0);
  const holding = useRef(false);
  const raf = useRef(0);
  const [pct, setPct] = useState(0);
  const dash = useTransform(p, (v) => 289 * (1 - v));
  const shake = useTransform(p, (v) => v * 3);

  const loop = (last: number, lastBeat: number) => (now: number) => {
    if (!holding.current) return;
    const dt = (now - last) / 1000;
    const v = Math.min(1, p.get() + dt / 1.8);
    p.set(v);
    setPct(v);
    let lb = lastBeat;
    if (now - lastBeat > 560 - v * 420) {
      sfx.beat(v);
      lb = now;
    }
    if (v >= 1) {
      holding.current = false;
      sfx.envelope();
      onOpen();
      return;
    }
    raf.current = requestAnimationFrame(loop(now, lb));
  };

  const start = () => {
    audio();
    holding.current = true;
    const now = performance.now();
    raf.current = requestAnimationFrame(loop(now, 0));
  };
  const stop = () => {
    holding.current = false;
    cancelAnimationFrame(raf.current);
    animate(p, 0, { duration: 0.4, onUpdate: setPct });
  };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  return (
    <motion.div exit={{ y: 60, opacity: 0, scale: 0.9 }} className="relative mx-auto aspect-[3/2] w-full max-w-md select-none">
      <motion.div
        className="absolute inset-0"
        style={{ x: useTransform(shake, (s) => (Math.random() - 0.5) * s * 2), rotate: useTransform(shake, (s) => (Math.random() - 0.5) * s) }}
      >
        <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-[#ffd6ea] to-[#ffb3d9] shadow-[0_30px_80px_-20px_rgba(255,46,147,.6)]" />
        <div
          className="absolute inset-x-0 top-0 h-1/2 rounded-t-2xl bg-gradient-to-b from-[#ffc4e2] to-[#ff9dcc]"
          style={{ clipPath: "polygon(0 0, 100% 0, 50% 100%)" }}
        />
        <div className="absolute inset-x-0 bottom-0 h-1/2" style={{ clipPath: "polygon(0 100%, 50% 0, 100% 100%)", background: "#ffc4e2" }} />
      </motion.div>
      {/* lakzegel om vast te houden */}
      <button
        onPointerDown={start}
        onPointerUp={stop}
        onPointerLeave={stop}
        onContextMenu={(e) => e.preventDefault()}
        className="absolute left-1/2 top-1/2 grid h-28 w-28 -translate-x-1/2 -translate-y-1/2 touch-none place-items-center"
        aria-label="Houd vast om de brief te openen"
      >
        <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90">
          <circle cx="50" cy="50" r="46" fill="none" stroke="rgba(255,255,255,.35)" strokeWidth="4" />
          <motion.circle cx="50" cy="50" r="46" fill="none" stroke="#ff2e93" strokeWidth="5" strokeLinecap="round" strokeDasharray="289" style={{ strokeDashoffset: dash }} />
        </svg>
        <motion.div
          animate={{ scale: [1, 1.1, 1] }}
          transition={{ repeat: Infinity, duration: Math.max(0.25, 1.3 - pct) }}
          className="grid h-20 w-20 place-items-center rounded-full bg-gradient-to-br from-pink to-hot text-3xl shadow-[0_0_40px_rgba(255,46,147,.7)]"
        >
          💗
        </motion.div>
      </button>
      <span className="absolute -bottom-10 left-0 right-0 text-center text-xs text-soft/60">
        {pct > 0 ? "blijf vasthouden…" : "houd het hartje vast om de brief te openen"}
      </span>
    </motion.div>
  );
}

export default function Letter() {
  const { content, editing, update } = useEdit();
  const [open, setOpen] = useState(false);
  const isOpen = open || editing;
  const paras = content.letter.paragraphs;

  return (
    <section id="brief" className="relative px-6 py-28">
      <SectionTitle eyebrow="Van mij, voor jou">
        <T path="letter.title" />
      </SectionTitle>

      <AnimatePresence mode="wait">
        {!isOpen ? (
          <HoldEnvelope key="env" onOpen={() => setOpen(true)} />
        ) : (
          <motion.article
            key="paper"
            initial={{ y: 120, opacity: 0, rotate: -3 }}
            animate={{ y: 0, opacity: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 60, damping: 14 }}
            className="relative mx-auto max-w-2xl rounded-[6px] bg-[#fff6fa] px-7 py-12 text-plum shadow-[0_40px_120px_-30px_rgba(255,46,147,.55)] md:px-16 md:py-16"
            style={{
              backgroundImage: "repeating-linear-gradient(transparent 0 35px, rgba(255,46,147,.12) 35px 36px)",
            }}
          >
            <div className="absolute -top-4 left-1/2 h-8 w-28 -translate-x-1/2 rotate-2 bg-soft/70" />
            <T path="letter.opening" as="p" className="block font-hand text-4xl text-hot" />
            <div className="mt-6 space-y-6">
              {paras.map((_, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 20, filter: "blur(6px)" }}
                  whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  viewport={{ once: true, margin: "-60px" }}
                  transition={{ duration: 0.9 }}
                  className="relative"
                >
                  <T path={`letter.paragraphs.${i}`} as="p" className="block font-serif text-[22px] leading-[1.55] md:text-2xl" />
                  {editing && (
                    <div className="absolute -right-3 top-0 md:-right-14">
                      <ListControls path="letter.paragraphs" index={i} className="flex-col" />
                    </div>
                  )}
                </motion.div>
              ))}
            </div>
            {editing && <AddButton onClick={() => update("letter.paragraphs", [...paras, "Nieuwe alinea…"])}>Alinea toevoegen</AddButton>}
            <T path="letter.signoff" as="p" className="mt-10 block text-right font-hand text-4xl leading-tight text-hot" />
          </motion.article>
        )}
      </AnimatePresence>
    </section>
  );
}
