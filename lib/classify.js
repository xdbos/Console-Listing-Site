import { MODELS } from './catalog.js';

// Lowercase, no Lithuanian diacritics, single spaces.
export function normalize(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[„“”"'’`*!_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Wanted ads, services, shops advertising themselves, and merchandise.
const NOT_FOR_SALE = /\b(?:perku|perkam\w*|superk\w*|pirk(?:siu|ciau|tume)|nupirk\w*|iesk\w+|mainau|mainyciau|keiciu|remont\w*|taisy\w*|taisom\w*|atrisim\w*|nuom\w*|parduotuv\w*|lego|puodel\w*|stiklin\w*|marskin\w*|plakat\w*|televizor\w*|teardown|isardyt\w*|nusipirk\w*|didmen\w*|lemp\w*|figurel\w*|paskyr\w*|account|gift card|dovanu kort\w*|photo frame|schema remelyje|prenumerat\w*)\b/;

// If one of these is the thing being sold, it is not a console.
const ACCESSORY = /\b(?:zaidim(?:as|ai|u|o|us)|game|games|pult\w*|valdikl\w*|valdymo|gamepad|controller|joy ?-?con\w*|dualsense|dualshock|dekl\w*|case|krepsy\w*|laikikl\w*|stov\w*|stand|dock\w*|krov\w*|ikrov\w*|charger|adapter\w*|maitinim\w*|blok\w*|laid\w*|kabel\w*|cable|ausin\w*|headset|vair\w*|pedal\w*|kamer\w*|camera|kinect|stikl\w*|plevel\w*|lipduk\w*|skin|ausintuv\w*|cooler|ventiliator\w*|atmint\w*|korteles?|skaitytuv\w*|disc drive|bokstel\w*|korpus\w*|apdail\w*|mygtuk\w*|bater\w*|akumuliator\w*|priedai|priedas|dezut\w*|dezes?|vr2?|move|portalas|knyg\w*|zurnal\w*|rankinis|sd2vita|panel\w*|cover|apsaug\w*|silikon\w*|dangtel\w*|maisel\w*|kaset\w*|lent\w*|wii fit|paveiksl\w*|diskasuk\w*|grips?|xc12|online|lazd\w*)\b/;

const CONSOLE_WORD = /\b(?:konsol\w*|zaidimu kompiuter\w*|console|handheld)\b/;
const LEAD_IN = /^(?:(?:parduod\w*|pigiai|nauj\w*|naudot\w*|atrist\w*|tvarking\w*|puik\w*|idealus?|ideali|originalus?|originali|retro|geras|gera|balta|baltas|juoda|juodas|zaidimu|konsole|kompiuteris|nesiojam\w*|sony|microsoft|nintendo|sega|asus|lenovo|valve|belaid\w*|new|limited|edition|garantija|visiskai|apynauj\w*|idealios|puikios|geros|labai|bukles|modded|black|white|asus|xbox|\d+ ?[gt]b|lcd|oled|pilnas|komplektas)(?:[ ,:.-]+|$))*/;

// Words that describe a console rather than name a game.
const PLAIN_WORD = /^(?:\d+\w*|scph\w*|cfi\w*|slim|fat|phat|super|pro|digital|disc|disk\w*|gb|tb|hdd|ssd|limited|edition|v\d|konsol\w*|komplekt\w*|rinkin\w*|parduod\w*|naud\w*|nauj\w*|bukl\w*|puik\w*|labai|ger\w*|ideal\w*|veik\w*|garantij\w*|atrist\w*|modded|jailbrok\w*|balt\w*|juod\w*|raudon\w*|melyn\w*|sidabr\w*|pilk\w*|black|white|silver|blue|red|original\w*|retro|sony|su|ir|be|pal|chip\w*|cipuot\w*|matrix|free|boot|memory|pilna\w*|tvarking\w*|vnt|kaip|is|japonijos|tik|\W*)$/;
const FAULTY = /\b(?:neveik\w*|dalims|dalimis|defekt\w*|sugedus\w*|sugedes|neijung\w*|nejsijung\w*|neisijung\w*|for parts|su gedimu)\b/;
const MODDED = /\b(?:atrist\w*|jailbreak\w*|modded|rgh|hacked|cfw|homebrew|hen)\b/;

const NAMED = /\bx ?box\b|\bnintendo\b|\bplay ?station\b/;

/**
 * Decide whether a listing is a console and which one.
 * Returns { model } or { reject: reason }.
 */
export function classify({ title, price }) {
  const t = normalize(title);
  if (NOT_FOR_SALE.test(t)) return { reject: 'not-for-sale' };

  // What comes after "with", "+" or a bracket is a bundled extra.
  const head = t
    .replace(/\((?:19|20)\d\d\)/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^su garantija /, 'garantija ')
    .replace(/\b(?:[3-9]|\d{2,})[\d ]*\+? ?(?:vnt\.? ?)?(?:retro )?zaidim\w*/g, ' ')
    
    .split(/ su | with | ir (?=\d|du |dvi )|\+|,|\(|\[|\|| - | – /)[0];

  let rest = head;
  const found = [];
  for (const m of MODELS) {
    if (m.re.test(rest)) {
      found.push({ m, index: head.search(m.re) });
      rest = rest.replace(new RegExp(m.re.source, 'g'), ' ');
    }
  }
  if (!found.length) return { reject: NAMED.test(head) ? 'unknown-model' : 'no-model' };

  // Genuine consoles win over the generic "retro console" wording.
  const real = found.filter((f) => f.m.family !== 'clone');
  const pool = real.length ? real : found;
  if (new Set(pool.map((f) => f.m.family)).size > 1) return { reject: 'several-consoles' };
  const { m, index } = pool[0];

  // Model names are already removed here, so "Game Boy" is not read as a game.
  const withoutConsoleWords = rest
    .replace(/zaidimu (?:konsol\w*|kompiuter\w*)/g, ' ')
    .replace(/\bnesiojam\w* zaidimu\b/g, ' ');
  if (ACCESSORY.test(withoutConsoleWords)) return { reject: 'accessory-or-game' };

  // "God of War PS4" is a game; "PS4 500GB" is a console.
  const leads = index <= head.match(LEAD_IN)[0].length;
  if (!leads && m.family !== 'clone' && !CONSOLE_WORD.test(head)) return { reject: 'probably-a-game' };

  // "PS1 Street Fighter 2" names the platform first, then the game.
  if (!CONSOLE_WORD.test(head) && ['ps1', 'ps2', 'ps3', 'gba', 'game-boy', 'snes', 'nes', 'n64'].includes(m.id)) {
    const extra = head.replace(new RegExp(m.re.source, 'g'), ' ').split(/[^a-z0-9]+/).filter((w) => w && !PLAIN_WORD.test(w));
    if (extra.length >= 2) return { reject: 'probably-a-game' };
  }

  if (!(price >= m.floor)) return { reject: 'price-too-low' };
  return { model: m.id };
}

export function flags({ title, description }) {
  const t = normalize(title + ' ' + (description ?? ''));
  return { faulty: FAULTY.test(t), modded: MODDED.test(t) };
}

/** "1 265.00€", "165,00 €", "30 &euro;" -> number */
export function parsePrice(text) {
  const m = String(text ?? '').replace(/&nbsp;|\u00a0|\u202f/g, ' ').match(/\d[\d ]*(?:[.,]\d{1,2})?(?!\d)/);
  if (!m) return null;
  const n = Number(m[0].replace(/ /g, '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
}

const MONTHS = ['saus', 'vasar', 'kov', 'baland', 'geguz', 'birzel', 'liep', 'rugpj', 'rugs', 'spal', 'lapkr', 'gruod'];

/** "prieš 10 val." or "lapkričio 5 d." -> ISO timestamp, or null. */
export function parseAge(text, now = Date.now()) {
  const t = normalize(text);
  const date = t.match(/\b(saus|vasar|kov|baland|geguz|birzel|liep|rugpj|rugs|spal|lapkr|gruod)\w* (\d{1,2}) d\b/);
  if (date) {
    const d = new Date(now);
    const month = MONTHS.indexOf(date[1]);
    let at = Date.UTC(d.getUTCFullYear(), month, Number(date[2]));
    if (at > now) at = Date.UTC(d.getUTCFullYear() - 1, month, Number(date[2]));
    return new Date(at).toISOString();
  }
  const m = t.match(/pries (\d+)? ?(min|val|d|sav|men|m)\b/);
  if (!m) return null;
  const unit = { min: 60e3, val: 36e5, d: 864e5, sav: 6048e5, men: 2592e6, m: 31536e6 }[m[2]];
  return new Date(now - Number(m[1] ?? 1) * unit).toISOString();
}

export function median(nums) {
  const s = [...nums].sort((a, b) => a - b);
  const i = s.length >> 1;
  return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2;
}

/**
 * True when a store's count fell so far that a bad read is likelier than real
 * sales. After three such reads in a row the new count is believed.
 */
export function looksIncomplete(count, previous, lowReads = 0) {
  return previous >= 10 && count < previous / 2 && lowReads < 2;
}

const MIN_SAMPLE = 5;

/** Adds `typical`, `sample`, `off` (% below typical) and `suspicious`. */
export function scoreDeals(listings) {
  const key = (l) => l.model + (l.condition === 'new' ? ':new' : ':used');
  const groups = new Map();
  for (const l of listings) {
    if (l.faulty || l.inStock === false) continue;
    if (!groups.has(key(l))) groups.set(key(l), []);
    groups.get(key(l)).push(l.price);
  }
  return listings.map((l) => {
    const prices = groups.get(key(l)) ?? [];
    const enough = prices.length >= MIN_SAMPLE && l.model !== 'retro-clone';
    const typical = enough ? Math.round(median(prices)) : null;
    const off = typical ? Math.round((1 - l.price / typical) * 100) : null;
    return { ...l, typical, sample: prices.length, off, suspicious: off !== null && off >= 55 && !l.faulty };
  });
}
