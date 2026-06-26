import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import path from 'path';

export default defineConfig(({ mode }) => {
  if (mode === 'plugin') {
    return {
      build: {
        lib: {
          entry: path.resolve(__dirname, 'src/plugin/code.ts'),
          formats: ['iife'],
          name: 'code',
          fileName: () => 'code.js',
        },
        outDir: 'dist',
        emptyOutDir: false,
        minify: false,
        rollupOptions: { output: { inlineDynamicImports: true } },
      },
    };
  }

  // Default (mode === 'ui'): single-file inlined React build
  return {
    plugins: [react(), viteSingleFile()],
    root: 'src/ui',
    build: {
      outDir: path.resolve(__dirname, 'dist'),
      emptyOutDir: true,
      assetsInlineLimit: 100_000_000,
    },
  };
});
