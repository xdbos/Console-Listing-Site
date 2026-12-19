const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const euro = (n) => (Number.isInteger(n) ? n.toLocaleString('en-GB') : n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })) + ' €';
const plain = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const PAGE = 40;
const GOOD_DEAL = 10;

let data;
let byId = {};
let shown = PAGE;

// ---------- Saved listings ----------
const saved = new Set((() => {
  try { return JSON.parse(localStorage.getItem('saved')) ?? []; } catch { return []; }
})());
function toggleSaved(id) {
  saved.has(id) ? saved.delete(id) : saved.add(id);
  try { localStorage.setItem('saved', JSON.stringify([...saved])); } catch { /* private mode */ }
}

// ---------- State, kept in the address so a search can be shared ----------
const DEFAULTS = { q: '', platform: '', model: '', sort: 'deal', min: '', max: '', cond: '', days: '', city: '', stores: '', deals: '', drops: '', saved: '', noFaulty: '', noModded: '', noStock: '' };
const state = { ...DEFAULTS };
for (const [k, v] of new URLSearchParams(location.search)) if (k in DEFAULTS) state[k] = v;

function set(changes) {
  Object.assign(state, changes);
  shown = PAGE;
  const p = new URLSearchParams(Object.entries(state).filter(([k, v]) => v && v !== DEFAULTS[k]));
  history.replaceState(null, '', p.size ? '?' + p : location.pathname);
  render();
}

// ---------- Filtering ----------
function matches(l, { ignoreModel = false, ignoreStore = false } = {}) {
  const s = state;
  const model = byId[l.model];
  if (s.platform && model.platform !== s.platform) return false;
  if (!ignoreModel && s.model && l.model !== s.model) return false;
  if (!ignoreStore && s.stores && !s.stores.split(',').includes(l.store)) return false;
  if (s.min && l.price < Number(s.min)) return false;
  if (s.max && l.price > Number(s.max)) return false;
  if (s.cond === 'new' && l.condition !== 'new') return false;
  if (s.cond === 'used' && l.condition === 'new') return false;
  if (s.days && !(l.listedAt && Date.now() - Date.parse(l.listedAt) <= s.days * 864e5)) return false;
  if (s.city && l.city !== s.city) return false;
  if (s.deals && !(l.off >= GOOD_DEAL)) return false;
  if (s.drops && !l.previousPrice) return false;
  if (s.saved && !saved.has(l.id)) return false;
  if (s.noFaulty && l.faulty) return false;
  if (s.noModded && l.modded) return false;
  if (s.noStock && l.inStock === false) return false;
  if (s.q) {
    const hay = plain(`${l.title} ${model.name} ${l.city ?? ''} ${storeOf(l).name}`);
    if (!plain(s.q).split(/\s+/).every((w) => hay.includes(w))) return false;
  }
  return true;
}
const storeOf = (l) => data.stores.find((s) => s.id === l.store);

// Unusually cheap, faulty and sold-out items sink below ordinary deals. Old ads
// lose a point per day after two weeks, because the console has often been sold.
const staleness = (l) => (l.listedAt ? Math.min(60, Math.max(0, (Date.now() - Date.parse(l.listedAt)) / 864e5 - 14)) : 0);
const dealRank = (l) => (l.inStock === false ? -2000 : l.suspicious || l.faulty ? -1000 : 0) + (l.off ?? -500) - staleness(l);
const SORTS = {
  deal: (a, b) => dealRank(b) - dealRank(a) || a.price - b.price,
  price: (a, b) => a.price - b.price,
  priceDesc: (a, b) => b.price - a.price,
  new: (a, b) => (b.listedAt ?? '').localeCompare(a.listedAt ?? '') || a.price - b.price,
  trust: (a, b) => storeOf(b).trust - storeOf(a).trust || dealRank(b) - dealRank(a),
};

// ---------- Rendering ----------
function ago(iso) {
  const min = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60e3));
  if (min < 60) return min <= 1 ? 'just now' : `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? '1 day ago' : d < 60 ? `${d} days ago` : `${Math.round(d / 30)} months ago`;
}

function renderItem(l) {
  const store = storeOf(l);
  const name = byId[l.model].name;
  const tags = [];
  if (l.suspicious) tags.push('<span class="tag warn">Unusually cheap, check it carefully</span>');
  if (l.faulty) tags.push('<span class="tag warn">Faulty or for parts</span>');
  if (l.inStock === false) tags.push('<span class="tag warn">Out of stock</span>');
  if (l.modded) tags.push('<span class="tag">Modded</span>');
  if (l.memberPrice && l.memberPrice < l.price) tags.push(`<span class="tag">${euro(l.memberPrice)} for Pigu PLUS members</span>`);
  const group = l.condition === 'new' ? 'new' : 'used';
  const compare = l.off === null || l.faulty ? ''
    : l.off > 0 ? `<p class="below">${l.off}% below typical</p>`
    : l.off < 0 ? `<p>${-l.off}% above typical</p>` : '<p>Typical price</p>';
  const typical = compare ? `<p title="Middle asking price of ${l.sample} ${group} listings">Typical ${group}: ${euro(l.typical)}</p>` : '';
  const isSaved = saved.has(l.id);
  return `<li class="item${l.inStock === false ? ' out' : ''}">
    <div class="thumb">${l.image ? `<img src="${esc(l.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" data-name="${esc(name)}">` : esc(name)}</div>
    <div>
      <h3><a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.title)}</a></h3>
      <p class="meta"><span>${esc(store.name)}</span><span class="score">Trust ${store.trust}/100</span>${l.condition ? `<span>${l.condition === 'new' ? 'New' : 'Used'}</span>` : ''}${l.city ? `<span>${esc(l.city)}</span>` : ''}${l.listedAt ? `<span>${ago(l.listedAt)}</span>` : ''}</p>
      ${tags.length ? `<p class="tags">${tags.join('')}</p>` : ''}
    </div>
    <div class="cost">
      <div class="price">${euro(l.price)}</div>
      ${l.previousPrice ? `<del>${euro(l.previousPrice)}</del>` : ''}
      ${compare}${typical}
    </div>
    <button type="button" class="save" data-save="${esc(l.id)}" aria-pressed="${isSaved}" aria-label="Save ${esc(l.title)}">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-6-4.5L6 21z"/></svg>
    </button>
  </li>`;
}

function renderBoard() {
  $('platforms').innerHTML = [{ id: '', name: 'All consoles' }, ...data.platforms]
    .map((p) => `<button type="button" data-platform="${p.id}" aria-pressed="${state.platform === p.id}">${esc(p.name)}</button>`).join('');

  const groups = new Map();
  for (const l of data.listings) {
    if (!matches(l, { ignoreModel: true })) continue;
    const g = groups.get(l.model) ?? { count: 0, low: Infinity };
    g.count++;
    if (!l.suspicious && !l.faulty && l.inStock !== false) g.low = Math.min(g.low, l.price);
    groups.set(l.model, g);
  }
  const scroll = $('board').scrollLeft;
  $('board').innerHTML = data.models
    .filter((m) => groups.has(m.id) || state.model === m.id)
    .map((m) => {
      const g = groups.get(m.id) ?? { count: 0, low: Infinity };
      return `<button type="button" data-model="${m.id}" aria-pressed="${state.model === m.id}"><strong>${esc(m.name)}</strong><small>${Number.isFinite(g.low) ? `from ${euro(g.low)}, ` : ''}${g.count} listed</small></button>`;
    }).join('');
  $('board').scrollLeft = scroll;
}

function renderFilters() {
  const on = state.stores ? state.stores.split(',') : [];
  const counts = {};
  for (const l of data.listings) if (matches(l, { ignoreStore: true })) counts[l.store] = (counts[l.store] ?? 0) + 1;
  const focused = document.activeElement?.dataset?.store;
  $('stores').innerHTML = data.stores.map((s) => `<label class="check"><input type="checkbox" data-store="${s.id}" ${on.includes(s.id) ? 'checked' : ''}> ${esc(s.name)} <span class="n">${counts[s.id] ?? 0}</span></label>`).join('');
  if (focused) $('stores').querySelector(`[data-store="${focused}"]`)?.focus();

  const form = $('form');
  for (const name of ['min', 'max', 'days', 'city']) if (form.elements[name] !== document.activeElement) form.elements[name].value = state[name];
  form.elements.cond.value = state.cond;
  for (const name of ['deals', 'drops', 'saved', 'noFaulty', 'noModded', 'noStock']) form.elements[name].checked = Boolean(state[name]);
  $('savedCount').textContent = saved.size || '';
  if ($('q') !== document.activeElement) $('q').value = state.q;
  $('sort').value = state.sort in SORTS ? state.sort : 'deal';
}

function renderElsewhere() {
  const term = state.model ? byId[state.model].name : state.q || data.platforms.find((p) => p.id === state.platform)?.name || 'PlayStation';
  $('elsewhere').innerHTML = data.elsewhere.map((e) => {
    const searches = e.url.includes('{q}');
    return `<li><a href="${esc(e.url.replace('{q}', encodeURIComponent(term)))}" target="_blank" rel="noopener noreferrer">${esc(e.name)}${searches ? `: search “${esc(term)}”` : ''}</a><small>${esc(e.why)}</small></li>`;
  }).join('');
}

function render() {
  const found = data.listings.filter((l) => matches(l)).sort(SORTS[state.sort] ?? SORTS.deal);
  renderBoard();
  renderFilters();
  renderElsewhere();
  const what = state.model ? byId[state.model].name : state.platform ? data.platforms.find((p) => p.id === state.platform)?.name ?? '' : '';
  $('heading').textContent = found.length
    ? `${found.length} ${what} ${found.length === 1 ? 'listing' : 'listings'}`.replace(/\s+/g, ' ')
    : data.listings.length ? 'Nothing matches. Try removing a filter.' : 'No prices yet. The first check takes about two minutes.';
  $('list').innerHTML = found.slice(0, shown).map(renderItem).join('');
  $('more').hidden = found.length <= shown;
  $('more').textContent = `Show more (${found.length - shown} left)`;
}

function renderStatus() {
  $('updated').textContent = data.updatedAt ? `Checked ${ago(data.updatedAt)}` : '';
  // Only the local server can check on demand; the hosted site is on a timer.
  $('refresh').hidden = !data.canRefresh;
  $('refresh').disabled = Boolean(data.refreshing);
  $('refresh').textContent = data.refreshing ? 'Checking prices…' : 'Check prices now';
  const failed = data.stores.filter((s) => data.storeStatus[s.id]?.ok === false).map((s) => s.name);
  const old = data.stores
    .filter((s) => Date.now() - Date.parse(data.storeStatus[s.id]?.checkedAt) > 24 * 36e5)
    .map((s) => `${s.name} (${ago(data.storeStatus[s.id].checkedAt)})`);
  if (old.length) notice(`Some prices are older. Last checked: ${old.join(', ')}.`);
  else if (failed.length) notice(`Could not check ${failed.join(', ')} last time, so those prices may be older.`);
}
function notice(text) {
  $('notice').textContent = text ?? '';
  $('notice').hidden = !text;
}

function renderTrust() {
  const { stores, trustCriteria: criteria } = data;
  $('trustTable').innerHTML = `<thead><tr><th scope="col">Check</th>${stores.map((s) => `<th scope="col">${esc(s.name)}</th>`).join('')}</tr></thead>
    <tbody>${criteria.map((c) => `<tr><th scope="row">${esc(c.label)}</th>${stores.map((s) => `<td>${s.meets.includes(c.id) ? c.points : '–'}</td>`).join('')}</tr>`).join('')}</tbody>
    <tfoot><tr><th scope="row">Score</th>${stores.map((s) => `<td>${s.trust}</td>`).join('')}</tr></tfoot>`;
  $('trustNotes').innerHTML = stores.map((s) => `<li><strong>${esc(s.name)}</strong> ${esc(s.note)}</li>`).join('');
}

// ---------- Loading and refreshing ----------
async function load() {
  const res = await fetch('data.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const d = await res.json();
  // `stores` is the store list; `storeStatus` is the result of the last check.
  data = d;
  byId = Object.fromEntries(d.models.map((m) => [m.id, m]));
  const cities = [...new Set(d.listings.map((l) => l.city).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'lt'));
  $('city').innerHTML = '<option value="">Anywhere</option>' + cities.map((c) => `<option>${esc(c)}</option>`).join('');
  if (!(state.model in byId)) state.model = '';
  notice('');
  renderTrust();
  renderStatus();
  render();
  if (d.refreshing) waitForRefresh();
}

let polling = false;
async function waitForRefresh() {
  if (polling) return;
  polling = true;
  try {
    for (;;) {
      await new Promise((r) => setTimeout(r, 4000));
      const s = await fetch('/api/status').then((r) => r.json()).catch(() => null);
      if (s && !s.refreshing) break;
    }
  } finally {
    polling = false;
  }
  await load();
}

// ---------- Events ----------
$('platforms').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  set({ platform: b.dataset.platform, model: '' });
  $('platforms').querySelector('[aria-pressed="true"]')?.focus();
});
$('board').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const id = b.dataset.model;
  set({ model: state.model === id ? '' : id });
  $('board').querySelector(`[data-model="${id}"]`)?.focus({ preventScroll: true });
});
$('q').addEventListener('input', (e) => set({ q: e.target.value.trim() }));
$('sort').addEventListener('change', (e) => set({ sort: e.target.value }));
$('form').addEventListener('submit', (e) => e.preventDefault());
$('form').addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset.store) {
    return set({ stores: [...$('stores').querySelectorAll(':checked')].map((i) => i.dataset.store).join(',') });
  }
  set({ [t.name]: t.type === 'checkbox' ? (t.checked ? '1' : '') : t.value });
});
$('clear').addEventListener('click', () => set({ ...DEFAULTS, sort: state.sort }));
$('more').addEventListener('click', () => { shown += PAGE; render(); });
$('list').addEventListener('click', (e) => {
  const b = e.target.closest('[data-save]');
  if (!b) return;
  const id = b.dataset.save;
  toggleSaved(id);
  b.setAttribute('aria-pressed', saved.has(id));
  $('savedCount').textContent = saved.size || '';
  if (state.saved) render();
});
// Image missing or blocked by the store: show the console's name instead.
$('list').addEventListener('error', (e) => {
  if (e.target.tagName === 'IMG') e.target.replaceWith(e.target.dataset.name);
}, true);
$('refresh').addEventListener('click', async () => {
  const res = await fetch('/api/refresh', { method: 'POST', headers: { 'x-requested-with': 'site' } }).catch(() => null);
  if (!res) return notice('Could not reach the site’s server. Is it still running?');
  const body = await res.json();
  if (!res.ok) return notice(body.error);
  notice('');
  data.refreshing = true;
  renderStatus();
  waitForRefresh();
});
$('openTrust').addEventListener('click', () => $('trust').showModal());

const wide = matchMedia('(min-width: 861px)');
const syncFilters = () => { $('filters').open = wide.matches; };
wide.addEventListener('change', syncFilters);
syncFilters();

load().catch((e) => {
  console.error(e);
  $('heading').textContent = 'Prices could not be loaded. Reload the page to try again.';
});
