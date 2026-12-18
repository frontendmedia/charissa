import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { put, list, del, get } from "@vercel/blob";
import type { Content } from "./types";
import { defaultContent } from "./defaultContent";
import { legacyContent } from "./legacyDefaults";

/** Vercel Blob is gekoppeld (met token, of via OIDC met een store-id) */
export const blobEnabled = () => !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
/** Kunnen we direct vanuit de browser uploaden (nodig voor grote video's)? */
export const blobDirectUpload = () => !!process.env.BLOB_READ_WRITE_TOKEN;
export const onVercel = () => !!process.env.VERCEL;

type Access = "public" | "private";
let accessMode: Access | null = (process.env.BLOB_ACCESS as Access) || null;

/** Zoekt uit of de Blob-store openbaar of privé is (nieuwe stores zijn vaak privé) */
export async function blobAccess(): Promise<Access> {
  if (accessMode) return accessMode;
  try {
    await put("meta/probe.txt", "ok", { access: "public", addRandomSuffix: false, allowOverwrite: true, contentType: "text/plain" });
    accessMode = "public";
  } catch (e1) {
    try {
      await put("meta/probe.txt", "ok", { access: "private", addRandomSuffix: false, allowOverwrite: true, contentType: "text/plain" });
      accessMode = "private";
    } catch {
      throw e1;
    }
  }
  return accessMode;
}

/** Publieke URL voor een blob (privé-blobs lopen via onze eigen route) */
export function blobUrl(pathname: string, url: string, access: Access) {
  return access === "public" ? url : `/api/blob-media?p=${encodeURIComponent(pathname)}`;
}

/** Bestand opslaan in Blob of lokaal, geeft een bruikbare URL terug */
export async function storeFile(name: string, data: Buffer, contentType: string): Promise<string> {
  if (blobEnabled()) {
    const access = await blobAccess();
    const res = await put(`media/${name}`, data, { access, contentType, addRandomSuffix: true });
    return blobUrl(res.pathname, res.url, access);
  }
  if (onVercel()) throw new Error(NO_BLOB);
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  await fs.writeFile(path.join(UPLOAD_DIR, name), data);
  return `/api/media/${name}`;
}

export const NO_BLOB =
  "Er is nog geen opslag gekoppeld. Ga in Vercel naar je project → Storage → Create → Blob, koppel hem aan dit project en klik daarna op Redeploy.";

const DATA_DIR = path.join(process.cwd(), "data");
const CONTENT_FILE = path.join(DATA_DIR, "content.json");
const HISTORY_DIR = path.join(DATA_DIR, "history");
export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");

/** Vult ontbrekende velden aan met de standaardinhoud (handig na updates). */
/** Teksten die je nooit hebt aangepast (nog precies de oude standaardtekst) krijgen de nieuwe standaardtekst.
 *  Alles wat je zelf hebt veranderd of toegevoegd blijft gewoon staan. */
const OLD_PLACEHOLDERS = new Set(["Vertel hier wat er gebeurde…", "Nieuw moment", "Losse momentjes"]);

function migrate(saved: unknown, legacy: unknown, fresh: unknown): unknown {
  if (typeof saved === "string") {
    if (OLD_PLACEHOLDERS.has(saved.trim())) return "";
    return saved === legacy && typeof fresh === "string" ? fresh : saved;
  }
  if (Array.isArray(saved)) {
    const byId = (arr: unknown, id: unknown) =>
      Array.isArray(arr) ? arr.find((x) => x && typeof x === "object" && (x as { id?: unknown }).id === id) : undefined;
    return saved.map((item, i) => {
      const id = item && typeof item === "object" ? (item as { id?: unknown }).id : undefined;
      const l = id !== undefined ? byId(legacy, id) : Array.isArray(legacy) ? legacy[i] : undefined;
      const f = id !== undefined ? byId(fresh, id) : Array.isArray(fresh) ? fresh[i] : undefined;
      return migrate(item, l, f);
    });
  }
  if (saved && typeof saved === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(saved)) {
      out[k] = migrate(v, (legacy as Record<string, unknown> | undefined)?.[k], (fresh as Record<string, unknown> | undefined)?.[k]);
    }
    return out;
  }
  return saved;
}

function withDefaults(raw: Partial<Content>): Content {
  const c = migrate(raw, legacyContent, defaultContent) as Partial<Content>;
  const d = defaultContent as unknown as Record<string, Record<string, unknown>>;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(d)) {
    const v = (c as Record<string, unknown>)[key];
    out[key] = v && typeof v === "object" ? { ...d[key], ...(v as object) } : d[key];
  }
  out.updatedAt = c.updatedAt;
  return out as unknown as Content;
}

async function readBlobText(b: { url: string; pathname: string }) {
  // eerst als openbare blob proberen, anders als privé-blob
  const res = await fetch(b.url, { cache: "no-store" }).catch(() => null);
  if (res && res.ok) return res.text();
  const r = await get(b.pathname, { access: "private", useCache: false });
  if (!r || r.statusCode !== 200) throw new Error("Kon inhoud niet lezen");
  accessMode = "private";
  return new Response(r.stream).text();
}

export async function getContent(): Promise<Content> {
  try {
    if (blobEnabled()) {
      const { blobs } = await list({ prefix: "content/" });
      if (!blobs.length) return defaultContent;
      const latest = blobs.sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime())[0];
      return withDefaults(JSON.parse(await readBlobText(latest)));
    }
    const raw = await fs.readFile(CONTENT_FILE, "utf8");
    return withDefaults(JSON.parse(raw));
  } catch (e) {
    if (blobEnabled()) console.error("getContent", e);
    return defaultContent;
  }
}

export async function saveContent(content: Content): Promise<void> {
  const stamped = { ...content, updatedAt: new Date().toISOString() };
  const json = JSON.stringify(stamped, null, 2);
  if (blobEnabled()) {
    const access = await blobAccess();
    // Elke versie krijgt een unieke naam: geen cache-problemen en gratis versiegeschiedenis.
    await put(`content/content-${Date.now()}.json`, json, {
      access,
      contentType: "application/json",
      addRandomSuffix: false,
    });
    try {
      const { blobs } = await list({ prefix: "content/" });
      const old = blobs
        .sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime())
        .slice(30);
      if (old.length) await del(old.map((b) => b.url));
    } catch {}
    return;
  }
  if (onVercel()) throw new Error(NO_BLOB);
  await fs.mkdir(HISTORY_DIR, { recursive: true });
  try {
    await fs.copyFile(CONTENT_FILE, path.join(HISTORY_DIR, `content-${Date.now()}.json`));
  } catch {}
  await fs.writeFile(CONTENT_FILE, json, "utf8");
}
