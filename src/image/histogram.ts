import type { HistogramData } from "../types/index.ts";

/**
 * Computes per-channel RGB and Rec. 709 luminance histograms from ImageData.
 * Calculates maxVal across interior bins [2..253] (with full-range fallback)
 * so extreme clipped blacks/whites do not visually flatten the midtone curve.
 */
export function computeHistogramFromImageData(imageData: ImageData): HistogramData {
  const r = new Uint32Array(256);
  const g = new Uint32Array(256);
  const b = new Uint32Array(256);
  const luma = new Uint32Array(256);

  const data = imageData.data;
  const len = data.length;

  for (let i = 0; i < len; i += 4) {
    if (data[i + 3] === 0) continue;
    const rv = data[i];
    const gv = data[i + 1];
    const bv = data[i + 2];
    const lv = Math.min(255, Math.round(0.2126 * rv + 0.7152 * gv + 0.0722 * bv));

    r[rv]++;
    g[gv]++;
    b[bv]++;
    luma[lv]++;
  }

  let maxVal = 0;
  for (let i = 2; i <= 253; i++) {
    if (r[i] > maxVal) maxVal = r[i];
    if (g[i] > maxVal) maxVal = g[i];
    if (b[i] > maxVal) maxVal = b[i];
    if (luma[i] > maxVal) maxVal = luma[i];
  }

  if (maxVal === 0) {
    for (let i = 0; i < 256; i++) {
      if (r[i] > maxVal) maxVal = r[i];
      if (g[i] > maxVal) maxVal = g[i];
      if (b[i] > maxVal) maxVal = b[i];
      if (luma[i] > maxVal) maxVal = luma[i];
    }
  }

  return { r, g, b, luma, maxVal: Math.max(1, maxVal) };
}
