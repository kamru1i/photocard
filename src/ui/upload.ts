import type { SourceImage } from "../types/index.ts";
import { disposeSourceImage, loadSourceImage } from "../core/asset-loader.ts";

export interface UploadManagerOptions {
  dropzoneElement: HTMLElement;
  fileInputElement: HTMLInputElement;
  workspaceDropElement?: HTMLElement;
  onImageLoaded: (image: SourceImage) => void;
  onFilesSelected?: (files: File[]) => void;
  onError: (error: string) => void;
}

export class UploadManager {
  private dropzone: HTMLElement;
  private fileInput: HTMLInputElement;
  private workspaceDrop?: HTMLElement;
  private onImageLoaded: (image: SourceImage) => void;
  private onFilesSelected?: (files: File[]) => void;
  private onError: (error: string) => void;
  private currentImage: SourceImage | null = null;
  private loadRequestId = 0;
  private workspaceDragDepth = 0;
  private abortController = new AbortController();

  constructor(options: UploadManagerOptions) {
    this.dropzone = options.dropzoneElement;
    this.fileInput = options.fileInputElement;
    this.workspaceDrop = options.workspaceDropElement;
    this.onImageLoaded = options.onImageLoaded;
    this.onFilesSelected = options.onFilesSelected;
    this.onError = options.onError;

    this.bindEvents();
  }

  public destroy(): void {
    this.abortController.abort();
  }

  private isEditableTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
  }

  private handleFileList(fileList: FileList | null): void {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    if (this.onFilesSelected) {
      this.onFilesSelected(files);
    } else {
      void this.processFile(files[0]);
    }
  }

  private bindEvents(): void {
    const { signal } = this.abortController;

    // Click and keyboard activation on dropzone (ignore clicks on inner sample buttons)
    this.dropzone.addEventListener(
      "click",
      (e) => {
        if ((e.target as HTMLElement)?.closest("[data-sample-id]")) return;
        this.fileInput.click();
      },
      { signal }
    );

    this.dropzone.addEventListener(
      "keydown",
      (e: KeyboardEvent) => {
        if ((e.target as HTMLElement)?.closest("[data-sample-id]")) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          this.fileInput.click();
        }
      },
      { signal }
    );

    // File input change
    this.fileInput.addEventListener(
      "change",
      (e) => {
        const target = e.target as HTMLInputElement;
        this.handleFileList(target.files);
        this.fileInput.value = "";
      },
      { signal }
    );

    // Drag & Drop events on dropzone
    ["dragenter", "dragover"].forEach((eventName) => {
      this.dropzone.addEventListener(
        eventName,
        (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.dropzone.classList.add("drag-over");
        },
        { signal }
      );
    });

    ["dragleave", "dragend", "drop"].forEach((eventName) => {
      this.dropzone.addEventListener(
        eventName,
        (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.dropzone.classList.remove("drag-over");
        },
        { signal }
      );
    });

    this.dropzone.addEventListener(
      "drop",
      (e) => {
        this.handleFileList(e.dataTransfer?.files ?? null);
      },
      { signal }
    );

    // Drag & Drop replacement/batch support directly onto preview workspace
    if (this.workspaceDrop && this.workspaceDrop !== this.dropzone) {
      const ws = this.workspaceDrop;
      ws.addEventListener(
        "dragenter",
        (e) => {
          e.preventDefault();
          this.workspaceDragDepth++;
          ws.classList.add("drag-over");
        },
        { signal }
      );

      ws.addEventListener(
        "dragover",
        (e) => {
          e.preventDefault();
          ws.classList.add("drag-over");
        },
        { signal }
      );

      ws.addEventListener(
        "dragleave",
        (e) => {
          e.preventDefault();
          this.workspaceDragDepth = Math.max(0, this.workspaceDragDepth - 1);
          if (this.workspaceDragDepth === 0) {
            ws.classList.remove("drag-over");
          }
        },
        { signal }
      );

      ws.addEventListener(
        "dragend",
        () => {
          this.workspaceDragDepth = 0;
          ws.classList.remove("drag-over");
        },
        { signal }
      );

      ws.addEventListener(
        "drop",
        (e) => {
          e.preventDefault();
          this.workspaceDragDepth = 0;
          ws.classList.remove("drag-over");
          this.handleFileList(e.dataTransfer?.files ?? null);
        },
        { signal }
      );
    }

    // Window paste handler (ignored inside editable fields)
    window.addEventListener(
      "paste",
      (e: ClipboardEvent) => {
        if (this.isEditableTarget(e.target)) return;
        if (!e.clipboardData) return;
        const pastedFiles: File[] = [];
        const items = e.clipboardData.items;
        for (let i = 0; i < items.length; i++) {
          if (items[i].type.startsWith("image/")) {
            const file = items[i].getAsFile();
            if (file) pastedFiles.push(file);
          }
        }
        if (pastedFiles.length > 0) {
          if (this.onFilesSelected) {
            this.onFilesSelected(pastedFiles);
          } else {
            void this.processFile(pastedFiles[0]);
          }
        }
      },
      { signal }
    );
  }

  public async processFile(file: File): Promise<void> {
    const requestId = ++this.loadRequestId;

    try {
      const newSourceImage = await loadSourceImage(file);
      if (requestId !== this.loadRequestId) {
        disposeSourceImage(newSourceImage);
        return;
      }

      if (this.currentImage) {
        disposeSourceImage(this.currentImage);
      }

      this.currentImage = newSourceImage;
      this.onImageLoaded(newSourceImage);
    } catch (err: unknown) {
      if (requestId !== this.loadRequestId) return;
      const msg = err instanceof Error ? err.message : "Failed to load selected image";
      this.onError(msg);
    }
  }

  public removeImage(): void {
    this.loadRequestId++;
    if (this.currentImage) {
      disposeSourceImage(this.currentImage);
      this.currentImage = null;
    }
  }
}
