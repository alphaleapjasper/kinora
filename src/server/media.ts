/**
 * Media store for generated outputs that arrive as bytes (base64 images, TTS audio,
 * Gemini video) or behind an auth header. Files are written under KINORA_MEDIA_DIR
 * (default .data/media) with unguessable names and served by /api/media/[file].
 *
 * Production swaps this for object storage (TECHNICAL_DESIGN.md §13); the
 * interface stays the same: save bytes, get back a URL.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";

export const MEDIA_TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
  mp4: "video/mp4",
  webm: "video/webm",
  mp3: "audio/mpeg",
  wav: "audio/wav",
};

const EXT_FOR_TYPE: Record<string, string> = Object.fromEntries(Object.entries(MEDIA_TYPES).map(([ext, type]) => [type, ext]));
EXT_FOR_TYPE["image/jpg"] = "jpg";
EXT_FOR_TYPE["audio/mp3"] = "mp3";

export const MEDIA_FILE_RE = /^[A-Za-z0-9_-]{22}\.(png|jpg|webp|mp4|webm|mp3|wav)$/;
const MAX_BYTES = 200 * 1024 * 1024;

const mediaDir = () => path.resolve(process.env.KINORA_MEDIA_DIR ?? ".data/media");

export async function saveMedia(bytes: Uint8Array, contentType: string): Promise<string> {
  const ext = EXT_FOR_TYPE[contentType.split(";")[0].trim().toLowerCase()];
  if (!ext) throw new Error(`Unsupported media type ${contentType}`);
  if (bytes.byteLength > MAX_BYTES) throw new Error("Generated file is too large");
  const name = `${randomBytes(16).toString("base64url")}.${ext}`;
  await mkdir(mediaDir(), { recursive: true });
  await writeFile(path.join(mediaDir(), name), bytes);
  return `/api/media/${name}`;
}

export async function readMedia(name: string): Promise<{ bytes: Buffer; type: string } | null> {
  if (!MEDIA_FILE_RE.test(name)) return null;
  try {
    const bytes = await readFile(path.join(mediaDir(), name));
    return { bytes, type: MEDIA_TYPES[name.split(".").pop()!] };
  } catch {
    return null;
  }
}

/** Download a provider output (optionally with an auth header) into the media store. */
export async function ingestUrl(url: string, headers?: Record<string, string>, fallbackType = "video/mp4"): Promise<string> {
  const res = await fetch(url, { headers, redirect: "follow" });
  if (!res.ok) throw new Error(`Couldn't download the result (${res.status})`);
  const type = res.headers.get("content-type")?.split(";")[0] || fallbackType;
  return saveMedia(new Uint8Array(await res.arrayBuffer()), EXT_FOR_TYPE[type] ? type : fallbackType);
}

/** A keyframe as providers can take it: inline data, and a public https URL when there is one. */
export interface InputImage {
  dataUrl?: string;
  publicUrl?: string;
}

/** The best form of a keyframe for providers that take either a URL or inline data. */
export const imageRef = (img: InputImage | undefined): string | undefined => img?.publicUrl ?? img?.dataUrl;

const DATA_IMAGE_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

/**
 * Turn the browser's keyframe reference into something a provider can fetch.
 * Accepts https URLs, inline png/jpeg/webp data and our own /api/media files.
 * Demo keyframes (SVG art) are not real images and are refused.
 */
export async function resolveInputImage(ref: string | undefined, siteUrl?: string): Promise<InputImage | undefined> {
  if (!ref) return undefined;
  if (DATA_IMAGE_RE.test(ref)) return { dataUrl: ref };
  const own = ref.match(/^(?:https?:\/\/[^/]+)?\/api\/media\/([^/?#]+)$/);
  if (own) {
    const m = await readMedia(own[1]);
    if (!m || !m.type.startsWith("image/")) return undefined;
    const publicBase = siteUrl && !/localhost|127\.0\.0\.1/.test(siteUrl) ? siteUrl.replace(/\/+$/, "") : undefined;
    return { dataUrl: `data:${m.type};base64,${m.bytes.toString("base64")}`, publicUrl: publicBase ? `${publicBase}/api/media/${own[1]}` : undefined };
  }
  // A hosted keyframe is passed on by URL; the provider fetches it, never our server (no SSRF).
  if (/^https:\/\/[^\s]+$/.test(ref) && ref.length <= 2048) return { publicUrl: ref };
  return undefined;
}
