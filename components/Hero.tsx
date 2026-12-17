"use client";
import dynamic from "next/dynamic";
import { motion, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";
import { T } from "./Editable";
import { useEdit } from "./EditContext";
import { daysBetween, shortDate } from "@/lib/utils";

const Hearts3D = dynamic(() => import("./Hearts3D"), { ssr: false });

export default function Hero() {
  const { content } = useEdit();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [0, 200]);
  const fade = useTransform(scrollYProgress, [0, 0.7], [1, 0]);
  const days = daysBetween(content.meta.togetherSince);
  const name = content.meta.herName;

  return (
    <section ref={ref} className="relative h-[100svh] min-h-[640px] overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(255,46,147,.22),transparent_60%)]" />
      <motion.div style={{ opacity: fade }} className="absolute inset-0">
        <Hearts3D className="absolute inset-0" />
      </motion.div>

      {/* grote "20" op de achtergrond */}
      <motion.div
        style={{ y }}
        className="pointer-events-none absolute inset-0 flex items-center justify-center font-display text-[55vw] font-black leading-none outline-text opacity-40 md:text-[38vw]"
      >
        {content.meta.age}
      </motion.div>

      <motion.div style={{ y, opacity: fade }} className="pointer-events-none relative z-10 flex h-full flex-col items-center justify-end pb-24 text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="pointer-events-auto mb-3 font-display text-xs tracking-[0.5em] text-soft"
        >
          <T path="hero.kicker" />
        </motion.div>
        <h1 className="whitespace-nowrap font-display text-[13vw] font-black uppercase leading-[0.85] tracking-tight md:text-[10vw]">
          {name.split("").map((ch, i) => (
            <motion.span
              key={i}
              className="chrome-text inline-block"
              initial={{ opacity: 0, y: 80, rotateX: -90 }}
              animate={{ opacity: 1, y: 0, rotateX: 0 }}
              transition={{ delay: 0.5 + i * 0.06, type: "spring", stiffness: 120, damping: 12 }}
            >
              {ch}
            </motion.span>
          ))}
        </h1>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.3 }}
          className="pointer-events-auto mt-4 max-w-xl px-6 font-serif text-2xl italic text-blush/90 md:text-3xl"
        >
          <T path="hero.subtitle" />
        </motion.p>
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 1.6 }}
          className="mt-6 flex items-center gap-2 rounded-full border border-pink/30 bg-black/40 px-4 py-2 text-xs backdrop-blur"
        >
          <span className="h-2 w-2 animate-pulse rounded-full bg-pink" />
          Samen sinds {shortDate(content.meta.togetherSince)} · <b className="text-white">{days} dagen</b> · {(days * 24).toLocaleString("nl-NL")} uur
        </motion.div>
        <p className="mt-6 text-[10px] uppercase tracking-[0.3em] text-soft/50">tik op het hartje</p>
      </motion.div>

      <motion.div
        animate={{ y: [0, 10, 0] }}
        transition={{ repeat: Infinity, duration: 2 }}
        className="absolute bottom-6 left-1/2 z-10 -translate-x-1/2 text-[10px] uppercase tracking-[0.3em] text-soft/60"
      >
        <T path="hero.scrollHint" /> ↓
      </motion.div>
    </section>
  );
}
