import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { getContent, saveContent } from "@/lib/storage";
import type { Content } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  return NextResponse.json(await getContent());
}

export async function PUT(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Je bent niet (meer) ingelogd. Ga naar /admin." }, { status: 401 });
  try {
    const body = (await req.json()) as Content;
    if (!body?.meta || !body?.timeline) return NextResponse.json({ error: "Ongeldige inhoud" }, { status: 400 });
    await saveContent(body);
    return NextResponse.json({ ok: true, updatedAt: new Date().toISOString() });
  } catch (e) {
    console.error("Opslaan mislukt", e);
    return NextResponse.json({ error: `Opslaan mislukt: ${(e as Error).message}` }, { status: 500 });
  }
}
