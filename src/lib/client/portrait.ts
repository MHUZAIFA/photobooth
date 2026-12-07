import type { ImageSegmenter, ImageSegmenterResult } from "@mediapipe/tasks-vision";

/**
 * Portrait mode: keeps people sharp and softly blurs what's behind them.
 * Person detection runs on the device (MediaPipe's selfie model); no photo leaves the browser for it.
 * The engine (~4 MB compressed) only downloads the first time someone turns portrait mode on.
 */
const WASM_PATH = "/mediapipe/wasm";
const MODEL_PATH = "/mediapipe/selfie_segmenter.tflite";

interface Segmenters {
  image: ImageSegmenter;
  video: ImageSegmenter;
}

let loading: Promise<Segmenters> | null = null;

/** The engine's own status notes, which it prints as console errors and warnings. Nothing is wrong when they appear. */
const ENGINE_NOTES = [/^INFO: Created TensorFlow Lite/, /^[IW]\d{4} [\d:.]+\s+\d+ \w+\.cc:\d+\]/];

export function isEngineNote(message: unknown): boolean {
  return typeof message === "string" && ENGINE_NOTES.some((re) => re.test(message));
}

let quieted = false;
function quietEngineNotes() {
  if (quieted) return;
  quieted = true;
  for (const level of ["error", "warn", "info", "log"] as const) {
    const original = console[level].bind(console);
    console[level] = (...args: unknown[]) => {
      if (!isEngineNote(args[0])) original(...args);
    };
  }
}

export function loadPortrait(): Promise<Segmenters> {
  quietEngineNotes();
  loading ??= (async () => {
    const { FilesetResolver, ImageSegmenter } = await import("@mediapipe/tasks-vision");
    const files = await FilesetResolver.forVisionTasks(WASM_PATH);
    const make = (runningMode: "IMAGE" | "VIDEO") =>
      ImageSegmenter.createFromOptions(files, {
        baseOptions: { modelAssetPath: MODEL_PATH, delegate: "CPU" },
        runningMode,
        outputConfidenceMasks: true,
        outputCategoryMask: false,
      });
    const [image, video] = await Promise.all([make("IMAGE"), make("VIDEO")]);
    return { image, video };
  })().catch((err) => {
    loading = null;
    throw err;
  });
  return loading;
}

/** Turns "how likely is this pixel a person" into an alpha mask with a soft but clean edge. */
export function personAlpha(confidence: Float32Array, out = new Uint8ClampedArray(confidence.length * 4)): Uint8ClampedArray {
  for (let i = 0; i < confidence.length; i++) {
    const t = Math.min(1, Math.max(0, (confidence[i] - 0.2) / 0.4));
    out[i * 4 + 3] = Math.round(t * t * (3 - 2 * t) * 255);
  }
  return out;
}

function canvas2d(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not available");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  return { canvas, ctx };
}

/** The person mask from a segmentation result, as a small canvas that stretches smoothly. Frees the result. */
function maskFrom(result: ImageSegmenterResult, scratch?: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D }) {
  try {
    const masks = result.confidenceMasks ?? [];
    const mask = masks[masks.length - 1];
    if (!mask) return null;
    const { width, height } = mask;
    const target = scratch && scratch.canvas.width === width && scratch.canvas.height === height ? scratch : canvas2d(width, height);
    const image = target.ctx.createImageData(width, height);
    personAlpha(mask.getAsFloat32Array(), image.data);
    target.ctx.putImageData(image, 0, 0);
    return target;
  } finally {
    result.close();
  }
}

/** How much the background softens: the photo is shrunk by this much and stretched back. Small numbers keep it subtle. */
const BLUR_SHRINK = 12;

/** A gentle background blur made by shrinking and stretching, which every browser does quickly. */
function blurred(source: CanvasImageSource, width: number, height: number) {
  const tiny = canvas2d(Math.max(1, Math.round(width / BLUR_SHRINK)), Math.max(1, Math.round(height / BLUR_SHRINK)));
  tiny.ctx.drawImage(source, 0, 0, tiny.canvas.width, tiny.canvas.height);
  const mid = canvas2d(Math.max(1, Math.round((width * 3) / BLUR_SHRINK)), Math.max(1, Math.round((height * 3) / BLUR_SHRINK)));
  mid.ctx.drawImage(tiny.canvas, 0, 0, mid.canvas.width, mid.canvas.height);
  return mid.canvas;
}

function composite(ctx: CanvasRenderingContext2D, source: CanvasImageSource, mask: HTMLCanvasElement, width: number, height: number) {
  const person = canvas2d(width, height);
  person.ctx.drawImage(source, 0, 0, width, height);
  person.ctx.globalCompositeOperation = "destination-in";
  person.ctx.drawImage(mask, 0, 0, width, height);
  ctx.drawImage(blurred(source, width, height), 0, 0, width, height);
  ctx.drawImage(person.canvas, 0, 0);
}

/** Blurs the background of a finished photo in place, at its full resolution. */
export async function blurBackground(canvas: HTMLCanvasElement): Promise<void> {
  const { image } = await loadPortrait();
  const mask = maskFrom(image.segment(canvas));
  if (!mask) return;
  const original = canvas2d(canvas.width, canvas.height);
  original.ctx.drawImage(canvas, 0, 0);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  composite(ctx, original.canvas, mask.canvas, canvas.width, canvas.height);
}

/** Draws the live camera with the background blurred, so the preview matches the photo. Returns a stop function. */
export function startPortraitPreview(video: HTMLVideoElement, out: HTMLCanvasElement, segmenter: ImageSegmenter): () => void {
  let frame = 0;
  let last = -1;
  const scratch = canvas2d(1, 1);
  const tick = () => {
    frame = requestAnimationFrame(tick);
    if (video.readyState < 2 || !video.videoWidth || video.currentTime === last) return;
    last = video.currentTime;
    const longest = Math.max(video.videoWidth, video.videoHeight);
    const k = Math.min(1, 960 / longest);
    const w = Math.round(video.videoWidth * k);
    const h = Math.round(video.videoHeight * k);
    if (out.width !== w || out.height !== h) {
      out.width = w;
      out.height = h;
    }
    const ctx = out.getContext("2d");
    if (!ctx) return;
    let mask: ReturnType<typeof maskFrom>;
    try {
      mask = maskFrom(segmenter.segmentForVideo(video, performance.now()), scratch);
    } catch {
      return;
    }
    if (mask) composite(ctx, video, mask.canvas, w, h);
  };
  frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
}
