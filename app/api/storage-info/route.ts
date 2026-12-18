import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { blobEnabled, blobDirectUpload, blobAccess, onVercel, NO_BLOB } from "@/lib/storage";

export const dynamic = "force-dynamic";

/** Vertelt de beheerpagina hoe er opgeslagen wordt, en test of het werkt */
export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  if (!blobEnabled()) {
    return NextResponse.json({ kind: "local", ok: !onVercel(), error: onVercel() ? NO_BLOB : undefined });
  }
  try {
    const access = await blobAccess();
    return NextResponse.json({ kind: "blob", ok: true, access, direct: blobDirectUpload(), presigned: !blobDirectUpload() && !!process.env.BLOB_STORE_ID });
  } catch (e) {
    return NextResponse.json({ kind: "blob", ok: false, error: (e as Error).message });
  }
}
