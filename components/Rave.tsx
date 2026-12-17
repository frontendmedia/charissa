"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import { T, ListControls, UploadButton } from "./Editable";
import { useEdit } from "./EditContext";
import { useMusic } from "./Music";
import { SectionTitle } from "./Effects";
import { audio, kick, hat, bass, sfx } from "@/lib/sfx";
import { formatDate, uid, spotifyEmbed } from "@/lib/utils";

const DiscoBall = dynamic(() => import("./DiscoBall"), { ssr: false });

const SYNTHS = [
  { id: "techno", label: "Techno", sub: "ingebouwde beat", bpm: 132, hard: false },
  { id: "hardcore", label: "Hardcore", sub: "ingebouwde beat", bpm: 172, hard: true },
] as const;

type Playing = { kind: "track"; i: number } | { kind: "synth"; i: number } | { kind: "spotify"; id: string } | null;
const BARS = 28;
const FADE = "linear-gradient(to bottom, transparent 0%, black 22%, black 78%, transparent 100%)";

/** Speelt nummers of de ingebouwde beat af, en analyseert de bas voor de lichtshow */
function useRaveEngine(tracks: { url: string }[]) {
  const [playing, setPlaying] = useState<Playing>(null);
  const [beat, setBeat] = useState(0);
  const level = useRef(0);
  const analyser = useRef<AnalyserNode | null>(null);
  const el = useRef<HTMLAudioElement | null>(null);
  const elSource = useRef<MediaElementAudioSourceNode | null>(null);
  const bars = useRef<(HTMLDivElement | null)[]>([]);
  const synthStop = useRef<() => void>(() => {});

  const ensure = () => {
    const c = audio();
    if (!c) return null;
    if (!analyser.current) {
      analyser.current = c.createAnalyser();
      analyser.current.fftSize = 256;
      analyser.current.smoothingTimeConstant = 0.6;
      analyser.current.connect(c.destination);
    }
    return c;
  };

  const stop = useCallback(() => {
    synthStop.current();
    synthStop.current = () => {};
    el.current?.pause();
    setPlaying(null);
  }, []);

  const playSynth = useCallback((i: number) => {
    const c = ensure();
    if (!c) return;
    stop();
    const { bpm, hard } = SYNTHS[i];
    const outG = c.createGain();
    outG.gain.value = 0.7;
    outG.connect(analyser.current!);
    const step = 60 / bpm / 4;
    let next = c.currentTime + 0.05;
    let n = 0;
    const notes = [55, 55, 65.4, 49];
    const id = setInterval(() => {
      while (next < c.currentTime + 0.12) {
        const pos = n % 16;
        if (pos % 4 === 0) kick(c, next, hard, outG);
        if (pos % 4 === 2) hat(c, next, outG, true);
        else if (!hard) hat(c, next, outG);
        if (!hard && pos % 2 === 1) bass(c, next, notes[Math.floor(n / 16) % 4] * 2, step * 0.9, outG);
        if (hard && pos % 4 === 2) bass(c, next, notes[Math.floor(n / 16) % 4] * 2, step * 1.6, outG);
        next += step;
        n++;
      }
    }, 25);
    synthStop.current = () => {
      clearInterval(id);
      outG.gain.setTargetAtTime(0, c.currentTime, 0.05);
      setTimeout(() => outG.disconnect(), 400);
    };
    setPlaying({ kind: "synth", i });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stop]);

  const playTrack = useCallback(
    (i: number) => {
      const c = ensure();
      if (!c || !tracks[i]) return;
      synthStop.current();
      if (!el.current) {
        el.current = new Audio();
        el.current.crossOrigin = "anonymous";
        el.current.preload = "auto";
      }
      const a = el.current;
      if (!elSource.current) {
        elSource.current = c.createMediaElementSource(a);
        elSource.current.connect(analyser.current!);
      }
      a.src = tracks[i].url;
      a.currentTime = 0;
      a.play().catch(() => {});
      setPlaying({ kind: "track", i });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tracks]
  );

  const playSpotify = useCallback(
    (id: string) => {
      synthStop.current();
      el.current?.pause();
      setPlaying({ kind: "spotify", id });
    },
    []
  );

  // volgende nummer als dit klaar is
  useEffect(() => {
    const a = el.current;
    if (!a || playing?.kind !== "track") return;
    const onEnd = () => (playing.i + 1 < tracks.length ? playTrack(playing.i + 1) : stop());
    a.addEventListener("ended", onEnd);
    return () => a.removeEventListener("ended", onEnd);
  }, [playing, tracks.length, playTrack, stop]);

  // analyse-loop: equalizer, niveau en beat-detectie
  useEffect(() => {
    if (!playing) {
      level.current = 0;
      bars.current.forEach((b) => b && (b.style.height = "8%"));
      return;
    }
    if (playing.kind === "spotify") {
      // Spotify kunnen we niet analyseren: dan een gesimuleerde lichtshow op 126 BPM
      let raf = 0;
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
          const v = Math.abs(Math.sin(now / (180 + i * 23) + i)) * (1 - i / BARS * 0.6) * (0.4 + level.current);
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
    let raf = 0;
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
  }, [playing]);

  useEffect(() => () => stop(), [stop]);

  return { playing, beat, level, bars, playSynth, playTrack, playSpotify, stop };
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

export default function Rave() {
  const { content, editing, update } = useEdit();
  const music = useMusic();
  const tracks = content.rave.tracks || [];
  const [genre, setGenre] = useState("Alles");
  const genres = ["Alles", ...Array.from(new Set(tracks.map((t) => (t.genre || "").trim()).filter(Boolean)))];
  const shown = tracks.map((t, i) => ({ t, i })).filter(({ t }) => genre === "Alles" || (t.genre || "").trim() === genre);
  const playable = shown.map(({ t }) => t).filter((t) => t.url);
  const { playing, beat, level, bars, playSynth, playTrack, playSpotify, stop } = useRaveEngine(playable);
  const [spotifyInput, setSpotifyInput] = useState("");
  const current = playing?.kind === "spotify" ? tracks.find((t) => t.id === playing.id) : null;
  const [flash, setFlash] = useState(true);
  const sec = useRef<HTMLElement>(null);
  const raves = content.timeline.items.filter((i) => i.tag === "Rave");
  const on = !!playing;

  useEffect(() => {
    music.setDucked(on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on]);

  useEffect(() => {
    if (!sec.current) return;
    const io = new IntersectionObserver(([e]) => !e.isIntersecting && stop(), { threshold: 0.05 });
    io.observe(sec.current);
    return () => io.disconnect();
  }, [stop]);

  const drop = () => {
    if (on) return stop();
    sfx.airhorn();
    setTimeout(() => (playable.length ? playTrack(Math.floor(Math.random() * playable.length)) : playSynth(1)), 700);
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

      {/* discobal over de volle breedte, met stralen tot aan de randen */}
      <div
        className="pointer-events-none absolute inset-x-0 -top-24 bottom-[-6rem]"
        style={{ maskImage: FADE, WebkitMaskImage: FADE }}
      >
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
          {/* discobal */}
          <div className="relative h-[340px] md:h-[520px]">
            <motion.button
              whileTap={{ scale: 0.9 }}
              animate={on ? { scale: [1, 1.06, 1] } : { scale: 1 }}
              transition={on ? { duration: 0.45, repeat: Infinity } : {}}
              onClick={drop}
              className={`absolute bottom-2 left-1/2 grid h-24 w-24 -translate-x-1/2 place-items-center rounded-full font-display text-base font-black uppercase ${
                on ? "bg-acid text-night shadow-[0_0_60px_#d9ff3d]" : "bg-gradient-to-br from-pink to-hot text-white shadow-[0_0_50px_rgba(255,46,147,.6)]"
              }`}
            >
              {on ? "Stop" : "Drop"}
            </motion.button>
          </div>

          {/* playlist */}
          <div className="rounded-[28px] border border-white/10 bg-black/55 p-5 backdrop-blur-xl md:p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-display text-sm font-bold uppercase tracking-widest text-white">
                <T path="rave.tracksTitle" />
              </h3>
              <button
                onClick={() => sfx.airhorn()}
                className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold hover:bg-pink"
                title="Airhorn!"
              >
                📯 toeter
              </button>
            </div>

            {/* equalizer */}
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

            {/* genres */}
            {genres.length > 1 && (
              <div className="no-scrollbar -mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1">
                {genres.map((g) => (
                  <button
                    key={g}
                    onClick={() => {
                      sfx.click();
                      setGenre(g);
                    }}
                    className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
                      genre === g ? "bg-pink text-white" : "bg-white/5 text-soft hover:bg-white/10"
                    }`}
                  >
                    {g}
                  </button>
                ))}
                {playable.length > 1 && (
                  <button
                    onClick={() => playTrack(Math.floor(Math.random() * playable.length))}
                    className="ml-auto shrink-0 rounded-full bg-white/5 px-3 py-1.5 text-[11px] text-soft hover:bg-white/10"
                  >
                    🔀 shuffle
                  </button>
                )}
              </div>
            )}

            {current?.spotifyUrl && spotifyEmbed(current.spotifyUrl) && (
              <iframe
                key={current.id}
                src={spotifyEmbed(current.spotifyUrl)!}
                className="mb-3 h-[80px] w-full rounded-xl"
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              />
            )}

            <div className="no-scrollbar max-h-[380px] space-y-2 overflow-y-auto">
              {shown.map(({ t, i }) => {
                const pi = playable.indexOf(t);
                const isSpotify = !t.url && !!t.spotifyUrl;
                const isOn = isSpotify ? playing?.kind === "spotify" && playing.id === t.id : playing?.kind === "track" && playing.i === pi;
                return (
                  <div
                    key={t.id}
                    className={`relative flex items-center gap-3 rounded-2xl p-2 pr-3 transition ${isOn ? "bg-pink/20 ring-1 ring-pink/50" : "hover:bg-white/5"}`}
                  >
                    <Vinyl spinning={isOn} />
                    <div className="min-w-0 flex-1">
                      <T path={`rave.tracks.${i}.title`} as="div" className="block truncate font-semibold text-white" placeholder="Titel" />
                      <div className="flex items-center gap-2 text-xs text-soft/70">
                        <T path={`rave.tracks.${i}.artist`} className="truncate" placeholder="Artiest" />
                        {(t.genre || editing) && (
                          <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[10px] uppercase tracking-wider text-soft">
                            <T path={`rave.tracks.${i}.genre`} placeholder="genre" />
                          </span>
                        )}
                        {isSpotify && <span className="shrink-0 text-[10px] text-[#1ed760]">● Spotify</span>}
                      </div>
                    </div>
                    {editing ? (
                      <ListControls path="rave.tracks" index={i} />
                    ) : (
                      <button
                        onClick={() => (isOn ? stop() : isSpotify ? playSpotify(t.id) : playTrack(pi))}
                        className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-night hover:bg-pink hover:text-white"
                      >
                        {isOn ? "❚❚" : "▶"}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-2 space-y-2">
              {(tracks.length === 0 || editing) && (
                <p className="px-2 pt-1 text-[11px] uppercase tracking-widest text-soft/50">
                  {tracks.length === 0 ? "Ingebouwde beats" : "Ingebouwde beats (altijd beschikbaar)"}
                </p>
              )}
              {(tracks.length === 0 || editing) &&
                SYNTHS.map((s, i) => {
                  const isOn = playing?.kind === "synth" && playing.i === i;
                  return (
                    <div key={s.id} className={`flex items-center gap-3 rounded-2xl p-2 pr-3 ${isOn ? "bg-pink/20 ring-1 ring-pink/50" : "hover:bg-white/5"}`}>
                      <Vinyl spinning={isOn} />
                      <div className="flex-1">
                        <div className="font-semibold text-white">{s.label}</div>
                        <div className="text-xs text-soft/70">{s.sub}</div>
                      </div>
                      <button
                        onClick={() => (isOn ? stop() : playSynth(i))}
                        className="grid h-10 w-10 place-items-center rounded-full bg-white text-night hover:bg-pink hover:text-white"
                      >
                        {isOn ? "❚❚" : "▶"}
                      </button>
                    </div>
                  );
                })}
            </div>

            {tracks.length > 0 && !editing && (
              <div className="mt-4 flex flex-wrap gap-2 border-t border-white/10 pt-4">
                {SYNTHS.map((s, i) => (
                  <button
                    key={s.id}
                    onClick={() => (playing?.kind === "synth" && playing.i === i ? stop() : playSynth(i))}
                    className="rounded-full bg-white/5 px-3 py-1.5 text-[11px] text-soft hover:bg-white/10"
                  >
                    🥁 {s.label}-beat
                  </button>
                ))}
              </div>
            )}

            {editing && (
              <div className="mt-4 flex gap-2">
                <input
                  value={spotifyInput}
                  onChange={(e) => setSpotifyInput(e.target.value)}
                  placeholder="Plak een Spotify-link van een nummer…"
                  className="min-w-0 flex-1 rounded-full border border-pink/30 bg-black/40 px-4 py-2 text-xs text-blush focus:border-pink focus:outline-none"
                />
                <button
                  onClick={() => {
                    if (!spotifyEmbed(spotifyInput)) return alert("Dat lijkt geen Spotify-link. Kopieer de link via Delen → Link kopiëren.");
                    update("rave.tracks", [
                      ...tracks,
                      { id: uid(), url: "", spotifyUrl: spotifyInput.trim(), title: "Spotify-nummer", artist: "", genre: genre === "Alles" ? "" : genre },
                    ]);
                    setSpotifyInput("");
                  }}
                  className="rounded-full bg-[#1ed760] px-4 py-2 text-xs font-bold text-night"
                >
                  ＋ Spotify
                </button>
              </div>
            )}
            {editing && (
              <p className="mt-2 text-[11px] text-soft/50">
                Tip: geef elk nummer een genre (bijv. Techno, Hardcore, K-pop, Bruno Mars). Dan verschijnen er vanzelf filterknoppen. Mp3&apos;s laten de lichtshow echt op de bas reageren.
              </p>
            )}

            <div className="mt-4 flex items-center justify-between gap-3">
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
              <label className="ml-auto flex items-center gap-2 text-[11px] text-soft/60">
                <input type="checkbox" checked={flash} onChange={(e) => setFlash(e.target.checked)} className="accent-pink" />
                Lichtflitsen
              </label>
            </div>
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
