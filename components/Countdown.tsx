"use client";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";

export default function Countdown({ revealAt, name }: { revealAt: string; name: string }) {
  const target = new Date(revealAt).getTime();
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= target) window.location.reload();
    }, 1000);
    return () => clearInterval(id);
  }, [target]);
  const left = Math.max(0, target - (now ?? target));
  const parts = [
    { v: Math.floor(left / 86400000), l: "dagen" },
    { v: Math.floor(left / 3600000) % 24, l: "uur" },
    { v: Math.floor(left / 60000) % 60, l: "min" },
    { v: Math.floor(left / 1000) % 60, l: "sec" },
  ];
  return (
    <main className="relative flex min-h-[100svh] flex-col items-center justify-center overflow-hidden px-6 text-center">
      <div className="absolute h-[900px] w-[900px] bg-[radial-gradient(circle,rgba(255,46,147,.3),transparent_62%)]" />
      <motion.div animate={{ scale: [1, 1.15, 1] }} transition={{ repeat: Infinity, duration: 1.2 }} className="relative text-6xl">
        💗
      </motion.div>
      <h1 className="relative mt-6 font-serif text-5xl italic text-white md:text-7xl">Nog even geduld, {name}</h1>
      <p className="relative mt-3 text-soft/70">Er wordt nog iets ingepakt. Op je verjaardag mag je het openmaken.</p>
      <div className="relative mt-12 flex gap-3 md:gap-6">
        {parts.map((p) => (
          <div key={p.l} className="w-20 rounded-2xl border border-pink/30 bg-black/40 py-4 backdrop-blur md:w-28">
            <div className="font-display text-4xl font-black text-white md:text-5xl">{now === null ? "–" : String(p.v).padStart(2, "0")}</div>
            <div className="mt-1 text-[10px] uppercase tracking-widest text-soft/60">{p.l}</div>
          </div>
        ))}
      </div>
    </main>
  );
}
