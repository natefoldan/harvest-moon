// Player Stats, Ranch Master Score Calculator (Fixed + Overflow Alerts),
// Tool/Item Catalog, and Live WRAM Tool Swap for Harvest Moon (USA).
// Exact formula verified from HarvestMoonSnesDecomp src/ending.c ($83:F26D).

const OFF_MAP_ID         = 0x000022; // $7E:0022
const OFF_PLAYER_NAME    = 0x000881; // $7E:0881 (4 bytes)
const OFF_MAX_STAMINA    = 0x000917; // $7E:0917 (u8, 100..200)
const OFF_CUR_STAMINA    = 0x000918; // $7E:0918 (u8)
const OFF_ITEM_ON_HAND   = 0x00091d; // $7E:091D (u8)
const OFF_TOOL_SELECTED  = 0x000921; // $7E:0921 (u8)
const OFF_TOOL_BACKPACK  = 0x000923; // $7E:0923 (u8)
const OFF_WATER_LEVEL    = 0x000926; // $7E:0926 (u8, 0..20)
const OFF_SEEDS_GRASS    = 0x000927; // $7E:0927
const OFF_SEEDS_CORN     = 0x000928; // $7E:0928
const OFF_SEEDS_TOMATO   = 0x000929; // $7E:0929
const OFF_SEEDS_POTATO   = 0x00092a; // $7E:092A
const OFF_SEEDS_TURNIP   = 0x00092b; // $7E:092B
const OFF_EXHAUSTION     = 0x00096c; // $7E:096C (u8)
const OFF_WEATHER_TMR    = 0x00098c; // $7E:098C (u8)

const OFF_COW_ARRAY      = 0x00c1c6; // $7E:C1C6 (12 x 16B)

const OFF_MONEY_BASE     = 0x011f04; // $7F:1F04 (24b, displayed = x10G)
const OFF_COW_N          = 0x011f0a; // $7F:1F0A (u8)
const OFF_CHICKEN_N      = 0x011f0b; // $7F:1F0B (u8)
const OFF_STORED_WOOD    = 0x011f0c; // $7F:1F0C (u16)
const OFF_STORED_GRASS   = 0x011f10; // $7F:1F10 (u16)
const OFF_YEAR           = 0x011f18; // $7F:1F18 (u8)
const OFF_SEASON         = 0x011f19; // $7F:1F19 (u8)
const OFF_DAY            = 0x011f1b; // $7F:1F1B (u8)
const OFF_HOUR           = 0x011f1c; // $7F:1F1C (u8)
const OFF_MINUTES        = 0x011f1d; // $7F:1F1D (u8)
const OFF_HEARTS_MARIA   = 0x011f1f; // $7F:1F1F (u16)
const OFF_HEARTS_ANN     = 0x011f21; // $7F:1F21 (u16)
const OFF_HEARTS_NINA    = 0x011f23; // $7F:1F23 (u16)
const OFF_HEARTS_ELLEN   = 0x011f25; // $7F:1F25 (u16)
const OFF_HEARTS_EVE     = 0x011f27; // $7F:1F27 (u16)
const OFF_HORSE_AGE      = 0x011f32; // $7F:1F32 (u8, >= 0x15 grown)
const OFF_HAPPINESS      = 0x011f33; // $7F:1F33 (u16)
const OFF_POWER_BERRIES  = 0x011f36; // $7F:1F36 (u8)
const OFF_DAYS_MARRIED   = 0x011f3b; // $7F:1F3B (u16)
const OFF_SHIP_CORN      = 0x011f4a; // $7F:1F4A (u16)
const OFF_SHIP_TOMATO    = 0x011f4c; // $7F:1F4C (u16)
const OFF_SHIP_TURNIP    = 0x011f4e; // $7F:1F4E (u16)
const OFF_SHIP_POTATO    = 0x011f50; // $7F:1F50 (u16)
const OFF_DOG_HUGS       = 0x011f52; // $7F:1F52 (u16)
const OFF_RANCH_DEV      = 0x011f56; // $7F:1F56 (u16)
const OFF_FLAGS_5A       = 0x011f5a; // $7F:1F5A (u16, 0x1000 = mole dug today)
const OFF_FLAGS_5C       = 0x011f5c; // $7F:1F5C (u16, 0x0200 = coin/bag dug today)
const OFF_FLAGS_64       = 0x011f64; // $7F:1F64 (u16)
const OFF_FLAGS_66       = 0x011f66; // $7F:1F66 (u16)
const OFF_FLAGS_68       = 0x011f68; // $7F:1F68 (u16, 0x0100 horse)
const OFF_FLAGS_6C       = 0x011f6c; // $7F:1F6C (u16)
const OFF_FLAGS_6E       = 0x011f6e; // $7F:1F6E (u16)

const FLAVOR_STORAGE_KEY = 'hm_snes_flavor_stats_v1';

const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
const WEATHERS = [
  'Sunny', 'Rain', 'Snow', 'Hurricane', 'Fair', 'Calm',
  'Flower Fest', 'Harvest Fest', 'Thanksgiving', 'Starry Night',
  'Festive', 'Egg Festival', 'Snow',
];

export const TOOL_NAMES = {
  0x00: 'Empty',
  0x01: 'Sickle',
  0x02: 'Hoe',
  0x03: 'Hammer',
  0x04: 'Axe',
  0x05: 'Corn Seeds',
  0x06: 'Tomato Seeds',
  0x07: 'Potato Seeds',
  0x08: 'Turnip Seeds',
  0x09: 'Cow Medicine',
  0x0a: 'Miracle Potion',
  0x0b: 'Cow Bell',
  0x0c: 'Grass Seeds',
  0x0d: 'Paint',
  0x0e: 'Milker',
  0x0f: 'Brush',
  0x10: 'Watering Can',
  0x11: 'Gold Sickle',
  0x12: 'Gold Hoe',
  0x13: 'Gold Hammer',
  0x14: 'Gold Axe',
  0x15: 'Sprinkler',
  0x16: 'Magic Beans',
  0x17: 'Blue Diamond',
  0x18: 'Blue Feather',
  0x19: 'Chicken Feed',
  0x1a: 'Cow Fodder',
};

export const ITEM_NAMES = {
  0x00: 'Empty Hands',
  0x01: 'Mushroom',
  0x02: 'Poison Shroom',
  0x03: 'Wild Grapes',
  0x04: 'Tropical Fruit',
  0x05: 'Full Moon Berry',
  0x06: 'Cake',
  0x07: 'Fish',
  0x08: 'Power Berry',
  0x09: 'Weed',
  0x0a: 'Weed',
  0x0b: 'Weed',
  0x0c: 'Weed',
  0x0d: 'Stone',
  0x0e: 'Snowy Stone',
  0x0f: 'Fence',
  0x10: 'Corn',
  0x11: 'Tomato',
  0x12: 'Potato',
  0x13: 'Turnip',
  0x14: 'Egg',
  0x15: 'Small Milk',
  0x16: 'Medium Milk',
  0x17: 'Large Milk',
  0x18: 'Herb',
  0x19: 'Flower',
  0x58: 'Perfume',
  0x59: 'Perfume',
  0x5a: 'Perfume',
};

function u16(wram, off) {
  return wram[off] | (wram[off + 1] << 8);
}

function u24(wram, off) {
  return wram[off] | (wram[off + 1] << 8) | (wram[off + 2] << 16);
}

function getToolDetail(wram, toolId) {
  if (!toolId) return '';
  if (toolId === 0x10) return `${wram[OFF_WATER_LEVEL]}/20`;
  if (toolId === 0x0c) return `x${wram[OFF_SEEDS_GRASS]}`;
  if (toolId === 0x05) return `x${wram[OFF_SEEDS_CORN]}`;
  if (toolId === 0x06) return `x${wram[OFF_SEEDS_TOMATO]}`;
  if (toolId === 0x07) return `x${wram[OFF_SEEDS_POTATO]}`;
  if (toolId === 0x08) return `x${wram[OFF_SEEDS_TURNIP]}`;
  return '';
}

function evalNineBitSixteenths(rawVal) {
  // Original ROM does (rawVal & 0x01FF) >> 4, max 31 pts at 511.
  const capped = Math.min(rawVal, 511);
  const fixedPts = capped >> 4;
  const vanillaPts = (rawVal & 0x01ff) >> 4;
  const maxed = rawVal >= 511;
  const overflows = rawVal >= 512;
  return { rawVal, fixedPts, vanillaPts, maxPts: 31, maxed, overflows };
}

/**
 * Computes full Player Card + Ranch Master Ending Score snapshot from live WRAM.
 */
export function computePlayerSnapshot(wram, romUi) {
  if (!wram) return null;

  const decodedName = romUi?.decodeRomName(wram.subarray(OFF_PLAYER_NAME, OFF_PLAYER_NAME + 4)) || '';
  const name = decodedName || 'Pete';

  const year = wram[OFF_YEAR] + 1;
  const seasonIdx = wram[OFF_SEASON];
  const day = wram[OFF_DAY];
  const hour = wram[OFF_HOUR];
  const minutes = wram[OFF_MINUTES];
  const weatherIdx = wram[OFF_WEATHER_TMR];

  const curStamina = wram[OFF_CUR_STAMINA];
  const maxStamina = Math.max(100, wram[OFF_MAX_STAMINA]);
  const exhaustion = wram[OFF_EXHAUSTION];
  const powerBerries = Math.min(10, wram[OFF_POWER_BERRIES]);

  const equippedToolId = wram[OFF_TOOL_SELECTED];
  const backpackToolId = wram[OFF_TOOL_BACKPACK];
  const heldItemId = wram[OFF_ITEM_ON_HAND];

  // ── Ranch Master Score Breakdown (src/ending.c) ─────────────────────────
  const moneyBase = u24(wram, OFF_MONEY_BASE);
  const gold = moneyBase * 10;
  const moneyFixedPts = Math.min(Math.floor(moneyBase / 128), 78);
  const moneyVanillaPts = Math.min((moneyBase & 0xffff) >> 7, 78);
  const moneyMaxed = moneyBase >= 78 * 128; // >= 99,840G
  const moneyOverflows = moneyBase > 0xffff;

  const cows = wram[OFF_COW_N];
  const chickens = wram[OFF_CHICKEN_N];
  const cowPts = cows * 3;
  const chickenPts = chickens * 3;

  // Individual cow happiness sum (up to 12 cows, floor(happiness/8) capped at 25 each)
  let cowHappinessPts = 0;
  let cowCountAlive = 0;
  for (let i = 0; i < 12; i++) {
    const cOff = OFF_COW_ARRAY + i * 16;
    if ((wram[cOff] & 1) !== 0) {
      cowCountAlive++;
      const h = wram[cOff + 4];
      cowHappinessPts += Math.min(h >> 3, 25);
    }
  }

  const staminaPts = Math.max(0, Math.floor((maxStamina - 100) / 2));
  const staminaMaxed = maxStamina >= 200;

  const shipped = {
    turnips: evalNineBitSixteenths(u16(wram, OFF_SHIP_TURNIP)),
    potatoes: evalNineBitSixteenths(u16(wram, OFF_SHIP_POTATO)),
    tomatoes: evalNineBitSixteenths(u16(wram, OFF_SHIP_TOMATO)),
    corn: evalNineBitSixteenths(u16(wram, OFF_SHIP_CORN)),
  };

  const girls = [
    { name: 'Maria', ...evalNineBitSixteenths(u16(wram, OFF_HEARTS_MARIA)) },
    { name: 'Ann',   ...evalNineBitSixteenths(u16(wram, OFF_HEARTS_ANN)) },
    { name: 'Nina',  ...evalNineBitSixteenths(u16(wram, OFF_HEARTS_NINA)) },
    { name: 'Ellen', ...evalNineBitSixteenths(u16(wram, OFF_HEARTS_ELLEN)) },
    { name: 'Eve',   ...evalNineBitSixteenths(u16(wram, OFF_HEARTS_EVE)) },
  ];

  const happiness = u16(wram, OFF_HAPPINESS);
  const happinessPts = happiness >> 5;

  const ranchDev = u16(wram, OFF_RANCH_DEV);
  const devPts = ranchDev >> 1;

  const f64 = u16(wram, OFF_FLAGS_64);
  const f66 = u16(wram, OFF_FLAGS_66);
  const f68 = u16(wram, OFF_FLAGS_68);
  const f6c = u16(wram, OFF_FLAGS_6C);
  const f6e = u16(wram, OFF_FLAGS_6E);
  const totalShipped =
    shipped.turnips.rawVal +
    shipped.potatoes.rawVal +
    shipped.tomatoes.rawVal +
    shipped.corn.rawVal;
  const scaledMin = Math.floor((Math.max(0, Math.min(14, minutes)) / 15) * 60);
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  const ampm = hour < 12 ? 'AM' : 'PM';

  const milestones = [
    { id: 'ext1',   label: '1st House Ext', pts: 16, done: (f64 & 0x0040) !== 0 },
    { id: 'ext2',   label: '2nd House Ext', pts: 16, done: (f64 & 0x0080) !== 0 },
    { id: 'married', label: 'Married',      pts: 32, done: (f66 & 0x001f) !== 0 },
    { id: 'child1', label: '1st Child',     pts: 16, done: (f6e & 0x0004) !== 0 },
    { id: 'child2', label: '2nd Child',     pts: 16, done: (f6e & 0x0008) !== 0 },
    { id: 'clock',  label: 'Clock',         pts: 22, done: (f6e & 0x4000) !== 0 },
    { id: 'turtle', label: 'Turtle Shell',  pts: 21, done: (f6c & 0x1000) !== 0 },
  ];

  const milestonePts = milestones.reduce((sum, m) => sum + (m.done ? m.pts : 0), 0);

  const girlsFixedSum = girls.reduce((s, g) => s + g.fixedPts, 0);
  const girlsVanillaSum = girls.reduce((s, g) => s + g.vanillaPts, 0);
  const shipFixedSum = Object.values(shipped).reduce((s, c) => s + c.fixedPts, 0);
  const shipVanillaSum = Object.values(shipped).reduce((s, c) => s + c.vanillaPts, 0);

  const fixedRawTotal =
    moneyFixedPts + cowPts + chickenPts + cowHappinessPts + staminaPts +
    girlsFixedSum + shipFixedSum + happinessPts + devPts + milestonePts;

  const vanillaRawTotal =
    moneyVanillaPts + cowPts + chickenPts + cowHappinessPts + staminaPts +
    girlsVanillaSum + shipVanillaSum + happinessPts + devPts + milestonePts;

  const hasOverflowBug =
    moneyOverflows ||
    girls.some((g) => g.overflows) ||
    Object.values(shipped).some((c) => c.overflows);

  return {
    player: {
      name,
      dateLabel: `Y${year} ${SEASONS[seasonIdx] ?? ''} ${day}`,
      clock: `${h12}:${String(scaledMin).padStart(2, '0')} ${ampm}`,
      weatherTomorrow: WEATHERS[weatherIdx] ?? 'Sunny',
      curStamina,
      maxStamina,
      exhaustion,
      powerBerries,
      equipped: {
        id: equippedToolId,
        name: TOOL_NAMES[equippedToolId] ?? `Tool #${equippedToolId}`,
        detail: getToolDetail(wram, equippedToolId),
      },
      backpack: {
        id: backpackToolId,
        name: TOOL_NAMES[backpackToolId] ?? `Tool #${backpackToolId}`,
        detail: getToolDetail(wram, backpackToolId),
      },
      heldItem: {
        id: heldItemId,
        name: ITEM_NAMES[heldItemId] ?? (heldItemId ? `Item #${heldItemId}` : 'Empty Hands'),
      },
    },
    score: {
      fixedTotal: Math.min(fixedRawTotal, 999),
      fixedRawTotal,
      vanillaTotal: Math.min(vanillaRawTotal, 999),
      maxed: fixedRawTotal >= 999,
      hasOverflowBug,
    },
    stats: {
      gold,
      moneyFixedPts,
      moneyMaxed,
      moneyOverflows,
      cows,
      cowPts,
      cowCountAlive,
      cowHappinessPts,
      chickens,
      chickenPts,
      staminaPts,
      staminaMaxed,
      happiness,
      happinessPts,
      ranchDev,
      devPts,
      shipped,
      girls,
      milestones,
      wood: u16(wram, OFF_STORED_WOOD),
      fodder: u16(wram, OFF_STORED_GRASS),
      dogHugs: u16(wram, OFF_DOG_HUGS),
      totalShipped,
      hasHorse: (f68 & 0x0100) !== 0,
      horseAgeDays: wram[OFF_HORSE_AGE],
      isMarried: (f66 & 0x001f) !== 0,
      daysMarried: u16(wram, OFF_DAYS_MARRIED),
      totalDaysPlayed: (year - 1) * 120 + seasonIdx * 30 + day,
    },
  };
}

/**
 * Tracks lifetime flavor counters that the original SNES ROM resets each night
 * (such as moles dug up & coins/money bags unearthed with the hoe).
 */
export class FlavorStatsTracker {
  constructor() {
    this.state = this.load();
    this.prevMoleBit = false;
    this.prevDigBit = false;
    this.initialized = false;
  }

  load() {
    try {
      const raw = localStorage.getItem(FLAVOR_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return {
            molesDug: Number(parsed.molesDug) || 0,
            treasuresDug: Number(parsed.treasuresDug) || 0,
            lastMoleDay: parsed.lastMoleDay || '',
            lastDigDay: parsed.lastDigDay || '',
          };
        }
      }
    } catch {
      // Ignore storage errors
    }
    return { molesDug: 0, treasuresDug: 0, lastMoleDay: '', lastDigDay: '' };
  }

  save() {
    try {
      localStorage.setItem(FLAVOR_STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore quota errors
    }
  }

  update(wram) {
    if (!wram) return this.state;
    const dayKey = `Y${wram[OFF_YEAR]}-S${wram[OFF_SEASON]}-D${wram[OFF_DAY]}`;
    const onFarm = wram[OFF_MAP_ID] <= 0x03;
    const moleBit = onFarm && (u16(wram, OFF_FLAGS_5A) & 0x1000) !== 0;
    const digBit = onFarm && (u16(wram, OFF_FLAGS_5C) & 0x0200) !== 0;
    let dirty = false;

    if (this.initialized) {
      if (moleBit && !this.prevMoleBit && this.state.lastMoleDay !== dayKey) {
        this.state.molesDug++;
        this.state.lastMoleDay = dayKey;
        dirty = true;
      }
      if (digBit && !this.prevDigBit && this.state.lastDigDay !== dayKey) {
        this.state.treasuresDug++;
        this.state.lastDigDay = dayKey;
        dirty = true;
      }
    }

    this.prevMoleBit = moleBit;
    this.prevDigBit = digBit;
    this.initialized = true;
    if (dirty) this.save();
    return this.state;
  }
}

/**
 * Live-swaps the player's Equipped tool ($7E:0921) and Backpack tool ($7E:0923).
 */
export function swapEquippedTools(wram) {
  if (!wram) return false;
  const equipped = wram[OFF_TOOL_SELECTED];
  const backpack = wram[OFF_TOOL_BACKPACK];
  if (equipped === backpack) return false;
  wram[OFF_TOOL_SELECTED] = backpack;
  wram[OFF_TOOL_BACKPACK] = equipped;
  return true;
}
