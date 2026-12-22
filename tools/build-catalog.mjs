#!/usr/bin/env node
/**
 * Builds the Click Jogos Reborn catalog from the mirrored pages.
 *
 * Reads every mirrored game page (the `__NEXT_DATA__` payload the original
 * Next.js site embedded), extracts only information that actually exists on the
 * page, and writes app/public/data/*.json. Nothing is invented: missing fields
 * are left null and flagged in the generated report.
 *
 * Original mirror files are never written to.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'app', 'public', 'data');
const NEXT_DATA_RE = /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/;

const SKIP_DIRS = new Set(['_cdn', '_next', '_state', 'next-img', 'app', 'node_modules', 'tools', 'docs', '.git', 'android', 'electron', 'dist', 'games', 'https_']);

const SOURCE_HOSTS = [
  [/(^|\.)yandex\.(com|net|ru)$/i, 'yandex'],
  [/playgama\.com$/i, 'playgama'],
  [/gamemonetize/i, 'gamemonetize'],
  [/inlogic\.sk$/i, 'inlogic'],
  [/gamedistribution\.com$/i, 'gamedistribution'],
  [/gamearter\.com$/i, 'gamearter'],
  [/gamerina\.eu$/i, 'gamerina'],
  [/digitap\.eu$/i, 'digitap'],
  [/retrogames\.cc$/i, 'retrogames'],
];

const RATING_LABELS = {
  L: 'Livre',
  10: '10 anos',
  12: '12 anos',
  14: '14 anos',
  16: '16 anos',
  18: '18 anos',
};

function decodeEntities(value) {
  return value
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&#x2F;/g, '/')
    .replace(/&hellip;/g, '…')
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–');
}

function htmlToText(html) {
  if (!html) return null;
  const text = decodeEntities(
    String(html)
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
      .replace(/<[^>]+>/g, ' '),
  )
    .replace(/[ \t\u00a0]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .trim();
  return text || null;
}

function normalizeRoute(route) {
  if (!route) return null;
  let value = String(route).trim();
  value = value.replace(/^https?:\/\/(www\.)?clickjogos\.com\.br/i, '');
  value = value.split('#')[0].split('?')[0];
  if (!value.startsWith('/')) value = '/' + value;
  value = value.replace(/\/+$/, '');
  return value || '/';
}

function routeToFile(route) {
  const clean = normalizeRoute(route);
  if (!clean || clean === '/') return path.join(ROOT, 'index.html');
  return path.join(ROOT, clean.slice(1), 'index.html');
}

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

function classifySource(embedUrl, snippet) {
  const host = hostOf(embedUrl);
  let kind = 'external';
  for (const [pattern, name] of SOURCE_HOSTS) {
    if (host && pattern.test(host)) {
      kind = name;
      break;
    }
  }
  const lowerEmbed = `${embedUrl || ''} ${snippet || ''}`.toLowerCase();
  const format = lowerEmbed.includes('.swf') || lowerEmbed.includes('ruffle') ? 'flash' : 'html5';
  return { kind, host, format };
}

/** Strips Next.js' `__BUILD_MANIFEST` style suffixes from mirrored asset names. */
function assetPath(url) {
  if (!url || typeof url !== 'string') return null;
  if (!url.startsWith('/')) return null;
  return url;
}

function absoluteAsset(relPath) {
  return path.join(ROOT, relPath.replace(/^\//, '').split('?')[0]);
}

function localAssetExists(relPath) {
  if (!relPath) return false;
  return existsCache.get(relPath) ?? false;
}

const existsCache = new Map();

async function primeExists(paths) {
  let checked = 0;
  for (const rel of paths) {
    if (!rel || existsCache.has(rel)) continue;
    const abs = absoluteAsset(rel);
    try {
      const stat = await fs.stat(abs);
      existsCache.set(rel, stat.isFile() && stat.size > 0);
    } catch {
      existsCache.set(rel, false);
    }
    checked += 1;
  }
  return checked;
}

async function walkGamePages(dir, acc = []) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    if (SKIP_DIRS.has(entry.name) || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    const rel = path.relative(ROOT, full).split(path.sep).join('/');
    let hasPage = false;
    try {
      const stat = await fs.stat(path.join(full, 'index.html'));
      hasPage = stat.isFile();
    } catch {
      hasPage = false;
    }
    if (hasPage) acc.push(rel);
    if (rel.split('/').length < 2) await walkGamePages(full, acc);
  }
  return acc;
}

function pickImage(entry) {
  const attributes = entry?.image?.data?.attributes;
  if (!attributes) return null;
  return {
    url: assetPath(attributes.url),
    width: attributes.width ?? null,
    height: attributes.height ?? null,
    formats: Object.fromEntries(
      Object.entries(attributes.formats || {}).map(([key, value]) => [key, assetPath(value?.url)]),
    ),
    description: entry.description ?? null,
  };
}

async function readNextData(file) {
  const html = await fs.readFile(file, 'utf8');
  const match = NEXT_DATA_RE.exec(html);
  if (!match) return null;
  try {
    return JSON.parse(match[1]);
  } catch {
    return null;
  }
}

function extractGamePayload(page) {
  const data = page?.props?.pageProps?.data;
  if (data?.game) return { type: 'game', item: data.game, pageProps: page.props.pageProps };
  if (data?.category) return { type: 'category', item: data.category, pageProps: page.props.pageProps };
  return { type: 'other', pageProps: page?.props?.pageProps };
}

function gameEntryFromPayload(payload, route) {
  const game = payload.item;
  const attributes = game?.attributes || game || {};
  const categoryData = attributes.main_category?.data;
  const categoryAttrs = categoryData?.attributes || null;

  const desktopSnippet = game.desktop?.urlsnippet || null;
  const mobileSnippet = game.mobile?.urlsnippet || null;
  const snippet = desktopSnippet || mobileSnippet || null;
  const srcMatch = snippet ? /src\s*=\s*"([^"]+)"/i.exec(snippet) : null;
  const embedUrl = srcMatch ? decodeEntities(srcMatch[1]) : null;
  const source = embedUrl ? classifySource(embedUrl, snippet) : null;

  const thumb = pickImage(game.thumbcover);
  const seo = game.seo || null;
  const ratingRaw = attributes.rating ?? null;
  const id = route.replace(/^\//, '');

  return {
    id,
    route: '/' + id,
    slug: attributes.slug || null,
    title: attributes.title || null,
    headline: attributes.headline || null,
    descriptionHtml: attributes.description || null,
    description: htmlToText(attributes.description),
    rating: ratingRaw,
    ratingLabel: ratingRaw && RATING_LABELS[ratingRaw] ? RATING_LABELS[ratingRaw] : null,
    preroll: Boolean(attributes.preroll),
    publishedAt: attributes.publishedAt || attributes.createdAt || null,
    updatedAt: attributes.updatedAt || null,
    yandexId: attributes.yandex_id ?? null,
    category: categoryAttrs
      ? { slug: normalizeRoute(categoryAttrs.slug)?.slice(1) || null, name: categoryAttrs.name || null }
      : null,
    thumbnail: thumb?.url || null,
    thumbnailFormats: thumb?.formats || {},
    seo: seo
      ? {
          title: seo.title || null,
          description: seo.description || null,
          canonical: seo.canonical || null,
        }
      : null,
    source: source
      ? {
          platform: source.kind,
          host: source.host,
          format: source.format,
          embedUrl,
          desktopSnippet,
          mobileSnippet,
        }
      : null,
    mirroredPage: route === '/' ? '/index.html' : `${route}/index.html`,
  };
}

function categoryEntryFromPayload(payload, route) {
  const category = payload.item;
  const attributes = category?.attributes || category;
  const slug = normalizeRoute(attributes.slug)?.slice(1) || null;
  return {
    slug,
    name: attributes.name || null,
    route: normalizeRoute(route),
    descriptionHtml: attributes.content || null,
    description: htmlToText(attributes.content),
    icon: assetPath(attributes.icon?.data?.attributes?.url || attributes.icon?.url || null),
    adultContent: Boolean(attributes.adult_content),
    order: attributes.order ?? null,
    gamesCount: category?.games?.data?.length ?? null,
  };
}

function collectHome(pageProps) {
  if (!pageProps) return null;
  const stories = (pageProps.home_blocks?.storys || []).map((item) => ({
    id: item.id,
    title: item.title || null,
    link: item.link || null,
    external: Boolean(item.isExternal),
    image: pickImage(item.cover)?.url || null,
  }));
  const banners = (pageProps.home_blocks?.banners || []).map((item) => ({
    id: item.id,
    title: item.title || item.cover?.description || null,
    link: item.link || null,
    external: Boolean(item.isExternal),
    image: pickImage(item.cover)?.url || null,
  }));
  const sections = (pageProps.cats_home || []).map((block) => ({
    id: block.id,
    title: block.customtitle || null,
    icon: pickImage(block.thumbicon)?.url || null,
    ordering: block.order || null,
    games: (block.selected_games || [])
      .map((game) => {
        const attributes = game?.attributes || game;
        const categorySlug = attributes?.main_category?.data?.attributes?.slug;
        if (!attributes?.slug) return null;
        const route = categorySlug ? `/${categorySlug}/${attributes.slug}` : null;
        return route ? route.replace(/^\//, '') : null;
      })
      .filter(Boolean),
  }));
  return { stories, banners, sections };
}

async function main() {
  const started = Date.now();
  console.log('› Lendo páginas do espelho…');
  const pageDirs = await walkGamePages(ROOT);
  console.log(`  ${pageDirs.length} diretórios com index.html`);

  const games = [];
  const categories = [];
  const otherPages = [];
  const problems = [];
  let home = null;
  let processed = 0;

  const homePage = await readNextData(path.join(ROOT, 'index.html'));
  if (homePage) {
    home = collectHome(homePage.props?.pageProps) || null;
    console.log(`  home: ${home?.stories.length ?? 0} stories, ${home?.banners.length ?? 0} banners, ${home?.sections.length ?? 0} seções`);
  }

  for (const dir of pageDirs) {
    const route = '/' + dir;
    let page;
    try {
      page = await readNextData(path.join(ROOT, dir, 'index.html'));
    } catch (error) {
      problems.push({ route, issue: 'read-error', detail: String(error.message || error) });
      continue;
    }
    if (!page) {
      problems.push({ route, issue: 'missing-next-data' });
      continue;
    }
    const payload = extractGamePayload(page);
    if (payload.type === 'game') {
      const entry = gameEntryFromPayload(payload, route);
      if (!entry.title || !entry.slug) {
        problems.push({ route, issue: 'game-without-title' });
        continue;
      }
      games.push(entry);
      await primeExists([entry.thumbnail, entry.category?.slug ? null : null].filter(Boolean));
    } else if (payload.type === 'category') {
      categories.push(categoryEntryFromPayload(payload, route));
    } else {
      otherPages.push(route);
      if (route === '/' && payload.pageProps) home = collectHome(payload.pageProps);
    }
    processed += 1;
    if (processed % 500 === 0) {
      console.log(`  ${processed}/${pageDirs.length} páginas (${games.length} jogos, ${categories.length} categorias)`);
      await primeExists(games.map((g) => g.thumbnail).filter(Boolean));
    }
  }

  await primeExists(games.map((g) => g.thumbnail).filter(Boolean));

  // Attach asset availability and detect duplicate titles/routes.
  const seenRoutes = new Map();
  const seenTitles = new Map();
  for (const game of games) {
    game.thumbnailAvailable = localAssetExists(game.thumbnail);
    game.offline = { status: 'online-only', reason: 'no-local-package' };
    if (seenRoutes.has(game.id)) problems.push({ route: game.route, issue: 'duplicate-route' });
    seenRoutes.set(game.id, true);
    const titleKey = (game.title || '').toLowerCase();
    if (seenTitles.has(titleKey)) problems.push({ route: game.route, issue: 'duplicate-title', detail: titleKey });
    seenTitles.set(titleKey, true);
  }

  games.sort((a, b) => (a.title || '').localeCompare(b.title || '', 'pt-BR'));

  const categoryNames = new Map(categories.map((category) => [category.slug, category.name]));
  const counts = new Map();
  for (const game of games) {
    const slug = game.category?.slug;
    if (!slug) continue;
    counts.set(slug, (counts.get(slug) || 0) + 1);
    if (!game.category.name && categoryNames.has(slug)) game.category.name = categoryNames.get(slug);
  }

  // Algumas categorias têm página duplicada no espelho (ex.: /categorias/slug e
  // /slug). Mantém a primeira ocorrência de cada slug.
  const seenCategorySlugs = new Set();
  const uniqueCategories = categories.filter((category) => {
    if (!category.slug || seenCategorySlugs.has(category.slug)) return false;
    seenCategorySlugs.add(category.slug);
    return true;
  });

  const categoryList = uniqueCategories
    .filter((category) => category.slug)
    .map((category) => ({
      ...category,
      gamesCount: counts.get(category.slug) || 0,
    }))
    .sort((a, b) => b.gamesCount - a.gamesCount);

  // Games whose category page was never mirrored still need a category label.
  for (const [slug, count] of counts) {
    if (!categoryList.some((category) => category.slug === slug)) {
      categoryList.push({
        slug,
        name: slug.replace(/^jogos-/, '').replace(/-/g, ' '),
        route: `/${slug}`,
        descriptionHtml: null,
        description: null,
        icon: null,
        adultContent: false,
        order: null,
        gamesCount: count,
        synthesizedLabel: 'slug-only',
      });
      problems.push({ route: `/${slug}`, issue: 'category-page-missing', detail: `${count} jogos` });
    }
  }

  const sources = {};
  const formats = {};
  let withoutThumbnail = 0;
  let withoutSource = 0;
  let withoutCategory = 0;
  let withoutDescription = 0;
  for (const game of games) {
    const platform = game.source?.platform || 'unknown';
    sources[platform] = (sources[platform] || 0) + 1;
    const format = game.source?.format || 'unknown';
    formats[format] = (formats[format] || 0) + 1;
    if (!game.thumbnailAvailable) withoutThumbnail += 1;
    if (!game.source) withoutSource += 1;
    if (!game.category?.slug) withoutCategory += 1;
    if (!game.description) withoutDescription += 1;
  }

  // Only thumbnail assets are needed by the app; keep the list for the asset copier.
  const referencedAssets = [...new Set(games.map((g) => g.thumbnail).filter((url) => url && localAssetExists(url)))];

  // As imagens da home e os ícones de categoria precisam existir em disco antes
  // de serem listadas para a cópia (o cache de existência começa vazio).
  const extraPaths = [];
  for (const item of [...(home?.stories || []), ...(home?.banners || []), ...(home?.sections || [])]) {
    if (item.image) extraPaths.push(item.image);
  }
  for (const category of categoryList) {
    if (category.icon) extraPaths.push(category.icon);
  }
  await primeExists(extraPaths);

  const extraAssets = [];
  if (home) {
    for (const item of [...home.stories, ...home.banners, ...home.sections]) {
      if (item.image && localAssetExists(item.image)) extraAssets.push(item.image);
    }
  }
  for (const category of categoryList) {
    if (category.icon && localAssetExists(category.icon)) extraAssets.push(category.icon);
  }
  const brandAssets = [
    '/_cdn/cj.ibxk.com.br/2022/11/19/19172349458000.png',
    '/next-img/sprite.png',
    '/next-img/star-full.svg',
    '/next-img/star-empty.svg',
  ].filter((rel) => localAssetExists(rel));

  const generatedAt = new Date().toISOString();
  const catalog = {
    generatedAt,
    source: 'clickjogos-mirror (páginas estáticas)',
    totals: {
      games: games.length,
      categories: categoryList.length,
      otherPages: otherPages.length,
      withoutThumbnail,
      withoutSource,
      withoutCategory,
      withoutDescription,
    },
    games,
  };
  const index = {
    generatedAt,
    totals: catalog.totals,
    games: games.map((game) => ({
      id: game.id,
      title: game.title,
      category: game.category?.slug || null,
      thumbnail: game.thumbnail,
      platform: game.source?.platform || null,
      rating: game.rating,
      publishedAt: game.publishedAt,
    })),
  };

  await fs.mkdir(OUT_DIR, { recursive: true });

  // App-facing shards: startup index, lazy search text, and per-category details.
  const normalizeText = (value) =>
    (value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  const search = games.map((game) => [
    game.id,
    normalizeText(game.title),
    normalizeText((game.description || '').slice(0, 320)),
  ]);
  const groups = new Map();
  for (const game of games) {
    const key = game.category?.slug || 'sem-categoria';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(game);
  }
  const gamesDir = path.join(OUT_DIR, 'games');
  await fs.rm(gamesDir, { recursive: true, force: true });
  await fs.mkdir(gamesDir, { recursive: true });
  for (const [key, list] of groups) {
    await fs.writeFile(
      path.join(gamesDir, `${key}.json`),
      JSON.stringify({
        generatedAt,
        category: key,
        games: list.map((game) => {
          const { descriptionHtml, seo, thumbnailFormats, ...rest } = game;
          return { ...rest, descriptionHtml: descriptionHtml || null };
        }),
      }),
    );
  }

  await fs.writeFile(path.join(OUT_DIR, 'catalog.json'), JSON.stringify(catalog));
  await fs.writeFile(path.join(OUT_DIR, 'catalog.index.json'), JSON.stringify(index));
  await fs.writeFile(path.join(OUT_DIR, 'catalog.search.json'), JSON.stringify(search));
  await fs.writeFile(path.join(OUT_DIR, 'categories.json'), JSON.stringify({ generatedAt, categories: categoryList }));
  await fs.writeFile(path.join(OUT_DIR, 'home.json'), JSON.stringify({ generatedAt, ...(home || { stories: [], banners: [], sections: [] }) }));
  await fs.writeFile(path.join(OUT_DIR, 'assets.json'), JSON.stringify({ generatedAt, thumbnails: referencedAssets, extras: [...new Set(extraAssets)], brand: brandAssets }));
  await fs.writeFile(
    path.join(OUT_DIR, 'audit-report.json'),
    JSON.stringify(
      {
        generatedAt,
        durationMs: Date.now() - started,
        totals: catalog.totals,
        sources,
        formats,
        problems: problems.slice(0, 500),
        problemCount: problems.length,
      },
      null,
      2,
    ),
  );

  console.log('\n› Catálogo gerado');
  console.log(`  jogos: ${games.length} · categorias: ${categoryList.length} · outras páginas: ${otherPages.length}`);
  console.log(`  fontes: ${JSON.stringify(sources)}`);
  console.log(`  formatos: ${JSON.stringify(formats)}`);
  console.log(`  sem thumbnail: ${withoutThumbnail} · sem fonte: ${withoutSource} · sem categoria: ${withoutCategory} · sem descrição: ${withoutDescription}`);
  console.log(`  problemas: ${problems.length} (ver app/public/data/audit-report.json)`);
  console.log(`  tempo: ${((Date.now() - started) / 1000).toFixed(1)}s`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
