import { scoreDeals } from './classify.js';

/** Per store, keep whichever copy was checked most recently. */
export function mergeStores(base, other) {
  const stores = { ...base.stores };
  let listings = base.listings;
  for (const [id, status] of Object.entries(other.stores)) {
    if (!status.checkedAt || status.checkedAt <= (stores[id]?.checkedAt ?? '')) continue;
    stores[id] = status;
    listings = [...listings.filter((l) => l.store !== id), ...other.listings.filter((l) => l.store === id)];
  }
  const updatedAt = [base.updatedAt, other.updatedAt].filter(Boolean).sort().at(-1) ?? null;
  return { updatedAt, stores, listings: scoreDeals(listings) };
}
