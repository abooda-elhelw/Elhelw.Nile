import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  build: { outDir: 'docs', assetsInlineLimit: 100000000, cssCodeSplit: false, target: 'es2019' },
});
