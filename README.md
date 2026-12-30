# PhotoCard Studio

> 100% client-side social media photo enhancer, custom branding frame builder, RGB curves editor, and batch ZIP exporter — zero backend uploads, zero tracking.

![TypeScript](https://img.shields.io/badge/TypeScript-7.1-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8.4-646CFF?logo=vite&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-5.1-6E9F18?logo=vitest&logoColor=white)
![Zero Backend](https://img.shields.io/badge/Privacy-100%25%20Client--Side-10B981)

Originally built to streamline social media delivery-update and customer-review posts for **Biqolpo**, **PhotoCard Studio** has been upgraded into a fast, portfolio-grade browser studio for preparing branded, color-graded photography for Instagram, Facebook, WhatsApp, and stories.

---

## Key Features

### Pro-Studio Editing Workspace
- **Dark & Light Themes**: Persisted design tokens with a refined dot-grid canvas backdrop and bidirectional (`-100..+100`) filled range sliders.
- **Visual Frame Picker**: 16 vector-rendered, resolution-independent frame templates organized with category filter pills (`All`, `Official`, `Delivery`, `Review`, `Minimal`) and live SVG mini previews.
- **Floating Canvas HUD**: Undo/Redo, Zoom (`-` / `Fit` / `+`), **Before/After split comparison slider**, and press-and-hold **Original** preview (`Space`).
- **Magnetic Alignment Guides**: Drag logos and badge capsules freely across the canvas with automatic center-line snapping and cursor-to-center grab offset preservation.
- **Pinned Export Footer**: Multi-format export (`PNG`, `JPG`, `WebP` with quality control) always stays accessible while scrolling editor tabs.

### Branding, Color Grading & Productivity
- **Custom Brand Studio**: Keep Biqolpo presets as one-click defaults or upload your own logo (`PNG`/`SVG`/`WebP`), override frame accent colors with swatches or a color picker, and edit Customer Review badge text (including **Bangla** text support).
- **Social Aspect Ratio Presets**: `Original`, `1:1` (Post), `4:5` (Portrait), `9:16` (Story/Reels), and `16:9` (Wide) with **Smart Crop** or **Blur Fill** backdrop modes.
- **Auto-Enhance & 1-Click Color Presets**: Client-side luminance percentile exposure/contrast/white-balance analysis plus 7 curated presets (*Original*, *Clean Product*, *Warm Studio*, *Crisp Daylight*, *Vibrant Social*, *Matte Editorial*, *B&W Classic*).
- **RGB Tone Curves + Live Histogram**: Monotone cubic spline curves (`RGB`, `Red`, `Green`, `Blue`) overlaid on a real-time translucent RGB/luminance histogram.
- **Undo / Redo & Local Presets**: 50-step coalesced undo/redo history (`Ctrl+Z` / `Ctrl+Shift+Z`) and `localStorage`-persisted custom user presets.
- **Copy to Clipboard**: Paste full-resolution PNG output directly into Facebook, WhatsApp, or Messenger without downloading first.
- **Batch Processing + ZIP Export**: Drop or add multiple photos, preview/switch them in the filmstrip bar, and export all rendered images in one client-side PKZIP archive (zero external ZIP library!).
- **Instant Sample Photos**: Three procedural, studio-lit sample photos let visitors test the full workflow immediately without uploading a file.

---

## Tech Stack

- **Language & Build**: TypeScript 7, Vite 8 (Rolldown), Vanilla DOM/Canvas API
- **Testing**: Vitest 5 (zero browser runtime needed for pure core/image test suite)
- **Format Support**: JPG, PNG, WebP, AVIF, GIF, BMP, SVG + lazy-loaded client-side `heic2any` fallback for HEIC/HEIF
- **Runtime Dependencies**: Only `heic2any` — ZIP packaging, RGB spline LUTs, histogram, auto-enhance, icons, and sample scenes are all lightweight in-house TypeScript modules.

---

## Architecture

```text
src/
├── config/frame-styles.ts      # Frozen defaults, frame registry, swatches, ratio & color presets
├── core/
│   ├── asset-loader.ts         # EXIF-aware image & lazy HEIC/HEIF loader + memory cleanup
│   ├── canvas-utils.ts         # Color parsing & resolution-independent shadow helpers
│   ├── dynamic-frame-renderer.ts # Vector frames, badge capsules, rotation & custom brand text
│   ├── geometry.ts             # Aspect ratios (original/1:1/4:5/9:16/16:9), cover & blur-fill math
│   ├── history.ts              # 50-step coalesced Undo/Redo history manager
│   ├── logo-renderer.ts        # Free-drag & preset logo rendering
│   ├── presets.ts              # Safe localStorage persistence for user presets & theme
│   ├── renderer.ts             # Cached preview pipeline, compare overlays, clipboard & hi-res export
│   ├── sample-photos.ts        # Zero-network procedural studio sample photos
│   └── zip-builder.ts          # In-house IEEE CRC-32 + PKZIP 2.0 STORE archive builder
├── image/
│   ├── auto-enhance.ts         # Percentile luminance & RGB white-balance analyzer
│   ├── curves.ts               # Fritsch-Carlson monotone cubic spline LUT + bounded FIFO cache
│   ├── histogram.ts            # Per-channel RGB & Rec. 709 luma histogram binning
│   └── lut.ts                  # Unified precomposed curves + tonal LUT pipeline
├── styles/app.css              # Dark/Light CSS token design system & responsive studio layout
├── types/index.ts              # Strict shared TypeScript interfaces
├── ui/                         # Controls, curves panel, visual frame thumbnails, icons, upload & HUD
└── main.ts                     # App orchestration, shortcuts, batch queue & toast feedback
```

---

## Keyboard Shortcuts

| Action | Shortcut |
| --- | --- |
| Undo last change | `Ctrl+Z` / `Cmd+Z` |
| Redo change | `Ctrl+Shift+Z` / `Ctrl+Y` |
| Hold to preview Original | `Space` |
| Quick download image | `Ctrl+S` / `Cmd+S` |
| Paste photo from clipboard | `Ctrl+V` / `Cmd+V` |
| Zoom in / out / fit | `+` / `-` / `0` |
| Delete selected curve point | `Delete` / `Backspace` |
| Toggle shortcuts modal | `?` |
| Close menu or modal | `Esc` |

---

## Getting Started

```bash
npm install
npm run dev
```

### Scripts

```bash
npm run typecheck   # Strict TypeScript check (tsc --noEmit)
npm test            # Run all Vitest unit tests
npm run build       # Typecheck and build production bundle to dist/
npm run preview     # Preview production build locally
```

---

## Privacy

All photo decoding, color grading, histogram analysis, branding composition, and ZIP archiving execute strictly inside the browser. Uploaded images never leave your device.
