"use client";
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useScroll, useSpring, useTransform } from "framer-motion";

type P = { id: number; x: number; y: number; dx: number; dy: number; s: number; e: string; r: number };
const EMOJI = ["💗", "💖", "💕", "✨", "🩷", "💞"];
let n = 0;

/** Hartjes die wegvliegen bij een klik op het 3D-hart, en een spoor achter de cursor */
export function HeartBursts() {
  const [parts, setParts] = useState<P[]>([]);
  useEffect(() => {
    const spawn = (x: number, y: number, count: number, spread: number) => {
      const add: P[] = Array.from({ length: count }, () => {
        const a = Math.random() * Math.PI * 2;
        const v = spread * (0.4 + Math.random() * 0.8);
        return { id: n++, x, y, dx: Math.cos(a) * v, dy: Math.sin(a) * v - spread * 0.5, s: 0.8 + Math.random() * 1.4, e: EMOJI[Math.floor(Math.random() * EMOJI.length)], r: Math.random() * 80 - 40 };
      });
      setParts((p) => [...p.slice(-80), ...add]);
      setTimeout(() => setParts((p) => p.filter((q) => !add.includes(q))), 1600);
    };
    const onBurst = (e: Event) => {
      const d = (e as CustomEvent).detail;
      spawn(d.x, d.y, 18, 220);
    };
    let last = 0;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const now = performance.now();
      if (now - last < 90) return;
      last = now;
      spawn(e.clientX, e.clientY, 1, 30);
    };
    window.addEventListener("heart-burst", onBurst);
    window.addEventListener("pointermove", onMove);
    return () => {
      window.removeEventListener("heart-burst", onBurst);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);
  return (
    <div className="pointer-events-none fixed inset-0 z-[70] overflow-hidden">
      <AnimatePresence>
        {parts.map((p) => (
          <motion.span
            key={p.id}
            className="absolute select-none"
            style={{ left: p.x, top: p.y, fontSize: 14 * p.s }}
            initial={{ x: "-50%", y: "-50%", opacity: 1, scale: 0.4, rotate: 0 }}
            animate={{ x: `calc(-50% + ${p.dx}px)`, y: `calc(-50% + ${p.dy}px)`, opacity: 0, scale: 1, rotate: p.r }}
            transition={{ duration: 1.4, ease: "easeOut" }}
          >
            {p.e}
          </motion.span>
        ))}
      </AnimatePresence>
    </div>
  );
}

export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });
  return <motion.div style={{ scaleX }} className="fixed left-0 right-0 top-0 z-50 h-[3px] origin-left bg-gradient-to-r from-pink via-soft to-lilac" />;
}

/** Kop voor elke sectie */
export function SectionTitle({ eyebrow, children }: { eyebrow: string; children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }}
      className="mb-10 text-center"
    >
      <div className="mb-4 font-display text-[10px] font-bold uppercase tracking-[0.4em] text-pink">{eyebrow}</div>
      <h2 className="font-serif text-5xl italic leading-none text-white md:text-7xl">{children}</h2>
    </motion.div>
  );
}

/** Vallende roze rozenblaadjes */
export function PetalRain({ count = 22, className = "" }: { count?: number; className?: string }) {
  const petals = Array.from({ length: count }, (_, i) => ({
    left: (i * 47) % 100,
    delay: (i * 0.73) % 6,
    dur: 7 + ((i * 13) % 6),
    size: 14 + ((i * 7) % 16),
    sway: 30 + ((i * 11) % 60),
    hue: ["#ff4f98", "#ff7db4", "#ffa8cd", "#ec2a7a"][i % 4],
  }));
  return (
    <div className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      {petals.map((p, i) => (
        <motion.svg
          key={i}
          viewBox="0 0 20 24"
          width={p.size}
          height={p.size * 1.2}
          className="absolute -top-10"
          style={{ left: `${p.left}%` }}
          initial={{ y: "-10vh", x: 0, rotate: 0, opacity: 0 }}
          animate={{ y: "115vh", x: [0, p.sway, -p.sway / 2, p.sway / 3], rotate: [0, 120, 240, 360], opacity: [0, 1, 1, 0.8] }}
          transition={{ duration: p.dur, delay: p.delay, repeat: Infinity, ease: "linear" }}
        >
          <defs>
            <radialGradient id={`pg${i}`} cx="40%" cy="35%" r="70%">
              <stop offset="0" stopColor="#ffe3f1" />
              <stop offset="1" stopColor={p.hue} />
            </radialGradient>
          </defs>
          <path d="M10 23C4 19 0 13 1.5 7.5 3 2.5 7 1 10 4c3-3 7-1.5 8.5 3.5C20 13 16 19 10 23z" fill={`url(#pg${i})`} />
        </motion.svg>
      ))}
    </div>
  );
}

/** Vaste, langzaam bewegende achtergrond die van kleur verandert terwijl je scrolt,
 *  zodat alle secties in elkaar overlopen. */
export function Aurora() {
  const { scrollYProgress } = useScroll();
  const c1 = useTransform(scrollYProgress, [0, 0.2, 0.4, 0.6, 0.8, 1], ["#ff2e93", "#b69cff", "#ff2e93", "#7a2bff", "#ff4f98", "#ff2e93"]);
  const c2 = useTransform(scrollYProgress, [0, 0.25, 0.5, 0.75, 1], ["#7a2bff", "#ff4f98", "#d10f62", "#ff2e93", "#b69cff"]);
  const c3 = useTransform(scrollYProgress, [0, 0.3, 0.6, 1], ["#ffb3d9", "#ff2e93", "#b69cff", "#ffb3d9"]);
  const y1 = useTransform(scrollYProgress, [0, 1], ["-10%", "40%"]);
  const y2 = useTransform(scrollYProgress, [0, 1], ["50%", "-5%"]);
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <motion.div
        style={{ backgroundColor: c1, top: y1 }}
        animate={{ x: ["-10%", "15%", "-10%"], scale: [1, 1.2, 1] }}
        transition={{ repeat: Infinity, duration: 22, ease: "easeInOut" }}
        className="absolute -left-[20%] h-[70vmax] w-[70vmax] rounded-full opacity-[0.16] blur-[120px]"
      />
      <motion.div
        style={{ backgroundColor: c2, top: y2 }}
        animate={{ x: ["10%", "-15%", "10%"], scale: [1.1, 0.9, 1.1] }}
        transition={{ repeat: Infinity, duration: 28, ease: "easeInOut" }}
        className="absolute -right-[25%] h-[65vmax] w-[65vmax] rounded-full opacity-[0.14] blur-[120px]"
      />
      <motion.div
        style={{ backgroundColor: c3 }}
        animate={{ y: ["60%", "20%", "60%"], x: ["20%", "40%", "20%"] }}
        transition={{ repeat: Infinity, duration: 34, ease: "easeInOut" }}
        className="absolute h-[45vmax] w-[45vmax] rounded-full opacity-[0.08] blur-[110px]"
      />
    </div>
  );
}
