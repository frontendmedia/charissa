export const uid = () => Math.random().toString(36).slice(2, 10);

export function getPath(obj: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((o, k) => (o == null ? o : (o as Record<string, unknown>)[k]), obj);
}

/** Onveranderlijke set op een pad als "timeline.items.3.title" */
export function setPath<T>(obj: T, path: string, value: unknown): T {
  const keys = path.split(".");
  const rec = (o: unknown, i: number): unknown => {
    const k = keys[i];
    const isArr = Array.isArray(o);
    const copy: Record<string, unknown> | unknown[] = isArr ? [...(o as unknown[])] : { ...(o as object) };
    const cur = (copy as Record<string, unknown>)[k];
    (copy as Record<string, unknown>)[k] = i === keys.length - 1 ? value : rec(cur, i + 1);
    return copy;
  };
  return rec(obj, 0) as T;
}

const MONTHS = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];
const DAYS = ["zondag", "maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag"];

const parse = (d: string) => {
  const [y, m, day] = d.split("-").map(Number);
  return new Date(y, (m || 1) - 1, day || 1);
};

export const monthName = (d: string) => (d ? MONTHS[parse(d).getMonth()] : "");

export function formatDate(d: string, end?: string) {
  if (!d) return "";
  const a = parse(d);
  if (end) {
    const b = parse(end);
    if (a.getMonth() === b.getMonth()) return `${a.getDate()} – ${b.getDate()} ${MONTHS[b.getMonth()]}`;
    return `${a.getDate()} ${MONTHS[a.getMonth()]} – ${b.getDate()} ${MONTHS[b.getMonth()]}`;
  }
  return `${DAYS[a.getDay()]} ${a.getDate()} ${MONTHS[a.getMonth()]}`;
}

export function daysBetween(from: string, to = new Date()) {
  const a = parse(from);
  const b = new Date(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.max(0, Math.round((b.getTime() - a.getTime()) / 86400000));
}

export const isVideoUrl = (url: string) => /\.(mp4|mov|webm|m4v)(\?|$)/i.test(url);

export function spotifyEmbed(url?: string) {
  if (!url) return null;
  const m = url.match(/open\.spotify\.com\/(?:intl-[a-z]+\/)?(track|playlist|album|episode)\/([A-Za-z0-9]+)/);
  return m ? `https://open.spotify.com/embed/${m[1]}/${m[2]}?utm_source=generator&theme=0` : null;
}

export function shortDate(d: string) {
  if (!d) return "";
  const a = parse(d);
  return `${a.getDate()} ${MONTHS[a.getMonth()]}`;
}

/** "spotify:track:ID" uit een Spotify-link (of null) */
export function spotifyUri(url?: string) {
  if (!url) return null;
  const m = url.match(/open\.spotify\.com\/(?:intl-[a-z]+\/)?(track|episode)\/([A-Za-z0-9]+)/) || url.match(/^spotify:(track|episode):([A-Za-z0-9]+)$/);
  return m ? `spotify:${m[1]}:${m[2]}` : null;
}

/** "1:23" of "83" → 83 seconden */
export function parseTime(s: string): number {
  const t = s.trim();
  if (!t) return 0;
  if (t.includes(":")) {
    const [m, sec] = t.split(":");
    return (parseInt(m, 10) || 0) * 60 + (parseInt(sec, 10) || 0);
  }
  return parseInt(t, 10) || 0;
}
export const fmtTime = (n?: number) => (n ? `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, "0")}` : "");
