import { promises as fs } from "fs";
import path from "path";
import { UPLOAD_DIR } from "@/lib/storage";
import { resizeImage, CACHE } from "@/lib/resize";

export const runtime = "nodejs";

const TYPES: Record<string, string> = {
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".gif": "image/gif",
  ".webp": "image/webp", ".avif": "image/avif", ".heic": "image/heic",
  ".mp4": "video/mp4", ".mov": "video/quicktime", ".webm": "video/webm",
  ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".wav": "audio/wav", ".ogg": "audio/ogg",
};

export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path: parts } = await params;
  const name = path.basename(parts.join("/"));
  const file = path.join(UPLOAD_DIR, name);
  try {
    const stat = await fs.stat(file);
    const type = TYPES[path.extname(name).toLowerCase()] || "application/octet-stream";
    const w = parseInt(new URL(req.url).searchParams.get("w") || "0", 10);
    if (w && type.startsWith("image/") && !type.includes("gif")) {
      const small = await resizeImage(await fs.readFile(file), w);
      if (small) return new Response(new Uint8Array(small), { headers: { "Content-Type": "image/webp", "Cache-Control": CACHE } });
    }
    const range = req.headers.get("range");
    if (range) {
      // Nodig zodat video's en audio kunnen spoelen
      const [s, e] = range.replace("bytes=", "").split("-");
      const start = parseInt(s, 10) || 0;
      const end = e ? parseInt(e, 10) : Math.min(start + 4 * 1024 * 1024, stat.size - 1);
      const fh = await fs.open(file, "r");
      const buf = Buffer.alloc(end - start + 1);
      await fh.read(buf, 0, buf.length, start);
      await fh.close();
      return new Response(buf, {
        status: 206,
        headers: {
          "Content-Type": type,
          "Content-Range": `bytes ${start}-${end}/${stat.size}`,
          "Accept-Ranges": "bytes",
          "Content-Length": String(buf.length),
        },
      });
    }
    const data = await fs.readFile(file);
    return new Response(data, {
      headers: { "Content-Type": type, "Accept-Ranges": "bytes", "Cache-Control": "public, max-age=31536000, immutable" },
    });
  } catch {
    return new Response("Niet gevonden", { status: 404 });
  }
}
