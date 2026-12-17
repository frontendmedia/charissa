import { get } from "@vercel/blob";

export const runtime = "nodejs";

/** Serveert bestanden uit een privé Blob-store (met ondersteuning voor spoelen in video's) */
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams.get("p");
  if (!p || !p.startsWith("media/")) return new Response("Niet gevonden", { status: 404 });
  const range = req.headers.get("range");
  const r = await get(p, { access: "private", headers: range ? { range } : undefined }).catch(() => null);
  if (!r || r.statusCode !== 200) return new Response("Niet gevonden", { status: 404 });
  const h = new Headers();
  for (const k of ["content-type", "content-length", "content-range", "accept-ranges", "etag"]) {
    const v = r.headers.get(k);
    if (v) h.set(k, v);
  }
  if (!h.get("content-type")) h.set("content-type", r.blob.contentType);
  h.set("cache-control", "public, max-age=31536000, immutable");
  return new Response(r.stream, { status: h.get("content-range") ? 206 : 200, headers: h });
}
