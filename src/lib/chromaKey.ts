// src/lib/chromaKey.ts
//
// Generic chroma-key removal. We can't trust gpt-image-1 to honor an exact
// hex (it often drifts to a near-magenta hot pink), so we sample the corners
// of the produced image to detect the actual key color, then key against
// that. Ported from tomo_test/src/lib/chromaKey.ts where the approach is
// confirmed working.
//
// Browser-only (uses canvas APIs). Call after fetching a data URL or blob URL.

export type RGB = [number, number, number];

export interface ChromaKeyOptions {
  hardThreshold?: number;
  softThreshold?: number;
}

export async function detectBackgroundColor(dataUrl: string): Promise<RGB> {
  const img = await loadImage(dataUrl);
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("could not get 2d context");
  ctx.drawImage(img, 0, 0);

  const w = canvas.width;
  const h = canvas.height;
  const sample = 8;
  const corners: RGB[] = [
    sampleAvg(ctx, 0, 0, sample),
    sampleAvg(ctx, w - sample, 0, sample),
    sampleAvg(ctx, 0, h - sample, sample),
    sampleAvg(ctx, w - sample, h - sample, sample),
  ];

  return [
    median(corners.map((c) => c[0])),
    median(corners.map((c) => c[1])),
    median(corners.map((c) => c[2])),
  ];
}

export async function removeBackgroundKey(
  dataUrl: string,
  keyColor: RGB,
  options: ChromaKeyOptions = {}
): Promise<string> {
  const hard = options.hardThreshold ?? 80;
  const soft = options.softThreshold ?? 140;

  const img = await loadImage(dataUrl);
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("could not get 2d context");

  ctx.drawImage(img, 0, 0);
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  const range = Math.max(1, soft - hard);
  const [kr, kg, kb] = keyColor;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    const dr = r - kr;
    const dg = g - kg;
    const db = b - kb;
    const dist = Math.sqrt(dr * dr + dg * dg + db * db);

    if (dist <= hard) {
      data[i + 3] = 0;
    } else if (dist < soft) {
      const t = (dist - hard) / range;
      data[i + 3] = Math.round(255 * t);
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas.toDataURL("image/png");
}

export function rgbToHex([r, g, b]: RGB): string {
  return (
    "#" +
    [r, g, b]
      .map((n) =>
        Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0")
      )
      .join("")
      .toUpperCase()
  );
}

function sampleAvg(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number
): RGB {
  const d = ctx.getImageData(x, y, size, size).data;
  let r = 0,
    g = 0,
    b = 0,
    n = 0;
  for (let i = 0; i < d.length; i += 4) {
    r += d[i];
    g += d[i + 1];
    b += d[i + 2];
    n++;
  }
  return [r / n, g / n, b / n];
}

function median(xs: number[]): number {
  const sorted = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2) return sorted[mid];
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}
