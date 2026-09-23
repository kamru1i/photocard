import type { SourceImage } from "../types/index.ts";
import { disposeSourceImage, loadSourceImage } from "../core/asset-loader.ts";

export interface UploadManagerOptions {
  dropzoneElement: HTMLElement;
  fileInputElement: HTMLInputElement;
  onImageLoaded: (image: SourceImage) => void;
  onError: (error: string) => void;
}

export class UploadManager {
  private dropzone: HTMLElement;
  private fileInput: HTMLInputElement;
  private onImageLoaded: (image: SourceImage) => void;
  private onError: (error: string) => void;
  private currentImage: SourceImage | null = null;

  constructor(options: UploadManagerOptions) {
    this.dropzone = options.dropzoneElement;
    this.fileInput = options.fileInputElement;
    this.onImageLoaded = options.onImageLoaded;
    this.onError = options.onError;

    this.bindEvents();
  }

  private bindEvents(): void {
    // Click to open file picker
    this.dropzone.addEventListener("click", () => {
      this.fileInput.click();
    });

    // File input change
    this.fileInput.addEventListener("change", (e) => {
      const target = e.target as HTMLInputElement;
      if (target.files && target.files.length > 0) {
        this.processFile(target.files[0]);
      }
      // Reset input value so re-selecting same file triggers change
      this.fileInput.value = "";
    });

    // Drag & Drop events
    ["dragenter", "dragover"].forEach((eventName) => {
      this.dropzone.addEventListener(eventName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.dropzone.classList.add("drag-over");
      });
    });

    ["dragleave", "dragend", "drop"].forEach((eventName) => {
      this.dropzone.addEventListener(eventName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.dropzone.classList.remove("drag-over");
      });
    });

    this.dropzone.addEventListener("drop", (e) => {
      const dataTransfer = e.dataTransfer;
      if (dataTransfer && dataTransfer.files && dataTransfer.files.length > 0) {
        this.processFile(dataTransfer.files[0]);
      }
    });

    // Window paste handler (e.g. paste screenshot directly)
    window.addEventListener("paste", (e: ClipboardEvent) => {
      if (!e.clipboardData) return;
      const items = e.clipboardData.items;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith("image/")) {
          const file = items[i].getAsFile();
          if (file) {
            this.processFile(file);
            break;
          }
        }
      }
    });
  }

  public async processFile(file: File): Promise<void> {
    try {
      // Decode image with EXIF orientation handling
      const newSourceImage = await loadSourceImage(file);

      // Clean up previous image memory
      if (this.currentImage) {
        disposeSourceImage(this.currentImage);
      }

      this.currentImage = newSourceImage;
      this.onImageLoaded(newSourceImage);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load selected image";
      this.onError(msg);
    }
  }

  public removeImage(): void {
    if (this.currentImage) {
      disposeSourceImage(this.currentImage);
      this.currentImage = null;
    }
  }
}
