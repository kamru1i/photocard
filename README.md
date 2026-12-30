<div align="center">

# PhotoCard Studio

**A 100% client-side social media photo studio for color grading, custom vector branding frames, RGB tone curves, and batch ZIP export — built with zero frontend frameworks and zero backend uploads.**

Demonstrates real-world browser engineering: HTML5 Canvas 2D compositing pipelines, Fritsch–Carlson monotone cubic spline LUTs, live RGB histogram analysis, an in-house PKZIP STORE archive builder, and strict TypeScript modular architecture.

<p>
  <img src="https://img.shields.io/badge/TypeScript-7.1.2-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 7.1.2" />
  <img src="https://img.shields.io/badge/Vite-8.4.6-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 8.4.6" />
  <img src="https://img.shields.io/badge/Vitest-5.1.2_(141_tests)-6E9F18?style=flat-square&logo=vitest&logoColor=white" alt="Vitest 5.1.2 — 141 passing tests" />
  <img src="https://img.shields.io/badge/Hosted_on-Vercel-000000?style=flat-square&logo=vercel&logoColor=white" alt="Hosted on Vercel" />
  <img src="https://img.shields.io/badge/npm_audit-0_vulnerabilities-10B981?style=flat-square&logo=npm&logoColor=white" alt="npm audit: 0 vulnerabilities" />
</p>

<p>
  <strong><a href="https://photocard-five.vercel.app">Live App</a></strong>
  &nbsp;·&nbsp;
  <strong><a href="https://github.com/kamru1i/photocard">GitHub Repository</a></strong>
</p>

</div>

<p align="center">
  <img src="docs/preview.png" alt="PhotoCard Studio — Live Desktop Preview" width="100%" />
</p>

> **30-Second Reviewer Quick Tour**
> 1. Open **[photocard-five.vercel.app](https://photocard-five.vercel.app)** — no sign-up, login, or file upload needed.
> 2. Click **Delivery Package** (`4:3`), **Product Studio** (`4:5`), or **Social Square** (`1:1`) on the dropzone to load a procedural studio sample photo instantly.
> 3. Under **Frame & Brand**, filter by **Review**, select **Review Official**, swap accent colors in **Brand Studio**, and edit the badge text (including Bangla text such as `গ্রাহক রিভিউ`) — drag badges freely to feel the magnetic center snap guides.
> 4. Switch to **Light & Color** → try **`1:1` + Blur Fill**, click **Auto-Enhance**, apply a color preset, or save your own preset to `localStorage`.
> 5. Open **RGB Curves** to inspect the live translucent RGB/luminance histogram behind the spline editor, then click **Split** (or hold **`Space`**) in the bottom HUD for Before/After comparison.
> 6. Toggle **Dark / Light theme**, press **`?`** for keyboard shortcuts, or click **`+ Add Photos`** in the header to test multi-photo batch queueing and client-side ZIP export.

---

## Table of Contents

- [Project Overview & Architecture](#project-overview--architecture)
- [Core Frontend Capabilities](#core-frontend-capabilities)
  - [Key Features](#key-features)
  - [Application Views & Studio Modes](#application-views--studio-modes)
  - [Performance & Security Highlights](#performance--security-highlights)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Local Development Setup](#local-development-setup)
- [Keyboard Shortcuts](#keyboard-shortcuts)
- [CI/CD & Deployment](#cicd--deployment)
- [Author](#author)

---

## Project Overview & Architecture

Originally created to prepare social media delivery-update and customer-review posts for **Biqolpo**, **PhotoCard Studio** removes repetitive design-tool round trips by combining photo enhancement, social aspect-ratio framing, custom brand overlays, and multi-format export inside a single fast browser tab. Because every pixel operation executes locally, client photos never leave the user's device.

```mermaid
flowchart LR
  subgraph Client["Browser Runtime (100% Client-Side)"]
    Input["Upload / Drag & Drop / Paste / Sample Photos"] --> Decode["Asset Loader (EXIF + Lazy heic2any)"]
    Decode --> Geo["Geometry Engine (Original / 1:1 / 4:5 / 9:16 / 16:9)"]
    Geo --> Color["Color Pipeline (Auto-Enhance + LUT + Spline Curves + Histogram)"]
    Color --> Compose["Canvas 2D Renderer (Cached Preview + Vector Frames + Logo)"]
    Compose --> HUD["Interactive HUD (Split Compare / Snap Guides / Undo-Redo)"]
    Compose --> Export["Exports (PNG / JPG / WebP / Clipboard / In-House PKZIP)"]
    Store["localStorage (Theme & Saved User Presets)"] -.-> Color
    Store -.-> Compose
  end

  subgraph Deploy["CI/CD"]
    GH["GitHub (kamru1i/photocard · main)"] --> Vercel["Vercel Auto-Build (tsc && vite build)"]
    Vercel --> Live["photocard-five.vercel.app"]
  end
```

---

## Core Frontend Capabilities

### Key Features

| Area | Capabilities | Engineering Highlights |
| --- | --- | --- |
| **Visual Frame Picker** | 16 vector frame templates (`None`, Official `Delivery Update` & `Customer Review`, 8 variations, 5 minimal styles) with category filter pills (`All`, `Official`, `Delivery`, `Review`, `Minimal`) | Resolution-independent Canvas 2D rendering paired with crisp inline SVG mini thumbnails (`frame-thumbnails.ts`) that live-update with custom accent colors |
| **Custom Brand Studio** | Upload custom logo (`PNG`/`SVG`/`WebP`/`JPEG`), override frame/badge accent colors via swatches or color picker, customize Customer Review badge text (Latin & Bangla scripts), dark capsule / white logo toggle, drop shadow controls | Resolution-independent shadow scaling (`min(w, h) / 1000` in `canvas-utils.ts`) keeps preview and full-resolution export shadows visually identical |
| **Direct Canvas Manipulation** | Drag & drop badges/logo freely, rotate badges (`0°`/`90°`/`180°`/`270°` or `0–360°` slider), swap dual badges, wheel/HUD zoom (`1×–5×`), pan clamped safely to image bounds | Cursor-to-center grab offset preserves natural dragging; magnetic center snap guides (`±1.5%` around `50%`); rotated hit-testing in local badge coordinates |
| **Aspect Ratio & Fill Modes** | `Original`, `1:1` (Post), `4:5` (Portrait), `9:16` (Story/Reels), `16:9` (Wide) with **Smart Crop** (`cover`) or **Blur Fill** backdrop | Smart Crop avoids upscaling; Blur Fill fits the full image over a softly blurred, subtly darkened cover backdrop (`blur-fill` capped at `4096px` max edge) |
| **Auto-Enhance & Presets** | One-click **Auto-Enhance**, 7 curated color presets (*Original*, *Clean Product*, *Warm Studio*, *Crisp Daylight*, *Vibrant Social*, *Matte Editorial*, *B&W Classic*), and `localStorage`-saved user presets | Percentile luminance (`p02`/`p50`/`p98`) + mean RGB white-balance analyzer clamped conservatively to `[-45, +45]` (`auto-enhance.ts`) |
| **RGB Curves & Histogram** | Interactive `RGB`, `Red`, `Green`, `Blue` tone curve editor (click to add, drag to shape, double-click or `Delete` to remove, arrow keys to nudge) over a live translucent histogram | Fritsch–Carlson monotone cubic spline prevents curve overshoot (`curves.ts`); unified precomposed RGB + tonal LUT (`lut.ts`) executes in one typed-array pass |
| **Compare & History** | Floating Canvas HUD with **Before/After split slider**, press-and-hold **Original** (`Space`), zoom controls, and 50-step **Undo / Redo** (`Ctrl+Z` / `Ctrl+Shift+Z`) | Dual cached offscreen buffers (raw vs. adjusted photo) keep split dragging and badge dragging smooth; `HistoryManager` coalesces rapid slider/drag bursts (`350ms`) |
| **Multi-Format & Batch ZIP** | Single export in `PNG` (lossless), `JPG`, or `WebP` (quality `50–100%`), direct **Copy to Clipboard**, multi-photo batch queue filmstrip, and **Export All as ZIP** | Zero-dependency in-house IEEE 802.3 CRC-32 + PKZIP 2.0 STORE archive builder (`zip-builder.ts`) with UTF-8 filename support; automatic extension matching on MIME fallback |
| **UX & Accessibility** | Dark/Light theme toggle, right-click canvas context menu, keyboard shortcuts modal (`?`), procedural studio sample photos, ARIA roles/tabs/radiogroups | Zero external asset requests for sample scenes (`sample-photos.ts`); keyboard-accessible dropzone & curve editor; responsive mobile studio layout (`≤ 960px`) |

### Application Views & Studio Modes

This is a single-page client-side studio served at `/` with interactive modes and tab panels (no authentication or server routes):

| View / Mode | Layout | Access | Description |
| --- | --- | --- | --- |
| `/` (Dropzone) | Full Studio Shell | Public / Client-Side | Drag-and-drop multi-file uploader, clipboard paste (`Ctrl+V`), and 3 one-click studio sample photos |
| `PhotoCard` Mode → **Frame & Brand** | Split Canvas + Sidebar + Pinned Footer | Public / Client-Side | Visual 16-template frame picker, category filters, Brand Studio (accent color, custom logo, badge text), placement, rotation, sizing, and shadow controls |
| `Logo on Photo` Mode → **Logo Placement** | Split Canvas + Sidebar + Pinned Footer | Public / Client-Side | Frameless independent logo watermark workflow with free drag, corner presets, custom logo upload, scale, margin, and shadow controls |
| **Light & Color** Tab | Split Canvas + Sidebar + Pinned Footer | Public / Client-Side | Social aspect ratio presets, Smart Crop / Blur Fill toggle, zoom slider, Auto-Enhance, 7 color presets, bidirectional tonal/color sliders, and saved `localStorage` presets |
| **RGB Curves** Tab | Split Canvas + Sidebar + Pinned Footer | Public / Client-Side | Interactive 4-channel monotone cubic spline editor rendered over a live RGB and Rec. 709 luminance histogram |
| **Batch Queue** Filmstrip | Top Workspace Bar (auto-shown at 2+ photos) | Public / Client-Side | Horizontal thumbnail queue to switch/remove photos, append more files, and batch-export all rendered outputs into one ZIP file |
| **Shortcuts Modal** (`?`) | Centered Frosted Dialog | Public / Client-Side | Quick-reference modal listing all editor keyboard shortcuts |

### Performance & Security Highlights

- **Verified Production Build (`tsc && vite build`)** — built in **144 ms** with **0 warnings** and **0 production sourcemaps** (`sourcemap: false`):
  - `dist/index.html` — `17.59 kB` (`4.09 kB` gzip)
  - `dist/assets/index-*.css` — `30.50 kB` (`5.84 kB` gzip)
  - `dist/assets/index-*.js` — `165.71 kB` (`41.14 kB` gzip)
  - `dist/assets/heic2any-*.js` — `1,351.98 kB` (`344.63 kB` gzip, **lazily code-split** and fetched only when HEIC/HEIF fallback decoding is needed)
- **Automated Test Coverage**: **141 passing tests across 9 Vitest test files** covering geometry/aspect ratios, dynamic frames & custom brand overrides, logo scaling, LUT & spline curves, cache bounds, histogram/auto-enhance, undo/redo coalescing, settings immutability, export naming, and PKZIP/CRC-32 binary integrity.
- **Render Caching & Memory Safety**: Offscreen preview caching skips pixel-loop recomputation when dragging badges or changing frames; curve LUT cache uses bounded FIFO eviction (`128` entries); replaced `ImageBitmap` and object URLs are disposed immediately; upload race guard discards stale async decodes; every UI controller registers listeners with `AbortController` and exposes `destroy()`.
- **Security & Privacy Hygiene**:
  - `npm audit` reports **0 vulnerabilities**.
  - **100% local processing** — zero external image uploads, zero cookies, zero tracking scripts.
  - Only **1 runtime dependency** (`heic2any`).
  - Debug state hook (`window.__PHOTO_CARD_STATE__`) is gated strictly behind `import.meta.env.DEV`.
  - Deeply frozen default configurations (`Object.freeze` + factory clones) prevent shared-state mutation bugs; safe attribute/HTML escaping protects user preset names and badge inputs; `localStorage` reads use defensive shape validation.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Language & Runtime** | TypeScript `7.1.2` (strict mode), ES2022 Modules, Browser Canvas 2D & OffscreenCanvas APIs |
| **Build & Bundling** | Vite `8.4.6` (Rolldown bundler, dynamic import code splitting) |
| **Image & Archive Engine** | `heic2any` `0.0.4` (lazy HEIC/HEIF fallback), custom Fritsch–Carlson spline LUT engine, custom CRC-32 + PKZIP 2.0 STORE builder |
| **UI & Styling** | Vanilla TypeScript DOM modules, CSS custom properties (Dark/Light tokens), inline Lucide-style SVGs, `Plus Jakarta Sans` & `JetBrains Mono` |
| **Testing & QA** | Vitest `5.1.2` (141 unit tests), cross-platform Chrome CDP E2E script (`scripts/e2e-verify.js`) |
| **Hosting & Deployment** | Vercel (auto-deployed from GitHub `main`) |

---

## Project Structure

```text
photoCard/
├── docs/
│   └── preview.png                 # Live desktop preview screenshot (1280×900)
├── public/
│   └── frames/
│       ├── biqolpo-white.png       # Default white brand logo asset
│       └── biqolpo.png             # Default dark brand logo asset
├── scripts/
│   └── e2e-verify.js               # Cross-platform Chrome CDP end-to-end verifier
├── src/
│   ├── config/
│   │   └── frame-styles.ts         # Frozen defaults, 16 frames, swatches, ratios & color presets
│   ├── core/
│   │   ├── asset-loader.ts         # EXIF-aware decoder, lazy HEIC fallback & bitmap disposal
│   │   ├── canvas-utils.ts         # Safe color parsing & resolution-independent shadow helpers
│   │   ├── dynamic-frame-renderer.ts # Vector frames, dual badges, rotation & custom badge text
│   │   ├── geometry.ts             # Original / 1:1 / 4:5 / 9:16 / 16:9 cover & blur-fill math
│   │   ├── history.ts              # 50-step coalesced Undo/Redo history manager
│   │   ├── logo-renderer.ts        # Frameless watermark positioning & rendering
│   │   ├── presets.ts              # Validated localStorage persistence for presets & theme
│   │   ├── renderer.ts             # Cached preview pipeline, split compare, clipboard & export
│   │   ├── sample-photos.ts        # Zero-network procedural studio sample scenes
│   │   └── zip-builder.ts          # In-house IEEE CRC-32 + PKZIP 2.0 STORE archive generator
│   ├── image/
│   │   ├── auto-enhance.ts         # Percentile luminance & RGB balance analyzer
│   │   ├── curves.ts               # Monotone cubic spline LUT + bounded FIFO cache
│   │   ├── histogram.ts            # Per-channel RGB & Rec. 709 luminance binning
│   │   └── lut.ts                  # Unified precomposed curves + tonal adjustment pipeline
│   ├── styles/
│   │   └── app.css                 # Dark/Light token design system & responsive mobile layout
│   ├── types/
│   │   └── index.ts                # Strict shared TypeScript interfaces
│   ├── ui/
│   │   ├── canvas-interaction.ts   # Pan, wheel zoom, badge drag, snap guides & split divider drag
│   │   ├── controls.ts             # Ratio/fill, Auto-Enhance, presets, sliders & pinned export footer
│   │   ├── curves-panel.ts         # Interactive RGB spline editor + live histogram canvas
│   │   ├── frame-thumbnails.ts     # Miniature SVG frame preview generator
│   │   ├── icons.ts                # Consistent inline SVG icon helpers
│   │   ├── logo-controls.ts        # Logo on Photo controls & custom logo upload
│   │   ├── mode-selector.ts        # PhotoCard vs. Logo on Photo switcher
│   │   ├── photocard-controls.ts   # Filterable thumbnail grid, Brand Studio, rotation & sizing
│   │   └── upload.ts               # Multi-file upload, drag-and-drop & clipboard paste handler
│   ├── main.ts                     # App orchestration, shortcuts, batch queue & toast feedback
│   └── vite-env.d.ts               # Vite client types & heic2any module declaration
├── tests/
│   ├── curves.test.ts              # Spline monotonicity, identity & bounded cache tests
│   ├── frame-renderer.test.ts      # Frame geometry, rotation, shadow & Bangla badge text tests
│   ├── geometry.test.ts            # Output-dimension, pan clamp, cover & blur-fill tests
│   ├── histogram-and-enhance.test.ts # Histogram binning & dark-photo auto-enhance tests
│   ├── history.test.ts             # Undo/redo branching, coalescing & max-size tests
│   ├── logo-renderer.test.ts       # Bounds, free-drag & proportional shadow scaling tests
│   ├── lut.test.ts                 # Unified color & curve pipeline tests
│   ├── settings-and-export.test.ts # Default immutability, color utils & export naming tests
│   └── zip-builder.test.ts         # CRC-32 test vector & UTF-8 PKZIP archive integrity tests
├── index.html                      # App shell, inline SVG favicon, HUD, modal & font links
├── package.json                    # Scripts and dependencies
├── package-lock.json               # Locked dependency tree (0 audit vulnerabilities)
├── tsconfig.json                   # Strict ES2022 bundler TypeScript config
└── vite.config.ts                  # Vite build configuration (sourcemap off, chunk limit set)
```

---

## Local Development Setup

### Prerequisites

- **Node.js** `>= 22.12.0` (compatible with Vite 8 & Vitest 5)
- **npm** `>= 10`

### Commands

```bash
git clone https://github.com/kamru1i/photocard.git
cd photocard
npm install
npm run dev         # Start local dev server (http://localhost:3000)
```

Additional scripts:

```bash
npm run typecheck   # Run strict TypeScript type checking (tsc --noEmit)
npm test            # Execute all 141 Vitest unit tests
npm run build       # Type-check and compile production bundle to dist/
npm run preview     # Serve the production build locally
```

### Environment Variables

No `.env` file is required to run, test, or build PhotoCard Studio — the app has zero backend services or API keys. Only the optional headless E2E script (`scripts/e2e-verify.js`) recognizes these overrides:

| Variable | Description | Example / Default |
| --- | --- | --- |
| `CHROME_PATH` | Optional path to a Chrome, Chromium, or Edge binary for `scripts/e2e-verify.js` | Auto-detected per OS (Windows / macOS / Linux) |
| `E2E_SCREENSHOT_PATH` | Optional output path for capturing a screenshot during `scripts/e2e-verify.js` | `<os.tmpdir()>/photocard-e2e.png` |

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
| Toggle shortcuts guide | `?` |
| Close context menu or modal | `Esc` |

---

## CI/CD & Deployment

- **Hosting**: Deployed directly on **Vercel** from the `main` branch of [`kamru1i/photocard`](https://github.com/kamru1i/photocard).
- **Auto-Deploy Flow**: Every push to `main` triggers Vercel's native Git integration, executing `npm run build` (`tsc && vite build`) and serving the static `dist/` output at **[https://photocard-five.vercel.app](https://photocard-five.vercel.app)**.
- **No separate backend or workflow files**: Because the app is strictly static and client-side, no GitHub Actions secrets, database migrations, or server environments are needed.

---

## Author

**Kamrul Islam** (`@kamru1i`) — Full-Stack Web Developer

- GitHub: [@kamru1i](https://github.com/kamru1i)
- Live App: [https://photocard-five.vercel.app](https://photocard-five.vercel.app)
- Repository: [https://github.com/kamru1i/photocard](https://github.com/kamru1i/photocard)
