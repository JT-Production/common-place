"use client";
import type { SupabaseClient } from "@supabase/supabase-js";

export const AVATAR_BUCKET = "avatars";
const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];
export const AVATAR_ACCEPT = ACCEPTED.join(",");
const MAX_INPUT = 10 * 1024 * 1024; // originals up to 10MB; we shrink them before upload
const MAX_UPLOAD = 2 * 1024 * 1024; // bucket limit (0002_phase0.sql)
const SIZE = 512;

export function validateAvatar(file: File): string | null {
  if (!ACCEPTED.includes(file.type)) return "Use a JPG, PNG or WebP image.";
  if (file.size > MAX_INPUT) return "That image is over 10MB. Try a smaller one.";
  return null;
}

/**
 * Shrinks an image in the browser before upload: `square` centre-crops (avatars); otherwise the longest side
 * is capped at `max`. Outputs WebP (JPEG fallback). GIFs pass through untouched so animations survive.
 */
export async function prepareImage(file: File, { max, square }: { max: number; square: boolean }): Promise<Blob> {
  if (file.type === "image/gif") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const side = Math.min(bitmap.width, bitmap.height);
    let sx = 0,
      sy = 0,
      sw = bitmap.width,
      sh = bitmap.height,
      w: number,
      h: number;
    if (square) {
      sx = (bitmap.width - side) / 2;
      sy = (bitmap.height - side) / 2;
      sw = sh = side;
      w = h = Math.min(max, side);
    } else {
      const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
      w = Math.round(bitmap.width * scale);
      h = Math.round(bitmap.height * scale);
    }
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, w, h);
    bitmap.close();
    const webp = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.86));
    if (webp && webp.type === "image/webp") return webp;
    const jpeg = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.88));
    if (jpeg) return jpeg;
  } catch {
    /* fall through to the original */
  }
  return file;
}

/** Centre-crops to a square and shrinks to 512px WebP (falls back to the original if the browser can't). */
export const prepareAvatar = (file: File) => prepareImage(file, { max: SIZE, square: true });

/** Demo accounts: keep a small data URL in the browser instead of uploading. */
export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

function storageErrorMessage(message: string) {
  if (/bucket not found/i.test(message))
    return "Photo storage isn't set up yet. Run supabase/migrations/0002_phase0.sql in the Supabase SQL editor.";
  if (/row-level security|unauthorized|jwt/i.test(message)) return "Your session expired. Sign in again to upload.";
  if (/exceeded the maximum|too large|payload/i.test(message)) return "That image is too large (2MB max).";
  if (/mime type/i.test(message)) return "Use a JPG, PNG or WebP image.";
  return message;
}

/**
 * Uploads to avatars/<uid>/<timestamp>.<ext> and removes the user's older photos.
 * Returns the public URL (new file name each time, so browsers and CDNs never show a stale photo).
 */
export async function uploadAvatar(
  sb: SupabaseClient,
  userId: string,
  blob: Blob,
): Promise<{ url: string } | { error: string }> {
  if (blob.size > MAX_UPLOAD) return { error: "That image is too large (2MB max) even after resizing." };
  const ext = blob.type === "image/webp" ? "webp" : blob.type === "image/png" ? "png" : "jpg";
  const path = `${userId}/${Date.now()}.${ext}`;
  const bucket = sb.storage.from(AVATAR_BUCKET);
  const { error } = await bucket.upload(path, blob, {
    contentType: blob.type,
    cacheControl: "31536000",
    upsert: false,
  });
  if (error) return { error: storageErrorMessage(error.message) };
  const { data } = bucket.getPublicUrl(path);
  // Best-effort cleanup of previous photos.
  const { data: files } = await bucket.list(userId, { limit: 100 });
  const old = (files ?? []).map((f) => `${userId}/${f.name}`).filter((p) => p !== path);
  if (old.length) await bucket.remove(old);
  return { url: data.publicUrl };
}

/** Removes every file in the user's avatar folder (used before account deletion). */
export async function removeAllAvatars(sb: SupabaseClient, userId: string) {
  const bucket = sb.storage.from(AVATAR_BUCKET);
  const { data: files } = await bucket.list(userId, { limit: 1000 });
  const paths = (files ?? []).map((f) => `${userId}/${f.name}`);
  if (paths.length) await bucket.remove(paths);
}
