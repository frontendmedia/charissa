"use client";
import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useEdit } from "./EditContext";
import { Field, UploadButton, FontSizeBar } from "./Editable";
import { uid } from "@/lib/utils";
import { storageInfo } from "@/lib/upload";
import { useEffect } from "react";
import type { Content } from "@/lib/types";

function toLocalInput(iso: string) {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 16);
}

function Settings({ onClose }: { onClose: () => void }) {
  const { content, update, replaceAll } = useEdit();
  const file = useRef<HTMLInputElement>(null);
  const tracks = content.music.tracks;
  const [store, setStore] = useState<string>("Opslag controleren…");
  useEffect(() => {
    storageInfo().then((i: { ok: boolean; kind: string; access?: string; direct?: boolean; presigned?: boolean; error?: string }) =>
      setStore(
        !i.ok
          ? `⚠️ ${i.error}`
          : i.kind === "local"
          ? "✓ Lokaal opgeslagen (map data/)"
          : `✓ Vercel Blob (${i.access === "private" ? "privé" : "openbaar"})${i.direct || i.presigned ? "" : " · grote video's: zet BLOB_READ_WRITE_TOKEN"}`
      )
    );
  }, []);
  const input = "w-full rounded-lg bg-black/40 border border-pink/30 px-2.5 py-1.5 text-xs text-blush focus:outline-none focus:border-pink";

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(content, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `charissa-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  };

  return (
    <motion.aside
      initial={{ x: "100%" }}
      animate={{ x: 0 }}
      exit={{ x: "100%" }}
      transition={{ type: "spring", stiffness: 260, damping: 30 }}
      className="fixed inset-y-0 right-0 z-[95] w-full max-w-md overflow-y-auto border-l border-pink/20 bg-[#120a16]/95 p-6 backdrop-blur-xl"
    >
      <div className="mb-6 flex items-center justify-between">
        <h2 className="font-display text-lg font-bold">Instellingen</h2>
        <button onClick={onClose} className="text-xl">✕</button>
      </div>

      <p className={`rounded-xl px-3 py-2 text-xs ${store.startsWith("⚠️") ? "bg-red-500/15 text-red-200" : "bg-white/5 text-soft/80"}`}>{store}</p>

      <h3 className="mb-2 mt-6 font-display text-xs uppercase tracking-widest text-pink">Algemeen</h3>
      <div className="grid grid-cols-2 gap-3">
        <Field force path="meta.herName" label="Haar naam" />
        <Field force path="meta.hisName" label="Jouw naam" />
        <Field force path="meta.age" label="Leeftijd" type="number" />
        <Field force path="meta.birthday" label="Verjaardag" type="date" />
        <Field force path="meta.togetherSince" label="Samen sinds" type="date" className="col-span-2" />
      </div>

      <h3 className="mb-2 mt-8 font-display text-xs uppercase tracking-widest text-pink">Verrassing op slot</h3>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="accent-pink"
          checked={content.meta.lockUntilReveal}
          onChange={(e) => update("meta.lockUntilReveal", e.target.checked)}
        />
        Toon een aftelklok tot het moment hieronder
      </label>
      <p className="mt-1 text-xs text-soft/60">Jij ziet als ingelogde gewoon de hele site. Iedereen anders ziet tot dan alleen de aftelklok.</p>
      <input
        type="datetime-local"
        className={`${input} mt-2`}
        value={toLocalInput(content.meta.revealAt)}
        onChange={(e) => e.target.value && update("meta.revealAt", new Date(e.target.value).toISOString())}
      />

      <h3 className="mb-2 mt-8 font-display text-xs uppercase tracking-widest text-pink">Muziek</h3>
      <p className="mb-3 text-xs text-soft/60">
        Upload mp3&apos;s van jullie nummers. Ze spelen af zodra ze het cadeau &quot;met geluid&quot; opent. Een Spotify-link kun je ook per moment in de tijdlijn zetten.
      </p>
      <div className="space-y-2">
        {tracks.map((t, i) => (
          <div key={t.id} className="flex gap-2 rounded-xl bg-white/5 p-2">
            <div className="flex-1 space-y-1">
              <input className={input} value={t.title} placeholder="Titel" onChange={(e) => update(`music.tracks.${i}.title`, e.target.value)} />
              <input className={input} value={t.artist} placeholder="Artiest" onChange={(e) => update(`music.tracks.${i}.artist`, e.target.value)} />
            </div>
            <button
              className="px-2 text-soft/60 hover:text-red-400"
              onClick={() => update("music.tracks", tracks.filter((_, j) => j !== i))}
            >
              ✕
            </button>
          </div>
        ))}
      </div>
      <div className="mt-3">
        <UploadButton
          force
          accept="audio/*"
          onUploaded={(u) =>
            update("music.tracks", [
              ...tracks,
              ...u.map(({ url, file }) => ({ id: uid(), url, title: file.name.replace(/\.[^.]+$/, ""), artist: "" })),
            ])
          }
        >
          🎵 Muziek uploaden
        </UploadButton>
      </div>

      <h3 className="mb-2 mt-8 font-display text-xs uppercase tracking-widest text-pink">Backup</h3>
      <div className="flex gap-2">
        <button onClick={exportJson} className="rounded-full border border-white/15 px-4 py-2 text-xs">⬇ Download backup</button>
        <button onClick={() => file.current?.click()} className="rounded-full border border-white/15 px-4 py-2 text-xs">⬆ Backup terugzetten</button>
        <input
          ref={file}
          type="file"
          accept="application/json"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            try {
              const c = JSON.parse(await f.text()) as Content;
              if (!c.meta || !c.timeline) throw new Error();
              replaceAll(c);
              alert("Backup geladen. Vergeet niet op Opslaan te drukken.");
            } catch {
              alert("Dit is geen geldige backup.");
            }
          }}
        />
      </div>

      <button
        onClick={async () => {
          await fetch("/api/logout", { method: "POST" });
          window.location.href = "/";
        }}
        className="mt-10 w-full rounded-full border border-red-400/40 py-2.5 text-sm text-red-300"
      >
        Uitloggen
      </button>
    </motion.aside>
  );
}

export default function AdminBar() {
  const { isAdmin, editing, setEditing, dirty, saving, save, error } = useEdit();
  const [settings, setSettings] = useState(false);
  const [saved, setSaved] = useState(false);
  if (!isAdmin) return null;

  return (
    <>
      <motion.div
        initial={{ y: -100 }}
        animate={{ y: 0 }}
        className="fixed left-4 top-4 z-[96] flex items-center gap-1.5 rounded-full border border-pink/30 bg-black/80 p-1.5 text-xs shadow-2xl backdrop-blur-xl"
      >
        <button
          onClick={() => setEditing(!editing)}
          className={`flex items-center gap-2 rounded-full px-4 py-2 font-semibold transition ${editing ? "bg-pink text-white" : "text-soft hover:bg-white/10"}`}
        >
          ✏️ <span className="hidden sm:inline">{editing ? "Bewerken aan" : "Bewerken"}</span>
        </button>
        <button
          onClick={async () => {
            if (await save()) {
              setSaved(true);
              setTimeout(() => setSaved(false), 1800);
            }
          }}
          disabled={saving}
          className={`relative rounded-full px-4 py-2 font-semibold transition ${dirty ? "bg-white text-night" : "text-soft hover:bg-white/10"}`}
        >
          {saving ? "…" : saved ? "✓" : "💾"} <span className="hidden sm:inline">{saving ? "Opslaan" : saved ? "Opgeslagen" : "Opslaan"}</span>
          {dirty && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-pink" />}
        </button>
        <button onClick={() => setSettings(true)} className="rounded-full px-3 py-2 text-soft hover:bg-white/10" title="Instellingen">
          ⚙️
        </button>
      </motion.div>
      {error && (
        <div className="fixed left-4 top-20 z-[96] rounded-full bg-red-500 px-4 py-2 text-xs text-white">{error}</div>
      )}
      <FontSizeBar />
      <AnimatePresence>{settings && <Settings onClose={() => setSettings(false)} />}</AnimatePresence>
    </>
  );
}
