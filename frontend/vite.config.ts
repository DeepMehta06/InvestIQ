import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    proxy: { '/api': { target: process.env.INVESTIQ_API_ORIGIN ?? 'http://127.0.0.1:8000', changeOrigin: false } },
  },
  preview: {
    proxy: { '/api': { target: process.env.INVESTIQ_API_ORIGIN ?? 'http://127.0.0.1:8000', changeOrigin: false } },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('recharts') || id.includes('d3-')) return 'charts';
          if (id.includes('katex')) return 'katex';
          if (id.includes('gsap') || id.includes('lenis')) return 'motion';
          if (id.includes('radix-ui') || id.includes('@radix-ui') || id.includes('cmdk')) return 'radix';
          return undefined;
        },
      },
    },
  },
});
