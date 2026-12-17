import { NextResponse } from "next/server";
import { checkPassword, makeToken, COOKIE } from "@/lib/auth";

export async function POST(req: Request) {
  const { password } = await req.json().catch(() => ({ password: "" }));
  if (!process.env.ADMIN_PASSWORD) {
    return NextResponse.json({ error: "ADMIN_PASSWORD is nog niet ingesteld op de server." }, { status: 500 });
  }
  if (!checkPassword(String(password || ""))) {
    await new Promise((r) => setTimeout(r, 600));
    return NextResponse.json({ error: "Verkeerd wachtwoord" }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, makeToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 60,
  });
  return res;
}
