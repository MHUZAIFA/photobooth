import { fitWithin } from "./geometry";

/** Longest edge we keep. Plenty for a 300 dpi print square, small enough to upload quickly. */
export const MAX_PHOTO_EDGE = 1800;
export const MAX_INPUT_BYTES = 30 * 1024 * 1024;
export const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;
export const ACCEPTED_INPUT_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "image/gif"];

export interface PreparedPhoto {
  blob: Blob;
  width: number;
  height: number;
}

export class PhotoError extends Error {}

function canvasToJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new PhotoError("Couldn't encode the photo."))), "image/jpeg", quality),
  );
}

async function encodeUnderLimit(canvas: HTMLCanvasElement): Promise<Blob> {
  for (const q of [0.88, 0.8, 0.7, 0.6]) {
    const blob = await canvasToJpeg(canvas, q);
    if (blob.size <= MAX_UPLOAD_BYTES) return blob;
  }
  throw new PhotoError("That photo is too detailed to save. Try a different one.");
}

/**
 * Resizes and re-encodes a photo on the device. Re-encoding through a canvas
 * also drops EXIF metadata such as GPS location, so nothing personal tags along.
 */
export async function prepareImageFile(file: Blob): Promise<PreparedPhoto> {
  if (file.size > MAX_INPUT_BYTES) throw new PhotoError("That file is over 30 MB. Try a smaller photo.");
  if (file.type && !file.type.startsWith("image/")) throw new PhotoError("That doesn't look like a photo.");

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new PhotoError("We couldn't open that photo. JPG, PNG and WebP work best.");
  }
  const size = fitWithin(bitmap.width, bitmap.height, MAX_PHOTO_EDGE);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new PhotoError("Your browser couldn't process the photo.");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, size.width, size.height);
  bitmap.close();
  return { blob: await encodeUnderLimit(canvas), width: size.width, height: size.height };
}

/** Grabs the current camera frame, mirrored like a mirror if asked. */
export async function captureVideoFrame(video: HTMLVideoElement, mirror: boolean): Promise<PreparedPhoto> {
  const size = fitWithin(video.videoWidth, video.videoHeight, MAX_PHOTO_EDGE);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new PhotoError("Your browser couldn't capture the photo.");
  if (mirror) {
    ctx.translate(size.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(video, 0, 0, size.width, size.height);
  return { blob: await encodeUnderLimit(canvas), width: size.width, height: size.height };
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new PhotoError("Couldn't load the photo."));
    img.src = src;
  });
}

/** JPEG files always start with FF D8 FF. Shared by client and server checks. */
export function looksLikeJpeg(bytes: Uint8Array): boolean {
  return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}
