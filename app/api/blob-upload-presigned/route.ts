import { NextResponse } from "next/server";
import { handleUploadPresigned, type HandleUploadPresignedBody } from "@vercel/blob/client";
import { issueSignedToken } from "@vercel/blob";
import { isAdmin } from "@/lib/auth";

/** Grote uploads (video's) direct vanuit de browser, als de store via OIDC gekoppeld is (zonder BLOB_READ_WRITE_TOKEN). */
export async function POST(req: Request) {
  const body = (await req.json()) as HandleUploadPresignedBody;
  try {
    const json = await handleUploadPresigned({
      body,
      request: req,
      getSignedToken: async (pathname) => {
        if (!(await isAdmin())) throw new Error("Niet ingelogd");
        if (!pathname.startsWith("media/")) throw new Error("Ongeldige bestandsnaam");
        const opts = {
          allowedContentTypes: ["image/*", "video/*", "audio/*", "application/octet-stream"],
          maximumSizeInBytes: 1024 * 1024 * 1024,
          validUntil: Date.now() + 60 * 60 * 1000,
        };
        const token = await issueSignedToken({ pathname, operations: ["put"], ...opts });
        return { token, urlOptions: { ...opts, addRandomSuffix: false, allowOverwrite: false } };
      },
    });
    return NextResponse.json(json);
  } catch (e) {
    console.error("Presigned upload mislukt", e);
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
