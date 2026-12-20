// Dev / Testing Utilities — live WRAM mutators for Harvest Moon (USA).
// Makes testing farms, livestock, tools, romance, calendar, and achievements effortless.

const OFF_WEATHER_FLAGS = 0x000196;
const OFF_MAX_STAMINA   = 0x000917;
const OFF_CUR_STAMINA   = 0x000918;
const OFF_WATER_LEVEL   = 0x000926;
const OFF_SEEDS_GRASS   = 0x000927; // ..0x092B (grass, corn, tomato, potato, turnip)
const OFF_FEED_COW      = 0x00092c;
const OFF_FEED_CHICK    = 0x00092d;
const OFF_EXHAUSTION    = 0x00096c;
const OFF_WEATHER_TMR   = 0x00098c;
const OFF_COW_ARRAY     = 0x00c1c6; // 12 x 16B
const OFF_CHICKEN_ARRAY = 0x00c286; // 12 x 8B

const OFF_SHED_BASE     = 0x011f00; // $7F:1F00..$7F:1F03
const OFF_MONEY_BASE    = 0x011f04; // 24b (x10G)
const OFF_COW_N         = 0x011f0a;
const OFF_CHICKEN_N     = 0x011f0b;
const OFF_STORED_WOOD   = 0x011f0c; // u16
const OFF_STORED_GRASS  = 0x011f10; // u16
const OFF_YEAR          = 0x011f18;
const OFF_SEASON        = 0x011f19;
const OFF_WEEKDAY       = 0x011f1a;
const OFF_DAY           = 0x011f1b;
const OFF_HOUR          = 0x011f1c;
const OFF_MINUTES       = 0x011f1d;
const OFF_HEARTS_BASE   = 0x011f1f; // 5 x u16
const OFF_POWER_BERRIES = 0x011f36;

function u16(wram, off) {
  return wram[off] | (wram[off + 1] << 8);
}
function setU16(wram, off, val) {
  const v = Math.max(0, Math.min(0xffff, val | 0));
  wram[off] = v & 0xff;
  wram[off + 1] = (v >> 8) & 0xff;
}
function u24(wram, off) {
  return wram[off] | (wram[off + 1] << 8) | (wram[off + 2] << 16);
}
function setU24(wram, off, val) {
  const v = Math.max(0, Math.min(0xffffff, val | 0));
  wram[off] = v & 0xff;
  wram[off + 1] = (v >> 8) & 0xff;
  wram[off + 2] = (v >> 16) & 0xff;
}

export function devAddMoney(wram, amountGold) {
  if (!wram) return 'Waiting for game memory…';
  const curBase = u24(wram, OFF_MONEY_BASE);
  const nextBase = Math.min(99999, curBase + Math.floor(amountGold / 10));
  setU24(wram, OFF_MONEY_BASE, nextBase);
  return `Gold: ${(nextBase * 10).toLocaleString()}G`;
}

export function devAddWood(wram, amount) {
  if (!wram) return 'Waiting for game memory…';
  const next = Math.min(999, u16(wram, OFF_STORED_WOOD) + amount);
  setU16(wram, OFF_STORED_WOOD, next);
  return `Lumber: ${next}`;
}

export function devAddFodder(wram, amount) {
  if (!wram) return 'Waiting for game memory…';
  const next = Math.min(999, u16(wram, OFF_STORED_GRASS) + amount);
  setU16(wram, OFF_STORED_GRASS, next);
  return `Fodder: ${next}`;
}

export function devAddCow(wram) {
  if (!wram) return 'Waiting for game memory…';
  let slot = -1;
  for (let i = 0; i < 12; i++) {
    if ((wram[OFF_COW_ARRAY + i * 16] & 0x01) === 0) {
      slot = i;
      break;
    }
  }
  if (slot === -1) return 'Barn is full (12 / 12 cows)!';

  const off = OFF_COW_ARRAY + slot * 16;
  for (let b = 0; b < 16; b++) wram[off + b] = 0;
  wram[off + 0] = 0x09; // exists + adult
  wram[off + 2] = 0x27; // Barn map
  wram[off + 4] = 160;  // friendly happiness (M/L milk)
  setU16(wram, off + 8, 0x0080 + (slot % 4) * 0x28);
  setU16(wram, off + 10, 0x00a0 + Math.floor(slot / 4) * 0x2c);

  let count = 0;
  for (let i = 0; i < 12; i++) {
    if ((wram[OFF_COW_ARRAY + i * 16] & 0x01) !== 0) count++;
  }
  wram[OFF_COW_N] = count;
  return `Added Cow #${slot + 1} to Barn (${count}/12)`;
}

export function devAddChicken(wram) {
  if (!wram) return 'Waiting for game memory…';
  let slot = -1;
  for (let i = 0; i < 12; i++) {
    if ((wram[OFF_CHICKEN_ARRAY + i * 8] & 0x01) === 0) {
      slot = i;
      break;
    }
  }
  if (slot === -1) return 'Coop is full (12 / 12 chickens)!';

  const off = OFF_CHICKEN_ARRAY + slot * 8;
  for (let b = 0; b < 8; b++) wram[off + b] = 0;
  wram[off + 0] = 0x09; // exists + adult hen
  wram[off + 1] = 0x28; // Coop map
  setU16(wram, off + 4, 0x00a8 + (slot % 4) * 0x20);
  setU16(wram, off + 6, 0x00b0 + Math.floor(slot / 4) * 0x20);

  let count = 0;
  for (let i = 0; i < 12; i++) {
    if ((wram[OFF_CHICKEN_ARRAY + i * 8] & 0x01) !== 0) count++;
  }
  wram[OFF_CHICKEN_N] = count;
  return `Added Hen #${slot + 1} to Coop (${count}/12)`;
}

export function devUnlockAllTools(wram) {
  if (!wram) return 'Waiting for game memory…';
  // Tools 1..0x1A across $7F:1F00..$7F:1F03 (1 bit each, id 1 = row 0 bit 0)
  for (let id = 1; id <= 0x1a; id++) {
    const row = Math.floor((id - 1) / 8);
    const mask = 1 << ((id - 1) % 8);
    wram[OFF_SHED_BASE + row] |= mask;
  }
  wram[OFF_WATER_LEVEL] = 20;
  return 'Unlocked all tools in Tool Shed + filled Watering Can!';
}

export function devRefillSeedsAndFeed(wram) {
  if (!wram) return 'Waiting for game memory…';
  for (let i = 0; i < 5; i++) wram[OFF_SEEDS_GRASS + i] = 99;
  wram[OFF_FEED_COW] = 99;
  wram[OFF_FEED_CHICK] = 99;
  return 'Set all seeds & feed bags to 99!';
}

export function devRestoreStamina(wram) {
  if (!wram) return 'Waiting for game memory…';
  wram[OFF_CUR_STAMINA] = wram[OFF_MAX_STAMINA];
  wram[OFF_EXHAUSTION] = 0;
  return `Stamina restored (${wram[OFF_CUR_STAMINA]}/${wram[OFF_MAX_STAMINA]})`;
}

export function devMaxStamina(wram) {
  if (!wram) return 'Waiting for game memory…';
  wram[OFF_MAX_STAMINA] = 200;
  wram[OFF_CUR_STAMINA] = 200;
  wram[OFF_EXHAUSTION] = 0;
  wram[OFF_POWER_BERRIES] = 10;
  return 'Max Stamina set to 200 (10/10 Power Berries)!';
}

export function devBoostHearts(wram, delta = 100) {
  if (!wram) return 'Waiting for game memory…';
  for (let i = 0; i < 5; i++) {
    const off = OFF_HEARTS_BASE + i * 2;
    const next = Math.min(999, u16(wram, off) + delta);
    setU16(wram, off, next);
  }
  return `+${delta} affection for all 5 bachelorettes!`;
}

export function devSetMorning(wram) {
  if (!wram) return 'Waiting for game memory…';
  wram[OFF_HOUR] = 6;
  wram[OFF_MINUTES] = 0;
  return 'Time set to 6:00 AM';
}

export function devNextDay(wram) {
  if (!wram) return 'Waiting for game memory…';
  wram[OFF_WEEKDAY] = (wram[OFF_WEEKDAY] + 1) % 7;
  let d = wram[OFF_DAY] + 1;
  if (d > 30) {
    d = 1;
    let s = wram[OFF_SEASON] + 1;
    if (s > 3) {
      s = 0;
      wram[OFF_YEAR] = wram[OFF_YEAR] + 1;
    }
    wram[OFF_SEASON] = s;
  }
  wram[OFF_DAY] = d;
  const seasons = ['Spring', 'Summer', 'Autumn', 'Winter'];
  return `Advanced to Y${wram[OFF_YEAR] + 1} ${seasons[wram[OFF_SEASON]]} ${d}`;
}

export function devSetWeather(wram, mode) {
  if (!wram) return 'Waiting for game memory…';
  if (mode === 'rain') {
    wram[OFF_WEATHER_TMR] = 1;
    setU16(wram, OFF_WEATHER_FLAGS, wram[OFF_SEASON] === 3 ? 0x0008 : 0x0002);
    return wram[OFF_SEASON] === 3 ? 'Weather set to Snow' : 'Weather set to Rain';
  }
  wram[OFF_WEATHER_TMR] = 0;
  setU16(wram, OFF_WEATHER_FLAGS, 0);
  return 'Weather set to Sunny';
}
