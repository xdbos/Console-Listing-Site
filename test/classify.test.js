import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classify, flags, looksIncomplete, parseAge, parsePrice, scoreDeals } from '../lib/classify.js';
import { mergeStores } from '../lib/merge.js';
import { isAllowed, parseRobots } from '../lib/fetcher.js';
import { parseElesen, parseGameroom, parseSkelbiu, parseSkytech, parseZaidimuBaze } from '../lib/adapters.js';

// Titles below are real ones seen on the stores.
const consoles = [
  ['Playstation 4 Slim 500GB juodas (Naudotas)', 165, 'ps4'],
  ['Sony PlayStation 5 Slim žaidimų konsolė | 1TB SSD | 16GB GDDR6 RAM | BD-ROM (4K Ultra HD)', 1000, 'ps5'],
  ['Sony PlayStation 5 Pro, balta - Žaidimų konsolė', 1200, 'ps5-pro'],
  ['Microsoft XBOX SERIES S 512GB balta žaidimų konsolė (be diskų skaitytuvo)', 400, 'xbox-series-s'],
  ['Nintendo Switch (2021) OLED balta žaidimų konsolė', 350, 'switch-oled'],
  ['Nintendo Switch 2 konsolė su Sports Resort + 3 mėn Online', 539, 'switch-2'],
  ['Nintendo Switch Lite + 6 žaidimai + pilna komplekt', 265, 'switch-lite'],
  ['Parduodu Nintendo Switch su 3 žaidimais – 170 €', 170, 'switch'],
  ['Nintendo Wii su 320Gb kietuoju disku', 120, 'wii'],
  ['Sony PSP 3000 128gb 170 žaidimų', 150, 'psp'],
  ['PSP Go pilnas komplektas ir geros būklės', 170, 'psp'],
  ['Ps Vita atrištas 256gb', 250, 'ps-vita'],
  ['Žaidimų konsolė Powkiddy Rk2023', 45, 'retro-clone'],
  ['Playstation 5 Portal kaip Naujas', 200, 'ps-portal'],
  ['Playstation Pro 5 2 TB', 1150, 'ps5-pro'],
  ['Su Garantija Nintendo Wii U 750gb atrištas su žaid', 200, 'wii-u'],
  ['Xbox Series X 1tb ir 2 pulteliai', 700, 'xbox-series-x'],
  ['Asus xbox rog ally x', 750, 'rog-ally-x'],
  ['Asus Rog Ally Z1', 380, 'rog-ally'],
  ['Steam Deck LCD 256 GB', 300, 'steam-deck'],
  ['Steam Deck Oled 1tb', 1300, 'steam-deck-oled'],
  ['Idealios būklės Nintendo Switch Oled su priedais', 270, 'switch-oled'],
  ['Playstation 1 Scph-1002', 45, 'ps1'],
  ['PS3 veikia', 30, 'ps3'],
  ['Nintendo Game Boy Advance SP Silver konsolė NAUDOTA', 159, 'gba'],
  ['Nintendo Game Boy Color konsolė, Purple (Būklė - puiki)', 120, 'game-boy'],
  ['Nintendo Switch konsolė (su Neon Red ir Neon Blue Joy- Con) + NW Sports + 12 mėn Nintendo Switch Online', 310, 'switch'],
  ['Super 8-bit Game TV zhiliton kompiuteriukas (su žaidimais viduje)', 30, 'retro-clone'],
  ['Žaidimų Konsolė Nintendo Universal Super NES Classic Edition (SNES)', 279, 'snes'],
];
for (const [title, price, model] of consoles) {
  test(`console: ${title}`, () => assert.deepEqual(classify({ title, price }), { model }));
}

const others = [
  ['Cars 3 Driven to Win Nintendo Switch [Naudotas]', 90],
  ['Super Smash Bros Nintendo Wii žaidimas', 50],
  ['Vairas Thrustmaster T150 RS su pedalais PS4/PS5/PC [Naudotas]', 150],
  ['Ps Vita priedai: Sd2vita ir kiti (nauji)', 60],
  ['Nupirksiu Steam deck/nintendo/PSP/asus Rog/lenovo', 200],
  ['Ieškau pirki ps5/ps4/PS3/PSP/nintendo switch', 200],
  ['Nintendo Switch žaidimų, konsolių parduotuvė', 130],
  ['Nintendo Switch Online', 100],
  ['Xbox Series S X baltas belaidis pultelis naudotas', 200],
  ['Lego Nes Nintendo Entertainment System', 180],
  ['PlayStation 5', 1],
  ['Ps1 Street fighter zero 2, japan version', 40],
  ['Wii fit lenta', 25],
  ['Nintendo Gameboy Pocket Console Display Photo Frame. Konsolės schema rėmelyje', 95],
  ['PS5 Slim konsolės korpusas (Chroma Pearl)', 160],
  ['Silikoniniai dangteliai Xbox 360, Ps4, Ps5', 25],
  ['Įrėminta išardyta „Sony PSP-1000“ konsolė (Teardown Art paveikslas)', 99],
];
for (const [title, price] of others) {
  test(`not a console: ${title}`, () => assert.ok(classify({ title, price }).reject));
}

test('prices in every store format', () => {
  assert.equal(parsePrice('1 265.00€'), 1265);
  assert.equal(parsePrice('165,00\u00a0€'), 165);
  assert.equal(parsePrice('6,29 &euro;'), 6.29);
  assert.equal(parsePrice('1049&nbsp;€'), 1049);
  assert.equal(parsePrice('Sutartinė'), null);
  assert.equal(parsePrice(null), null);
});

test('listing age', () => {
  const now = Date.parse('2026-01-10T12:00:00Z');
  assert.equal(parseAge('Vilnius, prieš 10 val.', now), '2026-01-10T02:00:00.000Z');
  assert.equal(parseAge('Vilnius, prieš 5 min.', now), '2026-01-10T11:55:00.000Z');
  assert.equal(parseAge('Kaunas, lapkričio 5 d.', now), '2025-11-05T00:00:00.000Z');
  assert.equal(parseAge('Vilnius', now), null);
});

test('condition flags', () => {
  assert.deepEqual(flags({ title: 'Xbox 360 neveikia, dalims' }), { faulty: true, modded: false });
  assert.deepEqual(flags({ title: 'PSP', description: 'ATRIŠTAS su garantija' }), { faulty: false, modded: true });
});

test('deals compare like with like and need enough listings', () => {
  const l = (price, condition = 'used', extra = {}) => ({ model: 'ps4', price, condition, ...extra });
  const out = scoreDeals([l(100), l(200), l(200), l(200), l(220), l(60), l(500, 'new'), l(5, 'used', { faulty: true })]);
  assert.equal(out[0].typical, 200);
  assert.equal(out[0].off, 50);
  assert.equal(out[5].suspicious, true);
  assert.equal(out[6].off, null); // only one new listing
});

test('robots.txt rules', () => {
  const rules = parseRobots('User-agent: BadBot\nDisallow: /\n\nUser-Agent: *\nAllow: /\nDisallow: /ajax/\nDisallow: /*?keywords=*\n');
  assert.equal(isAllowed(rules, '/paieska/ps5/2'), true);
  assert.equal(isAllowed(rules, '/ajax/x'), false);
  assert.equal(isAllowed(rules, '/skelbimai/?keywords=ps5'), false);
});

test('Skelbiu markup', () => {
  const html = `<a href="/skelbimai/ps4-1.html" class="x" data-item-id="1" id="ads1">
    <div class="title">Sony <em>PS4</em> Pro</div><div class="price-item"><div class="price">180 &euro;</div></div>
    <img src="https://skelbiu-img.dgn.lt/a.jpg"/><div class="first-dataline">Veikia &quot;puikiai&quot;</div>
    <div class="second-dataline">Kaunas, prieš 2 d.</div><div class='param'>Būklė: Naudota</div></a>`;
  const [i] = parseSkelbiu(html, Date.parse('2026-01-10T00:00:00Z'));
  assert.equal(i.title, 'Sony PS4 Pro');
  assert.equal(i.price, 180);
  assert.equal(i.city, 'Kaunas');
  assert.equal(i.condition, 'used');
  assert.equal(i.postedAt, '2026-01-08T00:00:00.000Z');
  assert.equal(i.url, 'https://www.skelbiu.lt/skelbimai/ps4-1.html');
});

test('Skytech out-of-stock items', () => {
  const html = '<div class="product-listing-grid-item"><img src="images/small/1.jpg"/><div class="product-name noqty"><a href="x-p-12.html">Nintendo Switch 2</a></div><td class="quantity-value nostock"></td><span class="eprice">499.00€</span></div>';
  const [i] = parseSkytech(html);
  assert.equal(i.key, '12');
  assert.equal(i.inStock, false);
  assert.equal(i.price, 499);
});

test('Elesen cents and images', () => {
  const card = (price) => `<img class="product-card__image responsive-image"\n  src="https://www.elesen.lt/a.avif" width="305"><a class="product_name" href="https://www.elesen.lt/x"><span> PS5 </span></a><span data-product-code>711</span><span class="label">Kaina:</span> <br/> ${price} </div>`;
  const [a] = parseElesen(card('949<span class="cp">99 &#x20AC;</span>'));
  assert.equal(a.price, 949.99);
  assert.equal(a.image, 'https://www.elesen.lt/a.avif');
  assert.equal(parseElesen(card('1049&nbsp;&#x20AC;'))[0].price, 1049);
});

test('Gameroom markup', () => {
  const [i] = parseGameroom('<div class="product-container"><a class="img product_img_link" href="https://gameroom.lt/lt/x/products/portal-14822" title="x"></a><img\n data-src="https://gameroom.lt/1.jpg"><a data-id-product="14822" data-product-name="Pok&eacute;mon Portal" data-product-price="245"></a></div>');
  assert.deepEqual([i.key, i.title, i.price, i.image], ['14822', 'Pokémon Portal', 245, 'https://gameroom.lt/1.jpg']);
});

test('Žaidimų bazė markup', () => {
  const [i] = parseZaidimuBaze('<article class="product-miniature js-product-miniature" data-id-product="2977"><picture> <img src="https://www.zaidimubaze.lt/1.jpg"/></picture><h2 class="h3 product-title"><a href="https://www.zaidimubaze.lt/a.html" content="x">Konsolė Sony PlayStation 5 (PS5) NAUDOTA</a></h2><span class="price" aria-label="Kaina"> 840,00 € </span></article>');
  assert.deepEqual([i.key, i.price, i.condition], ['2977', 840, 'used']);
});

test('merging keeps the newest copy of each store', () => {
  const l = (store, id) => ({ id, store, model: 'ps5', price: 500 });
  const base = { updatedAt: '2026-01-02', stores: { a: { checkedAt: '2026-01-02' }, b: { ok: false } }, listings: [l('a', 'a-new')] };
  const other = { updatedAt: '2026-01-01', stores: { a: { checkedAt: '2026-01-01' }, b: { ok: true, checkedAt: '2026-01-01' } }, listings: [l('a', 'a-old'), l('b', 'b1')] };
  const out = mergeStores(base, other);
  assert.deepEqual(out.listings.map((x) => x.id), ['a-new', 'b1']);
  assert.equal(out.stores.b.ok, true);
  assert.equal(out.updatedAt, '2026-01-02');
});

test('a sudden drop is treated as a bad read, but not forever', () => {
  assert.equal(looksIncomplete(7, 31), true);
  assert.equal(looksIncomplete(7, 31, 2), false);
  assert.equal(looksIncomplete(25, 31), false);
  assert.equal(looksIncomplete(3, 9), false);
});
