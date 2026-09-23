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

// Backwards-compatible alias for any legacy callers
export const loadOverlayAsset = loadLogoAsset;

/**
 * Loads a user-uploaded image file with automatic EXIF orientation handling.
 */
export async function loadSourceImage(file: File): Promise<SourceImage> {
  if (!file.type.startsWith("image/") && !/\.(jpe?g|png|webp|avif|heic|gif)$/i.test(file.name)) {
    throw new Error(`"${file.name}" is not a recognized image format. Please select a valid photo.`);
  }

  // Use createImageBitmap with imageOrientation: "from-image" for correct EXIF rotation
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, {
        imageOrientation: "from-image",
      });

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
        const bitmap = await createImageBitmap(file);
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

  // Fallback to HTMLImageElement
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElementFromUrl(objectUrl);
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
    throw new Error(`Failed to decode image "${file.name}". The file may be corrupted.`);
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
