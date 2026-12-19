// Serves the site at http://localhost:4173 and refreshes prices while running.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { collect } from './collect.js';
import { payload, readData } from './lib/payload.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(ROOT, 'public');
const PORT = Number(process.env.PORT ?? 4173);
const STALE_MS = 6 * 36e5;
const MIN_GAP_MS = 15 * 60e3; // never bother the stores more often than this
const AUTO = process.env.AUTO_REFRESH !== '0';

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' };
let running = null;
let lastRun = 0;

function refresh() {
  if (running) return;
  lastRun = Date.now();
  running = collect()
    .catch((e) => console.error('Refresh failed:', e))
    .finally(() => { running = null; });
}

async function refreshIfStale() {
  const { updatedAt } = await readData();
  if (!updatedAt || Date.now() - Date.parse(updatedAt) > STALE_MS) refresh();
}

function json(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}

const server = createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url, 'http://localhost');
    res.setHeader('x-content-type-options', 'nosniff');

    if (pathname === '/data.json' && req.method === 'GET') {
      return json(res, 200, { ...(await payload()), canRefresh: true, refreshing: Boolean(running) });
    }
    if (pathname === '/api/status' && req.method === 'GET') {
      return json(res, 200, { updatedAt: (await readData()).updatedAt, refreshing: Boolean(running) });
    }
    if (pathname === '/api/refresh' && req.method === 'POST') {
      // A custom header cannot be sent cross-site without permission.
      if (req.headers['x-requested-with'] !== 'site') return json(res, 403, { error: 'Forbidden' });
      if (running) return json(res, 202, { refreshing: true });
      const { updatedAt } = await readData();
      const wait = Math.max(lastRun, updatedAt ? Date.parse(updatedAt) : 0) + MIN_GAP_MS - Date.now();
      if (wait > 0) return json(res, 429, { error: `Prices were just checked. Try again in ${Math.ceil(wait / 60e3)} min.` });
      refresh();
      return json(res, 202, { refreshing: true });
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: 'Method not allowed' });
    const file = path.join(PUBLIC, decodeURIComponent(pathname === '/' ? '/index.html' : pathname));
    if (!file.startsWith(PUBLIC + path.sep) || !(await stat(file).catch(() => null))?.isFile()) {
      return json(res, 404, { error: 'Not found' });
    }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(req.method === 'HEAD' ? undefined : await readFile(file));
  } catch (e) {
    if (e instanceof URIError) return json(res, 400, { error: 'Bad address' });
    console.error(e);
    if (!res.headersSent) json(res, 500, { error: 'Something went wrong' });
    else res.end();
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Console prices: http://localhost:${PORT}`);
  if (!AUTO) return;
  refreshIfStale();
  setInterval(refreshIfStale, 30 * 60e3);
});
