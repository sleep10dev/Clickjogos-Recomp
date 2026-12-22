// Verifica se os assets referenciados pelas páginas do espelho existem servidos localmente.
// Uso: node mirror-tools/verify.js [http://127.0.0.1:8099] [amostraDePaginas]
const BASE = process.argv[2] || "http://127.0.0.1:8099";
const SAMPLE = Number(process.argv[3] || 12);

const REF_RE = /(?:"|')(\/(?:_next|_cdn|next-img)\/[^"'\\\s]+)(?:"|')/g;

async function getText(p) {
  const r = await fetch(BASE + p);
  return { status: r.status, text: r.status === 200 ? await r.text() : "" };
}

function pickPages(htmlPages) {
  const out = [];
  const step = Math.max(1, Math.floor(htmlPages.length / SAMPLE));
  for (let i = 0; i < htmlPages.length; i += step) out.push(htmlPages[i]);
  return out.slice(0, SAMPLE);
}

const res = await getText("/");
if (res.status !== 200) {
  console.error("home não respondeu 200:", res.status);
  process.exit(1);
}
const links = [...res.text.matchAll(/\bhref="(\/[a-z0-9][^"#?]*)"/gi)].map((m) => m[1]);
const uniq = [...new Set(links)].filter((l) => !l.match(/\.(png|jpg|jpeg|gif|webp|svg|ico|css|js)$/i));
const pages = pickPages(uniq);

let okRefs = 0;
const bad = [];
const perPage = [];

for (const p of pages) {
  const { status, text } = await getText(p);
  const refs = [...new Set([...text.matchAll(REF_RE)].map((m) => m[1]))];
  let pageOk = 0;
  const batch = 4;
  for (let i = 0; i < refs.length; i += batch) {
    const slice = refs.slice(i, i + batch);
    const results = await Promise.all(
      slice.map(async (ref) => {
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            const r = await fetch(BASE + ref);
            try { await r.arrayBuffer(); } catch {}
            return { ref, status: r.status };
          } catch (e) {
            if (attempt === 1) return { ref, status: 0, err: String(e.cause && e.cause.code || e.message) };
            await new Promise((res) => setTimeout(res, 60));
          }
        }
      })
    );
    for (const r of results) {
      if (r.status === 200) {
        okRefs++;
        pageOk++;
      } else bad.push(r);
    }
  }
  perPage.push({ page: p, status, refs: refs.length, ok: pageOk });
}

console.log(JSON.stringify({ pages: perPage, refsOk: okRefs, refsBad: bad.length, badSample: bad.slice(0, 25) }, null, 2));
