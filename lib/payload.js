// The single file the website reads: the catalogue plus the latest listings.
import { readFile } from 'node:fs/promises';
import { DISPLAY_ORDER, ELSEWHERE, MODELS, PLATFORMS, STORES, TRUST_CRITERIA } from './catalog.js';

const DATA = new URL('../data/listings.json', import.meta.url);
const position = (m) => (DISPLAY_ORDER.indexOf(m.id) + 1 || Infinity);
const catalog = {
  platforms: PLATFORMS,
  models: MODELS.map(({ id, name, platform }) => ({ id, name, platform }))
    .sort((a, b) => (position(a) === position(b) ? 0 : position(a) - position(b))),
  stores: STORES,
  trustCriteria: TRUST_CRITERIA,
  elsewhere: ELSEWHERE,
};

export async function readData() {
  try {
    return JSON.parse(await readFile(DATA, 'utf8'));
  } catch (e) {
    if (e.code === 'ENOENT') return { updatedAt: null, stores: {}, listings: [] };
    throw e;
  }
}

export async function payload() {
  const { updatedAt, stores: storeStatus, listings } = await readData();
  return { ...catalog, updatedAt, storeStatus, listings };
}
