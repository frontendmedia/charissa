"use client";
import { upload } from "@vercel/blob/client";

export async function uploadFile(
  file: File,
  storage: "blob" | "local",
  onProgress?: (pct: number) => void
): Promise<string> {
  if (storage === "blob") {
    const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const res = await upload(`media/${safe}`, file, {
      access: "public",
      handleUploadUrl: "/api/blob-upload",
      onUploadProgress: (e) => onProgress?.(Math.round(e.percentage)),
    });
    return res.url;
  }
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const fd = new FormData();
    fd.append("file", file);
    xhr.open("POST", "/api/upload");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve(JSON.parse(xhr.responseText).url);
      else reject(new Error(xhr.responseText || "Upload mislukt"));
    };
    xhr.onerror = () => reject(new Error("Upload mislukt"));
    xhr.send(fd);
  });
}
