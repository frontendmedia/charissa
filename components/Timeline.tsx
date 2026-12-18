"use client";
import { Fragment, useRef } from "react";
import { motion, useScroll, useSpring } from "framer-motion";
import { T, Field, ListControls, UploadButton, toMedia, MediaView, CropButton, aspectClass } from "./Editable";
import { useEdit } from "./EditContext";
import { useLightbox } from "./Lightbox";
import { SectionTitle } from "./Effects";
import { formatDate, monthName, spotifyEmbed, uid } from "@/lib/utils";
import { sfx } from "@/lib/sfx";
import type { TimelineItem, Media } from "@/lib/types";

const TAGS = ["", "Rave", "Familie", "Reis", "Uit eten", "Feestje", "Mijlpaal", "Wij"];
const TAG_STYLE: Record<string, string> = {
  Rave: "bg-acid text-night",
  Familie: "bg-soft text-night",
  Reis: "bg-sky-300 text-night",
  "Uit eten": "bg-amber-200 text-night",
  Feestje: "bg-lilac text-night",
  Mijlpaal: "bg-pink text-white",
  Wij: "bg-white text-hot",
};

const newItem = (kind: TimelineItem["kind"]): TimelineItem => ({
  id: uid(),
  kind,
  date: "",
  dateLabel: kind === "snapshots" ? "Tussendoor" : "",
  title: "",
  location: "",
  text: "",
  emoji: kind === "snapshots" ? "📷" : "💗",
  tag: "",
  media: [],
});

function MediaControls({ base, index, sizes }: { base: string; index: number; sizes?: ("s" | "m" | "l" | "wide")[] }) {
  return (
    <div className="absolute right-1 top-1 z-10 flex scale-90 gap-1">
      <CropButton path={`${base}.media.${index}`} sizes={sizes} />
      <ListControls path={`${base}.media`} index={index} />
    </div>
  );
}

/* Collage van foto's/video's bij een moment */
function Collage({ item, base }: { item: TimelineItem; base: string }) {
  const { editing, update } = useEdit();
  const open = useLightbox();
  const media = item.media;
  const addMedia = (m: Media[]) => update(`${base}.media`, [...media, ...m]);

  if (!media.length) {
    return editing ? (
      <div className="mt-5 grid place-items-center rounded-2xl border-2 border-dashed border-pink/40 p-6 text-center text-xs text-soft/70">
        <p className="mb-3">Nog geen foto&apos;s of video&apos;s bij dit moment</p>
        <UploadButton onUploaded={(u) => addMedia(toMedia(u))}>📸 Foto&apos;s / video&apos;s toevoegen</UploadButton>
      </div>
    ) : null;
  }

  const shown = editing ? media : media.slice(0, 5);
  const rest = media.length - shown.length;

  return (
    <div className="mt-5">
      <div className={`grid gap-2 ${media.length === 1 ? "grid-cols-1" : media.length === 2 ? "grid-cols-2" : "grid-cols-3"}`}>
        {shown.map((m, j) => (
          <motion.div
            key={m.id}
            whileHover={{ scale: 1.03, rotate: 0, zIndex: 5 }}
            initial={{ rotate: (j % 3) - 1 }}
            className={`group relative cursor-zoom-in overflow-hidden rounded-xl bg-white p-1.5 pb-2 shadow-xl ${
              m.size === "l" ? "col-span-2 row-span-2" : m.size === "wide" ? "col-span-2" : !m.size && media.length >= 3 && j === 0 ? "col-span-2 row-span-2" : ""
            }`}
            onClick={() => !editing && open(media, j, item.title)}
          >
            <MediaView
              media={m}
              className={`w-full rounded-lg ${aspectClass(m, media.length === 1 ? "aspect-[4/3]" : m.size === "wide" ? "aspect-[2/1]" : "aspect-square")} ${m.aspect && m.aspect !== "auto" ? "" : "h-full"}`}
            />
            {m.kind === "video" && <span className="absolute left-3 top-3 rounded-full bg-black/60 px-2 py-0.5 text-[10px] text-white">▶ video</span>}
            {j === shown.length - 1 && rest > 0 && (
              <div className="absolute inset-1.5 grid place-items-center rounded-lg bg-black/60 font-display text-2xl text-white">+{rest}</div>
            )}
            {editing && (
              <>
                <MediaControls base={base} index={j} sizes={media.length > 1 ? ["m", "l", "wide"] : undefined} />
                <T path={`${base}.media.${j}.caption`} as="p" placeholder="onderschrift…" className="mt-1 block font-hand text-base text-hot" />
              </>
            )}
            {!editing && m.caption && media.length <= 2 && <p className="mt-1 text-center font-hand text-lg text-hot">{m.caption}</p>}
          </motion.div>
        ))}
      </div>
      <div className="mt-3">
        <UploadButton onUploaded={(u) => addMedia(toMedia(u))}>＋ meer toevoegen</UploadButton>
      </div>
    </div>
  );
}

function ItemFields({ base, item }: { base: string; item: TimelineItem }) {
  const { editing } = useEdit();
  if (!editing) return null;
  return (
    <div className="mb-4 grid grid-cols-1 gap-2 rounded-xl bg-black/40 p-3 sm:grid-cols-2 md:grid-cols-3">
      <Field path={`${base}.date`} label="Datum" type="date" />
      <Field path={`${base}.endDate`} label="Tot (optioneel)" type="date" />
      <Field path={`${base}.dateLabel`} label="Of tekst i.p.v. datum" />
      <Field path={`${base}.emoji`} label="Emoji" />
      {item.kind === "moment" && <Field path={`${base}.tag`} label="Label" type="select" options={TAGS} />}
      <Field path={`${base}.spotifyUrl`} label="Spotify-link (optioneel)" type="url" />
    </div>
  );
}

function Moment({ item, index, side }: { item: TimelineItem; index: number; side: "left" | "right" }) {
  const { editing } = useEdit();
  const base = `timeline.items.${index}`;
  const embed = spotifyEmbed(item.spotifyUrl);
  const date = item.dateLabel || formatDate(item.date, item.endDate);

  return (
    <div className={`relative flex ${side === "left" ? "md:justify-start" : "md:justify-end"} pl-14 md:pl-0`} style={{ perspective: 1200 }}>
      {/* knooppunt op de lijn */}
      <motion.div
        initial={{ scale: 0 }}
        whileInView={{ scale: 1 }}
        viewport={{ once: true, margin: "-100px" }}
        transition={{ type: "spring", stiffness: 260, damping: 14 }}
        onViewportEnter={() => sfx.marimba(index)}
        className="absolute left-6 top-6 z-10 grid h-12 w-12 -translate-x-1/2 place-items-center rounded-full border-2 border-pink bg-night text-xl shadow-[0_0_30px_rgba(255,46,147,.6)] md:left-1/2"
      >
        {item.emoji || "💗"}
      </motion.div>

      <motion.article
        initial={{ opacity: 0, y: 90, x: side === "left" ? -40 : 40, rotateX: 28, rotateY: side === "left" ? 12 : -12 }}
        whileInView={{ opacity: 1, y: 0, x: 0, rotateX: 0, rotateY: 0 }}
        viewport={{ once: true, margin: "-80px" }}
        transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }}
        className="relative w-full rounded-3xl border border-white/10 bg-gradient-to-br from-white/[0.07] to-white/[0.02] p-6 backdrop-blur-sm md:w-[calc(50%-3rem)] md:p-7"
      >
        <ListControls path="timeline.items" index={index} className="absolute -top-3 right-4" />
        <ItemFields base={base} item={item} />
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-pink/40 px-3 py-1 font-display text-[10px] font-bold uppercase tracking-widest text-soft">
            {date || "datum?"}
          </span>
          {item.tag && (
            <span className={`rounded-full px-3 py-1 font-display text-[10px] font-bold uppercase tracking-widest ${TAG_STYLE[item.tag]}`}>
              {item.tag}
            </span>
          )}
        </div>
        {(item.title || editing) && (
          <h3 className="font-serif text-4xl leading-none text-white md:text-5xl">
            <T path={`${base}.title`} placeholder="Titel (mag leeg blijven)" />
          </h3>
        )}
        {(item.location || editing) && (
          <p className="mt-2 text-sm text-soft/80">
            📍 <T path={`${base}.location`} placeholder="Locatie (mag leeg blijven)" />
          </p>
        )}
        {(item.text || editing) && (
          <p className="mt-4 leading-relaxed text-blush/85">
            <T path={`${base}.text`} placeholder="Tekst (mag leeg blijven)" />
          </p>
        )}
        <Collage item={item} base={base} />
        {(item.quote || editing) && (
          <p className="mt-5 -rotate-1 font-hand text-3xl leading-tight text-pink">
            “<T path={`${base}.quote`} placeholder="Een quote of anekdote (optioneel)" />”
          </p>
        )}
        {embed && (
          <iframe
            src={embed}
            className="mt-5 h-[80px] w-full rounded-xl"
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
            loading="lazy"
          />
        )}
      </motion.article>
    </div>
  );
}

/* Losse foto's en video's tussen de grote momenten: een filmrol */
function Snapshots({ item, index }: { item: TimelineItem; index: number }) {
  const { editing, update } = useEdit();
  const open = useLightbox();
  const base = `timeline.items.${index}`;
  const media = item.media;
  const strip = useRef<HTMLDivElement>(null);

  return (
    <div className="relative pl-14 md:pl-0">
      <motion.div
        initial={{ scale: 0 }}
        whileInView={{ scale: 1 }}
        viewport={{ once: true }}
        className="absolute left-6 top-4 z-10 grid h-9 w-9 -translate-x-1/2 place-items-center rounded-full bg-soft text-base md:left-1/2"
      >
        {item.emoji || "📷"}
      </motion.div>
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-80px" }}
        transition={{ duration: 0.8 }}
        className="relative mx-auto max-w-4xl pt-16 md:pt-20"
      >
        <ListControls path="timeline.items" index={index} className="absolute right-0 top-14" />
        <ItemFields base={base} item={item} />
        <div className="text-center">
          {(item.dateLabel || item.date) && (
            <div className="font-display text-[10px] font-bold uppercase tracking-[0.35em] text-pink">
              {item.dateLabel || formatDate(item.date, item.endDate)}
            </div>
          )}
          {(item.title || editing) && (
            <h3 className="mt-2 font-serif text-4xl italic text-white">
              <T path={`${base}.title`} placeholder="Titel (mag leeg blijven)" />
            </h3>
          )}
          {(item.location || editing) && (
            <p className="mt-1 text-xs uppercase tracking-widest text-soft/60">
              <T path={`${base}.location`} placeholder="Locatie" />
            </p>
          )}
          {(item.text || editing) && (
            <p className="mx-auto mt-3 max-w-xl text-blush/80">
              <T path={`${base}.text`} placeholder="Tekst (mag leeg blijven)" />
            </p>
          )}
        </div>

        {(media.length > 0 || editing) && (
          <div className="relative mt-8 -mx-6 bg-[#120a14] py-6 md:mx-0 md:rounded-2xl">
            {/* perforatie */}
            <div className="absolute inset-x-0 top-1.5 h-3 bg-[repeating-linear-gradient(90deg,transparent_0_10px,rgba(255,179,217,.25)_10px_22px)]" />
            <div className="absolute inset-x-0 bottom-1.5 h-3 bg-[repeating-linear-gradient(90deg,transparent_0_10px,rgba(255,179,217,.25)_10px_22px)]" />
            <div ref={strip} className="no-scrollbar snap-x overflow-x-auto py-2">
              <div className="mx-auto flex w-max items-center gap-4 px-6">
              {media.map((m, j) => (
                <motion.figure
                  key={m.id}
                  initial={{ opacity: 0, y: 30, rotate: j % 2 ? 3 : -3 }}
                  whileInView={{ opacity: 1, y: 0, rotate: j % 2 ? 2 : -2 }}
                  whileHover={{ rotate: 0, y: -8, scale: 1.04 }}
                  viewport={{ once: true }}
                  transition={{ delay: Math.min(j, 6) * 0.06 }}
                  className={`relative shrink-0 cursor-zoom-in snap-center self-center bg-white p-2 pb-3 shadow-2xl ${
                    m.size === "s" ? "w-36 md:w-44" : m.size === "l" ? "w-64 md:w-80" : "w-48 md:w-56"
                  }`}
                  onClick={() => !editing && open(media, j, item.title)}
                >
                  <MediaView media={m} className={`${aspectClass(m, "aspect-[4/5]")} w-full`} />
                  {m.kind === "video" && <span className="absolute left-3 top-3 rounded-full bg-black/60 px-2 py-0.5 text-[10px] text-white">▶</span>}
                  {editing ? (
                    <>
                      <MediaControls base={base} index={j} sizes={["s", "m", "l"]} />
                      <T path={`${base}.media.${j}.caption`} as="figcaption" placeholder="onderschrift…" className="mt-2 block text-center font-hand text-lg text-hot" />
                    </>
                  ) : (
                    m.caption && <figcaption className="mt-2 text-center font-hand text-lg leading-tight text-hot">{m.caption}</figcaption>
                  )}
                </motion.figure>
              ))}
              {editing && (
                <div className="grid w-48 shrink-0 place-items-center rounded border-2 border-dashed border-pink/40 p-4 text-center md:w-56">
                  <UploadButton onUploaded={(u) => update(`${base}.media`, [...media, ...toMedia(u)])}>
                    📸 Foto&apos;s / video&apos;s
                  </UploadButton>
                </div>
              )}
              </div>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}

/* Afsluiter: er zijn veel meer herinneringen dan hierop passen */
function Outro() {
  const { content, editing } = useEdit();
  const t = content.timeline;
  const words = (t.outroWords || "").split(",").map((w) => w.trim()).filter(Boolean);
  return (
    <div className="relative mx-auto mt-24 max-w-3xl px-2 pl-14 text-center md:pl-2">
      <motion.div
        initial={{ scale: 0 }}
        whileInView={{ scale: 1 }}
        viewport={{ once: true }}
        transition={{ type: "spring", stiffness: 200, damping: 12 }}
        className="absolute -top-6 left-6 z-10 grid h-12 w-12 -translate-x-1/2 place-items-center rounded-full border-2 border-dashed border-pink bg-night text-xl md:left-1/2"
      >
        ∞
      </motion.div>
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-60px" }}
        transition={{ duration: 0.9 }}
        className="relative rounded-[32px] border border-white/10 bg-gradient-to-b from-white/[0.06] to-transparent px-6 pb-12 pt-14"
      >
        <h3 className="font-serif text-5xl italic text-white md:text-6xl">
          <T path="timeline.outroTitle" />
        </h3>
        <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-blush/85">
          <T path="timeline.outroText" />
        </p>
        <div className="mx-auto mt-8 flex max-w-2xl flex-wrap justify-center gap-2.5">
          {editing ? (
            <div className="w-full rounded-xl bg-black/40 p-3 text-left text-xs text-soft/70">
              Woordjes (gescheiden door komma&apos;s):
              <T path="timeline.outroWords" as="p" className="mt-1 block text-sm text-blush" />
            </div>
          ) : (
            words.map((w, i) => (
              <motion.span
                key={w + i}
                initial={{ opacity: 0, scale: 0.5, y: 20 }}
                whileInView={{ opacity: 1, scale: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.3 + i * 0.08, type: "spring", stiffness: 200, damping: 14 }}
                className="inline-block"
              >
                <motion.span
                  animate={{ y: [0, -6, 0] }}
                  transition={{ repeat: Infinity, duration: 2.5 + (i % 4) * 0.5, delay: i * 0.2, ease: "easeInOut" }}
                  className={`inline-block rounded-full px-4 py-2 text-sm font-semibold ${
                    i % 3 === 0 ? "bg-pink/20 text-soft ring-1 ring-pink/40" : i % 3 === 1 ? "bg-lilac/15 text-lilac ring-1 ring-lilac/30" : "bg-white/5 text-blush ring-1 ring-white/15"
                  }`}
                >
                  {w}
                </motion.span>
              </motion.span>
            ))
          )}
        </div>
      </motion.div>
    </div>
  );
}

function MonthDivider({ month, num }: { month: string; num: string }) {
  return (
    <div className="relative py-12 pl-14 md:pl-0">
      <div className="relative z-10 flex flex-col items-start gap-1 md:flex-row md:items-end md:justify-center md:gap-5">
        <motion.span
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.3 }}
          className="rounded-full border border-pink/40 bg-night px-2.5 py-1 font-display text-[10px] font-bold tracking-[0.2em] text-pink md:mb-6"
        >
          {num} · 2026
        </motion.span>
        <div className="overflow-hidden pb-3">
          <motion.div
            initial={{ y: "110%", rotate: 4 }}
            whileInView={{ y: "0%", rotate: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 1, ease: [0.2, 0.8, 0.2, 1] }}
            className="bg-gradient-to-r from-blush via-pink to-lilac bg-clip-text pr-5 font-serif text-[16vw] capitalize italic leading-[0.95] text-transparent sm:text-7xl md:text-[9rem]"
          >
            {month}
          </motion.div>
        </div>
      </div>
      <motion.div
        initial={{ scaleX: 0 }}
        whileInView={{ scaleX: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 1.2, delay: 0.2 }}
        className="ml-14 h-px max-w-md origin-left bg-gradient-to-r from-pink via-soft/60 to-transparent md:mx-auto md:origin-center md:via-pink md:from-transparent"
      />
    </div>
  );
}

function InsertHere({ at }: { at: number }) {
  const { editing, content, update } = useEdit();
  if (!editing) return null;
  const insert = (kind: TimelineItem["kind"]) => {
    const items = [...content.timeline.items];
    items.splice(at, 0, newItem(kind));
    update("timeline.items", items);
  };
  return (
    <div className="relative z-10 flex justify-center gap-2 py-2 pl-14 md:pl-0">
      <button onClick={() => insert("moment")} className="rounded-full bg-black/70 px-3 py-1 text-[11px] text-soft hover:bg-pink hover:text-white">
        ＋ moment hier
      </button>
      <button onClick={() => insert("snapshots")} className="rounded-full bg-black/70 px-3 py-1 text-[11px] text-soft hover:bg-pink hover:text-white">
        ＋ losse foto&apos;s hier
      </button>
    </div>
  );
}

export default function Timeline() {
  const { content } = useEdit();
  const items = content.timeline.items;
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 60%", "end 60%"] });
  const scaleY = useSpring(scrollYProgress, { stiffness: 80, damping: 25 });

  let lastMonth = "";
  let side = 0;

  return (
    <section id="tijdlijn" className="relative px-6 py-28">
      <SectionTitle eyebrow="10 juli → vandaag">
        <T path="timeline.title" />
      </SectionTitle>
      <p className="mx-auto -mt-4 mb-16 max-w-lg text-center text-soft/80">
        <T path="timeline.intro" />
      </p>

      <div ref={ref} className="relative mx-auto max-w-6xl">
        <div className="absolute bottom-0 left-6 top-0 w-[2px] -translate-x-1/2 bg-white/10 md:left-1/2" />
        <motion.div
          style={{ scaleY }}
          className="absolute bottom-0 left-6 top-0 w-[3px] origin-top -translate-x-1/2 bg-gradient-to-b from-pink via-soft to-lilac shadow-[0_0_20px_rgba(255,46,147,.8)] md:left-1/2"
        />
        <div className="space-y-10">
          <InsertHere at={0} />
          {items.map((it, i) => {
            const mo = monthName(it.date);
            const showMonth = mo && mo !== lastMonth;
            if (mo) lastMonth = mo;
            const s = it.kind === "moment" ? (side++ % 2 === 0 ? "left" : "right") : "left";
            return (
              <Fragment key={it.id}>
                {showMonth && <MonthDivider month={mo} num={it.date.slice(5, 7)} />}
                {it.kind === "moment" ? <Moment item={it} index={i} side={s} /> : <Snapshots item={it} index={i} />}
                <InsertHere at={i + 1} />
              </Fragment>
            );
          })}
        </div>
        <Outro />
      </div>
    </section>
  );
}
