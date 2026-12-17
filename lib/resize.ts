import "server-only";

/** Verkleint een afbeelding naar een lichte webp (voor snelle laadtijden op telefoons) */
export async function resizeImage(buf: Buffer, width: number): Promise<Buffer | null> {
  try {
    const sharp = (await import("sharp")).default;
    return await sharp(buf, { failOn: "none" })
      .rotate()
      .resize({ width: Math.min(2400, Math.max(200, width)), withoutEnlargement: true })
      .webp({ quality: 78 })
      .toBuffer();
  } catch {
    return null;
  }
}
export const CACHE = "public, max-age=31536000, s-maxage=31536000, immutable";
