import { defineConfig } from 'vite';
import { createReadStream, existsSync, statSync } from 'node:fs';
import path from 'node:path';

const repoRoot = path.resolve(import.meta.dirname);
const MIRROR_PREFIXES = ['/mirror/', '/_cdn/', '/next-img/'];

/** Resolves a mirror URL to the original file inside the repository (read-only). */
function resolveMirrorFile(urlPath) {
  const clean = decodeURIComponent(urlPath.split('?')[0]);
  const candidates = clean.startsWith('/mirror/')
    ? [clean.slice('/mirror/'.length)]
    : [clean.slice(1)];
  for (const candidate of candidates) {
    const abs = path.join(repoRoot, candidate);
    if (!abs.startsWith(repoRoot)) continue;
    if (existsSync(abs) && statSync(abs).isFile()) return abs;
  }
  return null;
}

const CONTENT_TYPES = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
};

/** Serves mirrored assets from the repository root so nothing has to be duplicated. */
function mirrorAssets() {
  const middleware = (req, res, next) => {
    const urlPath = req.url || '/';
    if (!MIRROR_PREFIXES.some((prefix) => urlPath.startsWith(prefix))) return next();
    const file = resolveMirrorFile(urlPath);
    if (!file) {
      res.statusCode = 404;
      res.end('Not found');
      return;
    }
    res.setHeader('Content-Type', CONTENT_TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    createReadStream(file).pipe(res);
  };
  return {
    name: 'clickjogos-mirror-assets',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}

export default defineConfig({
  root: 'app',
  base: './',
  publicDir: 'public',
  plugins: [mirrorAssets()],
  server: {
    port: 5178,
    strictPort: false,
    fs: { allow: [repoRoot] },
  },
  preview: { port: 4178 },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    target: 'es2022',
    assetsInlineLimit: 4096,
    rollupOptions: {
      output: {
        entryFileNames: 'assets/[name]-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
});
