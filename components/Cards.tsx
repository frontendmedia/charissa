"use client";
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { T, ListControls, AddButton, MediaView } from "./Editable";
import { useEdit } from "./EditContext";
import { useLightbox } from "./Lightbox";
import { SectionTitle } from "./Effects";
import { sfx } from "@/lib/sfx";
import { uid } from "@/lib/utils";

/* ---------------- Filmrol met alle foto's ---------------- */
export function FilmRoll() {
  const { content } = useEdit();
  const open = useLightbox();
  const all = useMemo(() => content.timeline.items.flatMap((i) => i.media.filter((m) => m.url)), [content.timeline.items]);
  if (all.length < 4) return null;
  const rows = [all.filter((_, i) => i % 2 === 0), all.filter((_, i) => i % 2 === 1)];
  return (
    <section className="relative space-y-5 overflow-hidden py-16">
      {rows.map((row, r) => (
        <div key={r} className="flex w-max" style={{ transform: r ? "translateX(-25%)" : undefined }}>
          <div
            className="marquee flex gap-5 pr-5"
            style={{ ["--speed" as string]: `${Math.max(30, row.length * 6)}s`, animationDirection: r ? "reverse" : "normal" }}
          >
            {[...row, ...row].map((m, i) => (
              <button
                key={`${m.id}-${i}`}
                onClick={() => open(all, all.indexOf(m), "Filmrol")}
                className="w-44 shrink-0 bg-white p-2 pb-6 shadow-xl transition hover:-translate-y-2 hover:rotate-0 md:w-56"
                style={{ rotate: `${((i * 7) % 7) - 3}deg` }}
              >
                <MediaView media={m} className="aspect-square w-full" />
              </button>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

/* ---------------- Quotes: een stapel kaartjes om door te swipen ---------------- */
const CARD_COLORS = ["from-pink to-hot text-white", "from-lilac to-[#8b6cff] text-night", "from-soft to-pink text-night", "from-[#ff3b5c] to-pink text-white", "from-white to-soft text-night"];

export function Quotes() {
  const { content, editing, update } = useEdit();
  const items = content.quotes.items;
  const [order, setOrder] = useState<number[]>(() => items.map((_, i) => i));
  const safeOrder = order.filter((i) => i < items.length).concat(items.map((_, i) => i).filter((i) => !order.includes(i)));

  const next = () => {
    sfx.swipe();
    setOrder((o) => {
      const s = o.filter((i) => i < items.length);
      return [...s.slice(1), s[0]];
    });
  };

  return (
    <section id="quotes" className="relative px-6 py-28">
      <SectionTitle eyebrow="Quotes & anekdotes">
        <T path="quotes.title" />
      </SectionTitle>
      <p className="mx-auto -mt-4 mb-14 max-w-lg text-center text-soft/80">
        <T path="quotes.intro" />
      </p>

      {editing ? (
        <div className="mx-auto grid max-w-5xl gap-4 md:grid-cols-3">
          {items.map((q, i) => (
            <div key={q.id} className={`relative rounded-3xl bg-gradient-to-br p-6 ${CARD_COLORS[i % CARD_COLORS.length]}`}>
              <ListControls path="quotes.items" index={i} className="absolute -top-3 right-3" />
              <T path={`quotes.items.${i}.text`} as="p" className="block font-serif text-2xl italic" />
              <T path={`quotes.items.${i}.context`} as="p" className="mt-3 block text-xs font-bold uppercase tracking-widest" />
            </div>
          ))}
          <div className="md:col-span-3">
            <AddButton onClick={() => update("quotes.items", [...items, { id: uid(), text: "Nieuwe quote", context: "Waar / wanneer" }])}>
              Quote toevoegen
            </AddButton>
          </div>
        </div>
      ) : (
        <div className="relative mx-auto h-[380px] w-full max-w-sm">
          <AnimatePresence>
            {safeOrder.slice(0, 4).reverse().map((idx, k, arr) => {
              const q = items[idx];
              const depth = arr.length - 1 - k;
              const top = depth === 0;
              return (
                <motion.div
                  key={q.id}
                  className={`absolute inset-0 flex cursor-grab flex-col justify-between rounded-[28px] bg-gradient-to-br p-8 shadow-2xl active:cursor-grabbing ${
                    CARD_COLORS[idx % CARD_COLORS.length]
                  }`}
                  style={{ zIndex: 10 - depth }}
                  initial={{ scale: 0.8, opacity: 0, y: 40 }}
                  animate={{ scale: 1 - depth * 0.05, y: depth * 18, rotate: depth === 0 ? 0 : (idx % 2 ? 1 : -1) * depth * 3, opacity: 1 }}
                  exit={{ x: 400, rotate: 25, opacity: 0, transition: { duration: 0.35 } }}
                  drag={top ? true : false}
                  dragSnapToOrigin
                  onDragEnd={(_, info) => {
                    if (Math.abs(info.offset.x) > 100 || Math.abs(info.offset.y) > 120) next();
                  }}
                  onTap={() => top && next()}
                  whileDrag={{ scale: 1.04, rotate: 4 }}
                >
                  <span className="font-serif text-8xl leading-none opacity-30">“</span>
                  <p className="-mt-8 font-serif text-3xl italic leading-tight md:text-4xl">{q.text}</p>
                  <div className="flex items-center justify-between text-xs font-bold uppercase tracking-widest opacity-75">
                    <span>{q.context}</span>
                    <span>
                      {idx + 1}/{items.length}
                    </span>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
          <p className="absolute -bottom-12 left-0 right-0 text-center text-xs text-soft/50">swipe of tik voor de volgende</p>
        </div>
      )}
    </section>
  );
}

/* ---------------- 20 redenen: hartjes om open te tikken ---------------- */
function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="-1.5 -1.5 35 32" className="h-full w-full overflow-visible">
      <path
        d="M16 28.5S0 18.6 0 8.6C0 3.8 3.8 0 8.4 0c3.1 0 5.9 1.7 7.6 4.3C17.7 1.7 20.5 0 23.6 0 28.2 0 32 3.8 32 8.6c0 10-16 19.9-16 19.9z"
        fill={filled ? "url(#hg)" : "transparent"}
        stroke="#ff2e93"
        strokeWidth="1.2"
      />
      <defs>
        <linearGradient id="hg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffb3d9" />
          <stop offset="1" stopColor="#ff2e93" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function Reasons() {
  const { content, editing, update } = useEdit();
  const items = content.reasons.items;
  const [seen, setSeen] = useState<Set<string>>(new Set());
  const [active, setActive] = useState<number | null>(null);

  return (
    <section id="redenen" className="relative px-6 py-28">
      <SectionTitle eyebrow="Waarom jij">
        <T path="reasons.title" />
      </SectionTitle>
      <p className="mx-auto -mt-4 mb-4 max-w-lg text-center text-soft/80">
        <T path="reasons.intro" />
      </p>
      {!editing && (
        <p className="mb-10 text-center font-display text-xs tracking-widest text-pink">
          {seen.size}/{items.length} geopend
        </p>
      )}

      {editing ? (
        <div className="mx-auto grid max-w-4xl gap-3 md:grid-cols-2">
          {items.map((r, i) => (
            <div key={r.id} className="relative flex gap-3 rounded-2xl border border-white/10 bg-white/5 p-4">
              <span className="font-display text-pink">{i + 1}</span>
              <T path={`reasons.items.${i}.text`} as="p" className="block flex-1" />
              <ListControls path="reasons.items" index={i} />
            </div>
          ))}
          <div className="md:col-span-2">
            <AddButton onClick={() => update("reasons.items", [...items, { id: uid(), text: "Nog een reden…" }])}>Reden toevoegen</AddButton>
          </div>
        </div>
      ) : (
        <div className="mx-auto grid max-w-3xl grid-cols-4 gap-4 md:grid-cols-5">
          {items.map((r, i) => (
            <motion.button
              key={r.id}
              initial={{ opacity: 0, scale: 0 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ delay: (i % 10) * 0.04, type: "spring" }}
              whileHover={{ scale: 1.15, rotate: i % 2 ? 8 : -8 }}
              whileTap={{ scale: 0.85 }}
              onClick={() => {
                sfx.reason(i);
                setActive(i);
                setSeen((s) => new Set(s).add(r.id));
              }}
              className="relative aspect-square p-1"
            >
              <HeartIcon filled={seen.has(r.id)} />
              <span
                className={`absolute inset-0 grid place-items-center pb-2 font-display text-sm font-bold ${
                  seen.has(r.id) ? "text-white" : "text-pink"
                }`}
              >
                {i + 1}
              </span>
            </motion.button>
          ))}
        </div>
      )}

      <AnimatePresence>
        {active !== null && items[active] && (
          <motion.div
            className="fixed inset-0 z-[85] grid place-items-center bg-black/70 p-6 backdrop-blur"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setActive(null)}
          >
            <motion.div
              initial={{ scale: 0.3, rotate: -15, opacity: 0 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }}
              exit={{ scale: 0.6, opacity: 0, rotate: 10 }}
              transition={{ type: "spring", stiffness: 200, damping: 16 }}
              className="relative w-full max-w-md rounded-[32px] bg-gradient-to-br from-blush to-soft p-10 text-center text-night shadow-[0_0_80px_rgba(255,46,147,.5)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="font-display text-6xl font-black text-pink">#{active + 1}</div>
              <p className="mt-5 font-serif text-3xl italic leading-snug">{items[active].text}</p>
              <div className="mt-8 flex justify-center gap-3">
                <button
                  onClick={() => setActive(null)}
                  className="rounded-full border border-night/20 px-5 py-2 text-sm font-semibold"
                >
                  Sluiten
                </button>
                <button
                  onClick={() => {
                    const n = (active + 1) % items.length;
                    sfx.reason(n);
                    setActive(n);
                    setSeen((s) => new Set(s).add(items[n].id));
                  }}
                  className="rounded-full bg-pink px-5 py-2 text-sm font-bold text-white"
                >
                  Volgende 💗
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
