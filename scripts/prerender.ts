import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';

const rootDir = path.resolve(import.meta.dirname, '..');
const distDir = path.join(rootDir, 'dist');
const ssrDir = path.join(rootDir, '.vite-ssr');
const indexPath = path.join(distDir, 'index.html');

const ROUTE_GUARD_SCRIPT =
  '<script>(function(){var h=location.hash,p=location.pathname;if((h&&h!=="#"&&h!=="#/")||/\\/admin\\/?$/.test(p)||location.search.indexOf("cf_order_id=")!==-1){var r=document.getElementById("root");if(r)r.textContent="";}})();</script>';

async function main() {
  if (!fs.existsSync(indexPath)) {
    throw new Error('dist/index.html not found; run vite build first.');
  }

  try {
    await build({
      root: rootDir,
      logLevel: 'silent',
      build: {
        ssr: path.join(rootDir, 'src/entry-server.tsx'),
        outDir: ssrDir,
        emptyOutDir: true,
        // Match client asset fileNames so every /assets/* URL matches dist/assets/*.
        rollupOptions: {
          output: {
            format: 'esm',
          },
        },
      },
    });

    const entryFile = path.join(ssrDir, 'entry-server.js');
    const mod = (await import(pathToFileURL(entryFile).href)) as { renderHome: () => string };
    const appHtml = mod.renderHome();

    // Verify all /assets/* references emitted during SSR exist in client dist/assets/.
    const assetMatches = appHtml.match(/\/assets\/[A-Za-z0-9_.-]+/g) ?? [];
    for (const assetPath of new Set(assetMatches)) {
      const target = path.join(distDir, assetPath.replace(/^\//, ''));
      if (!fs.existsSync(target)) {
        throw new Error(`Prerendered asset missing from dist: ${assetPath}`);
      }
    }

    const html = fs.readFileSync(indexPath, 'utf8');
    const injected = html.replace(
      '<div id="root"></div>',
      `<div id="root">${appHtml}</div>${ROUTE_GUARD_SCRIPT}`,
    );
    if (injected === html) {
      throw new Error('Could not find <div id="root"></div> in dist/index.html');
    }

    fs.writeFileSync(indexPath, injected, 'utf8');
    console.log(`Prerendered homepage into dist/index.html (${Buffer.byteLength(injected)} bytes).`);
  } finally {
    fs.rmSync(ssrDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
