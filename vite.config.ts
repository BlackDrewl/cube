import { defineConfig } from "vite";

export default defineConfig({
  build: {
    // Three's WebGL renderer alone is ~530 kB minified (~130 kB gzipped) and can't be split
    // from first paint; warn only if we grow well past it.
    chunkSizeWarningLimit: 650,
  },
});
