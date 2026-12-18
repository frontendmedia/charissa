"use client";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "framer-motion";
import confetti from "canvas-confetti";
import { T } from "./Editable";
import { useEdit } from "./EditContext";
import { sfx, audio, fx } from "@/lib/sfx";
import { useMusic } from "./Music";
import { PetalRain } from "./Effects";

const Hearts3D = dynamic(() => import("./Hearts3D"), { ssr: false });
const Cake3D = dynamic(() => import("./Cake3D"), { ssr: false });

export default function Finale() {
  const { content } = useEdit();
  const music = useMusic();
  const n = Math.max(1, Math.min(content.meta.age, 30));
  const [outCount, setOutCount] = useState(0);
  const out = outCount >= n;
  const [strength, setStrength] = useState(0);
  const [micError, setMicError] = useState("");
  const wind = useRef(0);
  const progress = useRef(0);
  const { editing } = useEdit();
  const [singing, setSinging] = useState(false);
  const [listening, setListening] = useState(false);
  const [answered, setAnswered] = useState(false);
  const [noPos, setNoPos] = useState({ x: 0, y: 0 });
  const [tries, setTries] = useState(0);
  const stopMic = useRef<() => void>(() => {});
  const boxRef = useRef<HTMLDivElement>(null);

  const party = () => {
    const colors = ["#ff2e93", "#ffb3d9", "#b69cff", "#fff", "#d9ff3d"];
    confetti({ particleCount: 140, spread: 120, origin: { y: 0.6 }, colors });
    setTimeout(() => confetti({ particleCount: 80, angle: 60, spread: 70, origin: { x: 0, y: 0.7 }, colors }), 250);
    setTimeout(() => confetti({ particleCount: 80, angle: 120, spread: 70, origin: { x: 1, y: 0.7 }, colors }), 400);
  };

  const sing = () => {
    music.setDucked(true);
    setSinging(true);
    const dur = sfx.birthdaySong();
    setTimeout(() => {
      setSinging(false);
      music.setDucked(false);
    }, dur * 1000);
  };

  const celebrate = () => {
    stopMic.current();
    wind.current = 0;
    music.setDucked(true);
    setTimeout(() => {
      sfx.partyHorn();
      sfx.poppers();
      party();
    }, 500);
    setTimeout(() => sfx.cheer(), 1000);
    setTimeout(sing, 2100);
  };

  // Uitblazen kan alleen echt: via de microfoon
  const startMic = async () => {
    setMicError("");
    try {
      const c = audio();
      if (!c) throw new Error("audio");
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("Je browser ondersteunt geen microfoon (gebruik https).");
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      const src = c.createMediaStreamSource(stream);
      const lp = c.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 700;
      const an = c.createAnalyser();
      an.fftSize = 1024;
      src.connect(lp).connect(an);
      const buf = new Float32Array(an.fftSize);
      let raf = 0;
      let base = 0;
      let calib = 0;
      const startT = performance.now();
      let last = performance.now();
      let lastOut = 0;
      setListening(true);
      const loop = (now: number) => {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        an.getFloatTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        const rms = Math.sqrt(sum / buf.length);
        // eerst even het achtergrondgeluid meten
        if (now - startT < 600) {
          base = base + (rms - base) / (calib + 1);
          calib++;
          raf = requestAnimationFrame(loop);
          return;
        }
        if (rms < base * 1.5) base = base * 0.995 + rms * 0.005;
        const s = Math.min(1, Math.max(0, (rms - base * 2 - 0.02) / 0.1));
        wind.current = wind.current * 0.7 + s * 0.3;
        setStrength(wind.current);
        // hoe harder en langer ze blaast, hoe meer kaarsjes uitgaan
        if (s > 0.3) progress.current = Math.min(1, progress.current + dt * (0.5 + s * 1.3));
        const count = Math.floor(progress.current * n + 0.0001);
        setOutCount((prev) => {
          if (count > prev) {
            if (now - lastOut > 60) {
              fx.puff();
              lastOut = now;
            }
            if (count >= n) setTimeout(celebrate, 400);
            return count;
          }
          return prev;
        });
        if (progress.current >= 1) return;
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
      stopMic.current = () => {
        cancelAnimationFrame(raf);
        stream.getTracks().forEach((t) => t.stop());
        setListening(false);
        wind.current = 0;
        setStrength(0);
      };
    } catch (e) {
      const msg = (e as Error).message || "";
      setMicError(
        msg.includes("https")
          ? msg
          : "Ik kan je microfoon niet gebruiken. Zet je microfoon aan voor deze site (tik op het slotje of 'aA' naast het adres) en probeer het nog een keer."
      );
    }
  };

  useEffect(() => () => stopMic.current(), []);

  const runAway = () => {
    const box = boxRef.current?.getBoundingClientRect();
    const w = (box?.width || 300) / 2 - 60;
    setNoPos({ x: (Math.random() * 2 - 1) * w, y: (Math.random() * 2 - 1) * 90 });
    setTries((t) => t + 1);
    sfx.boing();
  };

  const sayYes = () => {
    setAnswered(true);
    sfx.fanfare();
    setTimeout(() => {
      sfx.partyHorn();
      sfx.poppers();
    }, 600);
    const end = Date.now() + 2500;
    const heart = confetti.shapeFromText?.({ text: "💗", scalar: 2.2 });
    const frame = () => {
      confetti({ particleCount: 6, angle: 60, spread: 60, origin: { x: 0 }, colors: ["#ff2e93", "#ffb3d9"], ...(heart ? { shapes: [heart], scalar: 2.2 } : {}) });
      confetti({ particleCount: 6, angle: 120, spread: 60, origin: { x: 1 }, colors: ["#b69cff", "#ffffff"], ...(heart ? { shapes: [heart], scalar: 2.2 } : {}) });
      if (Date.now() < end) requestAnimationFrame(frame);
    };
    frame();
  };

  return (
    <section id="finale" className="relative min-h-screen overflow-hidden px-6 py-28">
      {answered && <Hearts3D big={false} small={30} className="pointer-events-none absolute inset-0 opacity-80" />}
      {answered && <PetalRain count={30} />}
      <div className="relative text-center">
        <motion.h2
          initial={{ opacity: 0, scale: 0.8 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ type: "spring", stiffness: 80 }}
          className="font-display text-[7.4vw] font-black uppercase leading-[0.95] [overflow-wrap:normal] md:text-8xl"
        >
          <T path="finale.title" className="chrome-text" />
        </motion.h2>
        <p className="mx-auto mt-6 max-w-xl font-serif text-2xl italic text-blush/90">
          <T path="finale.text" />
        </p>

        <div className="relative mx-auto mt-6 h-[420px] w-full max-w-2xl md:h-[520px]">
          <Cake3D age={content.meta.age} out={outCount} wind={wind} className="absolute inset-0" />
          {/* zwevende muzieknootjes tijdens het liedje */}
          {singing &&
            Array.from({ length: 10 }, (_, i) => (
              <motion.span
                key={i}
                className="pointer-events-none absolute bottom-1/2 left-1/2 text-3xl text-pink"
                initial={{ opacity: 0, x: 0, y: 0 }}
                animate={{ opacity: [0, 1, 0], x: (i % 2 ? 1 : -1) * (40 + i * 18), y: -220 - i * 10, rotate: (i % 2 ? 1 : -1) * 30 }}
                transition={{ duration: 3, delay: i * 0.9, repeat: Infinity }}
              >
                {i % 3 ? "♪" : "♫"}
              </motion.span>
            ))}
        </div>

        {!out ? (
          <div className="mt-2 flex flex-col items-center gap-3">
            <p className="text-sm text-soft/70">
              <T path="finale.blowHint" />
            </p>
            {!listening ? (
              <motion.button
                whileTap={{ scale: 0.95 }}
                animate={{ scale: [1, 1.04, 1] }}
                transition={{ repeat: Infinity, duration: 1.6 }}
                onClick={startMic}
                className="rounded-full bg-gradient-to-r from-pink to-hot px-7 py-3.5 font-display text-sm font-bold uppercase tracking-wider text-white shadow-[0_0_40px_rgba(255,46,147,.5)]"
              >
                🎤 Ik ben klaar, ik ga blazen
              </motion.button>
            ) : (
              <div className="w-full max-w-xs">
                <div className="mb-2 text-sm font-semibold text-white">{strength > 0.3 ? "Harder! 🌬️" : "Blaas maar in je microfoon…"}</div>
                <div className="h-3 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-gradient-to-r from-soft via-pink to-hot transition-[width] duration-75" style={{ width: `${strength * 100}%` }} />
                </div>
                <div className="mt-2 text-xs text-soft/60">
                  {outCount}/{n} kaarsjes uit
                </div>
              </div>
            )}
            {micError && <p className="max-w-sm text-xs text-red-300">{micError}</p>}
            {editing && (
              <button onClick={() => { setOutCount(n); celebrate(); }} className="text-[11px] text-soft/50 underline">
                (alleen voor jou in bewerkmodus: test zonder blazen)
              </button>
            )}
          </div>
        ) : (
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }}>
            <p className="mx-auto mt-4 max-w-md font-hand text-3xl text-soft">
              <T path="finale.wish" />
            </p>
            {!singing && (
              <button onClick={sing} className="mt-4 rounded-full border border-pink/40 px-4 py-2 text-xs text-soft hover:bg-pink/15">
                🎵 Nog een keer het liedje
              </button>
            )}

            <div ref={boxRef} className="relative mx-auto mt-16 max-w-xl rounded-[32px] border border-pink/30 bg-black/50 p-8 backdrop-blur-xl md:p-12">
              <AnimatePresence mode="wait">
                {!answered ? (
                  <motion.div key="q" exit={{ opacity: 0, scale: 0.9 }}>
                    <p className="font-serif text-4xl italic leading-tight text-white md:text-5xl">
                      <T path="finale.question" />
                    </p>
                    <div className="relative mt-10 flex h-28 items-center justify-center gap-6">
                      <motion.button
                        onClick={sayYes}
                        animate={{ scale: 1 + Math.min(tries, 8) * 0.12 }}
                        whileHover={{ scale: 1.1 + Math.min(tries, 8) * 0.12 }}
                        className="z-10 rounded-full bg-gradient-to-r from-pink to-hot px-10 py-4 font-display text-xl font-black text-white shadow-[0_0_40px_rgba(255,46,147,.7)]"
                      >
                        <T path="finale.yes" /> 💗
                      </motion.button>
                      <motion.button
                        animate={{ x: noPos.x, y: noPos.y, scale: Math.max(0.4, 1 - tries * 0.1) }}
                        transition={{ type: "spring", stiffness: 400, damping: 18 }}
                        onPointerEnter={runAway}
                        onClick={runAway}
                        className="rounded-full border border-white/20 px-6 py-3 text-sm text-soft/70"
                      >
                        <T path="finale.no" />
                      </motion.button>
                    </div>
                    {tries > 2 && <p className="mt-2 text-xs text-soft/50">huh, die nee-knop doet het niet echt…</p>}
                  </motion.div>
                ) : (
                  <motion.div key="a" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: "spring" }}>
                    <div className="text-7xl">💗</div>
                    <p className="mt-6 font-serif text-4xl italic leading-tight text-white">
                      <T path="finale.yesMessage" />
                    </p>
                    <p className="mt-6 font-hand text-3xl text-pink">{content.meta.hisName}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </div>
      <footer className="relative mt-28 text-center text-[11px] uppercase tracking-[0.3em] text-soft/40">
        gemaakt met liefde door {content.meta.hisName} · 18.12.2026
      </footer>
    </section>
  );
}
