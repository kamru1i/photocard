import type { LogoAsset, SourceImage } from "../types/index.ts";

/**
 * Loads a transparent logo asset (PNG or SVG) ensuring CORS safety and origin-clean canvas.
 */
export async function loadLogoAsset(
  url: string,
  id = "logo",
  name = "Logo",
  fallbackUrl?: string
): Promise<LogoAsset> {
  const asset: LogoAsset = {
    id,
    name,
    url,
    width: 0,
    height: 0,
    bitmap: null,
    loaded: false,
    loading: true,
    error: null,
  };

  try {
    const res = await fetch(url, { mode: "cors", cache: "force-cache" });
    if (!res.ok) {
      if (fallbackUrl) {
        return loadLogoAsset(fallbackUrl, id, name);
      }
      throw new Error(`Failed to load asset from ${url}: HTTP ${res.status}`);
    }

    const blob = await res.blob();
    const img = await loadImageElementFromBlob(blob);

    asset.width = img.naturalWidth;
    asset.height = img.naturalHeight;
    asset.bitmap = img;
    asset.loaded = true;
    asset.loading = false;
    return asset;
  } catch (err: unknown) {
    if (fallbackUrl) {
      try {
        return await loadLogoAsset(fallbackUrl, id, name);
      } catch {}
    }

    const msg = err instanceof Error ? err.message : "Failed to load logo asset";
    asset.loading = false;
    asset.error = msg;
    return asset;
  }
}

/**
 * Loads a user-uploaded image file with automatic EXIF orientation handling
 * and full client-side HEIC/HEIF decoding fallback.
 */
export async function loadSourceImage(file: File): Promise<SourceImage> {
  const isHeic =
    /\.(heic|heif)$/i.test(file.name) ||
    file.type.toLowerCase().includes("heic") ||
    file.type.toLowerCase().includes("heif");

  if (
    !file.type.startsWith("image/") &&
    !isHeic &&
    !/\.(jpe?g|png|webp|avif|heic|heif|gif|bmp|tiff?|svg)$/i.test(file.name)
  ) {
    throw new Error(`"${file.name}" is not a recognized image format. Please select a valid photo.`);
  }

  let targetBlob: Blob = file;

  // Try native browser decode first (Safari supports HEIC natively; Chrome/Firefox use fallback)
  if (!isHeic && typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(targetBlob, {
        imageOrientation: "from-image",
      });
      validateBitmapDimensions(bitmap, file.name);

      return {
        bitmap,
        width: bitmap.width,
        height: bitmap.height,
        aspectRatio: bitmap.width / bitmap.height,
        filename: file.name,
        mimeType: file.type || "image/png",
      };
    } catch {
      try {
        const bitmap = await createImageBitmap(targetBlob);
        validateBitmapDimensions(bitmap, file.name);
        return {
          bitmap,
          width: bitmap.width,
          height: bitmap.height,
          aspectRatio: bitmap.width / bitmap.height,
          filename: file.name,
          mimeType: file.type || "image/png",
        };
      } catch {}
    }
  }

  // If HEIC/HEIF or native decode failed, try native decode once and fallback to client-side heic2any
  if (isHeic) {
    if (typeof createImageBitmap === "function") {
      try {
        const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
        validateBitmapDimensions(bitmap, file.name);
        return {
          bitmap,
          width: bitmap.width,
          height: bitmap.height,
          aspectRatio: bitmap.width / bitmap.height,
          filename: file.name,
          mimeType: "image/heic",
        };
      } catch {}
    }

    try {
      const heicModule = await import("heic2any");
      const heic2any = heicModule.default || heicModule;
      const converted = await heic2any({
        blob: file,
        toType: "image/png",
        quality: 1.0,
      });
      targetBlob = Array.isArray(converted) ? converted[0] : converted;

      if (typeof createImageBitmap === "function") {
        const bitmap = await createImageBitmap(targetBlob);
        validateBitmapDimensions(bitmap, file.name);
        return {
          bitmap,
          width: bitmap.width,
          height: bitmap.height,
          aspectRatio: bitmap.width / bitmap.height,
          filename: file.name,
          mimeType: "image/png",
        };
      }
    } catch (heicErr) {
      console.warn("HEIC fallback conversion warning:", heicErr);
    }
  }

  // Fallback to HTMLImageElement
  const objectUrl = URL.createObjectURL(targetBlob);
  try {
    const img = await loadImageElementFromUrl(objectUrl);
    if (img.naturalWidth <= 0 || img.naturalHeight <= 0) {
      throw new Error(`Image "${file.name}" decoded with invalid dimensions (${img.naturalWidth}×${img.naturalHeight}).`);
    }
    return {
      bitmap: img,
      width: img.naturalWidth,
      height: img.naturalHeight,
      aspectRatio: img.naturalWidth / img.naturalHeight,
      filename: file.name,
      mimeType: file.type || "image/png",
      objectUrl,
    };
  } catch {
    URL.revokeObjectURL(objectUrl);
    throw new Error(`Failed to decode image "${file.name}". Please ensure it is a valid JPG, PNG, WEBP, or HEIC image.`);
  }
}

function validateBitmapDimensions(bitmap: ImageBitmap, filename: string): void {
  if (bitmap.width <= 0 || bitmap.height <= 0) {
    try {
      bitmap.close();
    } catch {}
    throw new Error(`Image "${filename}" decoded with invalid dimensions (${bitmap.width}×${bitmap.height}).`);
  }
}

export function disposeSourceImage(img: SourceImage | null): void {
  if (!img) return;

  if (img.bitmap && typeof (img.bitmap as ImageBitmap).close === "function") {
    try {
      (img.bitmap as ImageBitmap).close();
    } catch {}
  }

  if (img.objectUrl) {
    try {
      URL.revokeObjectURL(img.objectUrl);
    } catch {}
  }
}

function loadImageElementFromBlob(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Image element failed to decode blob"));
    };
    img.src = url;
  });
}

function loadImageElementFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image from URL: ${url}`));
    img.src = url;
  });
}
