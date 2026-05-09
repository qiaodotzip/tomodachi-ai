// scripts/key-trainer.ts
//
// Chroma-keys public/assets/base/trainer.png (the gpt-image-1 raw output with
// a magenta chroma background), trims to the character's bounding box, and
// reframes into a 1024×1536 portrait canvas matching public/assets/base/dev.png
// — the aspect ratio every Resident sprite is rendered at on the island.
//
// Mirrors src/lib/chromaKey.ts (which is browser-only, canvas-based) but runs
// in Node via sharp. Run once, check the output PNG into git, demo-safe per
// PROJECT.md ("Do not regenerate during demo").
//
// Usage:
//   npm run gen-trainer

import sharp from "sharp";
import { existsSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

const INPUT = resolve(process.cwd(), "public/assets/base/trainer.png");
const OUTPUT = resolve(
  process.cwd(),
  "public/assets/characters/personal-trainer.png"
);

const HARD = 80;
const SOFT = 140;
const SAMPLE = 8;

// Final canvas: matches dev.png exactly so the renderer treats both NPCs
// identically. Character is anchored toward the bottom with light padding,
// matching the natural pose of dev.png.
const TARGET_W = 1024;
const TARGET_H = 1536;
const CHAR_HEIGHT_FRAC = 0.86; // character occupies ~86% of canvas height
const CHAR_MAX_WIDTH_FRAC = 0.86; // never wider than 86% of canvas width
const BOTTOM_PADDING_FRAC = 0.04; // ~4% air below the feet

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? (s[mid - 1] + s[mid]) / 2 : s[mid];
}

async function main() {
  if (!existsSync(INPUT)) {
    throw new Error(`Input not found: ${INPUT}`);
  }

  // Drop alpha so we sample/work in pure RGB. The base sprite has a flat
  // magenta background — alpha is meaningless.
  const { data, info } = await sharp(INPUT)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width, height, channels } = info;
  if (channels !== 3) {
    throw new Error(`Expected 3-channel RGB input, got ${channels} channels`);
  }

  // Sample 8x8 from each corner; take median per channel as the key color.
  const corners: Array<[number, number]> = [
    [0, 0],
    [width - SAMPLE, 0],
    [0, height - SAMPLE],
    [width - SAMPLE, height - SAMPLE],
  ];

  const cornerAvg = (sx: number, sy: number): [number, number, number] => {
    let r = 0;
    let g = 0;
    let b = 0;
    let n = 0;
    for (let y = sy; y < sy + SAMPLE; y++) {
      for (let x = sx; x < sx + SAMPLE; x++) {
        const i = (y * width + x) * channels;
        r += data[i];
        g += data[i + 1];
        b += data[i + 2];
        n++;
      }
    }
    return [r / n, g / n, b / n];
  };

  const avgs = corners.map(([x, y]) => cornerAvg(x, y));
  const kr = median(avgs.map((a) => a[0]));
  const kg = median(avgs.map((a) => a[1]));
  const kb = median(avgs.map((a) => a[2]));

  console.log(
    `Detected key color (corner-median): rgb(${kr.toFixed(0)}, ${kg.toFixed(0)}, ${kb.toFixed(0)})`
  );

  // Build RGBA output by computing per-pixel distance to the key color.
  const out = Buffer.alloc(width * height * 4);
  const range = Math.max(1, SOFT - HARD);

  let hardCount = 0;
  let softCount = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * channels;
      const o = (y * width + x) * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      const dr = r - kr;
      const dg = g - kg;
      const db = b - kb;
      const dist = Math.sqrt(dr * dr + dg * dg + db * db);

      let alpha = 255;
      if (dist <= HARD) {
        alpha = 0;
        hardCount++;
      } else if (dist < SOFT) {
        alpha = Math.round(255 * ((dist - HARD) / range));
        softCount++;
      }

      out[o] = r;
      out[o + 1] = g;
      out[o + 2] = b;
      out[o + 3] = alpha;
    }
  }

  const total = width * height;
  console.log(
    `Pixels: ${hardCount} fully transparent, ${softCount} feathered, ${total - hardCount - softCount} opaque (of ${total})`
  );

  if (!existsSync(dirname(OUTPUT))) {
    mkdirSync(dirname(OUTPUT), { recursive: true });
  }

  // Step 1: keyed PNG buffer.
  const keyedPng = await sharp(out, { raw: { width, height, channels: 4 } })
    .png({ compressionLevel: 9 })
    .toBuffer();

  // Step 2: trim transparent borders → tight character bbox.
  const trimmed = await sharp(keyedPng)
    .trim({ background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .toBuffer({ resolveWithObject: true });

  console.log(
    `Trimmed character bbox: ${trimmed.info.width}×${trimmed.info.height} (from ${width}×${height})`
  );

  // Step 3: scale character so it fills CHAR_HEIGHT_FRAC of canvas height,
  // unless that would make it wider than CHAR_MAX_WIDTH_FRAC of canvas width
  // (then height-fit becomes width-fit so the character never overflows).
  const heightTarget = Math.round(TARGET_H * CHAR_HEIGHT_FRAC);
  const heightScaleW = Math.round(
    trimmed.info.width * (heightTarget / trimmed.info.height)
  );
  const widthCap = Math.round(TARGET_W * CHAR_MAX_WIDTH_FRAC);
  let scaledW: number;
  let scaledH: number;
  if (heightScaleW <= widthCap) {
    scaledW = heightScaleW;
    scaledH = heightTarget;
  } else {
    scaledW = widthCap;
    scaledH = Math.round(
      trimmed.info.height * (widthCap / trimmed.info.width)
    );
    console.log(
      `Character is wide; capping width at ${widthCap}px → scaled to ${scaledW}×${scaledH}`
    );
  }

  const resized = await sharp(trimmed.data)
    .resize(scaledW, scaledH, { fit: "fill" })
    .png()
    .toBuffer();

  // Step 4: composite onto a transparent 1024×1536 canvas, horizontally
  // centered, vertically bottom-anchored with BOTTOM_PADDING_FRAC of air.
  const left = Math.round((TARGET_W - scaledW) / 2);
  const top = Math.round(TARGET_H - scaledH - TARGET_H * BOTTOM_PADDING_FRAC);

  await sharp({
    create: {
      width: TARGET_W,
      height: TARGET_H,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([{ input: resized, left, top }])
    .png({ compressionLevel: 9 })
    .toFile(OUTPUT);

  console.log(
    `Wrote ${OUTPUT} (${TARGET_W}×${TARGET_H} canvas; character ${scaledW}×${scaledH} at left=${left} top=${top})`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
