export const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];
export const MAX_BYTES = 10 * 1024 * 1024;

export function validateImage(file: File): string | null {
  if (!ACCEPTED.includes(file.type)) return "Please choose a JPEG, PNG or WebP image.";
  if (file.size > MAX_BYTES) return "That image is larger than 10 MB. Try a smaller photo.";
  if (file.size === 0) return "That file is empty.";
  return null;
}

/** Resize to at most `maxDim` px and re-encode as JPEG. On-device Gemini Nano accepts JPEG/PNG only, and smaller images are faster everywhere. */
export async function toJpeg(file: File, maxDim = 1024, quality = 0.85): Promise<Blob> {
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file);
  } catch {
    throw new Error("This image could not be read. It may be corrupted.");
  }
  const scale = Math.min(1, maxDim / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * scale));
  const h = Math.max(1, Math.round(bmp.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Image processing is not available in this browser.");
  ctx.fillStyle = "#fff"; // flatten transparency (PNG/WebP) onto white
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not process the image."))), "image/jpeg", quality),
  );
}
