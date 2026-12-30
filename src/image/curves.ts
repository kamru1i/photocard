import type { CurvePoint } from "../types/index.ts";

/**
 * Checks if a curve represents a neutral identity diagonal (0->0, 255->255).
 */
export function isCurveIdentity(points: CurvePoint[]): boolean {
  if (points.length !== 2) return false;
  return points[0].x === 0 && points[0].y === 0 && points[1].x === 255 && points[1].y === 255;
}

/**
 * Evaluates a monotone cubic spline (Fritsch-Carlson algorithm) for a set of points
 * and generates an exact 256-entry Look-Up Table (LUT) mapping 0..255 -> 0..255.
 */
export function interpolateCurveToLUT(rawPoints: CurvePoint[]): Uint8ClampedArray {
  const lut = new Uint8ClampedArray(256);

  if (rawPoints.length === 0) {
    for (let i = 0; i < 256; i++) lut[i] = i;
    return lut;
  }

  // Ensure points are sorted by X coordinate and clamped to [0, 255]
  const pts = [...rawPoints]
    .map((p) => ({
      x: Math.min(Math.max(Math.round(p.x), 0), 255),
      y: Math.min(Math.max(Math.round(p.y), 0), 255),
    }))
    .sort((a, b) => a.x - b.x);

  // Remove duplicate X points
  const points: CurvePoint[] = [];
  for (let i = 0; i < pts.length; i++) {
    if (i === 0 || pts[i].x !== pts[i - 1].x) {
      points.push(pts[i]);
    } else {
      // Overwrite with latest Y value for duplicate X
      points[points.length - 1] = pts[i];
    }
  }

  // Ensure left boundary (x=0) and right boundary (x=255) exist
  if (points[0].x > 0) {
    points.unshift({ x: 0, y: points[0].y });
  }
  if (points[points.length - 1].x < 255) {
    points.push({ x: 255, y: points[points.length - 1].y });
  }

  if (points.length === 2 && isCurveIdentity(points)) {
    for (let i = 0; i < 256; i++) lut[i] = i;
    return lut;
  }

  const n = points.length;
  const delta: number[] = new Array(n - 1);
  const m: number[] = new Array(n);

  // 1. Calculate secant slopes
  for (let i = 0; i < n - 1; i++) {
    const dx = points[i + 1].x - points[i].x;
    const dy = points[i + 1].y - points[i].y;
    delta[i] = dx === 0 ? 0 : dy / dx;
  }

  // 2. Initialize internal tangents
  m[0] = delta[0];
  m[n - 1] = delta[n - 2];
  for (let i = 1; i < n - 1; i++) {
    m[i] = (delta[i - 1] + delta[i]) / 2;
  }

  // 3. Fritsch & Carlson monotonicity constraints
  for (let i = 0; i < n - 1; i++) {
    if (delta[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
    } else {
      const alpha = m[i] / delta[i];
      const beta = m[i + 1] / delta[i];
      const dist = alpha * alpha + beta * beta;
      if (dist > 9) {
        const tau = 3 / Math.sqrt(dist);
        m[i] = tau * alpha * delta[i];
        m[i + 1] = tau * beta * delta[i];
      }
    }
  }

  // 4. Sample the spline across 0..255
  let segment = 0;
  for (let x = 0; x < 256; x++) {
    while (segment < n - 2 && x > points[segment + 1].x) {
      segment++;
    }

    const p0 = points[segment];
    const p1 = points[segment + 1];
    const h = p1.x - p0.x;

    if (h === 0) {
      lut[x] = p0.y;
      continue;
    }

    const t = (x - p0.x) / h;
    const t2 = t * t;
    const t3 = t2 * t;

    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;

    const y = h00 * p0.y + h10 * h * m[segment] + h01 * p1.y + h11 * h * m[segment + 1];
    lut[x] = Math.round(Math.min(Math.max(y, 0), 255));
  }

  return lut;
}

// Bounded FIFO cache structure for curve LUTs
const MAX_LUT_CACHE_SIZE = 128;
const lutCache = new Map<string, Uint8ClampedArray>();

export function getCachedCurveLUT(channelName: string, points: CurvePoint[]): Uint8ClampedArray {
  const key = `${channelName}:${points.map((p) => `${p.x},${p.y}`).join(";")}`;
  const existing = lutCache.get(key);
  if (existing) return existing;

  const lut = interpolateCurveToLUT(points);
  if (lutCache.size >= MAX_LUT_CACHE_SIZE) {
    const oldestKey = lutCache.keys().next().value;
    if (oldestKey !== undefined) {
      lutCache.delete(oldestKey);
    }
  }
  lutCache.set(key, lut);
  return lut;
}

export function getCurveLUTCacheSize(): number {
  return lutCache.size;
}

export function clearCurveLUTCache(): void {
  lutCache.clear();
}
