import { defineConfig } from 'vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';
import fs from 'node:fs';

// A link the prerender crawler must not follow: its last segment has a file extension
// other than .html, so it names a file, not a page.
const FILE_LINK = /\.(?!html?$)[a-z0-9]+$/i;

// Only CSS that a route module imports gets a stylesheet of its own, so this makes sure that one always does.
function ensureRootCss() {
  return {
    name: 'ensure-root-css',
    enforce: 'pre' as const,
    transform(code: string, id: string) {
      const file = id.split('?')[0];
      if (!file.endsWith('/src/routes/__root.tsx')) return null;
      // Already imports the global stylesheet (bare side-effect import)? Leave it.
      if (/import\s+['"][^'"]*index\.css['"]/.test(code)) return null;
      const cssPath = path.resolve(path.dirname(file), '../index.css');
      if (!fs.existsSync(cssPath)) return null;
      // At the end, so that line numbers in errors are still the right ones
      return { code: `${code}\nimport '../index.css';\n`, map: null };
    },
  };
}

export default defineConfig({
  plugins: [
    ensureRootCss(),
    // Tailwind v4 via the official Vite plugin. Handles `@import "tailwindcss"`
    // itself (must NOT be a PostCSS plugin here — TanStack Start's prerender build
    // runs postcss-import first and can't resolve the v4 bare import → build fails).
    tailwindcss(),
    // Draws the page ahead of time, so there is something to read before any script has run. Has to come before React's.
    tanstackStart({
      prerender: {
        enabled: true,
        // Follow in-app links from the prerendered entry to statically render
        // every reachable route.
        crawlLinks: true,
        // One dead link is no reason to have no game
        failOnError: false,
        // Crawl pages, never files: the crawler saves every response as text, so a
        // link to /menu.pdf or /photo.jpg overwrites the real public/ file with a corrupt copy.
        filter: ({ path: link }) => !FILE_LINK.test(link.split(/[?#]/)[0]),
      },
    }),
    viteReact(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
    // Two copies of React and every hook falls over
    dedupe: ['react', 'react-dom'],
  },
  optimizeDeps: {
    // For `vite dev` only: what the page starts with, got ready before anybody asks, or the first visit can find it half done and stay blank.
    // Not `@tanstack/react-start/client`, which wants something of Node's that a browser has not got.
    include: [
      'react',
      'react-dom',
      'react-dom/client',
      'react/jsx-runtime',
      'framer-motion',
      '@tanstack/react-router',
      '@tanstack/react-query',
    ],
  },
  server: {
    port: 3000,
    strictPort: true,
    host: true,
    allowedHosts: true,
  },
  build: {
    // scripts/finalize-static-build.mjs moves what is wanted from here to dist/
    outDir: '.vite-out',
    emptyOutDir: true,
  },
});
