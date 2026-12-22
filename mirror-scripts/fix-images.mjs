// Baixa imagens referenciadas via /_next/image?url=... que o crawl não viu como URL direta.
// Uso: OUT=C:\Users\User\clickjogos-mirror node mirror-tools/fix-images.mjs
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

const OUT = process.env.OUT || path.join("C:\\Users\\User", "clickjogos-mirror");
const CONC = Number(process.env.CONC || 8);
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 ClickJogosMirror/1.0";
const sha = (s) => crypto.createHash("sha1").update(s).digest("hex");

function localPathFor(urlStr) {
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

function* walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === "_cdn" || e.name === "_next" || e.name === "_state") continue;
      yield* walk(full);
    } else if (e.name.endsWith(".html")) yield full;
  }
}

const re = /\/_next\/image\?url=([^"'&\\\s]+)(?:&amp;[^"'\\\s]*)*/g;
const targets = new Set();
let files = 0;
for (const f of walk(OUT)) {
  files++;
  const html = fs.readFileSync(f, "utf8");
  for (const m of html.matchAll(re)) {
    let raw = m[1];
    try {
      raw = decodeURIComponent(raw);
    } catch {}
    if (!/^https?:\/\//.test(raw)) continue;
    targets.add(raw);
  }
}
console.log(`html=${files} imagens via otimizador=${targets.size}`);

const missing = [];
for (const t of targets) {
  const rel = localPathFor(t);
  if (!rel) continue;
  if (!fs.existsSync(path.join(OUT, rel))) missing.push([t, rel]);
}
console.log(`faltando no disco=${missing.length}`);

let ok = 0;
let fail = 0;
let bytes = 0;
let i = 0;
async function worker() {
  for (;;) {
    const idx = i++;
    if (idx >= missing.length) return;
    const [url, rel] = missing[idx];
    const dest = path.join(OUT, rel);
    await fsp.mkdir(path.dirname(dest), { recursive: true });
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const r = await fetch(url, { headers: { "user-agent": UA, referer: "https://www.clickjogos.com.br/" } });
        if (r.status !== 200) throw new Error("HTTP " + r.status);
        const buf = Buffer.from(await r.arrayBuffer());
        await fsp.writeFile(dest, buf);
        ok++;
        bytes += buf.length;
        break;
      } catch (e) {
        if (attempt === 2) {
          fail++;
          console.log("FAIL", url, String(e.message));
        } else await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
      }
    }
    if ((ok + fail) % 200 === 0) console.log(`ok=${ok} fail=${fail} ${(bytes / 1048576).toFixed(1)}MB`);
  }
}
await Promise.all(Array.from({ length: CONC }, () => worker()));
console.log(`done ok=${ok} fail=${fail} ${(bytes / 1048576).toFixed(1)}MB`);
