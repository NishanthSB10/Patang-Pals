import { defineConfig } from 'vite';
export default defineConfig({ root: 'client', publicDir: 'public', build: { outDir: '../dist/client', emptyOutDir: true, target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 1500 }, server: { proxy: { '/ws': { target: 'ws://localhost:8787', ws: true } }, fs: { allow: ['..'] } } });
