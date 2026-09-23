import type { FrameAsset, FrameConfig, SourceImage } from "../types/index.ts";

/**
 * Loads a frame overlay image safely, ensuring CORS-safety, origin-cleanliness,
 * and automatic intrinsic dimension detection.
 */
export async function loadFrameAsset(config: FrameConfig): Promise<FrameAsset> {
  const asset: FrameAsset = {
    id: config.id,
    name: config.name,
    url: config.url,
    width: 0,
    height: 0,
    aspectRatio: 1,
    bitmap: null,
    loaded: false,
    loading: true,
    error: null,
  };

  try {
    // 1. Prefer fetch + Blob + createImageBitmap for maximum CORS safety & origin-clean canvas
    const response = await fetch(config.url, {
      mode: "cors",
      cache: "force-cache",
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: Failed to load frame (${response.statusText || "Not found"})`);
    }

    const blob = await response.blob();
    if (blob.size === 0) {
      throw new Error("Frame asset file is empty");
    }

    let bitmap: ImageBitmap | HTMLImageElement;
    let width = 0;
    let height = 0;

    if (typeof createImageBitmap === "function") {
      try {
        bitmap = await createImageBitmap(blob);
        width = bitmap.width;
        height = bitmap.height;
      } catch (err) {
        // Fallback to Image element if createImageBitmap rejects
        bitmap = await loadImageElementFromBlob(blob);
        width = (bitmap as HTMLImageElement).naturalWidth;
        height = (bitmap as HTMLImageElement).naturalHeight;
      }
    } else {
      bitmap = await loadImageElementFromBlob(blob);
      width = (bitmap as HTMLImageElement).naturalWidth;
      height = (bitmap as HTMLImageElement).naturalHeight;
    }

    if (width <= 0 || height <= 0) {
      throw new Error("Invalid frame dimensions detected");
    }

    asset.width = width;
    asset.height = height;
    asset.aspectRatio = width / height;
    asset.bitmap = bitmap;
    asset.loaded = true;
    asset.loading = false;
    asset.error = null;
    return asset;
  } catch (err: unknown) {
    // Attempt fallback with standard HTMLImageElement with crossOrigin = "anonymous"
    try {
      const img = await loadImageElementFromUrl(config.url);
      asset.width = img.naturalWidth;
      asset.height = img.naturalHeight;
      asset.aspectRatio = img.naturalWidth / img.naturalHeight;
      asset.bitmap = img;
      asset.loaded = true;
      asset.loading = false;
      asset.error = null;
      return asset;
    } catch {
      const message = err instanceof Error ? err.message : "Failed to load frame asset";
      asset.loading = false;
      asset.loaded = false;
      asset.error = message;
      return asset;
    }
  }
}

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
    } catch (e) {
      // Some browsers might not support the options parameter; try without options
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
      } catch {
        // Fallback to Image element
      }
    }
  }

  // Fallback path: HTMLImageElement with object URL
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
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw new Error(`Failed to decode image "${file.name}". The file may be corrupted.`);
  }
}

/**
 * Releases memory resources associated with a SourceImage.
 */
export function disposeSourceImage(img: SourceImage | null): void {
  if (!img) return;

  if (img.bitmap && typeof (img.bitmap as ImageBitmap).close === "function") {
    try {
      (img.bitmap as ImageBitmap).close();
    } catch {
      // Already closed
    }
  }

  if (img.objectUrl) {
    try {
      URL.revokeObjectURL(img.objectUrl);
    } catch {
      // Ignored
    }
  }
}

/**
 * Helper to load HTMLImageElement from a Blob.
 */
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

/**
 * Helper to load HTMLImageElement from a URL.
 */
function loadImageElementFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image from URL: ${url}`));
    img.src = url;
  });
}
