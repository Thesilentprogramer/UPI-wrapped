import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Excludes the oversized onnxruntime-web WASM asset (>25 MiB Cloudflare Pages limit).
 * At runtime, @huggingface/transformers loads it from jsDelivr CDN (already allowed in CSP).
 */
function excludeOversizedOrtWasm(): Plugin {
  return {
    name: 'exclude-oversized-ort-wasm',
    generateBundle(_options, bundle) {
      for (const fileName of Object.keys(bundle)) {
        if (fileName.endsWith('.wasm') && fileName.includes('ort-wasm')) {
          delete bundle[fileName];
        }
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), excludeOversizedOrtWasm()],
  css: {
    postcss: {
      plugins: [],
    },
  },
  worker: {
    format: 'es',
    plugins: () => [excludeOversizedOrtWasm()],
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (!id.includes('node_modules')) return;
          if (id.includes('/html-to-image/') || id.includes('/jszip/')) {
            return 'vendor-export';
          }
          if (
            id.includes('/react-dom/') ||
            id.includes('/react/') ||
            id.includes('/scheduler/') ||
            id.includes('/framer-motion/') ||
            id.includes('/motion-dom/') ||
            id.includes('/@number-flow/') ||
            id.includes('/number-flow/') ||
            id.includes('/@base-ui/') ||
            id.includes('/sonner/')
          ) {
            return 'vendor-ui';
          }
        },
      },
    },
  },
  test: {
    environment: 'node',
    globals: true,
  },
} as import('vite').UserConfig & { test: { environment: string; globals: boolean } });
