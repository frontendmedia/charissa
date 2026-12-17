import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { put, list, del } from "@vercel/blob";
import type { Content } from "./types";
import { defaultContent } from "./defaultContent";

export const blobEnabled = () => !!process.env.BLOB_READ_WRITE_TOKEN;

const DATA_DIR = path.join(process.cwd(), "data");
const CONTENT_FILE = path.join(DATA_DIR, "content.json");
const HISTORY_DIR = path.join(DATA_DIR, "history");
export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");

/** Vult ontbrekende velden aan met de standaardinhoud (handig na updates). */
function withDefaults(c: Partial<Content>): Content {
  const d = defaultContent as unknown as Record<string, Record<string, unknown>>;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(d)) {
    const v = (c as Record<string, unknown>)[key];
    out[key] = v && typeof v === "object" ? { ...d[key], ...(v as object) } : d[key];
  }
  out.updatedAt = c.updatedAt;
  return out as unknown as Content;
}

export async function getContent(): Promise<Content> {
  try {
    if (blobEnabled()) {
      const { blobs } = await list({ prefix: "content/" });
      if (!blobs.length) return defaultContent;
      const latest = blobs.sort(
        (a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()
      )[0];
      const res = await fetch(latest.url, { cache: "no-store" });
      return withDefaults(await res.json());
    }
    const raw = await fs.readFile(CONTENT_FILE, "utf8");
    return withDefaults(JSON.parse(raw));
  } catch {
    return defaultContent;
  }
}

export async function saveContent(content: Content): Promise<void> {
  const stamped = { ...content, updatedAt: new Date().toISOString() };
  const json = JSON.stringify(stamped, null, 2);
  if (blobEnabled()) {
    // Elke versie krijgt een unieke naam: geen cache-problemen en gratis versiegeschiedenis.
    await put(`content/content-${Date.now()}.json`, json, {
      access: "public",
      contentType: "application/json",
      addRandomSuffix: false,
    });
    const { blobs } = await list({ prefix: "content/" });
    const old = blobs
      .sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime())
      .slice(30);
    if (old.length) await del(old.map((b) => b.url));
    return;
  }
  await fs.mkdir(HISTORY_DIR, { recursive: true });
  try {
    await fs.copyFile(CONTENT_FILE, path.join(HISTORY_DIR, `content-${Date.now()}.json`));
  } catch {}
  await fs.writeFile(CONTENT_FILE, json, "utf8");
}
