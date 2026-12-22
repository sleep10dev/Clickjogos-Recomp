import fs from "node:fs";
import path from "node:path";
const OUT = process.env.OUT || "C:\Users\User\clickjogos-mirror";
const REF_RE = /(?:"|')(\/(?:_next|_cdn|next-img)\/[^"'\s,]+)/g;
const OPT_RE = /\/_next\/image\?url=([^"'&\\s]+)/g;
let files = 0, refs = 0, missing = 0, optRefs = 0, optMissing = 0;
const missingSample = [];
function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) { if (!["_cdn","_next","_state"].includes(e.name)) walk(full); }
    else if (e.name.endsWith(".html")) check(full);
  }
}
function exists(rel) {
  const clean = rel.split("?")[0];
  const full = path.join(OUT, decodeURIComponent(clean));
  try { if (fs.statSync(full).isFile()) return true; } catch {}
  try { if (fs.statSync(path.join(full, "index.html")).isFile()) return true; } catch {}
  return false;
}
function check(file) {
  files++;
  const html = fs.readFileSync(file, "utf8").split("\\/").join("/");
  for (const m of html.matchAll(REF_RE)) {
    if (m[1].startsWith("/_next/image?")) continue;
    refs++;
    if (!exists(m[1])) { missing++; if (missingSample.length < 15) missingSample.push([path.relative(OUT, file), m[1]]); }
  }
  for (const m of html.matchAll(OPT_RE)) {
    optRefs++;
    let raw = m[1]; try { raw = decodeURIComponent(raw); } catch {}
    let u; try { u = new URL(raw); } catch { continue; }
    const rel = `/_cdn/${u.hostname}${u.pathname}`;
    if (!exists(rel)) { optMissing++; if (missingSample.length < 15) missingSample.push([path.relative(OUT, file), "OPT " + raw]); }
  }
}
walk(OUT);
console.log(JSON.stringify({ htmlFiles: files, refs, missing, optRefs, optMissing, sample: missingSample }, null, 1));
