"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence, motion, useMotionValueEvent, useScroll, useTransform, type MotionValue } from "framer-motion";
import confetti from "canvas-confetti";
import { T, MediaView, UploadButton, toMedia, CropButton, ListControls, aspectClass } from "./Editable";
import { useEdit } from "./EditContext";
import { useLightbox } from "./Lightbox";
import { SectionTitle, PetalRain } from "./Effects";
import { sfx, fx, rubSound } from "@/lib/sfx";
import { daysBetween } from "@/lib/utils";
import type { Media } from "@/lib/types";

const Globe3D = dynamic(() => import("./Globe3D"), { ssr: false });
const Roses3D = dynamic(() => import("./Roses3D"), { ssr: false });

/* =========================================================
   1. Tekst die woord voor woord oplicht terwijl je scrolt
   ========================================================= */
function Word({ word, range, progress }: { word: string; range: [number, number]; progress: MotionValue<number> }) {
  const opacity = useTransform(progress, range, [0.1, 1]);
  const y = useTransform(progress, range, [18, 0]);
  const blur = useTransform(progress, range, ["blur(6px)", "blur(0px)"]);
  const pink = word.includes("*");
  return (
    <motion.span style={{ opacity, y, filter: blur }} className={pink ? "glow italic text-pink" : "text-white"}>
      {word.replace(/\*/g, "")}
    </motion.span>
  );
}

export function Statement() {
  const { editing } = useEdit();
  if (editing) {
    return (
      <section className="px-6 py-24 text-center">
        <T path="statement.text" as="p" className="mx-auto block max-w-3xl font-serif text-4xl leading-tight text-white" />
        <p className="mt-4 text-xs text-soft/60">Tip: zet *sterretjes* om een woord om het roze te maken. Op de site licht de tekst woord voor woord op tijdens het scrollen.</p>
      </section>
    );
  }
  return <StatementScroll />;
}

function StatementScroll() {
  const { content } = useEdit();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const words = content.statement.text.split(/\s+/).filter(Boolean);
  const rotate = useTransform(scrollYProgress, [0, 1], [0, 180]);
  const scale = useTransform(scrollYProgress, [0, 0.5, 1], [0.6, 1.2, 0.8]);
  return (
    <section ref={ref} className="relative" style={{ height: `${Math.max(220, words.length * 9)}vh` }}>
      <div className="sticky top-0 flex h-[100svh] items-center justify-center overflow-hidden px-6">
        <motion.div
          style={{ rotate, scale }}
          className="absolute h-[110vmin] w-[110vmin] rounded-full bg-[radial-gradient(circle_at_40%_40%,rgba(255,46,147,.32),transparent_45%),radial-gradient(circle_at_65%_60%,rgba(182,156,255,.25),transparent_45%)]"
        />
        <p className="relative flex max-w-4xl flex-wrap justify-center gap-x-[0.28em] gap-y-1 text-center font-serif text-[9vw] leading-[1.1] md:text-6xl">
          {words.map((w, i) => {
            const s = (i / words.length) * 0.85;
            const e = ((i + 1) / words.length) * 0.85 + 0.02;
            return <Word key={i} word={w} range={[s, e]} progress={scrollYProgress} />;
          })}
        </p>
      </div>
    </section>
  );
}

/* =========================================================
   2. De wereldbol: van Groningen naar Kos, op je scroll
   ========================================================= */
export function Distance() {
  const { content } = useEdit();
  const ref = useRef<HTMLElement>(null);
  const progress = useRef(0);
  const [p, setP] = useState(0);
  const flags = useRef({ plane: false, arrive: false });
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });

  useMotionValueEvent(scrollYProgress, "change", (v) => {
    const pp = Math.min(1, Math.max(0, (v - 0.12) / 0.66));
    progress.current = pp;
    setP(pp);
    if (pp > 0.03 && !flags.current.plane) {
      flags.current.plane = true;
      sfx.plane();
    }
    if (pp >= 1 && !flags.current.arrive) {
      flags.current.arrive = true;
      sfx.arrive();
    }
    if (pp < 0.02) flags.current = { plane: false, arrive: false };
  });

  const km = Math.round(p * content.distance.km).toLocaleString("nl-NL");

  return (
    <section ref={ref} id="afstand" className="relative h-[320vh]">
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <Globe3D progress={progress} className="absolute inset-0 md:left-[30%]" />
        <div className="pointer-events-none relative z-10 flex h-full flex-col justify-end px-6 pb-16 md:max-w-xl md:justify-center md:pb-0 md:pl-16">
          <div className="pointer-events-auto">
            <div className="mb-3 font-display text-[10px] font-bold uppercase tracking-[0.4em] text-pink">
              <T path="distance.kicker" />
            </div>
            <div className="font-display text-6xl font-black tabular-nums text-white md:text-8xl">
              {km}
              <span className="ml-2 text-2xl text-soft md:text-3xl">km</span>
            </div>
            <div className="mt-3 h-1.5 w-full max-w-sm overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-gradient-to-r from-pink to-lilac" style={{ width: `${p * 100}%` }} />
            </div>
            <p className="mt-5 max-w-md text-lg text-blush/85">
              <T path="distance.text" />
            </p>
            <AnimatePresence>
              {p >= 1 && (
                <motion.p
                  initial={{ opacity: 0, y: 20, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0 }}
                  className="mt-4 font-hand text-4xl text-pink"
                >
                  <T path="distance.arrived" />
                </motion.p>
              )}
            </AnimatePresence>
            {p < 0.02 && <p className="mt-6 text-xs uppercase tracking-[0.3em] text-soft/50">scroll maar, dan vliegen we ✈︎</p>}
          </div>
        </div>
      </div>
    </section>
  );
}

/* =========================================================
   3. 3D-filmrol: horizontaal scrollen terwijl je naar beneden gaat
   ========================================================= */
function GalleryCard({ m, i, n, progress, onOpen }: { m: Media; i: number; n: number; progress: MotionValue<number>; onOpen: () => void }) {
  const c = n > 1 ? i / (n - 1) : 0.5;
  const w = 1.6 / n + 0.12;
  const rotateY = useTransform(progress, [c - w, c, c + w], [38, 0, -38]);
  const scale = useTransform(progress, [c - w, c, c + w], [0.82, 1.08, 0.82]);
  const y = useTransform(progress, [c - w, c, c + w], [40, -10, 40]);
  return (
    <motion.button
      onClick={onOpen}
      style={{ rotateY, scale, y }}
      className={`relative shrink-0 bg-white p-2.5 pb-10 shadow-[0_30px_80px_-20px_rgba(0,0,0,.8)] ${
        m.size === "s" ? "w-[48vw] md:w-[18vw]" : m.size === "l" ? "w-[80vw] md:w-[36vw]" : "w-[64vw] md:w-[26vw]"
      }`}
    >
      <MediaView media={m} className={`${aspectClass(m, "aspect-[4/5]")} w-full`} />
      {m.kind === "video" && <span className="absolute left-4 top-4 rounded-full bg-black/60 px-2.5 py-1 text-[10px] text-white">▶ tik voor geluid</span>}
      {m.caption && <span className="absolute bottom-2 left-0 right-0 text-center font-hand text-2xl text-hot">{m.caption}</span>}
    </motion.button>
  );
}

export function Gallery() {
  const { content, editing, update } = useEdit();
  const open = useLightbox();
  const items = (content.filmroll?.items || []).filter((m) => m.url);
  if (editing) {
    const all = content.filmroll?.items || [];
    return (
      <section className="px-6 py-24">
        <div className="mb-8 text-center">
          <T path="filmroll.kicker" as="div" className="block font-display text-[10px] font-bold uppercase tracking-[0.4em] text-pink" />
          <T path="filmroll.title" as="h2" className="mt-2 block font-serif text-5xl italic text-white md:text-7xl" />
          <p className="mx-auto mt-3 max-w-md text-xs text-soft/60">
            Zet hier je favoriete filmpjes (en foto&apos;s). Op de site draaien ze in 3D voorbij terwijl ze scrolt; tik op een filmpje en het speelt met geluid.
          </p>
        </div>
        <div className="mx-auto grid max-w-5xl grid-cols-2 gap-4 md:grid-cols-4">
          {all.map((m, i) => (
            <div key={m.id} className="relative bg-white p-2 pb-3 shadow-xl">
              <MediaView media={m} className={`${aspectClass(m, "aspect-[4/5]")} w-full`} />
              <div className="absolute right-1 top-1 flex scale-90 gap-1">
                <CropButton path={`filmroll.items.${i}`} sizes={["s", "m", "l"]} />
                <ListControls path="filmroll.items" index={i} />
              </div>
              <T path={`filmroll.items.${i}.caption`} as="p" placeholder="onderschrift…" className="mt-2 block text-center font-hand text-lg text-hot" />
            </div>
          ))}
          <div className="grid aspect-[4/5] place-items-center rounded border-2 border-dashed border-pink/40 p-4 text-center">
            <UploadButton accept="video/*,image/*" onUploaded={(u) => update("filmroll.items", [...all, ...toMedia(u)])}>
              🎬 Filmpjes toevoegen
            </UploadButton>
          </div>
        </div>
      </section>
    );
  }
  if (!items.length) return null;
  return <GalleryScroll all={items} onOpen={(i) => open(items, i, content.filmroll.title)} />;
}

function GalleryScroll({ all, onOpen }: { all: Media[]; onOpen: (i: number) => void }) {
  const ref = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [dist, setDist] = useState(0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const x = useTransform(scrollYProgress, (v) => -v * dist);

  useLayoutEffect(() => {
    const measure = () => track.current && setDist(Math.max(0, track.current.scrollWidth - window.innerWidth));
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [all.length]);

  return (
    <section ref={ref} id="filmrol" className="relative" style={{ height: `${Math.max(200, all.length * 45)}vh` }}>
      <div className="sticky top-0 flex h-[100svh] flex-col justify-center overflow-hidden">
        <div className="mb-8 px-6 text-center">
          <T path="filmroll.kicker" as="div" className="block font-display text-[10px] font-bold uppercase tracking-[0.4em] text-pink" />
          <T path="filmroll.title" as="h2" className="mt-2 block font-serif text-5xl italic text-white md:text-7xl" />
        </div>
        <div style={{ perspective: 1400 }}>
          <motion.div ref={track} style={{ x }} className="flex w-max items-center gap-8 px-[18vw] md:gap-14 md:px-[37vw]">
            {all.map((m, i) => (
              <GalleryCard key={m.id} m={m} i={i} n={all.length} progress={scrollYProgress} onOpen={() => onOpen(i)} />
            ))}
          </motion.div>
        </div>
        <div className="mx-auto mt-10 h-1 w-40 overflow-hidden rounded-full bg-white/10">
          <motion.div style={{ scaleX: scrollYProgress }} className="h-full origin-left bg-pink" />
        </div>
      </div>
    </section>
  );
}

/* =========================================================
   4. Kraskaart met gummetje: eerst wegpoetsen, dan pas zien
   ========================================================= */
export function Secret() {
  const { content, editing, update } = useEdit();
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [revealed, setRevealed] = useState(false);
  const [pct, setPct] = useState(0);
  const [started, setStarted] = useState(false);
  const [eraser, setEraser] = useState<{ x: number; y: number; on: boolean }>({ x: 0, y: 0, on: false });
  const [crumbs, setCrumbs] = useState<{ id: number; x: number; y: number; dx: number }[]>([]);
  const last = useRef<{ x: number; y: number } | null>(null);
  const checkTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const crumbId = useRef(0);
  const brush = useRef<HTMLCanvasElement | null>(null);
  const R = 34;

  useEffect(() => {
    if (editing || revealed) return;
    const cv = canvas.current;
    const el = box.current;
    if (!cv || !el) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const { width, height } = el.getBoundingClientRect();
    cv.width = width * dpr;
    cv.height = height * dpr;
    const g = cv.getContext("2d", { willReadFrequently: true })!;
    g.scale(dpr, dpr);
    const grad = g.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, "#ff7ab8");
    grad.addColorStop(0.45, "#ffd6ea");
    grad.addColorStop(0.55, "#ffffff");
    grad.addColorStop(1, "#b69cff");
    g.fillStyle = grad;
    g.fillRect(0, 0, width, height);
    for (let i = 0; i < 1400; i++) {
      g.fillStyle = `rgba(255,255,255,${Math.random() * 0.7})`;
      g.fillRect(Math.random() * width, Math.random() * height, 1.5, 1.5);
    }
    g.font = "900 20px Unbounded, sans-serif";
    g.fillStyle = "rgba(255,10,120,.75)";
    g.textAlign = "center";
    g.fillText("GUM MIJ WEG", width / 2, height / 2 + 8);
    g.font = "38px sans-serif";
    ["💗", "🌹", "💗", "✨"].forEach((e, i) => g.fillText(e, width * (0.2 + i * 0.2), height / 2 - 60 + (i % 2) * 130));
    // zachte gum-kwast
    const b = document.createElement("canvas");
    b.width = b.height = R * 2;
    const bg = b.getContext("2d")!;
    const rg = bg.createRadialGradient(R, R, 0, R, R, R);
    rg.addColorStop(0, "rgba(0,0,0,1)");
    rg.addColorStop(0.6, "rgba(0,0,0,.9)");
    rg.addColorStop(1, "rgba(0,0,0,0)");
    bg.fillStyle = rg;
    bg.fillRect(0, 0, R * 2, R * 2);
    brush.current = b;
  }, [editing, revealed]);

  const check = () => {
    const cv = canvas.current;
    if (!cv) return;
    const g = cv.getContext("2d")!;
    const d = g.getImageData(0, 0, cv.width, cv.height).data;
    let clear = 0;
    let tot = 0;
    for (let i = 3; i < d.length; i += 4 * 97) {
      tot++;
      if (d[i] < 60) clear++;
    }
    const p = clear / tot;
    setPct(p);
    if (p > 0.45) {
      setRevealed(true);
      rubSound.end();
      sfx.reveal();
      confetti({ particleCount: 70, spread: 80, origin: { y: 0.6 }, colors: ["#ff2e93", "#ffb3d9", "#fff"] });
    }
  };

  const stamp = (x: number, y: number) => {
    const g = canvas.current!.getContext("2d")!;
    g.globalCompositeOperation = "destination-out";
    const from = last.current ?? { x, y };
    const dist = Math.hypot(x - from.x, y - from.y);
    const steps = Math.max(1, Math.ceil(dist / 4));
    for (let s = 1; s <= steps; s++) {
      const px = from.x + ((x - from.x) * s) / steps;
      const py = from.y + ((y - from.y) * s) / steps;
      g.drawImage(brush.current!, px - R, py - R);
    }
    last.current = { x, y };
    return dist;
  };

  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = canvas.current!.getBoundingClientRect();
    const local = { x: e.clientX - r.left, y: e.clientY - r.top };
    setEraser({ ...local, on: true });
    const down = e.pointerType === "mouse" ? e.buttons === 1 : true;
    if (!down || !brush.current) return;
    if (!started) setStarted(true);
    const evs = (e.nativeEvent.getCoalescedEvents?.() || [e.nativeEvent]) as PointerEvent[];
    let moved = 0;
    evs.forEach((ev) => (moved += stamp(ev.clientX - r.left, ev.clientY - r.top)));
    rubSound.move(moved);
    if (moved > 6 && Math.random() < 0.35) {
      const id = crumbId.current++;
      setCrumbs((c) => [...c.slice(-14), { id, x: local.x, y: local.y, dx: (Math.random() - 0.5) * 60 }]);
      setTimeout(() => setCrumbs((c) => c.filter((q) => q.id !== id)), 900);
    }
    if (checkTimer.current) clearTimeout(checkTimer.current);
    checkTimer.current = setTimeout(check, 120);
  };

  const photo = content.secret.photo;

  return (
    <section id="geheim" className="relative px-6 py-28">
      <SectionTitle eyebrow="Alleen voor jou">
        <T path="secret.title" />
      </SectionTitle>
      <p className="mx-auto -mt-4 mb-10 max-w-md text-center text-soft/80">
        <T path="secret.intro" />
      </p>
      <motion.div
        initial={{ opacity: 0, rotateX: 40, y: 60 }}
        whileInView={{ opacity: 1, rotateX: 0, y: 0 }}
        viewport={{ once: true }}
        transition={{ type: "spring", stiffness: 60 }}
        style={{ transformPerspective: 1000 }}
        className="relative mx-auto max-w-md"
      >
        <div ref={box} className="relative aspect-[4/5] overflow-hidden rounded-[28px] shadow-[0_40px_100px_-30px_rgba(255,46,147,.7)]">
          {photo?.url ? (
            <MediaView media={photo} className="absolute inset-0 h-full w-full" />
          ) : (
            <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-pink via-hot to-lilac text-8xl">💗</div>
          )}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-6 pt-20">
            <T path="secret.message" as="p" className="block font-serif text-3xl italic leading-tight text-white" />
          </div>
          {!editing && (
            <AnimatePresence>
              {!revealed && (
                <motion.div key="cover" exit={{ opacity: 0, scale: 1.08, filter: "blur(8px)" }} transition={{ duration: 0.7 }} className="absolute inset-0">
                  <canvas
                    ref={canvas}
                    className="absolute inset-0 h-full w-full cursor-none touch-none"
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      last.current = null;
                      onMove(e);
                    }}
                    onPointerMove={onMove}
                    onPointerUp={() => {
                      last.current = null;
                      rubSound.pause();
                      check();
                    }}
                    onPointerLeave={() => setEraser((s) => ({ ...s, on: false }))}
                  />
                  {/* kruimels */}
                  {crumbs.map((c) => (
                    <motion.span
                      key={c.id}
                      className="pointer-events-none absolute h-1.5 w-2 rounded-full bg-[#ffb3d9]"
                      style={{ left: c.x, top: c.y }}
                      initial={{ opacity: 1, y: 0, x: 0 }}
                      animate={{ opacity: 0, y: 70, x: c.dx, rotate: 180 }}
                      transition={{ duration: 0.9, ease: "easeIn" }}
                    />
                  ))}
                  {/* het gummetje */}
                  <motion.div
                    className="pointer-events-none absolute left-0 top-0 z-10"
                    animate={
                      started || eraser.on
                        ? { x: eraser.x - 18, y: eraser.y - 46, rotate: -28, opacity: eraser.on ? 1 : 0.0 }
                        : { x: ["30%", "55%", "30%"], y: "45%", rotate: [-28, -20, -28], opacity: 1 }
                    }
                    transition={started || eraser.on ? { type: "spring", stiffness: 900, damping: 40, mass: 0.3 } : { repeat: Infinity, duration: 1.4, ease: "easeInOut" }}
                  >
                    <div className="relative h-[70px] w-[38px] overflow-hidden rounded-[10px] shadow-[0_8px_18px_rgba(0,0,0,.35)]">
                      <div className="absolute inset-x-0 top-0 h-[60%] bg-gradient-to-br from-[#ff6fae] to-[#ff2e93]" />
                      <div className="absolute inset-x-0 bottom-0 h-[40%] bg-gradient-to-br from-white to-[#ffe3f1]" />
                      <div className="absolute inset-x-0 top-[58%] h-[4px] bg-[#c4005b]/40" />
                      <span className="absolute left-1/2 top-[16%] -translate-x-1/2 text-[13px]">💗</span>
                    </div>
                  </motion.div>
                  {started && (
                    <div className="pointer-events-none absolute right-3 top-3 rounded-full bg-black/50 px-3 py-1 font-display text-[10px] font-bold tracking-widest text-white">
                      {Math.round(Math.min(1, pct / 0.45) * 100)}%
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          )}
        </div>
        {!editing && !revealed && <p className="mt-4 text-center text-xs text-soft/60">pak de gum en gum maar weg</p>}
        {editing && (
          <div className="mt-4 flex justify-center">
            <UploadButton multiple={false} accept="image/*,video/*" onUploaded={(u) => update("secret.photo", toMedia(u)[0])}>
              📸 Geheime foto kiezen
            </UploadButton>
            {content.secret.photo?.url && <CropButton path="secret.photo" className="ml-2 h-9 w-9" />}
          </div>
        )}
      </motion.div>
    </section>
  );
}

/* =========================================================
   5. Roze rozen die openbloeien terwijl je scrolt
   ========================================================= */
export function Roses() {
  const { content } = useEdit();
  const ref = useRef<HTMLElement>(null);
  const bloom = useRef(0);
  const [b, setB] = useState(0);
  const played = useRef(false);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const months = Math.floor(daysBetween(content.meta.togetherSince) / 30.44);
  const count = Math.min(9, Math.max(3, months + 1));

  useMotionValueEvent(scrollYProgress, "change", (v) => {
    const pp = Math.min(1, Math.max(0, (v - 0.08) / 0.7));
    bloom.current = pp;
    setB(pp);
    if (pp > 0.95 && !played.current) {
      played.current = true;
      fx.harp();
      setTimeout(() => fx.sparkle(), 300);
    }
    if (pp < 0.1) played.current = false;
  });

  return (
    <section ref={ref} id="rozen" className="relative h-[260vh]">
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_55%,rgba(255,79,152,.25),transparent_60%)]" />
        <motion.div style={{ opacity: b > 0.45 ? 1 : 0 }} className="absolute inset-0 transition-opacity duration-1000">
          <PetalRain />
        </motion.div>
        <Roses3D bloom={bloom} count={count} className="absolute inset-0" />
        <div className="pointer-events-none relative z-10 flex h-full flex-col items-center px-6 pt-16 text-center">
          <div className="pointer-events-auto">
            <div className="mb-3 font-display text-[10px] font-bold uppercase tracking-[0.4em] text-pink">
              <T path="roses.kicker" />
            </div>
            <h2 className="font-serif text-5xl italic leading-none text-white md:text-7xl">
              <T path="roses.title" />
            </h2>
          </div>
          <div className="pointer-events-auto mt-3 max-w-md">
            <p className="text-blush/85">
              <T path="roses.text" />
            </p>
            <div className="mx-auto mt-4 flex justify-center gap-1.5">
              {Array.from({ length: count }, (_, i) => (
                <span key={i} className={`text-lg transition-all duration-500 ${b > (i + 1) / (count + 1) ? "scale-110 opacity-100" : "scale-75 opacity-25 grayscale"}`}>
                  🌹
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
