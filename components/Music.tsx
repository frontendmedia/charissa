"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useEdit } from "./EditContext";

interface MusicCtx {
  playing: boolean;
  play: () => void;
  pause: () => void;
  toggle: () => void;
  next: () => void;
  index: number;
  /** Tijdelijk muziek stil (bijv. tijdens de rave-machine) */
  setDucked: (v: boolean) => void;
}

const Ctx = createContext<MusicCtx | null>(null);
export const useMusic = () => useContext(Ctx)!;

export function MusicProvider({ children }: { children: React.ReactNode }) {
  const { content } = useEdit();
  const tracks = content.music.tracks.filter((t) => t.url);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const soundOn = true;
  const [playing, setPlaying] = useState(false);
  const [index, setIndex] = useState(0);
  const [ducked, setDucked] = useState(false);
  const wantPlay = useRef(false);

  useEffect(() => {
    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.preload = "auto";
      audioRef.current.volume = 0.6;
    }
    const a = audioRef.current;
    const onEnd = () => setIndex((i) => (tracks.length ? (i + 1) % tracks.length : 0));
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    a.addEventListener("ended", onEnd);
    a.addEventListener("play", onPlay);
    a.addEventListener("pause", onPause);
    return () => {
      a.removeEventListener("ended", onEnd);
      a.removeEventListener("play", onPlay);
      a.removeEventListener("pause", onPause);
    };
  }, [tracks.length]);

  const src = tracks[index % Math.max(tracks.length, 1)]?.url;
  useEffect(() => {
    const a = audioRef.current;
    if (!a || !src) return;
    if (a.src !== new URL(src, window.location.href).href) {
      a.src = src;
      if (wantPlay.current && soundOn && !ducked) a.play().catch(() => {});
    }
  }, [src, soundOn, ducked]);

  // Zacht in- en uitfaden
  const fadeTo = (target: number, after?: () => void) => {
    const a = audioRef.current;
    if (!a) return;
    const step = () => {
      const d = target - a.volume;
      if (Math.abs(d) < 0.04) {
        a.volume = target;
        after?.();
        return;
      }
      a.volume = Math.min(1, Math.max(0, a.volume + Math.sign(d) * 0.04));
      requestAnimationFrame(step);
    };
    step();
  };

  const play = useCallback(() => {
    wantPlay.current = true;
    const a = audioRef.current;
    if (!a || !src || !soundOn) return;
    a.volume = 0;
    a.play().then(() => fadeTo(0.6)).catch(() => {});
  }, [src, soundOn]);

  const pause = useCallback(() => {
    wantPlay.current = false;
    fadeTo(0, () => audioRef.current?.pause());
  }, []);

  useEffect(() => {
    const a = audioRef.current;
    if (!a || !src) return;
    if (ducked || !soundOn) {
      if (!a.paused) fadeTo(0, () => a.pause());
    } else if (wantPlay.current && a.paused) {
      a.play().then(() => fadeTo(0.6)).catch(() => {});
    }
  }, [ducked, soundOn, src]);

  const value: MusicCtx = {
    playing,
    play,
    pause,
    toggle: () => (playing ? pause() : play()),
    next: () => {
      wantPlay.current = true;
      setIndex((i) => (tracks.length ? (i + 1) % tracks.length : 0));
    },
    index,
    setDucked,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/* Zwevende speler linksonder + geluidsknop rechtsboven */
export function MusicPlayer() {
  const { content } = useEdit();
  const m = useMusic();
  const tracks = content.music.tracks.filter((t) => t.url);
  const t = tracks[m.index % Math.max(tracks.length, 1)];

  return (
    <>


      <AnimatePresence>
        {t && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            className="fixed bottom-4 left-4 z-50 flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded-2xl border border-white/10 bg-black/60 p-2 pr-4 backdrop-blur-xl"
          >
            <button
              onClick={m.toggle}
              className="relative grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-pink to-lilac text-white"
              aria-label={m.playing ? "Pauze" : "Afspelen"}
            >
              <motion.div
                className="absolute inset-0 rounded-xl"
                animate={m.playing ? { boxShadow: ["0 0 0px #ff2e93", "0 0 22px #ff2e93", "0 0 0px #ff2e93"] } : {}}
                transition={{ repeat: Infinity, duration: 1.6 }}
              />
              {m.playing ? "❚❚" : "▶"}
            </button>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-white">{t.title || "Ons nummer"}</div>
              <div className="truncate text-xs text-soft/70">{t.artist}</div>
            </div>
            {tracks.length > 1 && (
              <button onClick={m.next} className="ml-1 text-soft/80 hover:text-pink" aria-label="Volgende">
                ⏭
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
