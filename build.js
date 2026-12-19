// Makes the hosted version in dist/: the website plus the latest prices.
import { cp, rm, writeFile } from 'node:fs/promises';
import { payload } from './lib/payload.js';

const MIN_LISTINGS = 50; // a near-empty result means collecting broke
const data = await payload();
if (data.listings.length < MIN_LISTINGS) {
  console.error(`Only ${data.listings.length} listings, so nothing is published and the old site stays up.`);
  process.exit(1);
}
await rm(new URL('dist/', import.meta.url), { recursive: true, force: true });
await cp(new URL('public/', import.meta.url), new URL('dist/', import.meta.url), { recursive: true });
await writeFile(new URL('dist/data.json', import.meta.url), JSON.stringify(data));
console.log(`Built dist/ with ${data.listings.length} listings, checked ${data.updatedAt}`);
