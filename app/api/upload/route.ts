import { NextResponse } from "next/server";
import path from "path";
import crypto from "crypto";
import { isAdmin } from "@/lib/auth";
import { storeFile } from "@/lib/storage";

export const runtime = "nodejs";

/** Upload via de server (lokaal, of op Vercel als direct uploaden niet kan; max ±4,5 MB op Vercel) */
export async function POST(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "Geen bestand" }, { status: 400 });
    const ext = (path.extname(file.name) || "").toLowerCase().replace(/[^.a-z0-9]/g, "");
    const name = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}${ext}`;
    const url = await storeFile(name, Buffer.from(await file.arrayBuffer()), file.type || "application/octet-stream");
    return NextResponse.json({ url });
  } catch (e) {
    console.error("Upload mislukt", e);
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
