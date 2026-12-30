import { defineConfig } from "vite";

export default defineConfig({
  server: {
    port: 3000,
    open: false,
  },
  build: {
    target: "es2022",
    sourcemap: false,
    // heic2any is dynamically imported on demand for HEIC/HEIF fallback decoding (~1.35 MB minified)
    chunkSizeWarningLimit: 1500,
  },
});
