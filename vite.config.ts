import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/** sw.js: the service worker with the hash of every file of this build in it (tools/sw.js, src/net/keep.ts) */
const keepOnDisk = (): Plugin => {
  let out = '';
  return {
    name: 'tq2-sw',
    apply: 'build',
    configResolved: (c) => void (out = c.build.outDir.startsWith('/') ? c.build.outDir : join(c.root, c.build.outDir)),
    closeBundle() {
      const H: Record<string, string> = {};
      const walk = (d: string) => {
        for (const e of readdirSync(d, { withFileTypes: true })) {
          const f = join(d, e.name);
          if (e.isDirectory()) walk(f);
          else if (!/\.(html|map)$|^sw\.js$/.test(e.name)) H[relative(out, f).replace(/\\/g, '/')] = createHash('sha1').update(readFileSync(f)).digest('hex').slice(0, 10);
        }
      };
      walk(out);
      writeFileSync(join(out, 'sw.js'), readFileSync(new URL('./tools/sw.js', import.meta.url), 'utf8').replace('/*HASH*/ {}', () => JSON.stringify(H)));
    },
  };
};

// GitHub Pages serves the site from /tianque2/
export default defineConfig({
  base: process.env.BASE ?? '/tianque2/',
  plugins: [react(), keepOnDisk()],
  define: { __BUILD_TIME__: JSON.stringify(new Date().toISOString()) },
  // the libraries in a file of their own: it only changes when they do, so after an update a returning player downloads
  // the game's own code again (about a third), not three.js and React with it
  build: {
    chunkSizeWarningLimit: 4000,
    rollupOptions: {
      output: {
        manualChunks(id) {
          // measured data that rarely changes: a file of its own, kept through updates of the code
          if (/src\/game\/(propocc|propdims)\.json|src\/game\/(realmData|mapdata)\.ts/.test(id)) return 'data';
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('@sparkjsdev')) return undefined; // (loaded on its own when a 秘境 is entered)
          if (id.includes('/three/')) return 'three';
          return 'vendor';
        },
      },
    },
  },
});
