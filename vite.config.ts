import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    // Cloudflare Pages serves the custom domain from the root.
    base: '/',
    plugins: [
      react(),
      tailwindcss(),
      // Preload the LCP hero image and primary latin fonts directly in index.html
      // so downloads begin in parallel with JS/CSS instead of waiting for React mount.
      {
        name: 'preload-lcp-assets',
        apply: 'build',
        transformIndexHtml: {
          order: 'post',
          handler(_html, ctx) {
            const bundle = ctx.bundle;
            if (!bundle) return [];
            const tags: Array<{
              tag: string;
              attrs: Record<string, string | boolean>;
              injectTo: 'head';
            }> = [];
            for (const fileName of Object.keys(bundle)) {
              if (/^assets\/hero-kesar-[^/]+\.webp$/.test(fileName)) {
                tags.push({
                  tag: 'link',
                  attrs: {
                    rel: 'preload',
                    as: 'image',
                    href: `/${fileName}`,
                    fetchpriority: 'high',
                  },
                  injectTo: 'head',
                });
              } else if (
                /^assets\/cormorant-garamond-latin-(?:400|500)-normal-[^/]+\.woff2$/.test(fileName)
              ) {
                tags.push({
                  tag: 'link',
                  attrs: {
                    rel: 'preload',
                    as: 'font',
                    type: 'font/woff2',
                    href: `/${fileName}`,
                    crossorigin: true,
                  },
                  injectTo: 'head',
                });
              }
            }
            return tags;
          },
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // The Express admin API runs on 3001 in dev; the built app serves it itself.
      // changeOrigin stays false so the Host header (and the server's origin check) sees the browser's host.
      proxy: {
        '/api': { target: 'http://localhost:3001', changeOrigin: false },
      },
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
