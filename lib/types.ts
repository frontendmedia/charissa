export type MediaKind = "image" | "video";

export interface Media {
  id: string;
  url: string;
  kind: MediaKind;
  caption?: string;
  /** Uitsnede: welk punt van de foto in beeld staat (0–100%) */
  pos?: { x: number; y: number };
  /** Inzoomen (1 = normaal) */
  zoom?: number;
  /** Vorm van het kader */
  aspect?: "auto" | "square" | "portrait" | "tall" | "landscape" | "wide" | "original";
  /** Grootte in de collage / filmrol */
  size?: "s" | "m" | "l" | "wide";
}

export type TimelineTag = "" | "Rave" | "Familie" | "Reis" | "Uit eten" | "Feestje" | "Mijlpaal" | "Wij";

export interface TimelineItem {
  id: string;
  kind: "moment" | "snapshots";
  /** YYYY-MM-DD, mag leeg zijn */
  date: string;
  endDate?: string;
  /** Vervangt de datum als tekst, bijv. "Ergens in juni" */
  dateLabel?: string;
  title: string;
  location?: string;
  text: string;
  emoji: string;
  tag: TimelineTag;
  quote?: string;
  spotifyUrl?: string;
  media: Media[];
}

export type SlideColor = "pink" | "lilac" | "acid" | "red" | "night" | "chrome";

export interface WrappedSlide {
  id: string;
  kicker: string;
  big: string;
  caption: string;
  color: SlideColor;
}

export interface Quote {
  id: string;
  text: string;
  context: string;
}

export interface Reason {
  id: string;
  text: string;
}

export interface Track {
  id: string;
  title: string;
  artist: string;
  url: string;
  genre?: string;
  spotifyUrl?: string;
  /** Starten vanaf (seconden) */
  start?: number;
  /** Tempo, ingetikt in bewerkmodus (voor de lichtshow) */
  bpm?: number;
  /** Moment van een tel in het nummer (ms), voor de fase van de lichtshow */
  offset?: number;
}

export interface Content {
  meta: {
    herName: string;
    hisName: string;
    age: number;
    birthday: string; // YYYY-MM-DD
    togetherSince: string; // YYYY-MM-DD
    revealAt: string; // ISO datetime
    lockUntilReveal: boolean;
  };
  gate: { kicker: string; line: string; from: string; hint: string };
  hero: { kicker: string; subtitle: string; scrollHint: string };
  wrapped: { title: string; intro: string; button: string; slides: WrappedSlide[] };
  timeline: { title: string; intro: string; items: TimelineItem[]; outroTitle: string; outroText: string; outroWords: string };
  rave: { title: string; text: string; quote: string; tracksTitle: string; tracks: Track[] };
  statement: { text: string };
  filmroll: { title: string; kicker: string; items: Media[] };
  roses: { kicker: string; title: string; text: string };
  distance: { kicker: string; km: number; text: string; arrived: string };
  secret: { title: string; intro: string; photo?: Media; message: string };
  quotes: { title: string; intro: string; items: Quote[] };
  reasons: { title: string; intro: string; items: Reason[] };
  letter: { title: string; opening: string; paragraphs: string[]; signoff: string };
  finale: {
    title: string;
    text: string;
    blowHint: string;
    wish: string;
    question: string;
    yes: string;
    no: string;
    yesMessage: string;
  };
  music: { tracks: Track[] };
  /** Tekstgroottes per tekstveld (1 = standaard) */
  styles: Record<string, number>;
  updatedAt?: string;
}
