"use client";
/**
 * Alle geluidseffecten worden live gemaakt met de Web Audio API.
 * Er zijn dus geen geluidsbestanden nodig, en elk effect klinkt anders.
 */
let ctx: AudioContext | null = null;
let master: GainNode | null = null;

export function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp).connect(ctx.destination);
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}
const out = () => master!;

/* ---------------- bouwstenen ---------------- */

const NOTE = (n: string) => {
  const m = n.match(/^([A-G])(#|b)?(\d)$/)!;
  const base = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 }[m[1]]!;
  const acc = m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0;
  return 440 * Math.pow(2, (base + acc + (Number(m[3]) - 4) * 12) / 12);
};

function env(g: GainNode, t: number, a: number, peak: number, d: number) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}

function osc(type: OscillatorType, f: number, t: number, dur: number, vol: number, dest: AudioNode = out(), slide?: number) {
  const c = ctx!;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
  env(g, t, 0.005, vol, dur);
  o.connect(g).connect(dest);
  o.start(t);
  o.stop(t + dur + 0.1);
  return o;
}

let noiseBuf: AudioBuffer | null = null;
function noise(t: number, dur: number, vol: number, filter: BiquadFilterType, f1: number, f2 = f1, q = 1, attack = 0.01) {
  const c = ctx!;
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = c.createBufferSource();
  s.buffer = noiseBuf;
  s.loop = true;
  const f = c.createBiquadFilter();
  f.type = filter;
  f.Q.value = q;
  f.frequency.setValueAtTime(f1, t);
  f.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = c.createGain();
  env(g, t, attack, vol, dur);
  s.connect(f).connect(g).connect(out());
  s.start(t, Math.random());
  s.stop(t + dur + attack + 0.1);
}

type Timbre = "bell" | "musicbox" | "marimba" | "pluck" | "brass" | "glass";
function note(freq: number, t: number, dur: number, timbre: Timbre, vol = 0.12) {
  const c = ctx!;
  switch (timbre) {
    case "bell":
      osc("sine", freq, t, dur * 1.6, vol);
      osc("sine", freq * 2.76, t, dur * 0.6, vol * 0.35);
      osc("sine", freq * 5.4, t, dur * 0.25, vol * 0.15);
      break;
    case "musicbox":
      osc("triangle", freq, t, dur, vol);
      osc("sine", freq * 2, t, dur * 0.5, vol * 0.4);
      osc("sine", freq * 4.01, t, dur * 0.15, vol * 0.15);
      break;
    case "marimba":
      osc("sine", freq, t, 0.45, vol);
      osc("sine", freq * 4, t, 0.06, vol * 0.5);
      break;
    case "glass":
      osc("sine", freq, t, dur, vol * 0.8);
      osc("sine", freq * 1.5, t + 0.01, dur * 0.8, vol * 0.25);
      break;
    case "pluck": {
      const o = c.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = freq;
      const f = c.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.setValueAtTime(freq * 8, t);
      f.frequency.exponentialRampToValueAtTime(freq, t + dur);
      const g = c.createGain();
      env(g, t, 0.003, vol, dur);
      o.connect(f).connect(g).connect(out());
      o.start(t);
      o.stop(t + dur + 0.1);
      break;
    }
    case "brass": {
      [1, 1.004, 0.996].forEach((det) => {
        const o = c.createOscillator();
        o.type = "sawtooth";
        o.frequency.value = freq * det;
        const f = c.createBiquadFilter();
        f.type = "lowpass";
        f.frequency.setValueAtTime(400, t);
        f.frequency.exponentialRampToValueAtTime(3200, t + 0.06);
        f.frequency.exponentialRampToValueAtTime(1200, t + dur);
        const g = c.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol * 0.5, t + 0.04);
        g.gain.setValueAtTime(vol * 0.5, t + dur * 0.7);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(f).connect(g).connect(out());
        o.start(t);
        o.stop(t + dur + 0.1);
      });
      break;
    }
  }
}

const PENTA = ["C5", "D5", "E5", "G5", "A5", "C6", "D6", "E6", "G6", "A6"].map(NOTE);

/* "Happy Birthday" (publiek domein): noot + lengte in tellen (3/4) */
const HB: [string, number][] = [
  ["G4", 0.75], ["G4", 0.25], ["A4", 1], ["G4", 1], ["C5", 1], ["B4", 2],
  ["G4", 0.75], ["G4", 0.25], ["A4", 1], ["G4", 1], ["D5", 1], ["C5", 2],
  ["G4", 0.75], ["G4", 0.25], ["G5", 1], ["E5", 1], ["C5", 1], ["B4", 1], ["A4", 2],
  ["F5", 0.75], ["F5", 0.25], ["E5", 1], ["C5", 1], ["D5", 1], ["C5", 3],
];
const HB_CHORDS: [number, string[]][] = [
  [0, ["C3", "E3", "G3"]], [3, ["G2", "D3", "G3"]], [6, ["G2", "F3", "B3"]], [9, ["C3", "E3", "G3"]],
  [12, ["C3", "E3", "G3"]], [15, ["F2", "A3", "C4"]], [18, ["C3", "G3", "E4"]], [21, ["G2", "F3", "B3"]], [24, ["C3", "E3", "G3"]],
];

/* ---------------- de effecten ---------------- */

const run = (fn: (c: AudioContext, t: number) => void) => () => {
  const c = audio();
  if (!c) return;
  fn(c, c.currentTime + 0.01);
};

let tearLast = 0;
export const sfx = {
  /** Papier scheuren: korrel per beweging */
  tear: run((c, t) => {
    if (t - tearLast < 0.025) return;
    tearLast = t;
    noise(t, 0.04 + Math.random() * 0.05, 0.25 + Math.random() * 0.2, "bandpass", 2500 + Math.random() * 3500, 1500, 0.8, 0.002);
    if (Math.random() < 0.3) noise(t + 0.01, 0.02, 0.3, "highpass", 6000, 6000, 1, 0.001);
  }),

  /** De doos splijt open: boem + glinsters + akkoord */
  open: run((c, t) => {
    osc("sine", 90, t, 0.6, 0.5, out(), 40);
    noise(t, 0.6, 0.25, "lowpass", 3000, 200, 0.7);
    ["C5", "E5", "G5", "C6", "E6", "G6", "C7"].forEach((n, i) => note(NOTE(n), t + 0.15 + i * 0.06, 1.2, "bell", 0.07));
    ["C4", "E4", "G4"].forEach((n) => note(NOTE(n), t + 0.5, 1.6, "glass", 0.08));
  }),

  /** Hart in 3D: hartslag + willekeurige belletjesnoot */
  heart: run((c, t) => {
    osc("sine", 75, t, 0.16, 0.6, out(), 40);
    osc("sine", 75, t + 0.2, 0.16, 0.45, out(), 40);
    note(PENTA[Math.floor(Math.random() * 6) + 2], t + 0.05, 0.8, "bell", 0.06);
  }),

  /** Wrapped: elke slide een andere toon, oplopend */
  slide: (i: number) =>
    run((c, t) => {
      noise(t, 0.35, 0.12, "bandpass", 400, 4000, 1.4);
      note(PENTA[i % PENTA.length], t + 0.12, 0.5, "pluck", 0.09);
      note(PENTA[(i + 2) % PENTA.length], t + 0.2, 0.5, "pluck", 0.06);
    })(),
  wrappedStart: run((c, t) => {
    ["C4", "G4", "C5", "E5", "G5"].forEach((n, i) => note(NOTE(n), t + i * 0.07, 0.6, "pluck", 0.08));
    osc("sine", 60, t + 0.35, 0.5, 0.4, out(), 35);
  }),

  /** Tijdlijn: marimba die oploopt per moment */
  marimba: (i: number) => run((c, t) => note(PENTA[i % PENTA.length] / 2, t, 0.4, "marimba", 0.1))(),

  /** Kaartje wegswipen */
  swipe: run((c, t) => {
    noise(t, 0.18, 0.2, "bandpass", 3000, 600, 2);
    osc("triangle", 900, t, 0.08, 0.05, out(), 300);
  }),

  /** Redenen-hartjes spelen samen "Happy Birthday" als je ze op volgorde opent */
  reason: (i: number) =>
    run((c, t) => {
      const [n] = HB[i % HB.length];
      note(NOTE(n) * 2, t, 1.1, "musicbox", 0.12);
      noise(t, 0.3, 0.03, "highpass", 8000, 9000);
    })(),

  /** Foto openen: camera-sluiter */
  shutter: run((c, t) => {
    noise(t, 0.03, 0.4, "highpass", 3000, 3000, 1, 0.001);
    noise(t + 0.07, 0.04, 0.3, "bandpass", 1800, 1800, 2, 0.001);
  }),

  /** Brief: hartslag die sneller gaat terwijl je vasthoudt */
  beat: (p: number) =>
    run((c, t) => {
      osc("sine", 60 + p * 40, t, 0.14, 0.5, out(), 35);
      note(220 * Math.pow(2, p * 1.5), t, 0.3, "glass", 0.04);
    })(),
  envelope: run((c, t) => {
    noise(t, 0.5, 0.18, "lowpass", 2500, 800, 0.6, 0.05);
    noise(t + 0.25, 0.3, 0.12, "bandpass", 4000, 2000, 1);
    ["E5", "G#5", "B5", "E6"].forEach((n, i) => note(NOTE(n), t + 0.4 + i * 0.1, 1.4, "bell", 0.06));
  }),

  /** Kraskaart */
  scratch: run((c, t) => {
    if (t - tearLast < 0.04) return;
    tearLast = t;
    noise(t, 0.05, 0.08, "bandpass", 5000 + Math.random() * 2000, 4000, 3, 0.003);
  }),
  reveal: run((c, t) => {
    ["A5", "C#6", "E6", "A6"].forEach((n, i) => note(NOTE(n), t + i * 0.05, 0.9, "glass", 0.08));
    noise(t, 0.6, 0.06, "highpass", 6000, 10000);
  }),

  /** Globe: vliegtuig + aankomst-ding */
  plane: run((c, t) => noise(t, 1.6, 0.1, "bandpass", 300, 1200, 2, 0.4)),
  arrive: run((c, t) => {
    note(NOTE("E5"), t, 0.8, "bell", 0.08);
    note(NOTE("C5"), t + 0.35, 1.2, "bell", 0.08);
  }),

  /** Rave: airhorn */
  airhorn: run((c, t) => {
    [0, 0.22, 0.44].forEach((off, k) => {
      const dur = k === 2 ? 0.7 : 0.16;
      [466, 470, 587].forEach((f) => {
        const o = c.createOscillator();
        o.type = "sawtooth";
        o.frequency.setValueAtTime(f * 1.03, t + off);
        o.frequency.exponentialRampToValueAtTime(f, t + off + 0.05);
        const bp = c.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.value = 1500;
        bp.Q.value = 0.7;
        const g = c.createGain();
        g.gain.setValueAtTime(0.0001, t + off);
        g.gain.exponentialRampToValueAtTime(0.12, t + off + 0.015);
        g.gain.setValueAtTime(0.12, t + off + dur - 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, t + off + dur);
        o.connect(bp).connect(g).connect(out());
        o.start(t + off);
        o.stop(t + off + dur + 0.05);
      });
    });
  }),

  /** Taart: blazen */
  blow: run((c, t) => noise(t, 1.1, 0.35, "lowpass", 1500, 250, 0.5, 0.08)),

  /** Feesttoeter */
  partyHorn: run((c, t) => {
    const o = c.createOscillator();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(320, t);
    o.frequency.linearRampToValueAtTime(520, t + 0.15);
    o.frequency.setValueAtTime(520, t + 0.6);
    o.frequency.linearRampToValueAtTime(380, t + 0.9);
    const lfo = c.createOscillator();
    lfo.frequency.value = 22;
    const lg = c.createGain();
    lg.gain.value = 25;
    lfo.connect(lg).connect(o.frequency);
    const f = c.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 2200;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.14, t + 0.05);
    g.gain.setValueAtTime(0.14, t + 0.8);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);
    o.connect(f).connect(g).connect(out());
    o.start(t);
    lfo.start(t);
    o.stop(t + 1);
    lfo.stop(t + 1);
  }),

  /** Confetti-knallers */
  poppers: run((c, t) => {
    for (let i = 0; i < 6; i++) {
      const tt = t + Math.random() * 0.8;
      noise(tt, 0.06, 0.5, "bandpass", 1200 + Math.random() * 1500, 600, 0.8, 0.001);
      osc("sine", 300 + Math.random() * 300, tt, 0.05, 0.15, out(), 80);
    }
  }),

  /** Juichen en fluiten */
  cheer: run((c, t) => {
    for (let i = 0; i < 14; i++) {
      const tt = t + Math.random() * 1.6;
      noise(tt, 0.4 + Math.random() * 0.6, 0.05, "bandpass", 700 + Math.random() * 1600, 900 + Math.random() * 1000, 3, 0.1);
    }
    [0.3, 1.0].forEach((off) => {
      const o = osc("sine", 1800, t + off, 0.45, 0.05, out());
      o.frequency.setValueAtTime(1800, t + off);
      o.frequency.linearRampToValueAtTime(2900, t + off + 0.2);
      o.frequency.linearRampToValueAtTime(2200, t + off + 0.45);
    });
  }),

  /** Het verjaardagsliedje als speeldoos met akkoorden; geeft duur in seconden terug */
  birthdaySong: (): number => {
    const c = audio();
    if (!c) return 0;
    const beat = 0.42;
    const t0 = c.currentTime + 0.1;
    let pos = 0;
    HB.forEach(([n, len]) => {
      note(NOTE(n) * 2, t0 + pos * beat, Math.max(0.5, len * beat * 1.4), "musicbox", 0.13);
      note(NOTE(n), t0 + pos * beat, len * beat, "glass", 0.04);
      pos += len;
    });
    HB_CHORDS.forEach(([at, ch]) => ch.forEach((n) => note(NOTE(n), t0 + at * beat, beat * 3, "glass", 0.035)));
    // slotakkoord met belletjes
    ["C5", "E5", "G5", "C6"].forEach((n, i) => note(NOTE(n), t0 + pos * beat + i * 0.08, 2, "bell", 0.06));
    return pos * beat + 2;
  },

  /** Ja! */
  fanfare: run((c, t) => {
    const seq: [string, number, number][] = [["G4", 0, 0.15], ["G4", 0.16, 0.15], ["G4", 0.32, 0.15], ["C5", 0.5, 0.9]];
    seq.forEach(([n, at, d]) => note(NOTE(n), t + at, d, "brass", 0.14));
    ["C4", "E4", "G4", "C5"].forEach((n) => note(NOTE(n), t + 0.5, 1.2, "brass", 0.07));
  }),

  /** Nee-knop: boing */
  boing: run((c, t) => {
    const o = osc("sine", 140, t, 0.45, 0.18, out());
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(520, t + 0.08);
    const lfo = c.createOscillator();
    lfo.frequency.value = 18;
    const lg = c.createGain();
    lg.gain.setValueAtTime(120, t);
    lg.gain.exponentialRampToValueAtTime(1, t + 0.45);
    lfo.connect(lg).connect(o.frequency);
    lfo.start(t);
    lfo.stop(t + 0.5);
  }),

  /** Klein klikje voor knoppen */
  click: run((c, t) => osc("triangle", 1400, t, 0.04, 0.05, out(), 900)),
};

/* ---------------- Rave machine: kick, hats & bas ---------------- */

export function kick(c: AudioContext, t: number, hard: boolean, dest: AudioNode) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.frequency.setValueAtTime(hard ? 220 : 150, t);
  o.frequency.exponentialRampToValueAtTime(hard ? 45 : 50, t + (hard ? 0.18 : 0.12));
  g.gain.setValueAtTime(1, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + (hard ? 0.35 : 0.25));
  if (hard) {
    const ws = c.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) curve[i] = Math.tanh(((i / 1023) * 2 - 1) * 6);
    ws.curve = curve;
    o.connect(ws).connect(g);
  } else o.connect(g);
  g.connect(dest);
  o.start(t);
  o.stop(t + 0.4);
}

export function hat(c: AudioContext, t: number, dest: AudioNode, open = false) {
  const len = open ? 0.12 : 0.04;
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * len), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource();
  s.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = "highpass";
  f.frequency.value = 7000;
  const g = c.createGain();
  g.gain.setValueAtTime(open ? 0.12 : 0.08, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  s.connect(f).connect(g).connect(dest);
  s.start(t);
}

export function bass(c: AudioContext, t: number, freq: number, dur: number, dest: AudioNode) {
  const o = c.createOscillator();
  o.type = "sawtooth";
  o.frequency.value = freq;
  const f = c.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.setValueAtTime(1800, t);
  f.frequency.exponentialRampToValueAtTime(200, t + dur);
  f.Q.value = 8;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.12, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(f).connect(g).connect(dest);
  o.start(t);
  o.stop(t + dur + 0.02);
}

/* =====================================================================
   Extra geluidsbibliotheek: veel verschillende effecten, zodat
   geen enkele actie twee keer na elkaar hetzelfde klinkt.
   ===================================================================== */

const counters: Record<string, number> = {};
/** Kiest steeds het volgende effect uit een lijst (nooit twee keer hetzelfde na elkaar) */
function cycle(key: string, list: (() => void)[]) {
  const i = counters[key] ?? Math.floor(Math.random() * list.length);
  counters[key] = (i + 1) % list.length;
  list[i]();
}
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export const fx: Record<string, any> & { kalimba: (f?: number) => void; chord: (i: number) => void } = {
  zap: run((c, t) => {
    const o = c.createOscillator();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(rnd(1800, 2600), t);
    o.frequency.exponentialRampToValueAtTime(90, t + 0.25);
    const f = c.createBiquadFilter();
    f.type = "lowpass";
    f.Q.value = 12;
    f.frequency.setValueAtTime(4000, t);
    f.frequency.exponentialRampToValueAtTime(300, t + 0.25);
    const g = c.createGain();
    env(g, t, 0.003, 0.08, 0.26);
    o.connect(f).connect(g).connect(out());
    o.start(t);
    o.stop(t + 0.35);
  }),
  coin: run((c, t) => {
    osc("square", NOTE("B5"), t, 0.08, 0.05);
    osc("square", NOTE("E6"), t + 0.08, 0.3, 0.05);
  }),
  riser: run((c, t) => {
    noise(t, 0.7, 0.12, "bandpass", 300, 6000, 3, 0.6);
    osc("sawtooth", 120, t, 0.7, 0.03, out(), 900);
  }),
  boom: run((c, t) => {
    osc("sine", 110, t, 0.7, 0.55, out(), 35);
    noise(t, 0.4, 0.15, "lowpass", 900, 100, 0.7);
  }),
  vinyl: run((c, t) => {
    const s = c.createBufferSource();
    if (!noiseBuf) noise(t, 0.01, 0.0001, "lowpass", 100);
    s.buffer = noiseBuf!;
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = 4;
    f.frequency.setValueAtTime(600, t);
    f.frequency.linearRampToValueAtTime(2400, t + 0.09);
    f.frequency.linearRampToValueAtTime(500, t + 0.2);
    f.frequency.linearRampToValueAtTime(2000, t + 0.3);
    const g = c.createGain();
    env(g, t, 0.01, 0.35, 0.32);
    s.connect(f).connect(g).connect(out());
    s.start(t);
    s.stop(t + 0.4);
  }),
  bubble: run((c, t) => {
    osc("sine", rnd(250, 400), t, 0.09, 0.2, out(), rnd(1000, 1500));
    osc("sine", rnd(500, 700), t + 0.07, 0.07, 0.1, out(), rnd(1500, 2000));
  }),
  harp: run((c, t) => PENTA.slice(0, 8).forEach((f, i) => note(f / 2, t + i * 0.035, 0.7, "pluck", 0.05))),
  clap: run((c, t) => [0, 0.012, 0.026].forEach((o) => noise(t + o, 0.08, 0.35, "bandpass", 1300, 1100, 1.5, 0.001))),
  stab: run((c, t) => ["C4", "Eb4", "G4", "Bb4"].forEach((n) => note(NOTE(n), t, 0.25, "pluck", 0.05))),
  kiss: run((c, t) => {
    noise(t, 0.05, 0.25, "bandpass", 2500, 1200, 2, 0.002);
    osc("sine", 500, t + 0.04, 0.18, 0.15, out(), 950);
  }),
  woodblock: run((c, t) => {
    const f = rnd(700, 1100);
    osc("sine", f, t, 0.08, 0.25);
    osc("triangle", f * 2.4, t, 0.03, 0.08);
  }),
  kalimba: (f?: number) =>
    run((c, t) => {
      const fr = f ?? PENTA[Math.floor(Math.random() * 6)];
      osc("sine", fr, t, 0.9, 0.14);
      osc("sine", fr * 3, t, 0.12, 0.05);
      noise(t, 0.015, 0.06, "highpass", 4000, 4000, 1, 0.001);
    })(),
  whistle: run((c, t) => osc("sine", 700, t, 0.3, 0.08, out(), 2200)),
  shaker: run((c, t) => [0, 0.09, 0.18, 0.27].forEach((o, i) => noise(t + o, 0.06, i % 2 ? 0.08 : 0.14, "highpass", 6000, 8000, 1, 0.01))),
  tom: run((c, t) => {
    osc("sine", 220, t, 0.3, 0.4, out(), 90);
    osc("sine", 160, t + 0.14, 0.3, 0.35, out(), 70);
  }),
  glitch: run((c, t) => {
    for (let i = 0; i < 6; i++) osc("square", rnd(200, 1600), t + i * 0.03, 0.025, 0.04);
  }),
  sparkle: run((c, t) => [1568, 2093, 2637, 3136, 4186].forEach((f, i) => note(f, t + i * 0.04, 0.4, "glass", 0.04))),
  honk: run((c, t) => {
    note(NOTE("C3"), t, 0.18, "brass", 0.14);
    note(NOTE("B2"), t + 0.2, 0.35, "brass", 0.14);
  }),
  sadTrombone: run((c, t) => ["G3", "F#3", "F3", "E3"].forEach((n, i) => note(NOTE(n), t + i * 0.22, i === 3 ? 0.6 : 0.2, "brass", 0.1))),
  laserUp: run((c, t) => {
    osc("square", 200, t, 0.2, 0.04, out(), 1800);
    osc("square", 300, t + 0.05, 0.2, 0.03, out(), 2400);
  }),
  chord: (i: number) =>
    run((c, t) => {
      const chords = [["C4", "E4", "G4"], ["A3", "C4", "E4"], ["F3", "A3", "C4"], ["G3", "B3", "D4"], ["D4", "F#4", "A4"], ["E4", "G#4", "B4"]];
      chords[i % chords.length].forEach((n, k) => note(NOTE(n), t + k * 0.03, 0.9, "glass", 0.06));
    })(),
};

/* ---------- Continue geluiden: scheuren en gummen ---------- */

/** Maakt één keer een realistische "scheur"-opname: ruis + duizenden knappende vezeltjes */
let tearBuf: AudioBuffer | null = null;
function tearBuffer(c: AudioContext) {
  if (tearBuf) return tearBuf;
  const len = Math.floor(c.sampleRate * 3);
  const b = c.createBuffer(1, len, c.sampleRate);
  const d = b.getChannelData(0);
  let lp = 0;
  let crack = 0;
  for (let i = 0; i < len; i++) {
    // knappende vezels: korte impulsen met wisselende sterkte
    if (Math.random() < 0.012) crack = Math.random() * (Math.random() < 0.1 ? 1 : 0.5);
    crack *= 0.93;
    const n = Math.random() * 2 - 1;
    lp = lp * 0.55 + n * 0.45; // klein beetje gefilterd
    const rough = 0.25 + 0.75 * Math.abs(Math.sin(i / 900) * Math.sin(i / 2300));
    d[i] = lp * (0.18 * rough + crack);
  }
  tearBuf = b;
  return b;
}

class ContinuousSound {
  private src: AudioBufferSourceNode | null = null;
  private gain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private stopTimer: ReturnType<typeof setTimeout> | null = null;
  constructor(private kind: "tear" | "rub") {}
  /** speed: pixels per frame-ish (0 = stil) */
  move(speed: number) {
    const c = audio();
    if (!c) return;
    if (!this.src) {
      this.src = c.createBufferSource();
      this.src.buffer = this.kind === "tear" ? tearBuffer(c) : (noise(c.currentTime, 0.001, 0.0001, "lowpass", 100), noiseBuf!);
      this.src.loop = true;
      this.filter = c.createBiquadFilter();
      if (this.kind === "tear") {
        this.filter.type = "highpass";
        this.filter.frequency.value = 700;
      } else {
        this.filter.type = "bandpass";
        this.filter.frequency.value = 1400;
        this.filter.Q.value = 0.9;
      }
      this.gain = c.createGain();
      this.gain.gain.value = 0;
      this.src.connect(this.filter).connect(this.gain).connect(out());
      this.src.start(0, Math.random() * 2);
    }
    const t = c.currentTime;
    const s = Math.min(1, speed / (this.kind === "tear" ? 14 : 20));
    const vol = this.kind === "tear" ? 0.15 + s * 1.1 : 0.04 + s * 0.22;
    this.gain!.gain.setTargetAtTime(vol, t, 0.02);
    this.src.playbackRate.setTargetAtTime(this.kind === "tear" ? 0.7 + s * 0.8 : 0.6 + s * 0.6, t, 0.03);
    if (this.kind === "rub") this.filter!.frequency.setTargetAtTime(900 + s * 1800, t, 0.03);
    // stil als er even niet bewogen wordt
    if (this.stopTimer) clearTimeout(this.stopTimer);
    this.stopTimer = setTimeout(() => this.pause(), 90);
  }
  pause() {
    const c = audio();
    if (c && this.gain) this.gain.gain.setTargetAtTime(0, c.currentTime, 0.04);
  }
  end() {
    this.pause();
    const s = this.src;
    this.src = null;
    setTimeout(() => s?.stop(), 300);
  }
}

export const tearSound = new ContinuousSound("tear");
export const rubSound = new ContinuousSound("rub");

/** Laatste flinke "rrrits" als de strook helemaal los is */
export const finalRip = run((c, t) => {
  const s = c.createBufferSource();
  s.buffer = tearBuffer(c);
  s.playbackRate.setValueAtTime(1.6, t);
  s.playbackRate.linearRampToValueAtTime(0.9, t + 0.35);
  const f = c.createBiquadFilter();
  f.type = "highpass";
  f.frequency.value = 600;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(1.4, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
  s.connect(f).connect(g).connect(out());
  s.start(t, Math.random());
  s.stop(t + 0.5);
});

/* ---------- Gevarieerde versies van de bestaande effecten ---------- */
const baseHeart = sfx.heart;
const baseSwipe = sfx.swipe;
const baseShutter = sfx.shutter;
const baseBoing = sfx.boing;

Object.assign(sfx, {
  heart: () => cycle("heart", [baseHeart, fx.kiss, () => (fx.bubble(), fx.sparkle()), fx.harp, () => fx.kalimba(), fx.tom]),
  slide: (i: number) => {
    const list = [fx.riser, fx.zap, fx.coin, fx.vinyl, fx.bubble, fx.harp, fx.clap, fx.stab, fx.laserUp, fx.whistle, fx.boom, fx.shaker, fx.glitch];
    list[i % list.length]();
    fx.chord(i);
  },
  marimba: (i: number) => {
    const f = PENTA[(i * 3) % PENTA.length] / 2;
    const timbres: Timbre[] = ["marimba", "bell", "pluck", "glass", "musicbox"];
    const run2 = audio();
    if (!run2) return;
    if (i % 6 === 5) return fx.kalimba(f * 2);
    note(f, run2.currentTime + 0.01, 0.6, timbres[i % timbres.length], 0.1);
  },
  swipe: () => cycle("swipe", [baseSwipe, fx.whistle, fx.woodblock, fx.bubble, fx.laserUp, fx.vinyl]),
  shutter: () => cycle("shutter", [baseShutter, () => (baseShutter(), fx.sparkle()), fx.woodblock, () => fx.kalimba()]),
  boing: () => cycle("boing", [baseBoing, fx.honk, fx.glitch, fx.sadTrombone, fx.zap]),
  reason: (i: number) => {
    const c = audio();
    if (!c) return;
    const [n] = HB[i % HB.length];
    const timbres: Timbre[] = ["musicbox", "bell", "glass"];
    note(NOTE(n) * 2, c.currentTime + 0.01, 1.1, timbres[Math.floor(i / 7) % 3], 0.12);
    if (i % 4 === 3) fx.sparkle();
  },
});

/** Zacht "pff" als een kaarsje uitgaat, elke keer net anders */
(fx as Record<string, unknown>).puff = run((c, t) => {
  noise(t, 0.18 + Math.random() * 0.1, 0.12, "lowpass", 1200 + Math.random() * 800, 300, 0.7, 0.01);
  osc("sine", 900 + Math.random() * 600, t, 0.08, 0.02, out(), 400);
});

/* ---------- Geluid ontgrendelen op telefoons ----------
   iPhones spelen Web Audio pas af na een tik, en zetten het stil als de
   stil-schakelaar aan staat. Een stil <audio>-element zet de telefoon in
   "afspeel"-modus, zodat alle effecten wél hoorbaar zijn. */
let unlocked = false;
const SILENT =
  "data:audio/mpeg;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYwLjE2LjEwMAAAAAAAAAAAAAAA//NwwAAAAAAAAAAAAEluZm8AAAAPAAAAFgAACbEAHR0dHSgoKCgoMzMzMz09PT09SEhISFNTU1NTXl5eXmlpaWlpc3Nzc35+fn5+iYmJiZSUlJSUnp6enp6pqamptLS0tLS/v7+/ysrKysrU1NTU39/f39/q6urq9fX19fX/////AAAAAExhdmM2MC4zMQAAAAAAAAAAAAAAACQELwAAAAAAAAmxyOFTSgAAAAAAAAAAAAAAAAD/80DEAAAAA0gAAAAATEFNRTMuMTAwVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQsRbAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQMSkAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NCxKMAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NAxKQAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/80LEowAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/80DEpAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQsSjAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQMSkAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NCxKMAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NAxKQAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/80LEowAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/80DEpAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQsSjAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQMSkAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NCxKMAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NAxKQAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/80LEowAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/80DEpAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQsSjAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQMSkAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NCxKMAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV";
export function unlockAudio() {
  const c = audio();
  if (!c) return;
  if (c.state !== "running") c.resume().catch(() => {});
  if (unlocked) return;
  unlocked = true;
  try {
    (navigator as unknown as { audioSession?: { type: string } }).audioSession!.type = "playback";
  } catch {}
  try {
    const el = new Audio(SILENT);
    el.loop = true;
    el.setAttribute("playsinline", "");
    el.volume = 0.01;
    el.play().catch(() => {});
  } catch {}
  // een piepklein stil buffertje afspelen "wekt" de audio op iOS
  const b = c.createBuffer(1, 1, 22050);
  const s = c.createBufferSource();
  s.buffer = b;
  s.connect(c.destination);
  s.start(0);
}
if (typeof window !== "undefined") {
  const h = () => unlockAudio();
  ["touchstart", "touchend", "pointerdown", "click", "keydown"].forEach((ev) =>
    window.addEventListener(ev, h, { capture: true, passive: true })
  );
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && ctx && ctx.state !== "running") ctx.resume().catch(() => {});
  });
}
