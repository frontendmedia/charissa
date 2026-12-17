"use client";
import { useEffect, useRef, useState, type ElementType } from "react";
import { useEdit } from "./EditContext";
import { uploadFile } from "@/lib/upload";
import { getPath, uid } from "@/lib/utils";
import type { Media } from "@/lib/types";

/* ----------------------------------------------------------------
   Tekst die je direct op de pagina kunt aanklikken en aanpassen
------------------------------------------------------------------*/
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
  const ref = useRef<HTMLElement>(null);
  const Tag = as;

  useEffect(() => {
    if (editing && ref.current && document.activeElement !== ref.current) {
      ref.current.innerText = value;
    }
  }, [editing, value]);

  if (!editing) {
    return <Tag className={`whitespace-pre-line ${className}`}>{format ? format(value) : value}</Tag>;
  }
  return (
    <Tag
      ref={ref}
      data-editable="true"
      data-placeholder={placeholder}
      contentEditable
      suppressContentEditableWarning
      spellCheck
      className={`whitespace-pre-line ${className}`}
      onClick={(e: React.MouseEvent) => e.stopPropagation()}
      onPointerDown={(e: React.PointerEvent) => e.stopPropagation()}
      onKeyDown={(e: React.KeyboardEvent) => e.stopPropagation()}
      onBlur={(e: React.FocusEvent<HTMLElement>) => {
        const v = e.currentTarget.innerText.replace(/\n{3,}/g, "\n\n").trim();
        if (v !== value) update(path, v);
      }}
    />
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

/* Een foto of video, met mooie placeholder als er nog niks is */
export function MediaView({
  media,
  className = "",
  controls = false,
  autoPlay = true,
}: {
  media?: Media;
  className?: string;
  controls?: boolean;
  autoPlay?: boolean;
}) {
  if (!media?.url) {
    return (
      <div className={`relative overflow-hidden bg-gradient-to-br from-pink/40 via-plum to-lilac/30 ${className}`}>
        <div className="absolute inset-0 grid place-items-center text-4xl opacity-60">💗</div>
      </div>
    );
  }
  if (media.kind === "video") {
    return (
      <video
        src={media.url}
        className={`object-cover ${className}`}
        muted={!controls}
        loop
        playsInline
        autoPlay={autoPlay}
        controls={controls}
        preload="metadata"
      />
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={media.url} alt={media.caption || ""} loading="lazy" draggable={false} className={`object-cover ${className}`} />;
}
