"use client";

/** Keep in step with MAX_VIDEO_BYTES in lib/cloudinary.ts. */
export const MAX_VIDEO_MB = 100;
export const MAX_VIDEO_UPLOAD_BYTES = MAX_VIDEO_MB * 1024 * 1024;

/** Cloudinary needs chunks of at least 5MB (except the last one). */
const CHUNK_BYTES = 20 * 1024 * 1024;

type UploadFolder = "projects" | "constructions" | "gallery" | "blog" | "testimonials" | "team" | "banners";

interface SignedUpload {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
  allowedFormats: string;
}

interface CloudinaryResponse {
  secure_url?: string;
  error?: { message?: string };
}

function isSignedUpload(value: unknown): value is SignedUpload {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.cloudName === "string" &&
    typeof v.apiKey === "string" &&
    typeof v.timestamp === "number" &&
    typeof v.signature === "string" &&
    typeof v.folder === "string" &&
    typeof v.allowedFormats === "string"
  );
}

async function getSignature(folder: UploadFolder): Promise<SignedUpload> {
  const res = await fetch("/api/upload/sign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ folder }),
  });
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok || !isSignedUpload(data)) {
    const message =
      typeof data === "object" && data !== null && "message" in data && typeof data.message === "string"
        ? data.message
        : "Could not start the video upload.";
    throw new Error(message);
  }
  return data;
}

/** Sends one chunk with XHR (fetch has no upload progress). */
function sendChunk(
  url: string,
  body: FormData,
  headers: Record<string, string>,
  onChunkProgress: (loaded: number) => void,
): Promise<CloudinaryResponse> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    for (const [key, value] of Object.entries(headers)) xhr.setRequestHeader(key, value);
    xhr.upload.onprogress = (event) => onChunkProgress(event.loaded);
    xhr.onload = () => {
      let parsed: CloudinaryResponse = {};
      try {
        parsed = JSON.parse(xhr.responseText) as CloudinaryResponse;
      } catch {
        // leave empty
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve(parsed);
      else reject(new Error(parsed.error?.message ?? `Video upload failed (HTTP ${xhr.status}).`));
    };
    xhr.onerror = () => reject(new Error("Network error while uploading the video. Please try again."));
    xhr.send(body);
  });
}

/**
 * Uploads a video straight from the browser to Cloudinary in 20MB chunks
 * (our server only signs the request). Resolves with the video's URL.
 */
export async function uploadVideoDirect(
  file: File,
  folder: UploadFolder,
  onProgress?: (percent: number) => void,
): Promise<string> {
  if (file.size === 0) throw new Error(`"${file.name}" is empty.`);
  if (file.size > MAX_VIDEO_UPLOAD_BYTES) {
    throw new Error(`"${file.name}" is larger than ${MAX_VIDEO_MB}MB.`);
  }

  const signed = await getSignature(folder);
  const url = `https://api.cloudinary.com/v1_1/${encodeURIComponent(signed.cloudName)}/video/upload`;
  const uploadId = `upayon-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const total = file.size;
  let result: CloudinaryResponse = {};

  for (let start = 0; start < total; start += CHUNK_BYTES) {
    const end = Math.min(start + CHUNK_BYTES, total);
    const body = new FormData();
    body.append("file", file.slice(start, end), file.name);
    body.append("api_key", signed.apiKey);
    body.append("timestamp", String(signed.timestamp));
    body.append("signature", signed.signature);
    body.append("folder", signed.folder);
    body.append("allowed_formats", signed.allowedFormats);

    result = await sendChunk(
      url,
      body,
      {
        "X-Unique-Upload-Id": uploadId,
        "Content-Range": `bytes ${start}-${end - 1}/${total}`,
      },
      (loaded) => onProgress?.(Math.min(99, Math.round(((start + loaded) / total) * 100))),
    );
  }

  if (!result.secure_url) throw new Error("Cloudinary did not return a video URL.");
  onProgress?.(100);
  return result.secure_url;
}
