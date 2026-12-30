import type { SourceImage } from "../types/index.ts";

export interface SamplePhotoSpec {
  id: string;
  label: string;
  sub: string;
  width: number;
  height: number;
}

export const SAMPLE_PHOTOS: readonly SamplePhotoSpec[] = [
  { id: "product-box", label: "Delivery Package", sub: "4:3 Landscape", width: 1600, height: 1200 },
  { id: "coffee-studio", label: "Product Studio", sub: "4:5 Portrait", width: 1200, height: 1500 },
  { id: "lifestyle-card", label: "Social Square", sub: "1:1 Editorial", width: 1400, height: 1400 },
];

function drawFilmGrain(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  let state = seed >>> 0;
  const rand = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
  ctx.save();
  ctx.globalAlpha = 0.035;
  for (let i = 0; i < 6500; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const bright = rand() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgb(${bright},${bright},${bright})`;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.restore();
}

function drawDeliveryPackageScene(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // Warm studio gradient backdrop
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, "#1c2836");
  bg.addColorStop(0.55, "#263847");
  bg.addColorStop(1, "#18232d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Studio softbox key glow
  const glow = ctx.createRadialGradient(w * 0.36, h * 0.24, 40, w * 0.45, h * 0.42, w * 0.68);
  glow.addColorStop(0, "rgba(255, 240, 210, 0.36)");
  glow.addColorStop(0.45, "rgba(16, 185, 129, 0.14)");
  glow.addColorStop(1, "rgba(15, 23, 42, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Studio table surface
  const horizonY = h * 0.64;
  const tableGrad = ctx.createLinearGradient(0, horizonY, 0, h);
  tableGrad.addColorStop(0, "#2f3e4d");
  tableGrad.addColorStop(0.2, "#24323f");
  tableGrad.addColorStop(1, "#141d26");
  ctx.fillStyle = tableGrad;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  // Subtle rim highlight line on horizon
  ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
  ctx.fillRect(0, horizonY, w, 3);

  // Soft contact shadow
  ctx.save();
  ctx.fillStyle = "rgba(4, 10, 18, 0.56)";
  ctx.filter = "blur(28px)";
  ctx.beginPath();
  ctx.ellipse(w * 0.52, horizonY + 130, 390, 96, -0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Isometric kraft delivery box
  const cx = w * 0.5;
  const cy = h * 0.53;

  // Top face
  ctx.beginPath();
  ctx.moveTo(cx, cy - 230);
  ctx.lineTo(cx + 310, cy - 105);
  ctx.lineTo(cx, cy + 25);
  ctx.lineTo(cx - 310, cy - 105);
  ctx.closePath();
  const topGrad = ctx.createLinearGradient(cx - 250, cy - 220, cx + 250, cy + 20);
  topGrad.addColorStop(0, "#e2be8f");
  topGrad.addColorStop(1, "#c99f6d");
  ctx.fillStyle = topGrad;
  ctx.fill();

  // Left face
  ctx.beginPath();
  ctx.moveTo(cx - 310, cy - 105);
  ctx.lineTo(cx, cy + 25);
  ctx.lineTo(cx, cy + 315);
  ctx.lineTo(cx - 310, cy + 170);
  ctx.closePath();
  const leftGrad = ctx.createLinearGradient(cx - 310, cy - 60, cx, cy + 280);
  leftGrad.addColorStop(0, "#be915e");
  leftGrad.addColorStop(1, "#956b3e");
  ctx.fillStyle = leftGrad;
  ctx.fill();

  // Right face
  ctx.beginPath();
  ctx.moveTo(cx + 310, cy - 105);
  ctx.lineTo(cx, cy + 25);
  ctx.lineTo(cx, cy + 315);
  ctx.lineTo(cx + 310, cy + 170);
  ctx.closePath();
  const rightGrad = ctx.createLinearGradient(cx, cy + 25, cx + 310, cy + 180);
  rightGrad.addColorStop(0, "#a87c4b");
  rightGrad.addColorStop(1, "#7b562e");
  ctx.fillStyle = rightGrad;
  ctx.fill();

  // Emerald brand packing tape across top & down left face
  ctx.beginPath();
  ctx.moveTo(cx - 180, cy - 158);
  ctx.lineTo(cx + 130, cy - 30);
  ctx.lineTo(cx + 190, cy - 55);
  ctx.lineTo(cx - 120, cy - 182);
  ctx.closePath();
  ctx.fillStyle = "rgba(0, 200, 83, 0.85)";
  ctx.fill();

  // Shipping label card on right face
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx + 58, cy + 88);
  ctx.lineTo(cx + 255, cy + 2);
  ctx.lineTo(cx + 255, cy + 132);
  ctx.lineTo(cx + 58, cy + 218);
  ctx.closePath();
  ctx.fillStyle = "#f8fafc";
  ctx.fill();

  // Barcode stripes on label
  ctx.strokeStyle = "#1e293b";
  ctx.lineWidth = 4;
  for (let i = 0; i < 14; i++) {
    const t = i / 14;
    const x1 = cx + 82 + t * 145;
    const y1 = cy + 176 - t * 64;
    ctx.beginPath();
    ctx.moveTo(x1, y1 - 38);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  // Green check badge on label
  ctx.fillStyle = "#00c853";
  ctx.beginPath();
  ctx.arc(cx + 115, cy + 100, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(cx + 104, cy + 100);
  ctx.lineTo(cx + 112, cy + 108);
  ctx.lineTo(cx + 128, cy + 92);
  ctx.stroke();
  ctx.restore();

  // Decorative ceramic orb accent to the left
  const orbGrad = ctx.createRadialGradient(w * 0.2, horizonY - 40, 12, w * 0.22, horizonY - 12, 95);
  orbGrad.addColorStop(0, "#ecfdf5");
  orbGrad.addColorStop(0.5, "#34d399");
  orbGrad.addColorStop(1, "#047857");
  ctx.fillStyle = orbGrad;
  ctx.beginPath();
  ctx.arc(w * 0.22, horizonY - 12, 82, 0, Math.PI * 2);
  ctx.fill();

  drawFilmGrain(ctx, w, h, 4219);
}

function drawProductStudioScene(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // Warm editorial beige-terracotta backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "#f5ede3");
  bg.addColorStop(0.58, "#e8d5c2");
  bg.addColorStop(1, "#cbb198");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Diagonal warm window sunlight
  const sun = ctx.createRadialGradient(w * 0.25, h * 0.18, 50, w * 0.45, h * 0.42, w * 0.9);
  sun.addColorStop(0, "rgba(255, 255, 255, 0.72)");
  sun.addColorStop(0.55, "rgba(255, 232, 200, 0.22)");
  sun.addColorStop(1, "rgba(180, 140, 100, 0)");
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, w, h);

  // Architectural arch behind product
  ctx.fillStyle = "#d9c2ab";
  ctx.beginPath();
  ctx.roundRect(w * 0.18, h * 0.16, w * 0.64, h * 0.66, [w * 0.32, w * 0.32, 0, 0]);
  ctx.fill();

  // Marble podium block
  const podiumY = h * 0.72;
  const podiumGrad = ctx.createLinearGradient(w * 0.12, podiumY, w * 0.88, podiumY + 260);
  podiumGrad.addColorStop(0, "#faf6f1");
  podiumGrad.addColorStop(1, "#dfd3c4");
  ctx.fillStyle = podiumGrad;
  ctx.fillRect(w * 0.12, podiumY, w * 0.76, h - podiumY);

  // Contact shadow under artisan bottle
  ctx.save();
  ctx.fillStyle = "rgba(82, 56, 36, 0.32)";
  ctx.filter = "blur(20px)";
  ctx.beginPath();
  ctx.ellipse(w * 0.54, podiumY + 12, 190, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Artisan serum / coffee bottle body
  const bx = w * 0.5 - 125;
  const by = h * 0.37;
  const bw = 250;
  const bh = podiumY - by + 6;
  const bottleGrad = ctx.createLinearGradient(bx, by, bx + bw, by);
  bottleGrad.addColorStop(0, "#102820");
  bottleGrad.addColorStop(0.24, "#1e5c45");
  bottleGrad.addColorStop(0.45, "#0d3828");
  bottleGrad.addColorStop(0.8, "#0b2a1e");
  bottleGrad.addColorStop(1, "#184736");
  ctx.fillStyle = bottleGrad;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, [42, 42, 24, 24]);
  ctx.fill();

  // Specular glass highlight
  ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
  ctx.beginPath();
  ctx.roundRect(bx + 34, by + 34, 20, bh - 80, 10);
  ctx.fill();

  // Cap
  const capGrad = ctx.createLinearGradient(w * 0.5 - 64, 0, w * 0.5 + 64, 0);
  capGrad.addColorStop(0, "#334155");
  capGrad.addColorStop(0.45, "#0f172a");
  capGrad.addColorStop(1, "#1e293b");
  ctx.fillStyle = capGrad;
  ctx.beginPath();
  ctx.roundRect(w * 0.5 - 60, by - 96, 120, 106, 16);
  ctx.fill();

  // Minimalist paper label on bottle
  ctx.fillStyle = "#faf8f4";
  ctx.beginPath();
  ctx.roundRect(bx + 18, by + 135, bw - 36, 235, 10);
  ctx.fill();
  ctx.fillStyle = "#065f46";
  ctx.fillRect(bx + 44, by + 178, 72, 10);
  ctx.fillStyle = "#1e293b";
  ctx.font = "700 40px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText("BOTANIC", bx + 44, by + 242);
  ctx.fillStyle = "#64748b";
  ctx.font = "500 22px system-ui, sans-serif";
  ctx.fillText("STUDIO BLEND", bx + 44, by + 284);
  ctx.fillStyle = "#00c853";
  ctx.fillRect(bx + 44, by + 322, bw - 88, 6);

  drawFilmGrain(ctx, w, h, 8821);
}

function drawSocialSquareScene(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // Deep midnight-indigo modern gradient
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, "#0b1120");
  bg.addColorStop(0.5, "#172554");
  bg.addColorStop(1, "#064e3b");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Soft neon ambient spheres
  const g1 = ctx.createRadialGradient(w * 0.22, h * 0.28, 30, w * 0.22, h * 0.28, w * 0.45);
  g1.addColorStop(0, "rgba(56, 189, 248, 0.5)");
  g1.addColorStop(1, "rgba(56, 189, 248, 0)");
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, w, h);

  const g2 = ctx.createRadialGradient(w * 0.78, h * 0.76, 30, w * 0.78, h * 0.76, w * 0.48);
  g2.addColorStop(0, "rgba(16, 185, 129, 0.55)");
  g2.addColorStop(1, "rgba(16, 185, 129, 0)");
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, w, h);

  // Layered tilted glass cards composition
  ctx.save();
  ctx.translate(w * 0.5, h * 0.52);

  // Back tilted card
  ctx.rotate(-0.12);
  ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
  ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-360, -290, 720, 580, 48);
  ctx.fill();
  ctx.stroke();

  // Foreground geometric watch/disc sculpture
  ctx.rotate(0.12);
  const discGrad = ctx.createRadialGradient(-90, -100, 40, 0, 0, 340);
  discGrad.addColorStop(0, "#e0f2fe");
  discGrad.addColorStop(0.35, "#38bdf8");
  discGrad.addColorStop(0.72, "#0284c7");
  discGrad.addColorStop(1, "#0f172a");
  ctx.fillStyle = discGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 290, 0, Math.PI * 2);
  ctx.fill();

  // Inner metallic ring
  ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(0, 0, 200, 0, Math.PI * 2);
  ctx.stroke();

  // Diagonal emerald accent ribbon
  ctx.fillStyle = "#10b981";
  ctx.beginPath();
  ctx.roundRect(-140, -28, 280, 56, 28);
  ctx.fill();

  ctx.restore();

  // Subtle geometric stars
  ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
  const stars = [
    [w * 0.16, h * 0.18, 12],
    [w * 0.84, h * 0.22, 16],
    [w * 0.82, h * 0.8, 10],
    [w * 0.18, h * 0.82, 14],
  ];
  for (const [sx, sy, sr] of stars) {
    ctx.beginPath();
    ctx.arc(sx, sy, sr * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }

  drawFilmGrain(ctx, w, h, 2026);
}

/**
 * Generates an instant client-side studio-lit sample SourceImage with zero network requests.
 */
export async function generateSampleSourceImage(id: string): Promise<SourceImage> {
  const spec = SAMPLE_PHOTOS.find((s) => s.id === id) ?? SAMPLE_PHOTOS[0];
  const canvas = document.createElement("canvas");
  canvas.width = spec.width;
  canvas.height = spec.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not initialize 2D canvas to create sample photo.");
  }

  if (spec.id === "coffee-studio") {
    drawProductStudioScene(ctx, spec.width, spec.height);
  } else if (spec.id === "lifestyle-card") {
    drawSocialSquareScene(ctx, spec.width, spec.height);
  } else {
    drawDeliveryPackageScene(ctx, spec.width, spec.height);
  }

  if (typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(canvas);
    return {
      bitmap,
      width: spec.width,
      height: spec.height,
      aspectRatio: spec.width / spec.height,
      filename: `sample-${spec.id}.png`,
      mimeType: "image/png",
    };
  }

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) {
    throw new Error("Failed to encode sample photo blob.");
  }
  const objectUrl = URL.createObjectURL(blob);
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("Failed to load generated sample photo."));
    img.src = objectUrl;
  });

  return {
    bitmap: img,
    width: spec.width,
    height: spec.height,
    aspectRatio: spec.width / spec.height,
    filename: `sample-${spec.id}.png`,
    mimeType: "image/png",
    objectUrl,
  };
}
