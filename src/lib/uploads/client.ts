"use client";
import type { UploadIntent } from "./intents";

export type UploadResult = { key: string; size: number; contentType: string; fileName: string };

/**
 * Signs and uploads one file straight to storage (R2 or the local driver),
 * reporting progress 0–1. Throws an Error with a user-facing message.
 */
export async function uploadFile(
  file: File | Blob,
  opts: { intent: UploadIntent; fileName: string; visibility?: string; onProgress?: (p: number) => void },
): Promise<UploadResult> {
  const contentType = file.type || "application/octet-stream";
  const res = await fetch("/api/uploads", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      intent: opts.intent,
      contentType,
      fileName: opts.fileName,
      size: file.size,
      visibility: opts.visibility,
    }),
  });
  const signed = (await res.json().catch(() => ({}))) as {
    key?: string;
    url?: string;
    headers?: Record<string, string>;
    error?: string;
  };
  if (!res.ok || !signed.url || !signed.key) throw new Error(signed.error ?? "Could not start the upload.");

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", signed.url!);
    for (const [k, v] of Object.entries(signed.headers ?? {})) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => e.lengthComputable && opts.onProgress?.(e.loaded / e.total);
    xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error("Upload failed. Please try again.")));
    xhr.onerror = () => reject(new Error("Upload failed. Check your connection and try again."));
    xhr.send(file);
  });
  opts.onProgress?.(1);
  return { key: signed.key, size: file.size, contentType, fileName: opts.fileName };
}

/** Phone photo → ≤0.8 MB, ≤1600 px JPEG (spec §5). Non-images pass through. */
export async function compressImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  const { default: imageCompression } = await import("browser-image-compression");
  const out = await imageCompression(file, {
    maxSizeMB: 0.8,
    maxWidthOrHeight: 1600,
    useWebWorker: true,
    fileType: "image/jpeg",
    initialQuality: 0.8,
  });
  return new File([out], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
}
