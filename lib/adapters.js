// One adapter per store. Each has pure parse functions (tested separately) and a
// `run` that fetches pages and returns raw items:
// { key, title, url, image, price, condition, description?, city?, postedAt?, inStock? }
import { classify, normalize, parseAge, parsePrice } from './classify.js';

const ENTITIES = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ', euro: '€', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', bdquo: '„', eacute: 'é', scaron: 'š', Scaron: 'Š', reg: '®', trade: '™', hellip: '…' };
export function text(html) {
  return String(html ?? '')
    .replace(/<!--.*?-->/gs, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (all, n) => ENTITIES[n] ?? ENTITIES[n.toLowerCase()] ?? all)
    .replace(/\s+/g, ' ')
    .trim();
}
const pick = (s, re) => s.match(re)?.[1];
const conditionFrom = (title, fallback) => {
  const t = normalize(title);
  if (/naudot|atnaujint|refurb|atrist/.test(t)) return 'used';
  if (/\bnauj(?:as|a|i|os)\b/.test(t)) return 'new';
  return fallback;
};

/** Fetch several pages; one bad page is recorded rather than losing the store. */
async function each(paths, site, log, fn) {
  let ok = 0;
  let lastError;
  for (const p of paths) {
    try {
      await fn(await site.get(p), p);
      ok++;
    } catch (e) {
      lastError = e;
      log(`${p}: ${e.message}`);
      // Refused or told to slow down: stop, and keep the last good listings.
      if (e.status === 403 || e.status === 429) throw e;
    }
  }
  if (!ok && lastError) throw lastError;
}

// ---------- Skelbiu.lt ----------
export function parseSkelbiu(html, now) {
  return html.split(/<a\s+href="(?=\/skelbimai\/)/).slice(1).flatMap((c) => {
    const path = pick(c, /^([^"]+)"/);
    const id = pick(c, /data-item-id="(\d+)"/);
    if (!id) return [];
    const second = text(pick(c, /class="second-dataline">(.*?)<\/div>/s) ?? pick(c, /class="second-line">(.*?)<\/div>/s));
    const condition = normalize(pick(c, /Būklė:\s*([^<]+)/));
    return [{
      key: id,
      title: text(pick(c, /<div class="title">(.*?)<\/div>/s)),
      description: text(pick(c, /class="first-dataline">(.*?)<\/div>/s)),
      url: 'https://www.skelbiu.lt' + path,
      image: pick(c, /<img src="([^"]+)"/),
      price: parsePrice(text(pick(c, /<div class="price">(.*?)<\/div>/s))),
      condition: condition.startsWith('nauja') ? 'new' : condition ? 'used' : null,
      city: second.includes(',') ? second.split(',')[0].trim() : null,
      postedAt: parseAge(second, now),
    }];
  });
}

// search phrase -> pages to read
const SKELBIU_SEARCHES = {
  'playstation-5': 4, 'ps5': 3, 'playstation-5-pro': 1, 'playstation-4': 3, 'ps4': 3, 'ps4-pro': 1,
  'playstation-3': 2, 'ps3': 2, 'playstation-2': 2, 'ps2': 1, 'playstation-1': 1, 'ps1': 1,
  'psp': 2, 'ps-vita': 1, 'playstation-portal': 1,
  'xbox-series-x': 2, 'xbox-series-s': 2, 'xbox-one': 3, 'xbox-360': 2, 'xbox-classic': 1,
  'nintendo-switch': 3, 'nintendo-switch-oled': 1, 'nintendo-switch-lite': 1, 'nintendo-switch-2': 2,
  'nintendo-wii': 2, 'wii-u': 1, 'nintendo-3ds': 1, 'nintendo-ds': 1, 'gamecube': 1,
  'nintendo-nes': 1, 'super-nintendo': 1, 'nintendo-64': 1, 'gameboy': 1, 'sega': 2, 'atari': 1,
  'retro-konsole': 2, 'steam-deck': 1, 'rog-ally': 1, 'legion-go': 1,
};

const skelbiu = {
  id: 'skelbiu',
  origin: 'https://www.skelbiu.lt',
  async run(site, log) {
    const items = [];
    for (const [q, pages] of Object.entries(SKELBIU_SEARCHES)) {
      for (let p = 1; p <= pages; p++) {
        try {
          const found = parseSkelbiu(await site.get(`/paieska/${q}/${p > 1 ? p : ''}`));
          items.push(...found);
          if (found.length < 24) break;
        } catch (e) {
          log(`${q} page ${p}: ${e.message}`);
          if (e.status === 403 || e.status === 429) throw e; // asked to stop: stop
          break;
        }
      }
    }
    if (!items.length) throw new Error('no listings found');
    return items;
  },
};

// ---------- Kinect.lt ----------
export function parseKinect(html) {
  return html.split(/<article class="[^"]*js-product-miniature/).slice(1).flatMap((c) => {
    const key = pick(c, /data-id-product="(\d+)"/);
    const link = c.match(/<h3[^>]*>\s*<a href="([^"]+)"[^>]*title="([^"]+)"/);
    if (!key || !link) return [];
    const title = text(link[2]);
    return [{
      key, title, url: link[1],
      image: pick(c, /data-src="([^"]+)"/),
      price: parsePrice(pick(c, /class="price[^"]*"[^>]*>([^<]+)/)),
      condition: conditionFrom(title, 'new'),
    }];
  });
}
const KINECT_CATEGORIES = [
  '299-ps5-konsoles', '33-ps4-konsoles', '185-ps4-slim-konsoles', '186-ps4-pro-konsoles', '187-ps4-naudotos-konsoles',
  '326-xbox-series-konsoles', '330-xbox-series-x-konsoles', '331-xbox-series-s-konsoles', '333-naudotos-series-sx-konsoles',
  '37-xbox-one-konsoles', '188-xbox-one-s-ir-x-konsoles', '189-naudotos-xbox-one-konsoles',
  '290-konsoles', '51-konsoles', '398-naudotos-konsoles', '26-nintendo',
];
const kinect = {
  id: 'kinect',
  origin: 'https://kinect.lt',
  async run(site, log) {
    const items = [];
    await each(KINECT_CATEGORIES.map((c) => '/lt/' + c), site, log, (html) => items.push(...parseKinect(html)));
    return items;
  },
};

// ---------- Žaiskit.lt ----------
export function parseZaiskitSitemap(xml) {
  return [...xml.matchAll(/<loc>([^<]+-p(\d+))<\/loc>/g)].map((m) => ({
    url: text(m[1]),
    key: m[2],
    slug: decodeURIComponent(text(m[1])).split('/').pop().replace(/-p\d+$/, '').replace(/-/g, ' '),
  }));
}
export function parseZaiskitProduct(html) {
  for (const m of html.matchAll(/<script type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs)) {
    let d;
    try { d = JSON.parse(m[1]); } catch { continue; }
    if (d['@type'] !== 'Product') continue;
    const offer = [d.offers].flat()[0] ?? {};
    const title = text(d.name);
    const description = text(d.description);
    return {
      title, description: description.slice(0, 240),
      image: d.image?.[0]?.thumbnailUrl ?? d.image?.[0]?.contentUrl,
      price: parsePrice(offer.price),
      // Their markup says "new" for every item, so read the words instead.
      condition: conditionFrom(title, conditionFrom(description, null)),
      inStock: /InStock/.test(offer.availability ?? ''),
    };
  }
  return null;
}
const zaiskit = {
  id: 'zaiskit',
  origin: 'https://zaiskit.lt',
  pause: 2500, // answers 429 when read faster
  async run(site, log) {
    // The address alone tells consoles from games, so only those pages are read.
    const wanted = parseZaiskitSitemap(await site.get('/sitemap.xml'))
      .filter((p) => classify({ title: p.slug, price: Infinity }).model);
    const items = [];
    await each(wanted.map((p) => p.url), site, log, (html, url) => {
      const d = parseZaiskitProduct(html);
      if (d) items.push({ ...d, url, key: wanted.find((p) => p.url === url).key });
    });
    return items;
  },
};

// ---------- Pigu.lt ----------
export function parsePigu(html) {
  const marks = [...html.matchAll(/class="c-product-card__title">\s*<a href="([^"]+\?id=(\d+))"[^>]*?title="([^"]+)"/g)];
  return marks.map((m, i) => {
    const after = html.slice(m.index, marks[i + 1]?.index ?? m.index + 8000);
    const before = html.slice(marks[i - 1]?.index ?? Math.max(0, m.index - 8000), m.index);
    const prices = [...after.matchAll(/<span class="(c-price [^"]*)"[^>]*aria-label="([^"]+)"/g)];
    const plain = prices.find((p) => !/loyalty|leasing|old/.test(p[1]));
    const loyalty = prices.find((p) => /loyalty/.test(p[1]));
    const images = [...before.matchAll(/(?:data-src|src)="(https:\/\/[^"]+\.(?:jpe?g|webp|png)[^"]*)"/g)].map((x) => x[1]).filter((u) => !/assets\./.test(u));
    // Every title starts with the category name, even for phone cases.
    const title = text(m[3]).replace(/^Žaidimų konsolė\s+(?=\S)/, '');
    return {
      key: m[2], title, url: text(m[1]),
      image: images.at(-1),
      price: parsePrice(plain?.[2]),
      memberPrice: parsePrice(loyalty?.[2]),
      condition: conditionFrom(title, 'new'),
    };
  });
}
const pigu = {
  id: 'pigu',
  origin: 'https://pigu.lt',
  async run(site, log) {
    const base = '/lt/zaidimu-konsoles-kompiuteriai-xbox-sony-playstation-nintendo';
    const items = [];
    const seen = new Set();
    for (let p = 1; p <= 12; p++) {
      let page;
      try {
        page = parsePigu(await site.get(base + (p > 1 ? '?page=' + p : '')));
      } catch (e) {
        if (p === 1) throw e;
        log(`page ${p}: ${e.message}`);
        break;
      }
      const fresh = page.filter((i) => !seen.has(i.key));
      fresh.forEach((i) => seen.add(i.key));
      items.push(...fresh);
      if (!fresh.length) break;
    }
    return items;
  },
};

// ---------- Elesen.lt ----------
export function parseElesen(html) {
  const marks = [...html.matchAll(/<a class="product_name" href="([^"]+)">(.*?)<\/a>/gs)];
  return marks.map((m, i) => {
    const after = html.slice(m.index, marks[i + 1]?.index ?? m.index + 6000);
    const before = html.slice(marks[i - 1]?.index ?? Math.max(0, m.index - 4000), m.index);
    const title = text(m[2]);
    return {
      key: pick(after, /data-product-code>([^<]+)/)?.trim() ?? m[1],
      title, url: m[1],
      image: [...before.matchAll(/product-card__image [^"]*"\s+src="([^"]+)"/g)].at(-1)?.[1],
      // Cents sit in their own tag: 949<span class="cp">99 €</span>
      price: parsePrice(text(pick(after, /Kaina:<\/span>(.*?)<\/div>/s)?.replace(/<span class="cp">/, '.'))),
      condition: conditionFrom(title, 'new'),
      inStock: /badge--success/.test(after),
    };
  });
}
const elesen = {
  id: 'elesen',
  origin: 'https://www.elesen.lt',
  async run(site, log) {
    const items = [];
    const base = '/zaidimu-konsoles-zaidimai/zaidimu-konsoles/';
    await each(['playstation', 'xbox', 'nintendo-switch', 'kitos-konsoles'].map((c) => base + c), site, log, (html) => items.push(...parseElesen(html)));
    return items;
  },
};

// ---------- Skytech.lt ----------
export function parseSkytech(html) {
  return html.split('class="product-listing-grid-item"').slice(1).flatMap((c) => {
    const link = c.match(/class="product-name[^"]*"><a href="([^"]+)">([^<]+)/);
    if (!link) return [];
    const title = text(link[2]);
    const img = pick(c, /src="(images\/[^"]+)"/);
    return [{
      key: pick(link[1], /-p-(\d+)\.html/) ?? link[1],
      title, url: new URL(link[1], 'https://www.skytech.lt/').href,
      image: img && 'https://www.skytech.lt/' + img,
      price: parsePrice(pick(c, /class="eprice">([^<]+)/)),
      condition: conditionFrom(title, 'new'),
      inStock: !/quantity-value nostock/.test(c),
    }];
  });
}
const skytech = {
  id: 'skytech',
  origin: 'https://www.skytech.lt',
  async run(site, log) {
    const items = [];
    await each(['playstation-konsoles-priedai-v-1096', 'xbox-konsoles-priedai-v-1097', 'nintendo-konsoles-priedai-v-1102'].map((c) => `/konsoles-priedai-${c}.html`), site, log, (html) => items.push(...parseSkytech(html)));
    return items;
  },
};

// ---------- Gameroom.lt ----------
export function parseGameroom(html) {
  return html.split('class="product-container"').slice(1).flatMap((c) => {
    const url = pick(c, /class="img product_img_link" href="([^"]+)"/);
    const key = pick(c, /data-id-product="(\d+)"/);
    if (!url || !key) return [];
    const title = text(pick(c, /data-product-name="([^"]+)"/));
    return [{
      key, title, url: text(url),
      image: pick(c, /<img\s+data-src="([^"]+)"/),
      price: parsePrice(pick(c, /data-product-price="([^"]+)"/)),
      condition: conditionFrom(title, 'new'),
    }];
  });
}
const gameroom = {
  id: 'gameroom',
  origin: 'https://gameroom.lt',
  async run(site) {
    const items = [];
    for (const c of ['konsoles-14', 'konsoles-21', 'konsoles-25']) {
      const path = '/lt/categories/' + c;
      let found = parseGameroom(await site.get(path));
      // Now and then a page arrives without any products. Ask once more.
      if (!found.length) found = parseGameroom(await site.get(path));
      if (!found.length) throw new Error('no products on ' + path);
      items.push(...found);
    }
    return items;
  },
};

// ---------- Zaidimubaze.lt ----------
export function parseZaidimuBaze(html, fallback = null) {
  return html.split(/<article class="[^"]*js-product-miniature/).slice(1).flatMap((c) => {
    const key = pick(c, /data-id-product="(\d+)"/);
    const link = c.match(/product-title[^>]*>\s*<a href="([^"]+)"[^>]*>(.*?)<\/a>/s);
    if (!key || !link) return [];
    const title = text(link[2]);
    return [{
      key, title, url: link[1],
      image: pick(c, /<img\s+src="([^"]+)"/),
      price: parsePrice(text(pick(c, /<span class="price"[^>]*>(.*?)<\/span>/s))),
      condition: conditionFrom(title, fallback),
    }];
  });
}
// Console sections only; the shop also sells games, model cars and more.
const ZB_CATEGORIES = [
  '179-naujos-konsoles', '178-naudotos-konsoles', '26-konsoles', '160-konsoles', '23-konsoles', '20-konsoles', '34-konsoles', '43-konsoles', '45-konsoles',
  '127-konsoles', '17-konsoles', '14-konsoles',
  '85-konsoles', '186-konsoles', '219-konsoles', '54-konsoles', '56-konsoles', '139-konsoles',
  '52-nintendo-nes', '79-konsoles', '174-konsoles', '131-konsoles', '177-konsoles',
  '31-konsoles', '135-konsoles', '28-konsoles', '170-retro-zaidimu-konsoles-usb',
];
const zaidimubaze = {
  id: 'zaidimubaze',
  origin: 'https://www.zaidimubaze.lt',
  async run(site, log) {
    const items = [];
    await each(ZB_CATEGORIES.map((c) => '/' + c), site, log, (html, p) => items.push(...parseZaidimuBaze(html, p.includes('naujos') ? 'new' : null)));
    return items;
  },
};

export const ADAPTERS = [skelbiu, kinect, zaiskit, pigu, elesen, skytech, gameroom, zaidimubaze];
