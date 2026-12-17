"use client";
import { useEffect, useRef, useState, type ElementType } from "react";
import { createPortal } from "react-dom";
import { useEdit } from "./EditContext";
import { uploadFile } from "@/lib/upload";
import { getPath, uid } from "@/lib/utils";
import type { Media } from "@/lib/types";

/* ----------------------------------------------------------------
   Tekst die je direct op de pagina kunt aanklikken en aanpassen
------------------------------------------------------------------*/
/** Stabiele sleutel voor een tekstveld: lijst-posities worden vervangen door het id van het item,
 *  zodat een aangepaste tekstgrootte meeverhuist als je items verplaatst. */
export function styleKey(content: unknown, path: string) {
  const parts = path.split(".");
  let cur: unknown = content;
  return parts
    .map((p) => {
      const next = cur == null ? undefined : (cur as Record<string, unknown>)[p];
      const out = Array.isArray(cur) && next && typeof next === "object" && "id" in (next as object) ? `#${(next as { id: string }).id}` : p;
      cur = next;
      return out;
    })
    .join(".");
}

export function T({
  path,
  as = "span",
  className = "",
  placeholder = "Typ hier…",
  format,
}: {
  path: string;
  as?: ElementType;
  className?: string;
  placeholder?: string;
  /** Alleen voor weergave, bijv. tokens als {dagen} invullen */
  format?: (s: string) => string;
}) {
  const { content, editing, update } = useEdit();
  const value = (getPath(content, path) as string) ?? "";
  const ref = useRef<HTMLSpanElement>(null);
  const Tag = as;
  const key = styleKey(content, path);
  const scale = content.styles?.[key] ?? 1;
  const style = scale !== 1 ? { fontSize: `${scale}em` } : undefined;

  useEffect(() => {
    if (editing && ref.current && document.activeElement !== ref.current) {
      ref.current.innerText = value;
    }
  }, [editing, value]);

  if (!editing) {
    return (
      <Tag className={`whitespace-pre-line ${className}`}>
        {style ? <span style={style}>{format ? format(value) : value}</span> : format ? format(value) : value}
      </Tag>
    );
  }
  return (
    <Tag className={`whitespace-pre-line ${className}`}>
      <span
        ref={ref}
        style={style}
        data-editable="true"
        data-fskey={key}
        data-placeholder={placeholder}
        contentEditable
        suppressContentEditableWarning
        spellCheck
        onClick={(e: React.MouseEvent) => e.stopPropagation()}
        onPointerDown={(e: React.PointerEvent) => e.stopPropagation()}
        onKeyDown={(e: React.KeyboardEvent) => e.stopPropagation()}
        onBlur={(e: React.FocusEvent<HTMLElement>) => {
          const v = e.currentTarget.innerText.replace(/\n{3,}/g, "\n\n").trim();
          if (v !== value) update(path, v);
        }}
      />
    </Tag>
  );
}

/* Zwevende knoppen om de tekstgrootte aan te passen van het tekstveld waarin je typt */
export function FontSizeBar() {
  const { content, editing, update } = useEdit();
  const [target, setTarget] = useState<{ key: string; rect: DOMRect } | null>(null);

  useEffect(() => {
    if (!editing) return setTarget(null);
    const refresh = () => {
      const el = document.activeElement as HTMLElement | null;
      if (el?.dataset?.fskey) setTarget({ key: el.dataset.fskey, rect: el.getBoundingClientRect() });
      else setTarget(null);
    };
    document.addEventListener("focusin", refresh);
    document.addEventListener("focusout", () => setTimeout(refresh, 0));
    window.addEventListener("scroll", refresh, true);
    window.addEventListener("resize", refresh);
    return () => {
      document.removeEventListener("focusin", refresh);
      window.removeEventListener("scroll", refresh, true);
      window.removeEventListener("resize", refresh);
    };
  }, [editing]);

  // na het aanpassen opnieuw meten
  useEffect(() => {
    const el = document.activeElement as HTMLElement | null;
    if (target && el?.dataset?.fskey === target.key) {
      const r = el.getBoundingClientRect();
      if (r.top !== target.rect.top || r.height !== target.rect.height) setTarget({ key: target.key, rect: r });
    }
  }, [content.styles, target]);

  if (!target || target.rect.bottom < 60 || target.rect.top > window.innerHeight - 20) return null;
  const cur = content.styles?.[target.key] ?? 1;
  const set = (v: number) => {
    const next = { ...(content.styles || {}) };
    const r = Math.round(Math.min(3, Math.max(0.4, v)) * 100) / 100;
    if (r === 1) delete next[target.key];
    else next[target.key] = r;
    update("styles", next);
  };
  const top = Math.max(8, target.rect.top - 46);
  const left = Math.min(window.innerWidth - 230, Math.max(8, target.rect.left));
  const btn = "grid h-8 min-w-8 place-items-center rounded-full px-2 text-xs font-bold text-white hover:bg-pink";
  return (
    <div
      className="fixed z-[97] flex items-center gap-1 rounded-full border border-pink/40 bg-black/90 p-1 shadow-2xl backdrop-blur"
      style={{ top, left }}
      onMouseDown={(e) => e.preventDefault()}
      onPointerDown={(e) => e.preventDefault()}
    >
      <span className="pl-2 pr-1 text-[10px] uppercase tracking-widest text-soft/70">Grootte</span>
      <button className={btn} onClick={() => set(cur - 0.1)} title="Kleiner">
        A−
      </button>
      <span className="w-11 text-center text-xs tabular-nums text-soft">{Math.round(cur * 100)}%</span>
      <button className={btn} onClick={() => set(cur + 0.1)} title="Groter">
        A+
      </button>
      {cur !== 1 && (
        <button className={`${btn} text-soft/70`} onClick={() => set(1)} title="Standaard">
          ↺
        </button>
      )}
    </div>
  );
}

/* Klein invoerveld dat alleen in bewerkmodus verschijnt */
export function Field({
  path,
  label,
  type = "text",
  options,
  className = "",
  force = false,
}: {
  path: string;
  label: string;
  force?: boolean;
  type?: "text" | "date" | "datetime-local" | "number" | "select" | "url";
  options?: string[];
  className?: string;
}) {
  const { content, editing, update } = useEdit();
  if (!editing && !force) return null;
  const value = (getPath(content, path) as string | number) ?? "";
  const base =
    "w-full rounded-lg bg-black/40 border border-pink/30 px-2.5 py-1.5 text-xs text-blush focus:outline-none focus:border-pink";
  return (
    <label className={`block text-[10px] uppercase tracking-widest text-soft/70 ${className}`}>
      {label}
      {type === "select" ? (
        <select className={base} value={String(value)} onChange={(e) => update(path, e.target.value)}>
          {options?.map((o) => (
            <option key={o} value={o}>
              {o || "—"}
            </option>
          ))}
        </select>
      ) : (
        <input
          className={base}
          type={type}
          value={String(value)}
          onChange={(e) => update(path, type === "number" ? Number(e.target.value) : e.target.value)}
        />
      )}
    </label>
  );
}

/* Knoppen om items te verplaatsen of te verwijderen */
export function ListControls({ path, index, className = "" }: { path: string; index: number; className?: string }) {
  const { content, editing, update } = useEdit();
  if (!editing) return null;
  const list = (getPath(content, path) as unknown[]) || [];
  const move = (d: number) => {
    const j = index + d;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    [next[index], next[j]] = [next[j], next[index]];
    update(path, next);
  };
  const remove = () => {
    if (!confirm("Weet je zeker dat je dit wilt verwijderen?")) return;
    update(
      path,
      list.filter((_, i) => i !== index)
    );
  };
  const btn = "grid h-7 w-7 place-items-center rounded-full bg-black/70 text-xs text-white hover:bg-pink transition";
  return (
    <div className={`z-20 flex gap-1 ${className}`} onClick={(e) => e.stopPropagation()}>
      <button className={btn} onClick={() => move(-1)} title="Omhoog / naar links">
        ↑
      </button>
      <button className={btn} onClick={() => move(1)} title="Omlaag / naar rechts">
        ↓
      </button>
      <button className={`${btn} hover:!bg-red-600`} onClick={remove} title="Verwijderen">
        ✕
      </button>
    </div>
  );
}

export function AddButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  const { editing } = useEdit();
  if (!editing) return null;
  return (
    <button
      onClick={onClick}
      className="mx-auto mt-6 flex items-center gap-2 rounded-full border border-dashed border-pink/60 px-5 py-2.5 text-sm text-soft hover:bg-pink/15 transition"
    >
      <span className="text-lg leading-none">＋</span> {children}
    </button>
  );
}

/* Upload-knop voor foto's / video's / muziek */
export function UploadButton({
  accept = "image/*,video/*",
  multiple = true,
  onUploaded,
  children,
  className = "",
  force = false,
}: {
  force?: boolean;
  accept?: string;
  multiple?: boolean;
  onUploaded: (items: { url: string; file: File }[]) => void;
  children: React.ReactNode;
  className?: string;
}) {
  const { editing, storage } = useEdit();
  const [progress, setProgress] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  if (!editing && !force) return null;

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const out: { url: string; file: File }[] = [];
    const arr = Array.from(files);
    try {
      for (let i = 0; i < arr.length; i++) {
        const f = arr[i];
        const url = await uploadFile(f, storage, (p) => setProgress(`${i + 1}/${arr.length} · ${p}%`));
        out.push({ url, file: f });
      }
      onUploaded(out);
    } catch (e) {
      alert("Uploaden mislukt: " + (e as Error).message);
    } finally {
      setProgress(null);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <>
      <input
        ref={input}
        type="file"
        hidden
        accept={accept}
        multiple={multiple}
        onChange={(e) => onFiles(e.target.files)}
      />
      <button
        onClick={(e) => {
          e.stopPropagation();
          input.current?.click();
        }}
        disabled={!!progress}
        className={`rounded-full bg-pink px-4 py-2 text-xs font-bold text-white shadow-lg shadow-pink/30 hover:bg-hot transition disabled:opacity-70 ${className}`}
      >
        {progress ? `Uploaden ${progress}` : children}
      </button>
    </>
  );
}

export const toMedia = (items: { url: string; file: File }[]): Media[] =>
  items.map(({ url, file }) => ({
    id: uid(),
    url,
    kind: file.type.startsWith("video") ? "video" : "image",
    caption: "",
  }));

/** Lichtere versie van een foto opvragen (de server verkleint hem) */
export function sized(url: string, w: number) {
  if (url.startsWith("/api/blob-media") || url.startsWith("/api/media/")) return `${url}${url.includes("?") ? "&" : "?"}w=${w}`;
  return url;
}

/* Video die alleen speelt als hij in beeld is (scheelt veel op telefoons) */
function InViewVideo({ src, className, controls, autoPlay, style }: { src: string; className: string; controls: boolean; autoPlay: boolean; style?: React.CSSProperties }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v || controls || !autoPlay) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          if (v.preload === "none") v.preload = "metadata";
          v.play().catch(() => {});
        } else v.pause();
      },
      { rootMargin: "100px" }
    );
    io.observe(v);
    return () => io.disconnect();
  }, [controls, autoPlay]);
  return (
    <video
      ref={ref}
      src={src}
      style={style}
      className={`object-cover ${className}`}
      muted={!controls}
      loop
      playsInline
      autoPlay={controls ? false : undefined}
      controls={controls}
      preload={controls ? "auto" : "none"}
      disablePictureInPicture
    />
  );
}

const ASPECTS: Record<string, string> = {
  square: "aspect-square",
  portrait: "aspect-[4/5]",
  tall: "aspect-[9/16]",
  landscape: "aspect-[4/3]",
  wide: "aspect-[16/9]",
};
/** Kaderklasse van een foto: eigen keuze, of de standaard van de plek waar hij staat */
export function aspectClass(m: Media | undefined, fallback: string) {
  if (!m?.aspect || m.aspect === "auto") return fallback;
  if (m.aspect === "original") return "";
  return ASPECTS[m.aspect];
}

/* Een foto of video, met mooie placeholder als er nog niks is */
export function MediaView({
  media,
  className = "",
  controls = false,
  autoPlay = true,
  size = 900,
}: {
  media?: Media;
  className?: string;
  controls?: boolean;
  autoPlay?: boolean;
  /** gewenste breedte in pixels (foto's worden op de server verkleind) */
  size?: number;
}) {
  if (!media?.url) {
    return (
      <div className={`relative overflow-hidden bg-gradient-to-br from-pink/40 via-plum to-lilac/30 ${className}`}>
        <div className="absolute inset-0 grid place-items-center text-4xl opacity-60">💗</div>
      </div>
    );
  }
  const original = media.aspect === "original";
  const framed = !controls && !original;
  const x = media.pos?.x ?? 50;
  const y = media.pos?.y ?? 50;
  const z = media.zoom ?? 1;
  const style: React.CSSProperties = framed
    ? { objectPosition: `${x}% ${y}%`, transform: z !== 1 ? `scale(${z})` : undefined, transformOrigin: `${x}% ${y}%` }
    : {};
  const inner =
    media.kind === "video" ? (
      <InViewVideo src={media.url} className={framed ? "absolute inset-0 h-full w-full" : className} controls={controls} autoPlay={autoPlay} style={style} />
    ) : (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={sized(media.url, size)}
        alt={media.caption || ""}
        loading="lazy"
        decoding="async"
        draggable={false}
        style={style}
        className={framed ? "absolute inset-0 h-full w-full object-cover" : `object-cover ${className} ${original ? "h-auto" : ""}`}
      />
    );
  if (!framed) return inner;
  return <div className={`relative overflow-hidden ${className}`}>{inner}</div>;
}

/* ----------------------------------------------------------------
   Foto/video bijsnijden: verslepen, inzoomen, vorm en grootte kiezen
------------------------------------------------------------------*/
const ASPECT_OPTIONS: [Media["aspect"], string, string][] = [
  ["auto", "Standaard", "4 / 5"],
  ["square", "Vierkant", "1 / 1"],
  ["portrait", "Staand", "4 / 5"],
  ["tall", "Hoog", "9 / 16"],
  ["landscape", "Liggend", "4 / 3"],
  ["wide", "Breed", "16 / 9"],
  ["original", "Origineel", ""],
];
const SIZE_LABELS: Record<string, string> = { s: "Klein", m: "Normaal", l: "Groot", wide: "Breed" };

function CropModal({ path, sizes, onClose }: { path: string; sizes?: Media["size"][]; onClose: () => void }) {
  const { content, update } = useEdit();
  const m = getPath(content, path) as Media;
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const frame = useRef<HTMLDivElement>(null);
  if (!m) return null;
  const x = m.pos?.x ?? 50;
  const y = m.pos?.y ?? 50;
  const z = m.zoom ?? 1;
  const ar = ASPECT_OPTIONS.find((o) => o[0] === (m.aspect || "auto"))?.[2] || "4 / 5";
  const set = (patch: Partial<Media>) => update(path, { ...m, ...patch });

  return (
    <div className="fixed inset-0 z-[99] grid place-items-center bg-black/85 p-4 backdrop-blur" onClick={onClose}>
      <div className="w-full max-w-md rounded-3xl border border-pink/30 bg-[#140a18] p-5" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-display text-sm font-bold uppercase tracking-widest text-white">Bijsnijden</h3>
          <button onClick={onClose} className="text-xl text-soft">✕</button>
        </div>
        <div className="flex justify-center">
          <div
            ref={frame}
            className="relative w-full max-w-[300px] cursor-grab touch-none overflow-hidden rounded-xl bg-black active:cursor-grabbing"
            style={{ aspectRatio: m.aspect === "original" ? undefined : ar }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { x: e.clientX, y: e.clientY, px: x, py: y };
            }}
            onPointerMove={(e) => {
              const d = drag.current;
              const f = frame.current;
              if (!d || !f) return;
              const r = f.getBoundingClientRect();
              const nx = Math.min(100, Math.max(0, d.px - ((e.clientX - d.x) / r.width) * 100 * (1.4 / z)));
              const ny = Math.min(100, Math.max(0, d.py - ((e.clientY - d.y) / r.height) * 100 * (1.4 / z)));
              set({ pos: { x: Math.round(nx), y: Math.round(ny) } });
            }}
            onPointerUp={() => (drag.current = null)}
          >
            {m.aspect === "original" ? (
              <MediaView media={m} className="w-full" size={900} />
            ) : (
              <MediaView media={m} className="absolute inset-0 h-full w-full" size={900} />
            )}
            <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
              {Array.from({ length: 9 }, (_, i) => (
                <div key={i} className="border border-white/15" />
              ))}
            </div>
          </div>
        </div>
        {m.aspect !== "original" && <p className="mt-2 text-center text-[11px] text-soft/60">Sleep de foto om te bepalen wat er in beeld staat</p>}

        <label className="mt-4 block text-[10px] uppercase tracking-widest text-soft/70">
          Inzoomen · {Math.round(z * 100)}%
          <input
            type="range"
            min={1}
            max={3}
            step={0.05}
            value={z}
            disabled={m.aspect === "original"}
            onChange={(e) => set({ zoom: Number(e.target.value) })}
            className="mt-1 w-full accent-pink"
          />
        </label>

        <div className="mt-3 text-[10px] uppercase tracking-widest text-soft/70">Vorm</div>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {ASPECT_OPTIONS.map(([k, label]) => (
            <button
              key={k}
              onClick={() => set({ aspect: k })}
              className={`rounded-full px-3 py-1.5 text-xs ${(m.aspect || "auto") === k ? "bg-pink text-white" : "bg-white/5 text-soft hover:bg-white/10"}`}
            >
              {label}
            </button>
          ))}
        </div>

        {sizes && (
          <>
            <div className="mt-3 text-[10px] uppercase tracking-widest text-soft/70">Grootte</div>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {sizes.map((k) => (
                <button
                  key={k}
                  onClick={() => set({ size: k })}
                  className={`rounded-full px-3 py-1.5 text-xs ${(m.size || "m") === k ? "bg-pink text-white" : "bg-white/5 text-soft hover:bg-white/10"}`}
                >
                  {SIZE_LABELS[k!]}
                </button>
              ))}
            </div>
          </>
        )}

        <div className="mt-5 flex justify-between">
          <button onClick={() => set({ pos: undefined, zoom: undefined, aspect: undefined, size: undefined })} className="rounded-full border border-white/15 px-4 py-2 text-xs text-soft">
            ↺ Herstellen
          </button>
          <button onClick={onClose} className="rounded-full bg-pink px-5 py-2 text-xs font-bold text-white">
            Klaar
          </button>
        </div>
      </div>
    </div>
  );
}

/** ✂️-knop op een foto of video (alleen in bewerkmodus) */
export function CropButton({ path, sizes, className = "" }: { path: string; sizes?: Media["size"][]; className?: string }) {
  const { editing } = useEdit();
  const [open, setOpen] = useState(false);
  if (!editing) return null;
  return (
    <>
      <button
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        className={`z-20 grid h-7 w-7 place-items-center rounded-full bg-black/70 text-xs text-white hover:bg-pink ${className}`}
        title="Bijsnijden, zoomen en grootte"
      >
        ✂️
      </button>
      {open && createPortal(<CropModal path={path} sizes={sizes} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}
