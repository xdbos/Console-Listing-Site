// Polite fetching: obeys robots.txt, one request at a time per site, with a pause.

const UA = 'Mozilla/5.0 (compatible; ConsolePriceTracker/0.1)';
const PAUSE_MS = 900;
const MAX_BACKOFF_MS = 90_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Rules from every "User-agent: *" group. */
export function parseRobots(text) {
  const rules = [];
  let applies = false;
  let readingAgents = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    const m = line.match(/^([\w-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const field = m[1].toLowerCase();
    if (field === 'user-agent') {
      if (!readingAgents) applies = false;
      readingAgents = true;
      if (m[2] === '*') applies = true;
      continue;
    }
    readingAgents = false;
    if (applies && (field === 'allow' || field === 'disallow') && m[2]) {
      rules.push({ allow: field === 'allow', path: m[2] });
    }
  }
  return rules;
}

/** Longest matching rule wins; Allow wins ties. */
export function isAllowed(rules, pathAndQuery) {
  let best = { length: -1, allow: true };
  for (const r of rules) {
    const anchored = r.path.endsWith('$');
    const body = anchored ? r.path.slice(0, -1) : r.path;
    const re = new RegExp('^' + body.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + (anchored ? '$' : ''));
    if (!re.test(pathAndQuery)) continue;
    if (r.path.length > best.length || (r.path.length === best.length && r.allow)) {
      best = { length: r.path.length, allow: r.allow };
    }
  }
  return best.allow;
}

async function request(url) {
  return fetch(url, {
    headers: { 'user-agent': UA, 'accept-language': 'lt,en;q=0.7' },
    signal: AbortSignal.timeout(30_000),
  });
}

/** One of these per store, so requests to a site never overlap. */
export function siteFetcher(origin, pause = PAUSE_MS) {
  let rules;
  let last = 0;
  let count = 0;

  async function paced(url) {
    const wait = last + pause - Date.now();
    if (wait > 0) await sleep(wait);
    try {
      count++;
      return await request(url);
    } finally {
      last = Date.now();
    }
  }

  async function get(path) {
    const url = new URL(path, origin);
    if (!rules) {
      const res = await paced(new URL('/robots.txt', origin));
      if (res.status >= 500) throw new Error('robots.txt unavailable, so this site is skipped');
      rules = res.ok ? parseRobots(await res.text()) : [];
    }
    if (!isAllowed(rules, url.pathname + url.search)) {
      throw Object.assign(new Error('robots.txt does not allow ' + url.pathname + url.search), { code: 'ROBOTS' });
    }
    let res = await paced(url);
    if (res.status === 429) {
      // Asked to slow down: wait as long as they say, then try once more.
      const asked = Number(res.headers.get('retry-after')) * 1000;
      await sleep(Math.min(asked > 0 ? asked : 30_000, MAX_BACKOFF_MS));
      res = await paced(url);
    }
    if (!res.ok) throw Object.assign(new Error('HTTP ' + res.status + ' for ' + url.pathname), { status: res.status });
    return res.text();
  }

  return { get, get requests() { return count; } };
}
