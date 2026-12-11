import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  root: 'frontend',
  plugins: [react()],
  server: { proxy: { '/api': 'http://127.0.0.1:8000' } },
  // One self-contained page is intentional: preserve the backend's static allowlist.
  build: { outDir: '../dist', emptyOutDir: true, cssCodeSplit: false, chunkSizeWarningLimit: 800, rollupOptions: { output: { inlineDynamicImports: true } } },
});
