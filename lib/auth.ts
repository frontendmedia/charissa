import "server-only";
import crypto from "crypto";
import { cookies } from "next/headers";

export const COOKIE = "cw_admin";

function secret() {
  return process.env.AUTH_SECRET || `fallback:${process.env.ADMIN_PASSWORD || ""}`;
}

export function makeToken() {
  return crypto.createHmac("sha256", secret()).update("admin-v1").digest("hex");
}

export function checkPassword(pw: string) {
  const real = process.env.ADMIN_PASSWORD;
  if (!real) return false;
  const a = Buffer.from(pw);
  const b = Buffer.from(real);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function isAdmin() {
  if (!process.env.ADMIN_PASSWORD) return false;
  const jar = await cookies();
  const t = jar.get(COOKIE)?.value;
  if (!t) return false;
  const good = makeToken();
  return t.length === good.length && crypto.timingSafeEqual(Buffer.from(t), Buffer.from(good));
}
