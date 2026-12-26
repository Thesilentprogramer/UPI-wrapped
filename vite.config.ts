import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  css: {
    postcss: {
      plugins: [],
    },
  },
  worker: {
    format: 'es',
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
