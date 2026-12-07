import { fitWithin } from "./geometry";

/** Longest edge we keep: 4K, so a photo stays sharp even in a 600 dpi download. */
export const MAX_PHOTO_EDGE = 3840;
/** Below this, shrinking a photo to fit the upload limit would cost more detail than it saves. */
const MIN_PHOTO_EDGE = 1800;
export const MAX_INPUT_BYTES = 30 * 1024 * 1024;
/** Under the 4.5 MB request limit of our host, with room for headers. */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const QUALITIES = [0.92, 0.88, 0.84];

export interface PreparedPhoto {
  blob: Blob;
  width: number;
  height: number;
}

export class PhotoError extends Error {}

type Source = CanvasImageSource & { width?: number; height?: number };
interface Region {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Sizes to pass through on the way down. Halving one step at a time keeps fine detail
 * that a single big jump blurs or turns jagged.
 */
export function downscaleSteps(width: number, height: number, target: { width: number; height: number }): { width: number; height: number }[] {
  const steps: { width: number; height: number }[] = [];
  let w = width;
  let h = height;
  while (w / 2 >= target.width && h / 2 >= target.height && (w / 2 > target.width || h / 2 > target.height)) {
    w = Math.round(w / 2);
    h = Math.round(h / 2);
    steps.push({ width: w, height: h });
  }
  steps.push(target);
  return steps;
}

/** The middle of a picture cut to the given shape, so a still matches what the preview showed. */
export function centerCrop(width: number, height: number, aspect: number): Region {
  if (width / height > aspect) {
    const w = Math.round(height * aspect);
    return { x: Math.round((width - w) / 2), y: 0, width: w, height };
  }
  const h = Math.round(width / aspect);
  return { x: 0, y: Math.round((height - h) / 2), width, height: h };
}

function canvas2d(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new PhotoError("Your browser couldn't process the photo.");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  return { canvas, ctx };
}

/** Draws a region of the source at the target size, mirrored if asked, shrinking in steps. */
function render(source: Source, region: Region, target: { width: number; height: number }, mirror: boolean): HTMLCanvasElement {
  let current: CanvasImageSource = source;
  let from: Region = region;
  const steps = downscaleSteps(region.width, region.height, target);
  let out: HTMLCanvasElement | null = null;
  steps.forEach((size, i) => {
    const { canvas, ctx } = canvas2d(size.width, size.height);
    if (mirror && i === 0) {
      ctx.translate(size.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(current, from.x, from.y, from.width, from.height, 0, 0, size.width, size.height);
    current = canvas;
    from = { x: 0, y: 0, width: size.width, height: size.height };
    out = canvas;
  });
  return out!;
}

function canvasToJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new PhotoError("Couldn't encode the photo."))), "image/jpeg", quality));
}

/**
 * The last step of the pipeline: the best JPEG that fits the upload limit.
 * Quality drops only a little; after that the photo is made slightly smaller instead,
 * which keeps it looking cleaner than heavy compression would.
 */
/** An extra step on the full-size photo before it's saved, such as portrait mode's background blur. */
export type PhotoStep = (canvas: HTMLCanvasElement) => Promise<void>;

async function encode(source: Source, region: Region, mirror: boolean, step?: PhotoStep): Promise<PreparedPhoto> {
  let size = fitWithin(region.width, region.height, MAX_PHOTO_EDGE);
  for (;;) {
    const canvas = render(source, region, size, mirror);
    if (step) await step(canvas);
    for (const q of QUALITIES) {
      const blob = await canvasToJpeg(canvas, q);
      if (blob.size <= MAX_UPLOAD_BYTES) return { blob, width: size.width, height: size.height };
    }
    const longest = Math.max(size.width, size.height);
    if (longest <= MIN_PHOTO_EDGE) throw new PhotoError("That photo is too detailed to save. Try a different one.");
    size = fitWithin(size.width, size.height, Math.max(MIN_PHOTO_EDGE, Math.round(longest * 0.85)));
  }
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
  try {
    return await encode(bitmap, { x: 0, y: 0, width: bitmap.width, height: bitmap.height }, false);
  } finally {
    bitmap.close();
  }
}

interface StillCamera {
  takePhoto(): Promise<Blob>;
}
type StillCameraCtor = new (track: MediaStreamTrack) => StillCamera;

/**
 * A full-resolution still from the camera sensor where the browser offers one
 * (Chrome and Android), cut to the preview's shape. Null when it isn't available
 * or doesn't match the preview, so the caller uses the video frame instead.
 */
async function takeStill(track: MediaStreamTrack, video: HTMLVideoElement): Promise<ImageBitmap | null> {
  const Ctor = (window as unknown as { ImageCapture?: StillCameraCtor }).ImageCapture;
  if (!Ctor || track.readyState !== "live") return null;
  try {
    const blob = await Promise.race([new Ctor(track).takePhoto(), new Promise<never>((_, reject) => setTimeout(() => reject(new Error("slow")), 2500))]);
    const bitmap = await createImageBitmap(blob, { imageOrientation: "from-image" });
    const sameWay = bitmap.width >= bitmap.height === video.videoWidth >= video.videoHeight;
    if (!sameWay || bitmap.width <= video.videoWidth) {
      bitmap.close();
      return null;
    }
    return bitmap;
  } catch {
    return null;
  }
}

/**
 * Takes the photo, mirrored like a mirror if asked. Uses the sharpest source available:
 * a sensor still when the browser has one, otherwise the live video frame.
 */
export async function captureVideoFrame(
  video: HTMLVideoElement,
  { mirror, track, step }: { mirror: boolean; track?: MediaStreamTrack | null; step?: PhotoStep },
): Promise<PreparedPhoto> {
  const still = track ? await takeStill(track, video) : null;
  if (still) {
    try {
      return await encode(still, centerCrop(still.width, still.height, video.videoWidth / video.videoHeight), mirror, step);
    } finally {
      still.close();
    }
  }
  return encode(video, { x: 0, y: 0, width: video.videoWidth, height: video.videoHeight }, mirror, step);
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
