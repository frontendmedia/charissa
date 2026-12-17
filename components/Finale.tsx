"use client";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "framer-motion";
import confetti from "canvas-confetti";
import { T } from "./Editable";
import { useEdit } from "./EditContext";
import { sfx, audio } from "@/lib/sfx";
import { useMusic } from "./Music";
import { PetalRain } from "./Effects";

const Hearts3D = dynamic(() => import("./Hearts3D"), { ssr: false });
const Cake3D = dynamic(() => import("./Cake3D"), { ssr: false });

export default function Finale() {
  const { content } = useEdit();
  const music = useMusic();
  const [out, setOut] = useState(false);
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

  const blow = () => {
    if (out) return;
    sfx.blow();
    setOut(true);
    stopMic.current();
    music.setDucked(true);
    setTimeout(() => {
      sfx.partyHorn();
      sfx.poppers();
      party();
    }, 700);
    setTimeout(() => sfx.cheer(), 1200);
    setTimeout(sing, 2300);
  };

  // Echt uitblazen via de microfoon
  const startMic = async () => {
    try {
      const c = audio();
      if (!c) return;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const src = c.createMediaStreamSource(stream);
      const an = c.createAnalyser();
      an.fftSize = 512;
      src.connect(an);
      const data = new Uint8Array(an.frequencyBinCount);
      let loud = 0;
      let raf = 0;
      setListening(true);
      const loop = () => {
        an.getByteFrequencyData(data);
        // blazen = veel energie in de lage frequenties
        let sum = 0;
        for (let i = 0; i < 40; i++) sum += data[i];
        const avg = sum / 40;
        loud = avg > 120 ? loud + 1 : Math.max(0, loud - 1);
        if (loud > 12) {
          blow();
          return;
        }
        raf = requestAnimationFrame(loop);
      };
      loop();
      stopMic.current = () => {
        cancelAnimationFrame(raf);
        stream.getTracks().forEach((t) => t.stop());
        setListening(false);
      };
    } catch {
      alert("Geen toegang tot de microfoon. Tik dan maar op de kaarsjes!");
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
          className="font-display text-[10vw] font-black uppercase leading-[0.9] md:text-8xl"
        >
          <T path="finale.title" className="chrome-text" />
        </motion.h2>
        <p className="mx-auto mt-6 max-w-xl font-serif text-2xl italic text-blush/90">
          <T path="finale.text" />
        </p>

        <div className="relative mx-auto mt-6 h-[420px] w-full max-w-2xl md:h-[520px]">
          <Cake3D age={content.meta.age} blown={out} onBlow={blow} className="absolute inset-0" />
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
            <button
              onClick={listening ? () => stopMic.current() : startMic}
              className="rounded-full border border-pink/50 px-5 py-2.5 text-sm font-semibold text-soft hover:bg-pink/15"
            >
              {listening ? "🎤 Ik luister… blaas maar!" : "🎤 Blaas echt via je microfoon"}
            </button>
          </div>
        ) : (
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }}>
            <p className="mx-auto mt-4 max-w-md font-hand text-3xl text-soft">
              <T path="finale.wish" />
            </p>
            {!singing && (
              <button onClick={sing} className="mt-4 rounded-full border border-pink/40 px-4 py-2 text-xs text-soft hover:bg-pink/15">
                🎵 Speel het liedje nog een keer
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
                    {tries > 2 && <p className="mt-2 text-xs text-soft/50">die nee-knop doet het niet zo goed, geloof ik…</p>}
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
