// Pipeline step: node merge.js <file>  adds prices published from a home computer.
import { readFile, writeFile } from 'node:fs/promises';
import { mergeStores } from './lib/merge.js';
import { readData } from './lib/payload.js';

const other = JSON.parse(await readFile(process.argv[2], 'utf8'));
const merged = mergeStores(await readData(), other);
await writeFile(new URL('data/listings.json', import.meta.url), JSON.stringify(merged));
for (const [id, s] of Object.entries(merged.stores)) console.log(`${id}: ${merged.listings.filter((l) => l.store === id).length} listings, checked ${s.checkedAt}`);
