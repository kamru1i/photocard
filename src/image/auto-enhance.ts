import type { PhotoAdjustments } from "../types/index.ts";

function clampInt(value: number, min: number, max: number): number {
  return Math.round(Math.max(min, Math.min(max, value)));
}

/**
 * Analyzes sampled image luminance and RGB balance to propose natural, conservative,
 * non-clipping photographic enhancements clamped safely to [-45, +45].
 */
export function computeAutoEnhanceAdjustments(imageData: ImageData): PhotoAdjustments {
  const data = imageData.data;
  const totalPixels = Math.floor(data.length / 4);
  if (totalPixels === 0) {
    return {
      brightness: 0,
      contrast: 0,
      saturation: 0,
      warmth: 0,
      tint: 0,
      shadows: 0,
      midtones: 0,
      highlights: 0,
    };
  }

  const lumaBins = new Uint32Array(256);
  let sampleCount = 0;
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let sumSat = 0;

  // Stride every 4th pixel for responsive analysis even on larger buffers
  const stride = Math.max(1, totalPixels > 80000 ? 4 : 2);
  for (let p = 0; p < totalPixels; p += stride) {
    const i = p * 4;
    if (data[i + 3] < 16) continue;
    const rv = data[i];
    const gv = data[i + 1];
    const bv = data[i + 2];

    const lum = Math.min(255, Math.round(0.2126 * rv + 0.7152 * gv + 0.0722 * bv));
    lumaBins[lum]++;
    sumR += rv;
    sumG += gv;
    sumB += bv;

    const maxC = Math.max(rv, gv, bv);
    const minC = Math.min(rv, gv, bv);
    sumSat += maxC > 0 ? (maxC - minC) / maxC : 0;
    sampleCount++;
  }

  if (sampleCount === 0) {
    return {
      brightness: 0,
      contrast: 0,
      saturation: 0,
      warmth: 0,
      tint: 0,
      shadows: 0,
      midtones: 0,
      highlights: 0,
    };
  }

  const percentile = (q: number): number => {
    const target = sampleCount * q;
    let acc = 0;
    for (let i = 0; i < 256; i++) {
      acc += lumaBins[i];
      if (acc >= target) return i;
    }
    return 255;
  };

  const p02 = percentile(0.02);
  const p50 = percentile(0.5);
  const p98 = percentile(0.98);
  const dynamicRange = Math.max(1, p98 - p02);

  // Midtone exposure target around ~128 luminance
  const brightness = clampInt(((128 - p50) / 128) * 42, -32, 36);

  // Expand contrast gently when dynamic range is compressed
  const contrastRaw = dynamicRange < 190 ? ((195 - dynamicRange) / 195) * 42 : 4;
  const contrast = clampInt(contrastRaw, -10, 32);

  // Shadow recovery when blacks are dark/crushed
  const shadows = clampInt(p02 < 32 ? ((42 - p02) / 42) * 32 : 8, -10, 36);

  // Highlight protection when bright regions approach clipping
  const highlights = clampInt(p98 > 228 ? -((p98 - 220) / 35) * 24 : -4, -30, 12);

  // Subtle saturation lift if image looks muted
  const avgSat = sumSat / sampleCount;
  const saturation = clampInt(avgSat < 0.36 ? ((0.38 - avgSat) / 0.38) * 28 : 6, -12, 24);

  // Gentle auto white-balance nudge from average R/G/B channels
  const meanR = sumR / sampleCount;
  const meanG = sumG / sampleCount;
  const meanB = sumB / sampleCount;
  const meanAvg = (meanR + meanG + meanB) / 3;
  const warmth = clampInt(((meanB - meanR) / Math.max(40, meanAvg)) * 28, -16, 16);
  const tint = clampInt(((meanG - meanAvg) / Math.max(40, meanAvg)) * 18, -10, 10);

  return {
    brightness,
    contrast,
    saturation,
    warmth,
    tint,
    shadows,
    midtones: 0,
    highlights,
  };
}
