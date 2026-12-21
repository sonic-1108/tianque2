import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages serves the site from /tianque2/
export default defineConfig({
  base: process.env.BASE ?? '/tianque2/',
  plugins: [react()],
  define: { __BUILD_TIME__: JSON.stringify(new Date().toISOString()) },
  // the libraries in a file of their own: it only changes when they do, so after an update a returning player downloads
  // the game's own code again (about a third), not three.js and React with it
  build: {
    chunkSizeWarningLimit: 4000,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('@sparkjsdev')) return undefined; // (loaded on its own when a 秘境 is entered)
          if (id.includes('/three/')) return 'three';
          return 'vendor';
        },
      },
    },
  },
});
