// Static server for the local Click Jogos mirror.
// Usage: ROOT=... node mirror-tools/serve.js [port]
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const PORT = Number(process.argv[2] || 8080);
const ROOT = process.env.ROOT || path.join(process.cwd(), "clickjogos-mirror");
const sha = (s) => crypto.createHash("sha1").update(s).digest("hex");

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".swf": "application/x-shockwave-flash",
};

// Mesma regra do crawler para nomes de arquivo do CDN (query vira sufixo com hash).
function cdnLocalPath(urlStr) {
  let u;
  try {
    u = new URL(urlStr);
  } catch {
    return null;
  }
  const host = u.hostname.toLowerCase();
  let p = u.pathname;
  try {
    p = decodeURIComponent(p);
  } catch {}
  let rel = `_cdn/${host}${p}`.replace(/\\/g, "/").replace(/\/+/g, "/").replace(/^\//, "");
  if (rel.endsWith("/")) rel += "index.html";
  if (u.search) {
    const h = sha(u.search).slice(0, 10);
    const m = rel.match(/^(.*)\/([^/]+?)(\.[a-z0-9]{1,6})?$/i);
    rel = `${m[1]}/${m[2]}__${h}${m[3] || ""}`;
  }
  return rel.replace(/[<>:"|?*\u0000-\u001f]/g, "_");
}

function fileAt(rel) {
  if (!rel) return null;
  const full = path.join(ROOT, rel);
  if (!full.startsWith(ROOT)) return null;
  try {
    if (fs.statSync(full).isFile()) return full;
  } catch {
    return null;
  }
  return null;
}

function resolveTarget(reqUrl) {
  const u = new URL(reqUrl, "http://127.0.0.1");
  let p = u.pathname;
  try {
    p = decodeURIComponent(p);
  } catch {}

  // otimizador de imagem do Next: /_next/image?url=<cdn>&w=..&q=..
  if (p === "/_next/image") {
    const target = u.searchParams.get("url");
    if (target) {
      const f = fileAt(cdnLocalPath(target));
      if (f) return f;
    }
  }

  let rel = p.replace(/^\/+/, "");
  if (rel === "") rel = "index.html";
  if (rel.endsWith("/")) rel += "index.html";
  const direct = fileAt(rel);
  if (direct) return direct;
  return fileAt(rel + "/index.html");
}

http
  .createServer((req, res) => {
    const target = resolveTarget(req.url || "/");
    if (!target) {
      res.writeHead(404, { "content-type": "text/html; charset=utf-8" });
      res.end("<h1>404</h1><p>Nao esta no espelho local.</p>");
      return;
    }
    const type = TYPES[path.extname(target).toLowerCase()] || "application/octet-stream";
    let size = 0;
    try {
      size = fs.statSync(target).size;
    } catch {}
    res.writeHead(200, { "content-type": type, "content-length": size, "cache-control": "no-cache" });
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(target).pipe(res);
  })
  .listen(PORT, "127.0.0.1", () => {
    console.log(`Click Jogos mirror: http://127.0.0.1:${PORT}/`);
    console.log(`serving ${ROOT}`);
  });
