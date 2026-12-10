import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// Content script build. It is injected with chrome.scripting.executeScript,
// which only accepts classic scripts, so it is bundled as a single IIFE file.
export default defineConfig({
  publicDir: false,
  build: {
    outDir: resolve(import.meta.dirname, 'dist'),
    emptyOutDir: false,
    lib: {
      entry: resolve(import.meta.dirname, 'src/content/index.ts'),
      formats: ['iife'],
      name: 'Rollcall',
      fileName: () => 'content.js',
    },
  },
});
