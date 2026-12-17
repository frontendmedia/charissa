import { get } from "@vercel/blob";
import { resizeImage, CACHE } from "@/lib/resize";

export const runtime = "nodejs";

/** Serveert bestanden uit een privé Blob-store. Afbeeldingen met ?w= worden verkleind (en door Vercel gecachet). */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const p = url.searchParams.get("p");
  const w = parseInt(url.searchParams.get("w") || "0", 10);
  if (!p || !p.startsWith("media/")) return new Response("Niet gevonden", { status: 404 });
  const range = req.headers.get("range");
  const r = await get(p, { access: "private", headers: range && !w ? { range } : undefined }).catch(() => null);
  if (!r || r.statusCode !== 200) return new Response("Niet gevonden", { status: 404 });
  const type = r.headers.get("content-type") || r.blob.contentType || "";
  if (w && type.startsWith("image/") && !type.includes("gif")) {
    const buf = Buffer.from(await new Response(r.stream).arrayBuffer());
    const small = await resizeImage(buf, w);
    return new Response(new Uint8Array(small || buf), {
      headers: { "content-type": small ? "image/webp" : type, "cache-control": CACHE },
    });
  }
  const h = new Headers();
  for (const k of ["content-type", "content-length", "content-range", "accept-ranges", "etag"]) {
    const v = r.headers.get(k);
    if (v) h.set(k, v);
  }
  if (!h.get("content-type")) h.set("content-type", type);
  h.set("accept-ranges", "bytes");
  h.set("cache-control", CACHE);
  return new Response(r.stream, { status: h.get("content-range") ? 206 : 200, headers: h });
}
