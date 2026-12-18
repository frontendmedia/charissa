"use client";
import { upload, uploadPresigned } from "@vercel/blob/client";

type Info = { kind: "local" | "blob"; ok: boolean; access?: "public" | "private"; direct?: boolean; presigned?: boolean; error?: string };
let infoPromise: Promise<Info> | null = null;
export function storageInfo(): Promise<Info> {
  if (!infoPromise) {
    infoPromise = fetch("/api/storage-info")
      .then((r) => r.json())
      .catch(() => ({ kind: "local", ok: false, error: "Kon opslag niet controleren" }));
    infoPromise.then((i) => !i.ok && (infoPromise = null));
  }
  return infoPromise;
}

function serverUpload(file: File, onProgress?: (pct: number) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const fd = new FormData();
    fd.append("file", file);
    xhr.open("POST", "/api/upload");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      let j: { url?: string; error?: string } = {};
      try {
        j = JSON.parse(xhr.responseText);
      } catch {}
      if (xhr.status >= 200 && xhr.status < 300 && j.url) resolve(j.url);
      else if (xhr.status === 413) reject(new Error("Bestand is te groot om via de server te uploaden (max ±4,5 MB). Zet BLOB_READ_WRITE_TOKEN in Vercel voor grote bestanden."));
      else reject(new Error(j.error || `Upload mislukt (${xhr.status})`));
    };
    xhr.onerror = () => reject(new Error("Upload mislukt (geen verbinding)"));
    xhr.send(fd);
  });
}

/** Grote telefoonfoto's eerst verkleinen (max 2000px, jpg) zodat de site snel laadt */
async function compress(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.type.includes("gif") || file.size < 600 * 1024) return file;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions);
    const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * scale);
    const h = Math.round(bmp.height * scale);
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    cv.getContext("2d")!.drawImage(bmp, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((r) => cv.toBlob(r, "image/jpeg", 0.85));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}

export async function uploadFile(original: File, _storage: "blob" | "local", onProgress?: (pct: number) => void): Promise<string> {
  const file = await compress(original);
  const info = await storageInfo();
  if (!info.ok) throw new Error(info.error || "Opslag werkt niet");
  if (info.kind === "blob" && info.direct) {
    const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const access = info.access || "public";
    const res = await upload(`media/${safe}`, file, {
      access,
      handleUploadUrl: "/api/blob-upload",
      onUploadProgress: (e) => onProgress?.(Math.round(e.percentage)),
    });
    return access === "public" ? res.url : `/api/blob-media?p=${encodeURIComponent(res.pathname)}`;
  }
  if (info.kind === "blob" && info.presigned) {
    const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const access = info.access || "public";
    const pathname = `media/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safe}`;
    try {
      const res = await uploadPresigned(pathname, file, {
        access,
        handleUploadUrl: "/api/blob-upload-presigned",
        multipart: file.size > 25 * 1024 * 1024,
        contentType: file.type || undefined,
        onUploadProgress: (e) => onProgress?.(Math.round(e.percentage)),
      });
      return access === "public" ? res.url : `/api/blob-media?p=${encodeURIComponent(res.pathname)}`;
    } catch (e) {
      // kleine bestanden kunnen ook nog via de server
      if (file.size < 4 * 1024 * 1024) return serverUpload(file, onProgress);
      throw e;
    }
  }
  return serverUpload(file, onProgress);
}
