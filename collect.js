// Reads every store and writes data/listings.json. Run with: npm run collect
// Optional: node collect.js kinect pigu   (only those stores)
//           node collect.js --offline     (re-sort saved items, no requests)
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { ADAPTERS } from './lib/adapters.js';
import { classify, flags, looksIncomplete, scoreDeals } from './lib/classify.js';
import { siteFetcher } from './lib/fetcher.js';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'data');
const OUT = path.join(DIR, 'listings.json');
const HISTORY = path.join(DIR, 'history.json');
const RAW = path.join(DIR, 'raw');
const AUDIT = path.join(DIR, 'rejected.json');
const FORGET_AFTER = 90 * 864e5;

async function readJson(file, fallback) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (e) {
    if (e.code === 'ENOENT') return fallback;
    throw e;
  }
}
async function writeJson(file, value) {
  await writeFile(file + '.tmp', JSON.stringify(value));
  await rename(file + '.tmp', file);
}
const safeUrl = (u) => (/^https:\/\//.test(u ?? '') ? u : null);

async function readStore(adapter, offline) {
  const rawFile = path.join(RAW, adapter.id + '.json');
  if (offline) {
    const items = await readJson(rawFile, null);
    return items
      ? { id: adapter.id, ok: true, items, warnings: [], requests: 0, ms: 0, offline }
      : { id: adapter.id, ok: false, error: 'no saved items', warnings: [], requests: 0, ms: 0 };
  }
  const started = Date.now();
  const warnings = [];
  const site = siteFetcher(adapter.origin, adapter.pause);
  try {
    const items = await adapter.run(site, (w) => warnings.push(w));
    await writeJson(rawFile, items);
    return { id: adapter.id, ok: true, items, warnings, requests: site.requests, ms: Date.now() - started };
  } catch (e) {
    return { id: adapter.id, ok: false, error: e.message, warnings, requests: site.requests, ms: Date.now() - started };
  }
}

export async function collect(only = [], { offline = false } = {}) {
  await mkdir(RAW, { recursive: true });
  const previous = await readJson(OUT, { listings: [], stores: {} });
  const history = await readJson(HISTORY, { firstScan: {}, items: {} });
  const adapters = only.length ? ADAPTERS.filter((a) => only.includes(a.id)) : ADAPTERS;
  if (!adapters.length) throw new Error('No such store. Known: ' + ADAPTERS.map((a) => a.id).join(', '));

  const results = await Promise.all(adapters.map((a) => readStore(a, offline)));
  const now = new Date().toISOString();
  for (const r of results) {
    if (!r.ok || r.offline) continue;
    const count = new Set(r.items.filter((i) => classify(i).model).map((i) => i.key)).size;
    const before = previous.listings.filter((l) => l.store === r.id).length;
    const lowReads = previous.stores[r.id]?.lowReads ?? 0;
    if (looksIncomplete(count, before, lowReads)) {
      Object.assign(r, { ok: false, lowReads: lowReads + 1, error: `only ${count} consoles, was ${before}; keeping the earlier ones` });
    }
  }
  const stores = { ...previous.stores };
  const rejected = [];
  // Stores that were skipped or failed keep their last known listings.
  const refreshed = new Set(results.filter((r) => r.ok).map((r) => r.id));
  const listings = previous.listings.filter((l) => !refreshed.has(l.store));

  for (const r of results) {
    if (!r.ok) {
      stores[r.id] = { ...stores[r.id], ok: false, error: r.error, ...(r.lowReads && { lowReads: r.lowReads }) };
      console.log(`${r.id}: FAILED, ${r.error}`);
      continue;
    }
    const firstScan = (history.firstScan[r.id] ??= now);
    const seen = new Set();
    let kept = 0;
    for (const item of r.items) {
      const id = r.id + ':' + item.key;
      if (seen.has(id)) continue;
      seen.add(id);
      // Remember every item, even rejected ones, so that a change to our own
      // sorting rules never makes an old item look newly listed.
      const past = (history.items[id] ??= { firstSeen: now, prices: [] });
      past.lastSeen = now;
      const verdict = classify(item);
      // New "PSP" or "Game Boy" items at a general retailer are look-alikes.
      if (r.id === 'pigu' && ['psp', 'gba', 'game-boy', 'nes', 'snes'].includes(verdict.model)) verdict.model = 'retro-clone';
      const url = safeUrl(item.url);
      if (verdict.reject || !url) {
        rejected.push({ store: r.id, why: verdict.reject ?? 'bad-url', price: item.price, title: item.title });
        continue;
      }
      const lastPrice = past.prices.at(-1)?.[1];
      if (lastPrice !== item.price) past.prices.push([now, item.price]);
      const before = past.prices.at(-2);
      listings.push({
        id, store: r.id, title: item.title, url, image: safeUrl(item.image),
        price: item.price, memberPrice: item.memberPrice ?? null,
        model: verdict.model, condition: item.condition ?? null,
        city: item.city ?? null, inStock: item.inStock ?? null,
        ...flags(item),
        // On a store's first scan we cannot know what is new, so leave it empty.
        listedAt: item.postedAt ?? (past.firstSeen > firstScan ? past.firstSeen : null),
        previousPrice: before && before[1] > item.price ? before[1] : null,
      });
      kept++;
    }
    stores[r.id] = { ok: true, checkedAt: r.offline ? stores[r.id]?.checkedAt ?? now : now, count: kept, warnings: r.warnings.length };
    console.log(`${r.id}: ${kept} consoles from ${seen.size} items, ${r.requests} requests, ${(r.ms / 1000).toFixed(0)}s${r.warnings.length ? ', warnings: ' + r.warnings.join('; ') : ''}`);
  }

  for (const [id, h] of Object.entries(history.items)) {
    if (Date.now() - Date.parse(h.lastSeen) > FORGET_AFTER) delete history.items[id];
  }
  const scored = scoreDeals(listings);
  await writeJson(HISTORY, history);
  await writeJson(AUDIT, rejected);
  await writeJson(OUT, { updatedAt: refreshed.size && !offline ? now : previous.updatedAt, stores, listings: scored });
  return { total: scored.length, failed: results.filter((r) => !r.ok).map((r) => r.id) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { total, failed } = await collect(process.argv.slice(2).filter((a) => !a.startsWith('--')), { offline: process.argv.includes('--offline') });
  console.log(`Total: ${total} consoles`);
  if (failed.length) process.exitCode = 1;
}
