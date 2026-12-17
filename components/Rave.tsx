"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import { T, ListControls, UploadButton } from "./Editable";
import { useEdit } from "./EditContext";
import { useMusic } from "./Music";
import { SectionTitle } from "./Effects";
import { audio, sfx } from "@/lib/sfx";
import { formatDate, uid, spotifyUri, parseTime, fmtTime } from "@/lib/utils";
import type { Track } from "@/lib/types";

const DiscoBall = dynamic(() => import("./DiscoBall"), { ssr: false });

const BARS = 28;
const FADE = "linear-gradient(to bottom, transparent 0%, black 22%, black 78%, transparent 100%)";

/* ---------------- Spotify iFrame API ---------------- */
type SpotifyController = {
  loadUri: (uri: string, preferVideo?: boolean, startAt?: number) => void;
  play: () => void;
  pause: () => void;
  resume: () => void;
  seek: (s: number) => void;
  addListener: (ev: string, cb: (e: { data: { isPaused: boolean; position: number; duration: number } }) => void) => void;
};
type SpotifyApi = {
  createController: (el: HTMLElement, opts: { uri: string; width?: string | number; height?: number }, cb: (c: SpotifyController) => void) => void;
};
let apiPromise: Promise<SpotifyApi> | null = null;
function loadSpotifyApi() {
  if (!apiPromise) {
    apiPromise = new Promise((resolve) => {
      (window as unknown as { onSpotifyIframeApiReady: (a: SpotifyApi) => void }).onSpotifyIframeApiReady = resolve;
      const s = document.createElement("script");
      s.src = "https://open.spotify.com/embed/iframe-api/v1";
      s.async = true;
      document.body.appendChild(s);
    });
  }
  return apiPromise;
}

type Playing = { id: string; kind: "mp3" | "spotify" } | null;

/** Speelt mp3's (met echte bas-analyse) en Spotify-nummers (met nagebootste lichtshow) */
function useRaveEngine(list: Track[], spotifyHost: React.RefObject<HTMLDivElement | null>) {
  const [playing, setPlaying] = useState<Playing>(null);
  const [beat, setBeat] = useState(0);
  const [spotifyPaused, setSpotifyPaused] = useState(true);
  const level = useRef(0);
  const analyser = useRef<AnalyserNode | null>(null);
  const el = useRef<HTMLAudioElement | null>(null);
  const elSource = useRef<MediaElementAudioSourceNode | null>(null);
  const bars = useRef<(HTMLDivElement | null)[]>([]);
  const ctrl = useRef<SpotifyController | null>(null);
  const spState = useRef({ seekTo: 0, seeked: true, endedFor: "" });
  const listRef = useRef(list);
  listRef.current = list;
  const playingRef = useRef<Playing>(null);
  playingRef.current = playing;
  const nextRef = useRef<() => void>(() => {});

  const stop = useCallback(() => {
    el.current?.pause();
    ctrl.current?.pause();
    setPlaying(null);
  }, []);

  const playMp3 = useCallback((t: Track) => {
    const c = audio();
    if (!c) return;
    ctrl.current?.pause();
    if (!analyser.current) {
      analyser.current = c.createAnalyser();
      analyser.current.fftSize = 256;
      analyser.current.smoothingTimeConstant = 0.6;
      analyser.current.connect(c.destination);
    }
    if (!el.current) {
      el.current = new Audio();
      el.current.crossOrigin = "anonymous";
      el.current.preload = "auto";
      el.current.addEventListener("ended", () => nextRef.current());
    }
    const a = el.current;
    if (!elSource.current) {
      elSource.current = c.createMediaElementSource(a);
      elSource.current.connect(analyser.current);
    }
    a.src = t.url;
    const start = t.start || 0;
    const go = () => {
      if (start) a.currentTime = start;
      a.play().catch(() => {});
    };
    if (start) a.addEventListener("loadedmetadata", go, { once: true });
    else go();
    setPlaying({ id: t.id, kind: "mp3" });
  }, []);

  const playSpotify = useCallback(
    async (t: Track) => {
      const uri = spotifyUri(t.spotifyUrl);
      if (!uri) return;
      el.current?.pause();
      setPlaying({ id: t.id, kind: "spotify" });
      spState.current = { seekTo: t.start || 0, seeked: !t.start, endedFor: "" };
      if (ctrl.current) {
        ctrl.current.loadUri(uri, false, t.start || 0);
        setTimeout(() => ctrl.current?.play(), 350);
        return;
      }
      const api = await loadSpotifyApi();
      const host = spotifyHost.current;
      if (!host) return;
      const target = document.createElement("div");
      host.innerHTML = "";
      host.appendChild(target);
      api.createController(target, { uri, width: "100%", height: 152 }, (c) => {
        ctrl.current = c;
        c.addListener("ready", () => c.play());
        c.addListener("playback_update", (e) => {
          const { isPaused, position, duration } = e.data;
          setSpotifyPaused(isPaused);
          const st = spState.current;
          // naar het gekozen startpunt springen zodra hij speelt
          if (!isPaused && !st.seeked && st.seekTo) {
            st.seeked = true;
            if (position < st.seekTo * 1000 - 1500) c.seek(st.seekTo);
          }
          const cur = playingRef.current;
          if (cur?.kind === "spotify" && duration > 0 && position >= duration - 700 && st.endedFor !== cur.id) {
            st.endedFor = cur.id;
            setTimeout(() => nextRef.current(), 400);
          }
        });
      });
    },
    [spotifyHost]
  );

  const play = useCallback((t: Track) => (t.url ? playMp3(t) : playSpotify(t)), [playMp3, playSpotify]);

  nextRef.current = () => {
    const l = listRef.current;
    const cur = playingRef.current;
    if (!cur || !l.length) return stop();
    const i = l.findIndex((t) => t.id === cur.id);
    const n = l[(i + 1) % l.length];
    if (n && n.id !== cur.id) play(n);
    else stop();
  };

  // analyse-loop: equalizer, niveau en beat-detectie
  useEffect(() => {
    const simulated = playing?.kind === "spotify";
    if (!playing || (simulated && spotifyPaused)) {
      level.current = 0;
      bars.current.forEach((b) => b && (b.style.height = "8%"));
      return;
    }
    let raf = 0;
    if (simulated) {
      let lastBeat = 0;
      const t0 = performance.now();
      const loop = (now: number) => {
        const beatLen = 60000 / 126;
        const ph = ((now - t0) % beatLen) / beatLen;
        level.current = Math.pow(1 - ph, 3) * 0.8 + 0.1;
        if (now - lastBeat > beatLen) {
          lastBeat = now;
          setBeat((b) => b + 1);
        }
        bars.current.forEach((b, i) => {
          if (!b) return;
          const v = Math.abs(Math.sin(now / (180 + i * 23) + i)) * (1 - (i / BARS) * 0.6) * (0.4 + level.current);
          b.style.height = `${8 + Math.min(1, v) * 85}%`;
        });
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
      return () => cancelAnimationFrame(raf);
    }
    const an = analyser.current;
    if (!an) return;
    const data = new Uint8Array(an.frequencyBinCount);
    let avg = 0;
    let lastBeat = 0;
    const loop = (now: number) => {
      an.getByteFrequencyData(data);
      let low = 0;
      for (let i = 1; i < 7; i++) low += data[i];
      low /= 6 * 255;
      level.current = level.current * 0.6 + low * 0.4;
      avg = avg * 0.95 + low * 0.05;
      if (low > avg * 1.25 && low > 0.35 && now - lastBeat > 230) {
        lastBeat = now;
        setBeat((b) => b + 1);
      }
      bars.current.forEach((b, i) => {
        if (!b) return;
        const idx = Math.floor(Math.pow(i / BARS, 1.6) * (data.length * 0.75));
        b.style.height = `${8 + (data[idx] / 255) * 92}%`;
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing, spotifyPaused]);

  useEffect(() => () => stop(), [stop]);

  const active = !!playing && (playing.kind === "mp3" || !spotifyPaused);
  return { playing, active, beat, level, bars, play, stop };
}

function Vinyl({ spinning }: { spinning: boolean }) {
  return (
    <motion.div
      animate={spinning ? { rotate: 360 } : { rotate: 0 }}
      transition={spinning ? { repeat: Infinity, duration: 1.8, ease: "linear" } : { duration: 0.6 }}
      className="relative h-14 w-14 shrink-0 rounded-full bg-[repeating-radial-gradient(circle,#111_0_2px,#1c1c1c_2px_4px)] shadow-lg"
    >
      <div className="absolute inset-[30%] rounded-full bg-gradient-to-br from-pink to-lilac" />
      <div className="absolute inset-[46%] rounded-full bg-night" />
      <div className="absolute inset-0 rounded-full bg-[conic-gradient(from_30deg,transparent,rgba(255,255,255,.18),transparent_30%)]" />
    </motion.div>
  );
}

function StartInput({ index, value }: { index: number; value?: number }) {
  const { update } = useEdit();
  const [v, setV] = useState(fmtTime(value));
  return (
    <label className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-soft/60" onClick={(e) => e.stopPropagation()}>
      start
      <input
        value={v}
        placeholder="0:00"
        onChange={(e) => setV(e.target.value)}
        onBlur={() => {
          const s = parseTime(v);
          setV(fmtTime(s));
          update(`rave.tracks.${index}.start`, s);
        }}
        className="w-14 rounded-md border border-pink/30 bg-black/50 px-1.5 py-1 text-center text-xs text-blush focus:border-pink focus:outline-none"
      />
    </label>
  );
}

export default function Rave() {
  const { content, editing, update } = useEdit();
  const music = useMusic();
  const tracks = content.rave.tracks || [];
  const [genre, setGenre] = useState("Alles");
  const genres = ["Alles", ...Array.from(new Set(tracks.map((t) => (t.genre || "").trim()).filter(Boolean)))];
  const shown = tracks.map((t, i) => ({ t, i })).filter(({ t }) => genre === "Alles" || (t.genre || "").trim() === genre);
  const list = shown.map(({ t }) => t).filter((t) => t.url || spotifyUri(t.spotifyUrl));
  const spotifyHost = useRef<HTMLDivElement>(null);
  const { playing, active, beat, level, bars, play, stop } = useRaveEngine(list, spotifyHost);
  const [flash, setFlash] = useState(true);
  const [spotifyInput, setSpotifyInput] = useState("");
  const [spotifyStart, setSpotifyStart] = useState("");
  const sec = useRef<HTMLElement>(null);
  const raves = content.timeline.items.filter((i) => i.tag === "Rave");
  const on = active;
  const showSpotify = playing?.kind === "spotify";

  useEffect(() => {
    music.setDucked(!!playing);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);

  useEffect(() => {
    if (!sec.current) return;
    const io = new IntersectionObserver(([e]) => !e.isIntersecting && stop(), { threshold: 0.05 });
    io.observe(sec.current);
    return () => io.disconnect();
  }, [stop]);

  const drop = () => {
    if (playing) return stop();
    if (!list.length) return;
    sfx.airhorn();
    const t = list[Math.floor(Math.random() * list.length)];
    setTimeout(() => play(t), 700);
  };

  const addSpotify = async () => {
    const uri = spotifyUri(spotifyInput);
    if (!uri) return alert("Dat lijkt geen Spotify-nummer. In Spotify: ⋯ → Delen → Link naar nummer kopiëren.");
    const url = spotifyInput.trim();
    let title = "Spotify-nummer";
    try {
      const r = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`);
      if (r.ok) title = (await r.json()).title || title;
    } catch {}
    update("rave.tracks", [
      ...tracks,
      { id: uid(), url: "", spotifyUrl: url, title, artist: "", genre: genre === "Alles" ? "" : genre, start: parseTime(spotifyStart) },
    ]);
    setSpotifyInput("");
    setSpotifyStart("");
  };

  return (
    <section ref={sec} id="rave" className="relative px-6 py-28">
      {/* lasers */}
      <div
        className={`pointer-events-none absolute inset-x-0 -bottom-40 -top-40 overflow-hidden transition-opacity duration-500 ${on ? "opacity-100" : "opacity-25"}`}
        style={{ maskImage: FADE, WebkitMaskImage: FADE }}
      >
        {[...Array(6)].map((_, i) => (
          <motion.div
            key={i}
            className="absolute left-1/2 top-[-10%] h-[140%] w-[3px] origin-top"
            style={{
              background: `linear-gradient(to bottom, ${i % 2 ? "#ff2e93" : "#b69cff"}, transparent 80%)`,
              boxShadow: `0 0 18px ${i % 2 ? "#ff2e93" : "#b69cff"}`,
            }}
            animate={{ rotate: on ? [-50 + i * 20, 50 - i * 12, -50 + i * 20] : -40 + i * 16 }}
            transition={{ repeat: on ? Infinity : 0, duration: on ? 3.5 + i * 0.3 : 1, ease: "easeInOut" }}
          />
        ))}
      </div>
      {on && flash && (
        <motion.div
          key={beat}
          style={{ maskImage: FADE, WebkitMaskImage: FADE }}
          className="pointer-events-none absolute inset-x-0 -bottom-40 -top-40 bg-pink"
          initial={{ opacity: 0.2 }}
          animate={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
        />
      )}

      {/* discobal over de volle breedte */}
      <div className="pointer-events-none absolute inset-x-0 -top-24 bottom-[-6rem]" style={{ maskImage: FADE, WebkitMaskImage: FADE }}>
        <DiscoBall level={level} className="sticky top-0 h-[100svh] w-full" />
      </div>

      <div className="relative">
        <SectionTitle eyebrow="Volume omhoog">
          <T path="rave.title" />
        </SectionTitle>
        <p className="mx-auto -mt-4 max-w-xl text-center text-soft/85">
          <T path="rave.text" />
        </p>

        <div className="mx-auto mt-6 grid max-w-6xl items-center gap-6 md:grid-cols-[1.1fr_1fr]">
          <div className="relative h-[340px] md:h-[520px]">
            {list.length > 0 && (
              <motion.button
                whileTap={{ scale: 0.9 }}
                animate={on ? { scale: [1, 1.06, 1] } : { scale: 1 }}
                transition={on ? { duration: 0.45, repeat: Infinity } : {}}
                onClick={drop}
                className={`absolute bottom-2 left-1/2 grid h-24 w-24 -translate-x-1/2 place-items-center rounded-full font-display text-base font-black uppercase ${
                  playing ? "bg-acid text-night shadow-[0_0_60px_#d9ff3d]" : "bg-gradient-to-br from-pink to-hot text-white shadow-[0_0_50px_rgba(255,46,147,.6)]"
                }`}
              >
                {playing ? "Stop" : "Drop"}
              </motion.button>
            )}
          </div>

          {/* playlist */}
          <div className="rounded-[28px] border border-white/10 bg-black/55 p-5 backdrop-blur-xl md:p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-display text-sm font-bold uppercase tracking-widest text-white">
                <T path="rave.tracksTitle" />
              </h3>
              <button onClick={() => sfx.airhorn()} className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold hover:bg-pink" title="Airhorn!">
                📯 toeter
              </button>
            </div>

            <div className="mb-5 flex h-14 items-end gap-[3px]">
              {Array.from({ length: BARS }, (_, i) => (
                <div
                  key={i}
                  ref={(el) => {
                    bars.current[i] = el;
                  }}
                  className="flex-1 rounded-full bg-gradient-to-t from-pink via-soft to-lilac transition-[height] duration-75"
                  style={{ height: "8%" }}
                />
              ))}
            </div>

            {/* Spotify-speler (verschijnt als er een Spotify-nummer speelt) */}
            <div className={`overflow-hidden rounded-xl transition-all duration-500 ${showSpotify ? "mb-3 max-h-[160px] opacity-100" : "max-h-0 opacity-0"}`}>
              <div ref={spotifyHost} />
            </div>

            {genres.length > 1 && (
              <div className="no-scrollbar -mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1">
                {genres.map((g) => (
                  <button
                    key={g}
                    onClick={() => {
                      sfx.click();
                      setGenre(g);
                    }}
                    className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${genre === g ? "bg-pink text-white" : "bg-white/5 text-soft hover:bg-white/10"}`}
                  >
                    {g}
                  </button>
                ))}
                {list.length > 1 && (
                  <button
                    onClick={() => play(list[Math.floor(Math.random() * list.length)])}
                    className="ml-auto shrink-0 rounded-full bg-white/5 px-3 py-1.5 text-[11px] text-soft hover:bg-white/10"
                  >
                    🔀 shuffle
                  </button>
                )}
              </div>
            )}

            {tracks.length === 0 && (
              <p className="rounded-2xl bg-white/5 p-4 text-center text-sm text-soft/70">
                {editing ? "Voeg hieronder Spotify-links of mp3's toe." : "Hier komen jouw favorieten 💗"}
              </p>
            )}

            <div className="no-scrollbar max-h-[420px] space-y-2 overflow-y-auto">
              {shown.map(({ t, i }) => {
                const isSpotify = !t.url && !!t.spotifyUrl;
                const isOn = playing?.id === t.id;
                return (
                  <div key={t.id} className={`relative rounded-2xl p-2 pr-3 transition ${isOn ? "bg-pink/20 ring-1 ring-pink/50" : "hover:bg-white/5"}`}>
                    <div className="flex items-center gap-3">
                      <Vinyl spinning={isOn && active} />
                      <div className="min-w-0 flex-1">
                        <T path={`rave.tracks.${i}.title`} as="div" className="block truncate font-semibold text-white" placeholder="Titel" />
                        <div className="flex items-center gap-2 text-xs text-soft/70">
                          <T path={`rave.tracks.${i}.artist`} className="truncate" placeholder="Artiest" />
                          {(t.genre || editing) && (
                            <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[10px] uppercase tracking-wider text-soft">
                              <T path={`rave.tracks.${i}.genre`} placeholder="genre" />
                            </span>
                          )}
                          {isSpotify ? <span className="shrink-0 text-[10px] text-[#1ed760]">● Spotify</span> : <span className="shrink-0 text-[10px] text-soft/50">mp3</span>}
                          {!editing && t.start ? <span className="shrink-0 text-[10px] text-soft/50">vanaf {fmtTime(t.start)}</span> : null}
                        </div>
                      </div>
                      {!editing && (
                        <button
                          onClick={() => (isOn ? stop() : play(t))}
                          className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-night hover:bg-pink hover:text-white"
                        >
                          {isOn ? "❚❚" : "▶"}
                        </button>
                      )}
                    </div>
                    {editing && (
                      <div className="mt-2 flex items-center justify-between gap-2 pl-[68px]">
                        <StartInput index={i} value={t.start} />
                        <button onClick={() => (isOn ? stop() : play(t))} className="rounded-full bg-white/10 px-3 py-1 text-[11px] text-soft hover:bg-pink hover:text-white">
                          {isOn ? "stop" : "▶ test"}
                        </button>
                        <ListControls path="rave.tracks" index={i} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {editing && (
              <div className="mt-4 space-y-2 border-t border-white/10 pt-4">
                <div className="flex gap-2">
                  <input
                    value={spotifyInput}
                    onChange={(e) => setSpotifyInput(e.target.value)}
                    placeholder="Plak een Spotify-link van een nummer…"
                    className="min-w-0 flex-1 rounded-full border border-pink/30 bg-black/40 px-4 py-2 text-xs text-blush focus:border-pink focus:outline-none"
                  />
                  <input
                    value={spotifyStart}
                    onChange={(e) => setSpotifyStart(e.target.value)}
                    placeholder="start 1:05"
                    className="w-20 rounded-full border border-pink/30 bg-black/40 px-3 py-2 text-center text-xs text-blush focus:border-pink focus:outline-none"
                  />
                  <button onClick={addSpotify} className="rounded-full bg-[#1ed760] px-4 py-2 text-xs font-bold text-night">
                    ＋ Spotify
                  </button>
                </div>
                <div className="flex items-center gap-3">
                  <UploadButton
                    accept="audio/*"
                    onUploaded={(u) =>
                      update("rave.tracks", [
                        ...tracks,
                        ...u.map(({ url, file }) => ({ id: uid(), url, title: file.name.replace(/\.[^.]+$/, ""), artist: "", genre: genre === "Alles" ? "" : genre })),
                      ])
                    }
                  >
                    🎧 Mp3&apos;s toevoegen
                  </UploadButton>
                </div>
                <p className="text-[11px] leading-relaxed text-soft/50">
                  Spotify: in de app ⋯ → Delen → Link naar nummer kopiëren. Met &quot;start&quot; kies je vanaf welk moment het nummer begint (bijv. 1:05 voor de drop).
                  Spotify speelt het hele nummer alleen als ze in die browser is ingelogd bij Spotify; anders krijgt ze een fragment van 30 seconden.
                  Geef nummers een genre voor de filterknoppen. Bij mp3&apos;s reageert de lichtshow echt op de bas.
                </p>
              </div>
            )}

            {!editing && (
              <label className="mt-4 flex items-center justify-end gap-2 text-[11px] text-soft/60">
                <input type="checkbox" checked={flash} onChange={(e) => setFlash(e.target.checked)} className="accent-pink" />
                Lichtflitsen
              </label>
            )}
          </div>
        </div>

        <p className="mx-auto mt-12 max-w-lg text-center font-hand text-3xl text-pink">
          “<T path="rave.quote" />”
        </p>

        {/* tickets */}
        {raves.length > 0 && (
          <div className="mx-auto mt-14 flex max-w-5xl flex-wrap justify-center gap-5" style={{ perspective: 1000 }}>
            {raves.map((r, i) => (
              <motion.div
                key={r.id}
                initial={{ opacity: 0, y: 60, rotateY: -70 }}
                whileInView={{ opacity: 1, y: 0, rotateY: 0, rotate: i % 2 ? 3 : -3 }}
                whileHover={{ rotate: 0, y: -6, scale: 1.03 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.15, type: "spring", stiffness: 70 }}
                className="relative flex w-[300px] overflow-hidden rounded-2xl bg-gradient-to-br from-[#1d0f22] to-[#2a1233] text-left shadow-2xl ring-1 ring-pink/30"
              >
                <div className="flex-1 p-5">
                  <div className="font-display text-[9px] font-bold uppercase tracking-[0.3em] text-acid">Admit two · {r.emoji}</div>
                  <div className="mt-2 font-display text-lg font-black uppercase leading-tight text-white">{r.title}</div>
                  <div className="mt-2 text-xs text-soft/70">{r.location}</div>
                  <div className="mt-3 text-[11px] font-semibold text-pink">{r.dateLabel || formatDate(r.date)}</div>
                </div>
                <div className="relative flex w-16 items-center justify-center border-l-2 border-dashed border-pink/40 bg-pink/10">
                  <span className="rotate-90 whitespace-nowrap font-display text-[10px] font-bold tracking-[0.3em] text-soft">Nº 00{i + 1}</span>
                  <span className="absolute -left-3 -top-3 h-6 w-6 rounded-full bg-night" />
                  <span className="absolute -bottom-3 -left-3 h-6 w-6 rounded-full bg-night" />
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
