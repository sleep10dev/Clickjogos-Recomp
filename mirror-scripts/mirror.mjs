import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

const ROOT = process.cwd();
const OUT = process.env.OUT || path.join("C:\\Users\\User", "clickjogos-mirror");
const STATE = path.join(OUT, "_state");
const HOST = "www.clickjogos.com.br";
const BASE = "https://" + HOST;
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 ClickJogosMirror/1.0 (+personal offline copy)";
const CONC = Number(process.env.CONC || 10);
const MAX_PAGES = Number(process.env.MAX_PAGES || 9500);
const MAX_BYTES = Number(process.env.MAX_BYTES_GB || 8) * 1024 * 1024 * 1024;

const CDN_HOSTS = new Set([
  "cj.ibxk.com.br",
  "img.ibxk.com.br",
  "fonts.gstatic.com",
  "fonts.googleapis.com",
]);
const SKIP_HOST_RE =
  /(googletagmanager|google-analytics|doubleclick|googlesyndication|facebook|twitter|w3\.org|schema\.org|netbet|nzn\.io|tecmundo|gamedistribution|notifpush|sentry|hotjar|clarity\.ms|tiktok|youtube)/i;
const SKIP_PAGE_RE =
  /(\?|\/busca|pg-|letra=|\/api\/|\/page\/-|\/page\/0(?:\D|$)|(^|\/)-|\.(png|jpe?g|gif|webp|avif|svg|ico|css|js|json|xml|txt|woff2?|mp4|zip|swf)$)/i;
const MAX_SEGMENTS = 5;

const sha = (s) => crypto.createHash("sha1").update(s).digest("hex");

function localPathFor(urlStr) {
  let u;
  try {
    u = new URL(urlStr.startsWith("//") ? "https:" + urlStr : urlStr);
  } catch {
    return null;
  }
  if (u.pathname.includes("://")) return null;
  const host = u.hostname.toLowerCase();
  let p = u.pathname;
  try {
    p = decodeURIComponent(p);
  } catch {}
  let dir = host === HOST ? "" : `_cdn/${host}`;
  let rel = (dir + p).replace(/\\/g, "/").replace(/\/+/g, "/").replace(/^\//, "");
  if (rel === "") rel = "index.html";
  if (rel.endsWith("/")) rel += "index.html";
  else if (!/\.[a-z0-9]{1,6}$/i.test(rel.split("/").pop())) rel += "/index.html";
  if (u.search) {
    const h = sha(u.search).slice(0, 10);
    const m = rel.match(/^(.*)\/([^/]+?)(\.[a-z0-9]{1,6})?$/i);
    rel = `${m[1]}/${m[2]}__${h}${m[3] || ""}`;
  }
  rel = rel.replace(/[<>:"|?*\u0000-\u001f]/g, "_");
  if (rel.length > 200) {
    const m = rel.match(/^(.*)\/([^/]+?)(\.[a-z0-9]{1,6})?$/i);
    rel = `${m[1]}/_${sha(rel).slice(0, 24)}${m[3] || ""}`;
  }
  return rel;
}

const fileFor = (urlStr) => {
  const rel = localPathFor(urlStr);
  return rel ? path.join(OUT, rel) : null;
};
const localUrlFor = (urlStr) => {
  const rel = localPathFor(urlStr);
  return rel ? "/" + rel : urlStr;
};

async function download(urlStr, tries = 3) {
  let lastErr;
  for (let i = 0; i < tries; i++) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 45000);
    try {
      const res = await fetch(urlStr, {
        headers: {
          "user-agent": UA,
          accept: "*/*",
          "accept-language": "pt-BR,pt;q=0.9,en;q=0.8",
          referer: BASE + "/",
        },
        redirect: "follow",
        signal: ctl.signal,
      });
      const buf = Buffer.from(await res.arrayBuffer());
      clearTimeout(timer);
      if (res.status >= 500 && i < tries - 1) {
        lastErr = new Error("HTTP " + res.status);
        await new Promise((r) => setTimeout(r, 800 * (i + 1)));
        continue;
      }
      return { status: res.status, buf, headers: res.headers };
    } catch (e) {
      clearTimeout(timer);
      lastErr = e;
      await new Promise((r) => setTimeout(r, 700 * (i + 1)));
    }
  }
  throw lastErr;
}

fs.mkdirSync(STATE, { recursive: true });

// ---------- persistent frontier ----------
const frontierFile = path.join(STATE, "frontier.txt");
const doneFile = path.join(STATE, "done.txt");
const done = new Set();
if (fs.existsSync(doneFile)) {
  for (const l of fs.readFileSync(doneFile, "utf8").split("\n")) if (l.trim()) done.add(l.trim());
}
const doneFh = fs.openSync(doneFile, "a");
const frontierFh = fs.openSync(frontierFile, "a");
const seen = new Set(done);
const queue = [];
const stats = { pages: 0, assets: 0, bytes: 0, errors: 0, notfound: 0 };
const errors = [];
let pagesEnqueued = 0;

function enqueue(url, kind) {
  const clean = (url || "").split("#")[0];
  if (!clean) return;
  const key = kind + " " + clean;
  if (seen.has(key)) return;
  if (kind === "page") {
    if (pagesEnqueued >= MAX_PAGES) return;
    pagesEnqueued++;
  }
  seen.add(key);
  queue.push({ url: clean, kind });
  fs.writeSync(frontierFh, key + "\n");
}

// resume pending frontier first
let resumed = 0;
if (fs.existsSync(frontierFile)) {
  for (const l of fs.readFileSync(frontierFile, "utf8").split("\n")) {
    const line = l.trim();
    if (!line || done.has(line)) continue;
    const sp = line.indexOf(" ");
    const kind = line.slice(0, sp);
    const url = line.slice(sp + 1);
    if (kind === "page" && pagesEnqueued >= MAX_PAGES) continue;
    if (seen.has(line)) continue;
    seen.add(line);
    if (kind === "page") pagesEnqueued++;
    queue.push({ url, kind });
    resumed++;
  }
}
if (!resumed) {
  const seedsFile = path.join(STATE, "seeds.txt");
  if (fs.existsSync(seedsFile)) {
    for (const l of fs.readFileSync(seedsFile, "utf8").split("\n")) {
      const u = l.trim();
      if (u) enqueue(u, "page");
    }
  }
  for (const extra of ["/", "/robots.txt", "/manifest.json", "/sitemaps/sitemap.xml"])
    enqueue(BASE + extra, "page");
} else {
  console.log(`resumed ${resumed} pending items from frontier`);
}

const ASSET_RE = /\/(_next\/static\/[^"'\s\\<>()]+|next-img\/[^"'\s\\<>()]+)/g;
const CDN_RE =
  /(?:https?:)?\/\/(cj\.ibxk\.com\.br|img\.ibxk\.com\.br|fonts\.gstatic\.com|fonts\.googleapis\.com)\/[^\s"'\\<>()]*/g;
const LINK_RE = /(?:href|content)=["'](\/[a-z0-9][^"'#\s>]*)["']/gi;

const normalizeUrl = (u) => u.replace(/&amp;/g, "&");

function rewriteHtml(html) {
  return html.replace(CDN_RE, (m) => {
    const abs = normalizeUrl(m.startsWith("//") ? "https:" + m : m);
    if (SKIP_HOST_RE.test(abs)) return m;
    return localUrlFor(abs);
  });
}

function extractFromHtml(html) {
  const assets = new Set();
  const cdn = new Set();
  const pages = new Set();
  for (const m of html.matchAll(ASSET_RE)) assets.add(BASE + "/" + m[1].trim().replace(/^\/+/, ""));
  for (const m of html.matchAll(CDN_RE)) {
    const abs = normalizeUrl(m[0].startsWith("//") ? "https:" + m[0] : m[0]);
    if (!SKIP_HOST_RE.test(abs)) cdn.add(abs);
  }
  for (const m of html.matchAll(LINK_RE)) {
    const href = m[1];
    if (SKIP_PAGE_RE.test(href)) continue;
    if (href.startsWith("/_cdn") || href.startsWith("/_next")) continue;
    if (href.split("/").filter(Boolean).length > MAX_SEGMENTS) continue;
    pages.add(BASE + href);
  }
  return { assets, cdn, pages };
}

function scanJsForAssets(text) {
  const out = new Set();
  for (const m of text.matchAll(/["'`](\/_next\/static\/[^"'`\s]+)["'`]/g)) out.add(BASE + m[1]);
  for (const m of text.matchAll(CDN_RE)) {
    const abs = normalizeUrl(m[0].startsWith("//") ? "https:" + m[0] : m[0]);
    if (!SKIP_HOST_RE.test(abs)) out.add(abs);
  }
  return out;
}

async function save(urlStr, body) {
  const file = fileFor(urlStr);
  if (!file) return false;
  await fsp.mkdir(path.dirname(file), { recursive: true });
  await fsp.writeFile(file, body);
  stats.bytes += body.length;
  return true;
}

async function handlePage(item) {
  const { status, buf, headers } = await download(item.url);
  if (status === 404) return stats.notfound++;
  if (status !== 200) {
    stats.errors++;
    errors.push([item.url, status]);
    return;
  }
  const ctype = (headers.get("content-type") || "").toLowerCase();
  let body = buf;
  if (/text\/html|application\/xhtml/.test(ctype) || !ctype) {
    const html = buf.toString("utf8");
    const { assets, cdn, pages } = extractFromHtml(html);
    for (const a of assets) enqueue(a, "asset");
    for (const c of cdn) enqueue(c, "asset");
    for (const p of pages) enqueue(p, "page");
    body = Buffer.from(rewriteHtml(html), "utf8");
    stats.pages++;
  } else {
    stats.assets++;
  }
  await save(item.url, body);
}

async function handleAsset(item) {
  const { status, buf, headers } = await download(item.url);
  if (status === 404) return stats.notfound++;
  if (status !== 200) {
    stats.errors++;
    errors.push([item.url, status]);
    return;
  }
  const ctype = (headers.get("content-type") || "").toLowerCase();
  if (/javascript|ecmascript|json/.test(ctype) || item.url.endsWith(".js")) {
    for (const a of scanJsForAssets(buf.toString("utf8"))) enqueue(a, "asset");
  }
  await save(item.url, buf);
  stats.assets++;
}

let active = 0;
let finished = 0;
let qIndex = 0;
let overBudget = false;

function log() {
  console.log(
    `[${new Date().toISOString().slice(11, 19)}] done=${finished} pages=${stats.pages} assets=${stats.assets} err=${stats.errors} 404=${stats.notfound} queue=${queue.length - qIndex} total=${(stats.bytes / 1048576).toFixed(1)}MB`
  );
}

async function worker() {
  for (;;) {
    if (overBudget) return;
    if (stats.bytes > MAX_BYTES) {
      overBudget = true;
      console.log("byte budget reached, stopping");
      return;
    }
    const item = qIndex < queue.length ? queue[qIndex++] : null;
    if (!item) {
      if (active === 0 && qIndex >= queue.length) return;
      await new Promise((r) => setTimeout(r, 100));
      continue;
    }
    active++;
    try {
      if (item.kind === "page") await handlePage(item);
      else await handleAsset(item);
      fs.writeSync(doneFh, item.kind + " " + item.url + "\n");
    } catch (e) {
      stats.errors++;
      errors.push([item.url, String((e && e.message) || e)]);
      fs.writeSync(doneFh, item.kind + " " + item.url + "\n");
    } finally {
      active--;
      finished++;
      if (finished % 100 === 0) log();
    }
  }
}

async function main() {
  console.log(`out=${OUT} queued=${queue.length} concurrency=${CONC} maxPages=${MAX_PAGES}`);
  const t0 = Date.now();
  await Promise.all(Array.from({ length: CONC }, () => worker()));
  log();
  console.log(`finished in ${((Date.now() - t0) / 60000).toFixed(1)} min`);
  await fsp.writeFile(
    path.join(STATE, "crawl-report.json"),
    JSON.stringify({ when: new Date().toISOString(), stats, errors: errors.slice(0, 1000) }, null, 2)
  );
}

main().catch((e) => {
  console.error("FATAL", e);
  process.exit(1);
});
