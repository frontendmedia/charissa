"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import { T, ListControls, UploadButton } from "./Editable";
import { useEdit } from "./EditContext";
import { useMusic } from "./Music";
import { SectionTitle } from "./Effects";
import { audio, sfx, fx } from "@/lib/sfx";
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

const GENRE_BPM: [RegExp, number][] = [
  [/hardcore|uptempo|gabber|frenchcore/i, 170],
  [/hardstyle/i, 150],
  [/techno|rave|trance/i, 132],
  [/house|dance|edm/i, 124],
  [/k-?pop|bts|pop/i, 118],
  [/bruno|r&b|rnb|funk|soul/i, 108],
];
const guessBpm = (t: Track) => t.bpm || GENRE_BPM.find(([r]) => r.test(t.genre || ""))?.[1] || 124;

/** Speelt mp3's en Spotify-nummers; de lichtshow loopt op de maat van het nummer */
function useRaveEngine(list: Track[], allTracks: Track[], spotifyHost: React.RefObject<HTMLDivElement | null>, near: boolean) {
  const [playing, setPlaying] = useState<Playing>(null);
  const [beat, setBeat] = useState(0);
  const [spotifyPaused, setSpotifyPaused] = useState(true);
  const level = useRef(0);
  const analyser = useRef<AnalyserNode | null>(null);
  const el = useRef<HTMLAudioElement | null>(null);
  const elSource = useRef<MediaElementAudioSourceNode | null>(null);
  const bars = useRef<(HTMLDivElement | null)[]>([]);
  const ctrl = useRef<SpotifyController | null>(null);
  const ctrlReady = useRef<Promise<SpotifyController> | null>(null);
  const sp = useRef({ pos: 0, at: 0, paused: true, duration: 0, start: 0, seekChecked: true, endedFor: "", startedAt: 0, everPlayed: false, previewFixed: false });
  /** Melding als Spotify niet (helemaal) wil spelen */
  const [notice, setNotice] = useState<"" | "preview" | "blocked">("");
  const listRef = useRef(list);
  listRef.current = list;
  const allRef = useRef(allTracks);
  allRef.current = allTracks;
  const playingRef = useRef<Playing>(null);
  playingRef.current = playing;
  const nextRef = useRef<() => void>(() => {});

  const firstSpotify = allTracks.find((t) => spotifyUri(t.spotifyUrl));

  /** Spotify-speler alvast (onzichtbaar) klaarzetten, zodat afspelen meteen goed start */
  const ensureController = useCallback((): Promise<SpotifyController> | null => {
    if (ctrlReady.current) return ctrlReady.current;
    const uri = spotifyUri(allRef.current.find((t) => spotifyUri(t.spotifyUrl))?.spotifyUrl);
    const host = spotifyHost.current;
    if (!uri || !host) return null;
    ctrlReady.current = loadSpotifyApi().then(
      (api) =>
        new Promise<SpotifyController>((resolve) => {
          const target = document.createElement("div");
          host.innerHTML = "";
          host.appendChild(target);
          api.createController(target, { uri, width: 300, height: 80 }, (c) => {
            ctrl.current = c;
            let done = false;
            c.addListener("ready", () => {
              if (!done) {
                done = true;
                resolve(c);
              }
            });
            setTimeout(() => !done && ((done = true), resolve(c)), 4000);
            c.addListener("playback_update", (e) => {
              const { isPaused, position, duration } = e.data;
              const st = sp.current;
              st.pos = position;
              st.at = performance.now();
              st.paused = isPaused;
              st.duration = duration;
              setSpotifyPaused(isPaused);
              if (!isPaused && position > 0) {
                st.everPlayed = true;
                setNotice((n) => (n === "blocked" ? "" : n));
              }
              // Niet ingelogd bij Spotify = alleen een fragment van 30 sec.
              // Ligt het startpunt verder dan dat fragment, dan begint hij gewoon vooraan het fragment (in plaats van meteen door te springen).
              if (duration > 0 && duration <= 31000 && !st.previewFixed) {
                st.previewFixed = true;
                setNotice("preview");
                if (st.start * 1000 >= duration - 2000) {
                  st.seekChecked = true;
                  safe(() => c.seek(0));
                  return;
                }
              }
              // alleen als Spotify het startpunt negeerde: één keer bijsturen
              if (!isPaused && !st.seekChecked) {
                st.seekChecked = true;
                if (st.start && st.start * 1000 < duration - 2000 && Math.abs(position - st.start * 1000) > 4000) safe(() => c.seek(st.start));
              }
              const cur = playingRef.current;
              const ranLongEnough = performance.now() - st.startedAt > 5000 && st.everPlayed;
              if (cur?.kind === "spotify" && duration > 0 && position >= duration - 700 && st.endedFor !== cur.id && ranLongEnough) {
                st.endedFor = cur.id;
                setTimeout(() => nextRef.current(), 300);
              }
            });
          });
        })
    );
    return ctrlReady.current;
  }, [spotifyHost]);

  useEffect(() => {
    if (near && firstSpotify) ensureController();
  }, [near, firstSpotify, ensureController]);

  const safe = (fn: () => void) => {
    try {
      fn();
    } catch {}
  };
  const stop = useCallback(() => {
    el.current?.pause();
    if (playingRef.current?.kind === "spotify") safe(() => ctrl.current?.pause());
    setPlaying(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const playMp3 = useCallback((t: Track) => {
    const c = audio();
    if (!c) return;
    if (playingRef.current?.kind === "spotify") safe(() => ctrl.current?.pause());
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
      el.current.setAttribute("playsinline", "");
      el.current.addEventListener("ended", () => nextRef.current());
    }
    const a = el.current;
    if (!elSource.current) {
      elSource.current = c.createMediaElementSource(a);
      elSource.current.connect(analyser.current);
    }
    a.pause();
    // startpunt direct in de URL: de browser begint dan meteen op die plek (geen hapering)
    const start = t.start || 0;
    a.src = start ? `${t.url}#t=${start}` : t.url;
    a.play().catch(() => {});
    setPlaying({ id: t.id, kind: "mp3" });
  }, []);

  const playSpotify = useCallback(
    async (t: Track) => {
      const uri = spotifyUri(t.spotifyUrl);
      if (!uri) return;
      el.current?.pause();
      setPlaying({ id: t.id, kind: "spotify" });
      const start = t.start || 0;
      sp.current = {
        ...sp.current,
        pos: start * 1000,
        at: performance.now(),
        start,
        seekChecked: false,
        endedFor: "",
        startedAt: performance.now(),
        everPlayed: false,
        previewFixed: false,
      };
      setNotice("");
      const c = await ensureController();
      if (!c || playingRef.current?.id !== t.id) return;
      safe(() => {
        c.loadUri(uri, false, start);
        c.play();
      });
      // Start hij na een paar seconden nog steeds niet? Dan blokkeert de browser automatisch afspelen.
      setTimeout(() => {
        if (playingRef.current?.id === t.id && !sp.current.everPlayed) setNotice("blocked");
      }, 4500);
    },
    [ensureController]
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

  /** Huidige positie in het nummer (ms) */
  const songPos = useCallback(() => {
    const cur = playingRef.current;
    if (!cur) return 0;
    if (cur.kind === "mp3") return (el.current?.currentTime || 0) * 1000;
    const st = sp.current;
    return st.pos + (st.paused ? 0 : performance.now() - st.at);
  }, []);

  // lichtshow-loop: tellen op de maat, equalizer en niveau
  useEffect(() => {
    const isSpotify = playing?.kind === "spotify";
    if (!playing || (isSpotify && spotifyPaused)) {
      level.current = 0;
      bars.current.forEach((b) => b && (b.style.height = "8%"));
      return;
    }
    const track = allRef.current.find((t) => t.id === playing.id);
    if (!track) return;
    const useClock = isSpotify || !!track.bpm;
    const beatLen = 60000 / guessBpm(track);
    const offset = track.offset || 0;
    const an = analyser.current;
    const data = an ? new Uint8Array(an.frequencyBinCount) : null;
    let raf = 0;
    let lastIdx = -1;
    let avg = 0;
    let lastBeat = 0;
    const loop = (now: number) => {
      if (useClock) {
        const x = (songPos() - offset) / beatLen;
        const idx = Math.floor(x);
        const ph = x - idx;
        const env = Math.pow(1 - ph, 2.5);
        if (idx !== lastIdx) {
          lastIdx = idx;
          setBeat((b) => b + 1);
        }
        let bass = 0;
        if (!isSpotify && an && data) {
          an.getByteFrequencyData(data);
          for (let i = 1; i < 7; i++) bass += data[i];
          bass /= 6 * 255;
        }
        level.current = isSpotify ? env * 0.85 + 0.1 : Math.max(env * 0.8, bass);
        bars.current.forEach((b, i) => {
          if (!b) return;
          let v: number;
          if (!isSpotify && data) {
            const di = Math.floor(Math.pow(i / BARS, 1.6) * (data.length * 0.75));
            v = data[di] / 255;
          } else {
            const fall = 1 - (i / BARS) * 0.55;
            const wob = 0.55 + 0.45 * Math.abs(Math.sin(i * 1.7 + idx * 0.9));
            const sub = (i % 3 === 0 ? Math.pow(1 - ((x * 2) % 1), 2) : Math.pow(1 - ((x * 4 + i * 0.13) % 1), 3)) * 0.35;
            v = Math.min(1, env * fall * wob + sub);
          }
          b.style.height = `${8 + v * 90}%`;
        });
      } else if (an && data) {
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
          const di = Math.floor(Math.pow(i / BARS, 1.6) * (data.length * 0.75));
          b.style.height = `${8 + (data[di] / 255) * 92}%`;
        });
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing, spotifyPaused, songPos]);

  useEffect(() => () => stop(), [stop]);

  const active = !!playing && (playing.kind === "mp3" || !spotifyPaused);
  return { playing, active, beat, level, bars, play, stop, songPos, notice };
}

/** Tik mee op de maat (in bewerkmodus) om het tempo en de tel vast te leggen */
function TapTempo({ index, track, songPos }: { index: number; track: Track; songPos: () => number }) {
  const { update } = useEdit();
  const taps = useRef<{ t: number; pos: number }[]>([]);
  const [n, setN] = useState(0);
  const tap = () => {
    const now = performance.now();
    const pos = songPos();
    if (taps.current.length && now - taps.current[taps.current.length - 1].t > 2000) taps.current = [];
    taps.current.push({ t: now, pos });
    taps.current = taps.current.slice(-12);
    setN(taps.current.length);
    fx.woodblock();
    if (taps.current.length >= 4) {
      const iv = taps.current.slice(1).map((x, i) => x.t - taps.current[i].t).sort((a, b) => a - b);
      const med = iv[Math.floor(iv.length / 2)];
      const bpm = Math.round((60000 / med) * 2) / 2;
      const beatLen = 60000 / bpm;
      const last = taps.current[taps.current.length - 1].pos;
      update(`rave.tracks.${index}.bpm`, bpm);
      update(`rave.tracks.${index}.offset`, Math.round(((last % beatLen) + beatLen) % beatLen));
    }
  };
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        tap();
      }}
      className="rounded-full bg-lilac/20 px-3 py-1 text-[11px] font-semibold text-lilac hover:bg-lilac hover:text-night"
      title="Tik mee op de beat terwijl het nummer speelt"
    >
      🥁 {n > 0 && n < 4 ? `nog ${4 - n}× tikken` : track.bpm ? `${track.bpm} bpm · opnieuw tikken` : "tik mee op de beat"}
    </button>
  );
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
  const [near, setNear] = useState(false);
  const { playing, active, beat, level, bars, play, stop, songPos, notice } = useRaveEngine(list, tracks, spotifyHost, near);
  const showPlayer = notice === "blocked" && playing?.kind === "spotify";
  const [flash, setFlash] = useState(true);
  const [spotifyInput, setSpotifyInput] = useState("");
  const [spotifyStart, setSpotifyStart] = useState("");
  const sec = useRef<HTMLElement>(null);
  const raves = content.timeline.items.filter((i) => i.tag === "Rave");
  const on = active;
  
  useEffect(() => {
    music.setDucked(!!playing);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);

  useEffect(() => {
    if (!sec.current) return;
    const io = new IntersectionObserver(([e]) => !e.isIntersecting && stop(), { threshold: 0.05 });
    const io2 = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "1200px 0px" });
    io.observe(sec.current);
    io2.observe(sec.current);
    return () => {
      io.disconnect();
      io2.disconnect();
    };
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
            animate={{ rotate: on ? -45 + (((beat + i * 2) % 6) / 5) * 90 : -40 + i * 16 }}
            transition={on ? { type: "spring", stiffness: 260, damping: 18 } : { duration: 1 }}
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
        <DiscoBall level={level} className="h-[100svh] w-full md:sticky md:top-0" />
      </div>

      <div className="relative">
        <SectionTitle eyebrow="Volume omhoog">
          <T path="rave.title" />
        </SectionTitle>
        <p className="mx-auto -mt-4 max-w-xl text-center text-soft/85">
          <T path="rave.text" />
        </p>

        <div className="mx-auto mt-6 grid max-w-6xl grid-cols-1 items-center gap-6 md:grid-cols-[1.1fr_1fr]">
          <div className="relative h-[340px] md:h-[520px]">
            {list.length > 0 && (
              <motion.button
                whileTap={{ scale: 0.9 }}
                key={on ? `b${beat}` : "idle"}
                initial={on ? { scale: 1.12 } : false}
                animate={{ scale: 1 }}
                transition={{ duration: 0.25 }}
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
          <div className="min-w-0 rounded-[28px] border border-white/10 bg-black/55 p-4 backdrop-blur-xl sm:p-5 md:p-6">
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

            {/* Spotify-speler: onzichtbaar, je hoort alleen het nummer */}
            {playing?.kind === "spotify" && notice === "preview" && (
              <p className="mb-3 rounded-xl bg-[#1ed760]/10 px-3 py-2 text-[11px] leading-relaxed text-[#9ff0bd]">
                Je hoort nu een stukje van 30 seconden. Spotify speelt het hele nummer alleen als je in deze browser bent ingelogd op open.spotify.com.
              </p>
            )}
            {showPlayer && (
              <p className="mb-2 rounded-xl bg-pink/15 px-3 py-2 text-[11px] leading-relaxed text-soft">
                Spotify start niet vanzelf in deze browser. Tik hieronder even op ▶.
              </p>
            )}
            {/* Spotify-speler: onzichtbaar, behalve als de browser automatisch afspelen blokkeert */}
            <div
              ref={spotifyHost}
              aria-hidden={!showPlayer}
              className={
                showPlayer
                  ? "mb-3 h-[80px] w-full overflow-hidden rounded-xl"
                  : "pointer-events-none fixed bottom-0 right-0 -z-10 h-[80px] w-[300px] overflow-hidden opacity-[0.01]"
              }
            />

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
                        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-soft/70">
                          <T path={`rave.tracks.${i}.artist`} className="block max-w-full truncate" placeholder="Artiest" />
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
                    {editing && isOn && (
                      <div className="mt-2 pl-[68px]">
                        <TapTempo index={i} track={t} songPos={songPos} />
                      </div>
                    )}
                    {editing && !isOn && t.bpm ? <div className="mt-1 pl-[68px] text-[10px] text-soft/50">tempo: {t.bpm} bpm ✓</div> : null}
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
                  Geef nummers een genre voor de filterknoppen.
                  Lichtshow op de maat: druk bij een nummer op ▶ test en tik daarna minstens 4× mee op de beat met 🥁. Dan lopen de lichten en golven precies in de maat.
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
