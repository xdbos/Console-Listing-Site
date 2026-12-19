// Consoles we track. Order matters: more specific patterns come first, because
// each match is removed from the title before the next pattern is tried.
// `floor` is the lowest plausible price in EUR for a whole console; cheaper
// items are almost always a game, a controller or a placeholder price.
// `family` groups variants, so "PS5 Pro" and "PS5" never count as two consoles.

export const PLATFORMS = [
  { id: 'playstation', name: 'PlayStation' },
  { id: 'xbox', name: 'Xbox' },
  { id: 'nintendo', name: 'Nintendo' },
  { id: 'handheld', name: 'Handheld PC' },
  { id: 'retro', name: 'Retro' },
];

const PS = '(?:sony )?(?:play ?station|ps) ?';

export const MODELS = [
  { id: 'ps-portal', name: 'PlayStation Portal', platform: 'playstation', family: 'portal', floor: 80, re: /(?:sony )?(?:play ?station|ps) ?5? ?portal/ },
  { id: 'ps-vita', name: 'PS Vita', platform: 'playstation', family: 'vita', floor: 45, re: /(?:sony )?(?:(?:play ?station|ps) ?)?vita\b/ },
  { id: 'psp', name: 'PSP', platform: 'playstation', family: 'psp', floor: 25, re: /(?:sony )?(?:psp|play ?station portable)(?:[ -]?(?:go|street|[123]0\d\d|e1\d\d\d))?\b/ },
  { id: 'ps5-pro', name: 'PS5 Pro', platform: 'playstation', family: 'ps5', floor: 350, re: new RegExp(PS + '(?:5 ?pro|pro ?5)\\b') },
  { id: 'ps5', name: 'PS5', platform: 'playstation', family: 'ps5', floor: 150, re: new RegExp(PS + '5\\b') },
  { id: 'ps4-pro', name: 'PS4 Pro', platform: 'playstation', family: 'ps4', floor: 70, re: new RegExp(PS + '(?:4 ?pro|pro ?4)\\b') },
  { id: 'ps4', name: 'PS4', platform: 'playstation', family: 'ps4', floor: 50, re: new RegExp(PS + '4\\b') },
  { id: 'ps3', name: 'PS3', platform: 'playstation', family: 'ps3', floor: 30, re: new RegExp(PS + '3\\b') },
  { id: 'ps2', name: 'PS2', platform: 'playstation', family: 'ps2', floor: 25, re: new RegExp(PS + '2\\b') },
  { id: 'ps1', name: 'PS1', platform: 'playstation', family: 'ps1', floor: 20, re: /(?:sony )?(?:play ?station ?(?:1|one|classic)|ps ?(?:1|one)|psx)\b/ },

  { id: 'xbox-series-x', name: 'Xbox Series X', platform: 'xbox', family: 'series', floor: 180, re: /(?:microsoft )?(?:xbox ?)?series ?x\b/ },
  { id: 'xbox-series-s', name: 'Xbox Series S', platform: 'xbox', family: 'series', floor: 90, re: /(?:microsoft )?(?:xbox ?)?series ?s\b/ },
  { id: 'xbox-one', name: 'Xbox One', platform: 'xbox', family: 'one', floor: 45, re: /(?:microsoft )?x ?box ?one(?: ?[sx])?\b/ },
  { id: 'xbox-360', name: 'Xbox 360', platform: 'xbox', family: '360', floor: 25, re: /(?:microsoft )?x ?box ?360\b/ },
  { id: 'xbox-original', name: 'Xbox (2001)', platform: 'xbox', family: 'original', floor: 30, re: /(?:microsoft )?(?:x ?box (?:classic|original)|(?:original|pirmas)\w* x ?box)\b/ },

  { id: 'switch-2', name: 'Switch 2', platform: 'nintendo', family: 'switch', floor: 250, re: /(?:nintendo )?switch ?2\b/ },
  { id: 'switch-oled', name: 'Switch OLED', platform: 'nintendo', family: 'switch', floor: 120, re: /(?:nintendo )?(?:switch ?-?oled|oled switch)\b|nintendo oled\b/ },
  { id: 'switch-lite', name: 'Switch Lite', platform: 'nintendo', family: 'switch', floor: 60, re: /(?:nintendo )?switch ?lite\b/ },
  { id: 'switch', name: 'Switch', platform: 'nintendo', family: 'switch', floor: 80, re: /nintendo switch(?: v[12])?\b|\bswitch v[12]\b/ },
  { id: 'wii-u', name: 'Wii U', platform: 'nintendo', family: 'wiiu', floor: 50, re: /(?:nintendo )?wii ?u\b/ },
  { id: 'wii', name: 'Wii', platform: 'nintendo', family: 'wii', floor: 25, re: /(?:nintendo )?wii(?: mini)?\b/ },
  { id: '3ds', name: '3DS / 2DS', platform: 'nintendo', family: '3ds', floor: 50, re: /(?:new )?(?:nintendo )?(?:new )?[23] ?ds(?: ?xl)?\b/ },
  { id: 'ds', name: 'DS / DSi', platform: 'nintendo', family: 'ds', floor: 25, re: /nintendo ?ds(?:i)?(?: ?(?:lite|xl))?\b|\bds ?lite\b|\bdsi(?: ?xl)?\b/ },
  { id: 'gamecube', name: 'GameCube', platform: 'nintendo', family: 'gamecube', floor: 45, re: /(?:nintendo )?game ?cube\b/ },

  { id: 'steam-deck-oled', name: 'Steam Deck OLED', platform: 'handheld', family: 'steamdeck', floor: 250, re: /(?:valve )?steam ?deck\b.*\boled\b|\boled steam ?deck\b/ },
  { id: 'steam-deck', name: 'Steam Deck', platform: 'handheld', family: 'steamdeck', floor: 150, re: /(?:valve )?steam ?deck(?: lcd)?\b/ },
  { id: 'rog-ally-x', name: 'ROG Ally X', platform: 'handheld', family: 'ally', floor: 250, re: /(?:asus )?(?:xbox )?(?:rog )?(?:xbox )?\bally ?x\b(?! ?box)/ },
  { id: 'rog-ally', name: 'ROG Ally', platform: 'handheld', family: 'ally', floor: 200, re: /(?:asus )?(?:xbox )?(?:rog )?(?:xbox )?\bally\b/ },
  { id: 'legion-go', name: 'Legion Go', platform: 'handheld', family: 'legion', floor: 200, re: /(?:lenovo )?legion ?go(?: ?s)?\b/ },
  { id: 'msi-claw', name: 'MSI Claw', platform: 'handheld', family: 'claw', floor: 200, re: /msi claw\b/ },

  { id: 'snes', name: 'SNES', platform: 'retro', family: 'snes', floor: 40, re: /\b(?:snes|super nes(?: classic)?|super nintendo(?: entertainment system)?|super ?famicom)\b/ },
  { id: 'nes', name: 'NES', platform: 'retro', family: 'nes', floor: 40, re: /\b(?:nes|nintendo entertainment system|famicom)\b/ },
  { id: 'n64', name: 'Nintendo 64', platform: 'retro', family: 'n64', floor: 45, re: /\b(?:n ?64|nintendo ?64)\b/ },
  { id: 'gba', name: 'Game Boy Advance', platform: 'retro', family: 'gba', floor: 35, re: /(?:nintendo )?(?:game ?boy advanced?(?: sp)?|gba(?: sp)?)\b/ },
  { id: 'game-boy', name: 'Game Boy', platform: 'retro', family: 'gameboy', floor: 35, re: /(?:nintendo )?game ?boy(?: (?:color|pocket|classic|original))?\b/ },
  { id: 'mega-drive', name: 'Sega Mega Drive', platform: 'retro', family: 'megadrive', floor: 25, re: /(?:sega )?(?:mega ?drive|genesis)(?: ?(?:2|ii))?\b|\bsega md ?[12]?\b/ },
  { id: 'dreamcast', name: 'Sega Dreamcast', platform: 'retro', family: 'dreamcast', floor: 45, re: /(?:sega )?dream ?cast\b/ },
  { id: 'saturn', name: 'Sega Saturn', platform: 'retro', family: 'saturn', floor: 45, re: /sega saturn\b/ },
  { id: 'master-system', name: 'Sega Master System', platform: 'retro', family: 'mastersystem', floor: 35, re: /(?:sega )?master system\b/ },
  { id: 'game-gear', name: 'Sega Game Gear', platform: 'retro', family: 'gamegear', floor: 35, re: /(?:sega )?game ?gear\b/ },
  { id: 'atari', name: 'Atari', platform: 'retro', family: 'atari', floor: 30, re: /\batari(?: (?:2600|7800|lynx|jaguar))?\+?/ },
  { id: 'retro-clone', name: 'Retro clones & emulators', platform: 'retro', family: 'clone', floor: 8, re: /\b(?:(?:super )?8 ?-?bit game tv zhilit\w*|zh?ilit\w*|dendy|anbernic|powkiddy|miyoo|retroid|trimui|r36s|rg ?\d\d\w*|evercade|game stick|m8 game|retro (?:nesiojam\w* )?(?:vaizdo )?(?:zaidimu )?konsol\w*|mini retro|mini konsol\w*)\b/ },
];

// Order on screen (the list above is in matching order). Anything missing goes last.
export const DISPLAY_ORDER = [
  'ps5', 'ps5-pro', 'ps4', 'ps4-pro', 'ps3', 'ps2', 'ps1', 'ps-portal', 'ps-vita', 'psp',
  'xbox-series-x', 'xbox-series-s', 'xbox-one', 'xbox-360', 'xbox-original',
  'switch-2', 'switch-oled', 'switch', 'switch-lite', '3ds', 'ds', 'wii-u', 'wii', 'gamecube',
];

// How a store's trust score is built. It is our own editorial checklist, not a
// customer rating. Points add up to 100 at most.
export const TRUST_CRITERIA = [
  { id: 'business', label: 'Sold by a registered business', points: 25 },
  { id: 'returns', label: '14-day online return right applies', points: 20 },
  { id: 'warranty', label: 'Warranty on consoles', points: 20 },
  { id: 'physical', label: 'Physical shop or pickup point', points: 15 },
  { id: 'known', label: 'Widely known in Lithuania', points: 20 },
];

const all = ['business', 'returns', 'warranty', 'physical', 'known'];

export const STORES = [
  { id: 'pigu', name: 'Pigu.lt', url: 'https://pigu.lt/lt/', kind: 'shop', meets: all, note: 'Large online store. Some items come from third-party sellers, so check who the seller is.' },
  { id: 'elesen', name: 'Elesen.lt', url: 'https://www.elesen.lt/', kind: 'shop', meets: all, note: 'Electronics retailer selling new consoles.' },
  { id: 'skytech', name: 'Skytech.lt', url: 'https://www.skytech.lt/', kind: 'shop', meets: all, note: 'Computer and electronics retailer selling new consoles.' },
  { id: 'gameroom', name: 'Gameroom.lt', url: 'https://gameroom.lt/lt/', kind: 'shop', meets: all, note: 'Video game specialist with its own shops. Also sells through Pigu.lt.' },
  { id: 'kinect', name: 'Kinect.lt', url: 'https://kinect.lt/lt/', kind: 'shop', meets: ['business', 'returns', 'warranty', 'physical'], note: 'Game specialist in Kaunas with new and tested used consoles.' },
  { id: 'zaiskit', name: 'Žaiskit.lt', url: 'https://zaiskit.lt/', kind: 'shop', meets: ['business', 'returns', 'warranty'], note: 'Small specialist in used, modded and retro consoles.' },
  { id: 'zaidimubaze', name: 'Žaidimų bazė', url: 'https://www.zaidimubaze.lt/', kind: 'shop', meets: ['business', 'returns', 'warranty', 'physical'], note: 'Small specialist in Kaunas covering old and new consoles, from Game Boy to PS5.' },
  { id: 'skelbiu', name: 'Skelbiu.lt', url: 'https://www.skelbiu.lt/', kind: 'classifieds', meets: ['known'], note: 'Classifieds. You deal with private sellers, so meet in person and test the console before paying.' },
];

for (const s of STORES) {
  s.trust = TRUST_CRITERIA.filter((c) => s.meets.includes(c.id)).reduce((n, c) => n + c.points, 0);
}

// Places we cannot read automatically. The site links out to them instead.
export const ELSEWHERE = [
  { name: 'Facebook Marketplace', url: 'https://www.facebook.com/marketplace/vilnius/search?query={q}', why: 'Needs your own login' },
  { name: 'Vinted', url: 'https://www.vinted.lt/catalog?search_text={q}', why: 'Blocks automated visits' },
  { name: 'Topo centras', url: 'https://www.topocentras.lt/zaidimu-konsoles-ir-iranga.html', why: 'Not connected: its console section had no consoles when checked' },
  { name: 'Varle.lt', url: 'https://www.varle.lt/', why: 'Blocks automated visits' },
  { name: 'Senukai', url: 'https://www.senukai.lt/', why: 'Blocks automated visits' },
  { name: 'Eneba', url: 'https://www.eneba.com/lt/', why: 'Games, keys and gift cards; no console category found' },
];
