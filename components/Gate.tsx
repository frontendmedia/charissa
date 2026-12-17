"use client";
import { useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useTransform, animate, useSpring } from "framer-motion";
import confetti from "canvas-confetti";
import { T } from "./Editable";
import { useEdit } from "./EditContext";
import { useMusic } from "./Music";
import { sfx, audio, tearSound, finalRip } from "@/lib/sfx";

const PAPER: React.CSSProperties = {
  backgroundColor: "#ff2e93",
  backgroundImage: [
    "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='44' height='44'><path d='M22 30s-7-4.4-7-8.8c0-2.1 1.7-3.8 3.7-3.8 1.4 0 2.6.7 3.3 1.9.7-1.2 1.9-1.9 3.3-1.9 2 0 3.7 1.7 3.7 3.8 0 4.4-7 8.8-7 8.8z' fill='white' fill-opacity='.18'/><circle cx='4' cy='6' r='1.3' fill='white' fill-opacity='.25'/><circle cx='38' cy='40' r='1' fill='white' fill-opacity='.2'/></svg>\")",
    "linear-gradient(135deg, #ff5aa8 0%, #ff2e93 45%, #d4006a 100%)",
  ].join(","),
};

// Kartelrand van de scheur (in px-afwijkingen)
const JAG = [0, 5, -3, 6, -2, 4, -4, 3, 0];

export default function Gate({ onOpen }: { onOpen: () => void }) {
  const { editing } = useEdit();
  const music = useMusic();
  const [opening, setOpening] = useState(false);
  const stripRef = useRef<HTMLDivElement>(null);
  const [stripW, setStripW] = useState(300);
  const x = useMotionValue(0);
  const finishing = useRef(false);

  // 3D-kanteling die de muis/vinger volgt
  const rx = useSpring(0, { stiffness: 80, damping: 15 });
  const ry = useSpring(0, { stiffness: 80, damping: 15 });
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      ry.set(((e.clientX / window.innerWidth) * 2 - 1) * 14);
      rx.set(-((e.clientY / window.innerHeight) * 2 - 1) * 10);
    };
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, [rx, ry]);

  useEffect(() => {
    if (!stripRef.current) return;
    const ro = new ResizeObserver(([e]) => setStripW(e.contentRect.width));
    ro.observe(stripRef.current);
    return () => ro.disconnect();
  }, []);

  const clip = useTransform(x, (v) => {
    const pts = JAG.map((o, i) => `${Math.max(0, v + o)}px ${(i / (JAG.length - 1)) * 100}%`);
    return `polygon(${pts.join(",")}, 100% 100%, 100% 0%)`;
  });
  const progress = useTransform(x, (v) => v / stripW);
  const glow = useTransform(progress, [0, 1], [0, 1]);
  const pieceRotate = useTransform(x, [0, 60, 400], [0, -18, -24]);

  const open = () => {
    if (opening) return;
    audio();
    setOpening(true);
    sfx.open();
    music.play();
    const colors = ["#ff2e93", "#ffb3d9", "#b69cff", "#ffffff"];
    confetti({ particleCount: 120, spread: 110, startVelocity: 50, origin: { y: 0.6 }, colors });
    const heart = confetti.shapeFromText?.({ text: "💗", scalar: 2 });
    if (heart) confetti({ particleCount: 35, spread: 120, startVelocity: 40, origin: { y: 0.6 }, shapes: [heart], scalar: 2 });
    setTimeout(onOpen, 1700);
  };

  const finish = () => {
    if (finishing.current) return;
    finishing.current = true;
    let prev = x.get();
    animate(x, stripW, {
      duration: Math.max(0.2, (1 - x.get() / stripW) * 0.5),
      ease: "easeIn",
      onUpdate: (v) => {
        tearSound.move(Math.abs(v - prev) * 1.5);
        prev = v;
      },
      onComplete: () => {
        tearSound.end();
        finalRip();
        open();
      },
    });
  };

  return (
    <motion.div
      className="fixed inset-0 z-40 flex items-center justify-center overflow-hidden bg-night"
      exit={{ opacity: 0, scale: 1.1, filter: "blur(14px)" }}
      transition={{ duration: 0.9 }}
    >
      <div className="pointer-events-none absolute -left-60 top-0 h-[800px] w-[800px] bg-[radial-gradient(circle,rgba(255,46,147,.28),transparent_62%)]" />
      <div className="pointer-events-none absolute -right-60 -bottom-40 h-[800px] w-[800px] bg-[radial-gradient(circle,rgba(182,156,255,.22),transparent_62%)]" />

      <div className="relative grid w-full max-w-6xl items-center gap-6 px-6 md:grid-cols-2 md:gap-10">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={opening ? { opacity: 0, x: -60 } : { opacity: 1, y: 0 }}
          transition={{ delay: opening ? 0 : 0.2, duration: 0.8 }}
          className="text-center md:text-left"
        >
          <div className="mb-5 inline-block -rotate-2 bg-soft px-3 py-1 font-display text-[10px] font-bold uppercase tracking-[0.3em] text-night">
            <T path="gate.kicker" />
          </div>
          <h1 className="font-serif text-5xl leading-[0.95] text-white md:text-7xl">
            <T path="gate.line" />
          </h1>
          <p className="mt-3 font-hand text-3xl text-soft">
            <T path="gate.from" />
          </p>
        </motion.div>

        {/* Het cadeau */}
        <div className="relative mx-auto aspect-square w-[80vw] max-w-[430px]" style={{ perspective: 1000 }}>
          <motion.div
            className="absolute inset-0"
            style={{ rotateX: rx, rotateY: ry, transformStyle: "preserve-3d" }}
            initial={{ opacity: 0, scale: 0.7, y: 40 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 70, damping: 12, delay: 0.3 }}
          >
            <motion.div
              className="absolute inset-0"
              animate={opening ? {} : { y: [0, -8, 0] }}
              transition={{ repeat: Infinity, duration: 3.5, ease: "easeInOut" }}
            >
              {/* schaduw */}
              <div className="absolute -bottom-6 left-[15%] right-[15%] h-8 rounded-[50%] bg-black/60 blur-xl" />

              {/* licht van binnen, wordt sterker terwijl je scheurt */}
              <motion.div
                style={{ opacity: glow }}
                className="pointer-events-none absolute left-[8%] right-[8%] top-[58%] h-[9%] bg-gradient-to-r from-soft via-white to-soft blur-md"
              />
              <motion.div
                style={{ opacity: glow }}
                className="pointer-events-none absolute left-[-10%] right-[-10%] top-[45%] h-[35%] rounded-full bg-pink/50 blur-3xl"
              />

              {/* bovenste helft + deksel + strik */}
              <motion.div
                className="absolute inset-0"
                animate={opening ? { y: "-75%", rotate: -14, x: "-8%", opacity: 0 } : {}}
                transition={{ duration: 1.2, ease: [0.3, 0.7, 0.2, 1] }}
              >
                <div className="absolute left-[8%] right-[8%] top-[32%] h-[26%] overflow-hidden" style={PAPER}>
                  <div className="absolute inset-y-0 left-1/2 w-[13%] -translate-x-1/2 bg-gradient-to-r from-blush via-white to-blush" />
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_25%_10%,rgba(255,255,255,.35),transparent_55%)]" />
                </div>
                <div className="absolute left-[3%] right-[3%] top-[20%] h-[14%] rounded-xl shadow-xl" style={PAPER}>
                  <div className="absolute inset-y-0 left-1/2 w-[13%] -translate-x-1/2 bg-gradient-to-r from-blush via-white to-blush" />
                  <div className="absolute inset-0 rounded-xl bg-[linear-gradient(180deg,rgba(255,255,255,.3),transparent_60%)]" />
                </div>
                <div className="absolute left-1/2 top-[7%] h-20 w-40 -translate-x-1/2">
                  <div className="absolute left-2 top-2 h-16 w-16 -rotate-12 rounded-[50%_10%_50%_50%] border-[10px] border-white/95 shadow" />
                  <div className="absolute right-2 top-2 h-16 w-16 rotate-12 rounded-[10%_50%_50%_50%] border-[10px] border-white/95 shadow" />
                  <div className="absolute left-1/2 top-8 h-7 w-7 -translate-x-1/2 rounded-full bg-blush shadow" />
                </div>
              </motion.div>

              {/* onderste helft */}
              <motion.div
                className="absolute inset-0"
                animate={opening ? { y: "35%", rotate: 8, opacity: 0 } : {}}
                transition={{ duration: 1.1, ease: [0.5, 0, 0.7, 1] }}
              >
                <div
                  className="absolute bottom-0 left-[8%] right-[8%] top-[67%] overflow-hidden rounded-b-2xl shadow-[0_40px_80px_-20px_rgba(255,46,147,.6)]"
                  style={PAPER}
                >
                  <div className="absolute inset-y-0 left-1/2 w-[13%] -translate-x-1/2 bg-gradient-to-r from-blush via-white to-blush" />
                </div>
              </motion.div>

              {/* binnenkant: gloed achter de scheurstrook */}
              <div className="absolute left-[8%] right-[8%] top-[58%] h-[9%] bg-gradient-to-b from-[#5a0d33] via-[#ff7ab8] to-[#5a0d33]" />

              {/* de scheurstrook */}
              <div ref={stripRef} className="absolute left-[8%] right-[8%] top-[58%] h-[9%]">
                <motion.div
                  style={{ clipPath: clip }}
                  className="absolute inset-0 overflow-hidden bg-gradient-to-b from-white via-blush to-[#ffd0e6] shadow-[inset_0_2px_3px_rgba(0,0,0,.08)]"
                >
                  {/* perforatie */}
                  <div className="absolute inset-x-0 top-0 h-[2px] bg-[repeating-linear-gradient(90deg,#ff2e93_0_5px,transparent_5px_9px)] opacity-70" />
                  <div className="absolute inset-x-0 bottom-0 h-[2px] bg-[repeating-linear-gradient(90deg,#ff2e93_0_5px,transparent_5px_9px)] opacity-70" />
                  <div className="flex h-full items-center whitespace-nowrap pl-16 font-display text-[9px] font-bold uppercase tracking-[0.35em] text-pink/70">
                    trek hier ⟶ &nbsp; open me ⟶ &nbsp; trek hier ⟶ &nbsp; open me ⟶
                  </div>
                </motion.div>

                {/* het lipje: het afgescheurde stuk dat je vasthoudt */}
                {!opening && (
                  <motion.div
                    drag={editing ? false : "x"}
                    dragConstraints={{ left: 0, right: stripW }}
                    dragElastic={0}
                    dragMomentum={false}
                    style={{ x }}
                    onDragStart={() => audio()}
                    onDrag={(_, info) => {
                      tearSound.move(Math.abs(info.delta.x));
                      if (x.get() > stripW * 0.7) finish();
                    }}
                    onDragEnd={() => (x.get() > stripW * 0.5 ? finish() : tearSound.pause())}
                    onTap={() => !editing && x.get() < 4 && finish()}
                    className="absolute -left-9 top-0 z-10 h-full w-14 cursor-grab touch-none active:cursor-grabbing"
                  >
                    <motion.div
                      style={{ rotate: pieceRotate, originX: 1 }}
                      className="relative h-full w-full rounded-l-full bg-gradient-to-b from-white to-blush shadow-[0_6px_16px_rgba(0,0,0,.35)]"
                    >
                      <span className="absolute inset-0 flex items-center pl-2.5 font-display text-[9px] font-black uppercase tracking-wider text-hot">
                        trek
                      </span>
                    </motion.div>
                    {/* knipperend handje als hint */}
                    <motion.span
                      className="pointer-events-none absolute -bottom-9 left-3 text-2xl"
                      animate={{ x: [0, 34, 0], opacity: [0, 1, 0] }}
                      transition={{ repeat: Infinity, duration: 1.8, ease: "easeInOut" }}
                    >
                      👆
                    </motion.span>
                  </motion.div>
                )}
              </div>

              {/* lichtstralen als hij opengaat */}
              {opening && (
                <>
                  <motion.div
                    className="absolute left-1/2 top-[62%] h-[180%] w-[180%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[conic-gradient(from_0deg,transparent,rgba(255,179,217,.5),transparent_20%,rgba(255,255,255,.4),transparent_40%,rgba(255,46,147,.5),transparent_60%,rgba(182,156,255,.4),transparent_80%)] blur-sm"
                    initial={{ scale: 0, opacity: 0, rotate: 0 }}
                    animate={{ scale: 1, opacity: 1, rotate: 90 }}
                    transition={{ duration: 1.6 }}
                  />
                  <motion.div
                    className="absolute left-1/2 top-[62%] -translate-x-1/2 -translate-y-1/2 text-7xl"
                    initial={{ scale: 0, y: 0 }}
                    animate={{ scale: [0, 1.4, 12], y: [0, -40, -40], opacity: [1, 1, 0] }}
                    transition={{ duration: 1.7, times: [0, 0.45, 1], ease: "easeIn" }}
                  >
                    💗
                  </motion.div>
                </>
              )}
            </motion.div>
          </motion.div>

          <p className="absolute -bottom-12 left-0 right-0 text-center text-xs text-soft/60">
            <T path="gate.hint" />
          </p>
          {editing && (
            <button
              onClick={onOpen}
              className="absolute -bottom-24 left-1/2 -translate-x-1/2 rounded-full bg-pink px-4 py-2 text-xs font-bold text-white"
            >
              Bewerkmodus: ga verder →
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}
