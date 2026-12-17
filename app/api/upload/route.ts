import { NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";
import { isAdmin } from "@/lib/auth";
import { UPLOAD_DIR } from "@/lib/storage";

export const runtime = "nodejs";

/** Lokale upload (zonder Vercel Blob). Bestanden komen in /data/uploads. */
export async function POST(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Geen bestand" }, { status: 400 });
  const ext = (path.extname(file.name) || "").toLowerCase().replace(/[^.a-z0-9]/g, "");
  const name = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}${ext}`;
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  await fs.writeFile(path.join(UPLOAD_DIR, name), Buffer.from(await file.arrayBuffer()));
  return NextResponse.json({ url: `/api/media/${name}` });
}
