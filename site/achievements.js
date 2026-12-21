// Milestones Tracker for Harvest Moon (USA).
// Evaluates 42 milestones against live SNES WRAM, Power Berry/Almanac state,
// and lifetime flavor stats. Earned milestones persist in localStorage.

const STORAGE_KEY = 'hm_snes_achievements_v1';

const OFF_MAP_ID         = 0x000022;
const OFF_MAX_STAMINA    = 0x000917;
const OFF_ITEM_ON_HAND   = 0x00091d;
const OFF_TOOL_SELECTED  = 0x000921;
const OFF_TOOL_BACKPACK  = 0x000923;
const OFF_SHED_BASE      = 0x011f00; // $7F:1F00..$7F:1F03
const OFF_SHED_ROW3      = 0x011f02; // 01 g.sickle, 02 g.hoe, 04 g.hammer, 08 g.axe, 10 sprinkler, 20 beans, 40 gem, 80 feather
const OFF_MONEY_BASE     = 0x011f04; // 24b (x10G)
const OFF_COW_N          = 0x011f0a;
const OFF_CHICKEN_N      = 0x011f0b;
const OFF_YEAR           = 0x011f18;
const OFF_SEASON         = 0x011f19;
const OFF_DAY            = 0x011f1b;
const OFF_HOUR           = 0x011f1c;
const OFF_HEARTS_BASE    = 0x011f1f; // 5 x u16
const OFF_HAPPINESS      = 0x011f33; // u16
const OFF_POWER_BERRIES  = 0x011f36;
const OFF_SHIP_CORN      = 0x011f4a;
const OFF_SHIP_TOMATO    = 0x011f4c;
const OFF_SHIP_TURNIP    = 0x011f4e;
const OFF_SHIP_POTATO    = 0x011f50;
const OFF_DOG_HUGS       = 0x011f52;
const OFF_FLAGS_64       = 0x011f64;
const OFF_FLAGS_66       = 0x011f66;
const OFF_FLAGS_68       = 0x011f68;
const OFF_FLAGS_6A       = 0x011f6a;
const OFF_FLAGS_6C       = 0x011f6c;
const OFF_FLAGS_6E       = 0x011f6e;
const OFF_FLAGS_74       = 0x011f74;

function u16(wram, off) {
  return wram[off] | (wram[off + 1] << 8);
}

function u24(wram, off) {
  return wram[off] | (wram[off + 1] << 8) | (wram[off + 2] << 16);
}

function hasTool(wram, toolId) {
  if (!toolId || toolId > 0x1a) return false;
  if (wram[OFF_TOOL_SELECTED] === toolId || wram[OFF_TOOL_BACKPACK] === toolId) return true;
  const row = Math.floor((toolId - 1) / 8);
  const mask = 1 << ((toolId - 1) % 8);
  return (wram[OFF_SHED_BASE + row] & mask) !== 0;
}

function totalShipped(wram) {
  return (
    u16(wram, OFF_SHIP_CORN) +
    u16(wram, OFF_SHIP_TOMATO) +
    u16(wram, OFF_SHIP_TURNIP) +
    u16(wram, OFF_SHIP_POTATO)
  );
}

function maxSingleCropShipped(wram) {
  return Math.max(
    u16(wram, OFF_SHIP_CORN),
    u16(wram, OFF_SHIP_TOMATO),
    u16(wram, OFF_SHIP_TURNIP),
    u16(wram, OFF_SHIP_POTATO),
  );
}

function countGoldTools(wram) {
  const r3 = wram[OFF_SHED_ROW3];
  const eq = wram[OFF_TOOL_SELECTED];
  const bp = wram[OFF_TOOL_BACKPACK];
  let count = 0;
  const defs = [
    [0x01, 0x11],
    [0x02, 0x12],
    [0x04, 0x13],
    [0x08, 0x14],
  ];
  for (const [bit, id] of defs) {
    if ((r3 & bit) !== 0 || eq === id || bp === id) count++;
  }
  return count;
}

function maxGirlHearts(wram) {
  let max = 0;
  for (let i = 0; i < 5; i++) {
    max = Math.max(max, u16(wram, OFF_HEARTS_BASE + i * 2));
  }
  return max;
}

function countGirlsAt500(wram) {
  let count = 0;
  for (let i = 0; i < 5; i++) {
    if (u16(wram, OFF_HEARTS_BASE + i * 2) >= 500) count++;
  }
  return count;
}

function countBestEndingCriteria(wram) {
  let met = 0;
  if ((u16(wram, OFF_FLAGS_6E) & 0x0008) !== 0) met++; // 1st child
  if (u16(wram, OFF_HAPPINESS) >= 900) met++;
  if (wram[OFF_COW_N] > 0) met++;
  if (wram[OFF_CHICKEN_N] > 0) met++;
  if (wram[OFF_POWER_BERRIES] >= 10) met++;
  if (u24(wram, OFF_MONEY_BASE) >= 1000) met++;        // 10,000G
  if (u16(wram, OFF_DOG_HUGS) >= 100) met++;
  return met;
}

export const ACHIEVEMENT_DEFS = [
  // First Steps & Ranch
  {
    id: 'welcome_town',
    title: 'Welcome to Town',
    category: 'Ranch',
    desc: 'Meet everyone in town and catch a ride to your farm with the Shipper.',
    sprite: { type: 'sprite', id: 0x000 },
    check: (w) => ({ done: (u16(w, OFF_FLAGS_68) & 0x0001) !== 0 }),
  },
  {
    id: 'hundred_crops',
    title: 'Bountiful Field',
    category: 'Crops',
    desc: 'Ship 100 total crops.',
    sprite: { type: 'item', id: 0x11, kase: 1 },
    check: (w) => {
      const n = totalShipped(w);
      return { done: n >= 100, progress: `${Math.min(n, 100)} / 100` };
    },
  },
  {
    id: 'crop_legend',
    title: 'Crop Legend',
    category: 'Crops',
    desc: 'Ship 500 of a single crop variety.',
    sprite: { type: 'item', id: 0x10, kase: 1 },
    check: (w) => {
      const n = maxSingleCropShipped(w);
      return { done: n >= 500, progress: `${Math.min(n, 500)} / 500` };
    },
  },
  {
    id: 'gold_tool',
    title: 'Gold Standard',
    category: 'Tools',
    desc: 'Unlock your first Golden tool.',
    sprite: { type: 'tool', id: 0x12 },
    check: (w) => {
      const n = countGoldTools(w);
      return { done: n >= 1, progress: `${Math.min(n, 1)} / 1` };
    },
  },
  {
    id: 'all_gold_tools',
    title: 'Full Toolbelt',
    category: 'Tools',
    desc: 'Unlock all 4 Golden tools.',
    sprite: { type: 'tool', id: 0x14 },
    check: (w) => {
      const n = countGoldTools(w);
      return { done: n >= 4, progress: `${n} / 4` };
    },
  },
  {
    id: 'sprinkler',
    title: 'Modern Irrigation',
    category: 'Tools',
    desc: 'Acquire the Sprinkler.',
    sprite: { type: 'tool', id: 0x15 },
    check: (w) => ({
      done:
        (w[OFF_SHED_ROW3] & 0x10) !== 0 ||
        w[OFF_TOOL_SELECTED] === 0x15 ||
        w[OFF_TOOL_BACKPACK] === 0x15,
    }),
  },

  // Money
  {
    id: 'gold_10k',
    title: 'Saving Up',
    category: 'Money',
    desc: 'Hold 10,000G at once.',
    sprite: { type: 'item', id: 0x14, kase: 1 },
    check: (w) => {
      const g = u24(w, OFF_MONEY_BASE) * 10;
      return { done: g >= 10000, progress: `${Math.min(g, 10000).toLocaleString()} / 10,000G` };
    },
  },

  // Livestock & Companions
  {
    id: 'first_chicken',
    title: 'Clucking Along',
    category: 'Livestock',
    desc: 'Own your first chicken.',
    sprite: { type: 'sprite', id: 0x212 },
    check: (w) => {
      const n = w[OFF_CHICKEN_N];
      return { done: n >= 1, progress: `${Math.min(n, 1)} / 1` };
    },
  },
  {
    id: 'full_coop',
    title: 'Full Coop',
    category: 'Livestock',
    desc: 'Raise a full flock of 12 chickens.',
    sprite: { type: 'sprite', id: 0x212 },
    check: (w) => {
      const n = w[OFF_CHICKEN_N];
      return { done: n >= 12, progress: `${n} / 12` };
    },
  },
  {
    id: 'first_cow',
    title: 'Moo Crew',
    category: 'Livestock',
    desc: 'Own your first cow.',
    sprite: { type: 'sprite', id: 0x1c7 },
    check: (w) => {
      const n = w[OFF_COW_N];
      return { done: n >= 1, progress: `${Math.min(n, 1)} / 1` };
    },
  },
  {
    id: 'full_barn',
    title: 'Dairy Baron',
    category: 'Livestock',
    desc: 'Fill your barn with 12 cows.',
    sprite: { type: 'sprite', id: 0x1c7 },
    check: (w) => {
      const n = w[OFF_COW_N];
      return { done: n >= 12, progress: `${n} / 12` };
    },
  },
  {
    id: 'dog_hugs_50',
    title: 'Very Good Boy',
    category: 'Livestock',
    desc: 'Hug your dog 50 times.',
    sprite: { type: 'sprite', id: 0x190 },
    check: (w) => {
      const n = u16(w, OFF_DOG_HUGS);
      return { done: n >= 50, progress: `${Math.min(n, 50)} / 50` };
    },
  },
  {
    id: 'adopt_horse',
    title: 'Saddle Up',
    category: 'Livestock',
    desc: 'Befriend and adopt the horse.',
    sprite: { type: 'sprite', id: 0x1e6 },
    check: (w) => ({ done: (u16(w, OFF_FLAGS_68) & 0x0100) !== 0 }),
  },

  // Power Berries
  {
    id: 'berry_1',
    title: 'Taste of Power',
    category: 'Power Berries',
    desc: 'Discover your first Power Berry.',
    sprite: { type: 'item', id: 0x08, kase: 1 },
    check: (w) => {
      const n = Math.min(10, w[OFF_POWER_BERRIES]);
      return { done: n >= 1, progress: `${Math.min(n, 1)} / 1` };
    },
  },
  {
    id: 'berry_10',
    title: 'Peak Vitality',
    category: 'Power Berries',
    desc: 'Discover all 10 Power Berries.',
    sprite: { type: 'item', id: 0x08, kase: 1 },
    check: (w) => {
      const n = Math.min(10, w[OFF_POWER_BERRIES]);
      return { done: n >= 10 || w[OFF_MAX_STAMINA] >= 200, progress: `${n} / 10` };
    },
  },

  // Home, Romance & Family
  {
    id: 'ext_1',
    title: 'Home Improvement',
    category: 'Home',
    desc: 'Complete the 1st farmhouse extension.',
    sprite: { type: 'tool', id: 0x04 },
    check: (w) => ({ done: (u16(w, OFF_FLAGS_64) & 0x0040) !== 0 }),
  },
  {
    id: 'ext_2',
    title: 'Grand Homestead',
    category: 'Home',
    desc: 'Complete the 2nd farmhouse extension.',
    sprite: { type: 'tool', id: 0x0d },
    check: (w) => ({ done: (u16(w, OFF_FLAGS_64) & 0x0080) !== 0 }),
  },
  {
    id: 'max_heart',
    title: 'Smitten',
    category: 'Romance',
    desc: 'Reach 500+ affection with a bachelorette.',
    sprite: { type: 'item', id: 0x19, kase: 1 },
    check: (w) => {
      const n = maxGirlHearts(w);
      return { done: n >= 500, progress: `${Math.min(n, 500)} / 500` };
    },
  },
  {
    id: 'married',
    title: 'True Love',
    category: 'Romance',
    desc: 'Get married to someone special.',
    sprite: { type: 'tool', id: 0x18 },
    check: (w) => ({ done: (u16(w, OFF_FLAGS_66) & 0x001f) !== 0 }),
  },
  {
    id: 'child_1',
    title: 'New Arrival',
    category: 'Romance',
    desc: 'Welcome your first child.',
    sprite: { type: 'item', id: 0x06, kase: 1 },
    check: (w) => ({ done: (u16(w, OFF_FLAGS_6E) & 0x0004) !== 0 }),
  },
  {
    id: 'child_2',
    title: 'Full House',
    category: 'Romance',
    desc: 'Welcome your second child.',
    sprite: { type: 'item', id: 0x06, kase: 1 },
    check: (w) => ({ done: (u16(w, OFF_FLAGS_6E) & 0x0008) !== 0 }),
  },

  // Secrets & Quirks
  {
    id: 'clock_earned',
    title: 'On the Clock',
    category: 'Secrets',
    desc: 'Earn the bonus Clock for your farmhouse.',
    sprite: { type: 'item', id: 0x0d, kase: 1 },
    check: (w) => ({ done: (u16(w, OFF_FLAGS_6E) & 0x4000) !== 0 }),
  },
  {
    id: 'house_painted',
    title: 'Fresh Coat of Paint',
    category: 'Home',
    desc: 'Give your fully expanded farmhouse a fresh coat of Paint.',
    sprite: { type: 'tool', id: 0x0d },
    check: (w) => ({ done: (u16(w, OFF_FLAGS_66) & 0x1e00) !== 0 }),
  },

  // Festivals & Seasonal Events
  {
    id: 'flower_dance',
    title: 'First Dance',
    category: 'Festivals',
    desc: 'Attend the Spring 23 Flower Festival in Town Square.',
    sprite: { type: 'item', id: 0x19, kase: 1 },
    check: (w) => ({ done: w[OFF_MAP_ID] === 0x08 }),
  },
  {
    id: 'harvest_festival',
    title: 'Harvest Stew',
    category: 'Festivals',
    desc: 'Attend the Fall 12 Harvest Festival in Town Square.',
    sprite: { type: 'item', id: 0x01, kase: 1 },
    check: (w, _fs, ctx) => ({
      done: w[OFF_MAP_ID] === 0x09 || ctx.berryCollected('harvest_festival'),
    }),
  },
  {
    id: 'egg_festival',
    title: 'Egg Hunt Champ',
    category: 'Festivals',
    desc: 'Win the Fall 20 Egg Festival hunt in Town Square.',
    sprite: { type: 'item', id: 0x1e, kase: 1 },
    check: (w, _fs, ctx) => {
      const f74 = u16(w, OFF_FLAGS_74);
      return {
        done:
          ctx.berryCollected('egg_festival') ||
          w[OFF_MAP_ID] === 0x0b ||
          (w[OFF_SEASON] === 2 && w[OFF_DAY] === 20 && (f74 & 0x0020) !== 0),
      };
    },
  },
  {
    id: 'thanksgiving_cake',
    title: 'Sweet Winter',
    category: 'Festivals',
    desc: 'Receive a Cake during Thanksgiving on Winter 10.',
    sprite: { type: 'item', id: 0x06, kase: 1 },
    check: (w) => ({
      done:
        w[OFF_SEASON] === 3 &&
        w[OFF_DAY] === 10 &&
        w[OFF_HOUR] < 17 &&
        w[OFF_ITEM_ON_HAND] === 0x06,
    }),
  },
  {
    id: 'starry_night',
    title: 'Under the Stars',
    category: 'Festivals',
    desc: 'Spend Starry Night (Winter 24) with someone special.',
    sprite: { type: 'tool', id: 0x17 },
    check: (w) => {
      if (w[OFF_SEASON] !== 3 || w[OFF_DAY] !== 24) return { done: false };
      const mapId = w[OFF_MAP_ID];
      const f74 = u16(w, OFF_FLAGS_74);
      return {
        done:
          mapId === 0x0a ||
          mapId === 0x39 ||
          mapId === 0x14 ||
          ((f74 & 0x001f) !== 0 && (mapId === 0x1b || mapId === 0x1e || mapId === 0x1f)),
      };
    },
  },
  {
    id: 'new_year',
    title: "New Year's Sunrise",
    category: 'Festivals',
    desc: 'Welcome the New Year with the village on Spring 1 (Year 2+).',
    sprite: { type: 'item', id: 0x08, kase: 1 },
    check: (w) => ({
      done:
        w[OFF_MAP_ID] === 0x3a &&
        w[OFF_SEASON] === 0 &&
        w[OFF_DAY] === 1 &&
        w[OFF_YEAR] >= 1,
    }),
  },

  // Secret Items, Subquests & Special Finds
  {
    id: 'magic_beans',
    title: 'Magic Beans',
    category: 'Secrets',
    desc: 'Trade for the mysterious Magic Beans from the traveling Hawker.',
    sprite: { type: 'tool', id: 0x16 },
    check: (w) => ({
      done:
        hasTool(w, 0x16) ||
        (u16(w, OFF_FLAGS_66) & 0x8000) !== 0 ||
        (u16(w, OFF_FLAGS_68) & 0x0200) !== 0,
    }),
  },
  {
    id: 'golden_egg',
    title: 'Golden Egg',
    category: 'Secrets',
    desc: 'Climb the grown beanstalk to reach the legendary Golden Chicken.',
    sprite: { type: 'item', id: 0x14, kase: 1 },
    check: (w, _fs, ctx) => {
      if ((u16(w, OFF_FLAGS_68) & 0x0200) === 0) return { done: false };
      const mapId = w[OFF_MAP_ID];
      const prev = ctx.prev;
      const moneyJump = prev ? u24(w, OFF_MONEY_BASE) - prev.moneyBase : 0;
      return {
        done:
          mapId === 0x2c ||
          (prev !== null && prev.mapId >= 0x31 && prev.mapId <= 0x38 && moneyJump >= 1000),
      };
    },
  },
  {
    id: 'blue_diamond',
    title: 'Blue Diamond',
    category: 'Secrets',
    desc: 'Acquire the rare Blue Diamond (Gem Seed).',
    sprite: { type: 'tool', id: 0x17 },
    check: (w, _fs, ctx) => ({
      done: hasTool(w, 0x17) || ctx.berryCollected('snow_flower'),
    }),
  },
  {
    id: 'winter_bloom',
    title: 'Winter Bloom',
    category: 'Secrets',
    desc: 'Plant the rare festival seed at the Mountain Summit in Winter.',
    sprite: { type: 'item', id: 0x19, kase: 1 },
    check: (w, _fs, ctx) => {
      const prev = ctx.prev;
      const plantedGem =
        prev !== null &&
        prev.toolSelected === 0x17 &&
        w[OFF_TOOL_SELECTED] !== 0x17 &&
        w[OFF_MAP_ID] === 0x34 &&
        w[OFF_HOUR] < 17;
      return { done: ctx.berryCollected('snow_flower') || plantedGem };
    },
  },
  {
    id: 'perfume',
    title: 'Fragrant Gift',
    category: 'Secrets',
    desc: 'Acquire a bottle of Perfume at the Flower Festival.',
    sprite: { type: 'item', id: 0x58, kase: 1 },
    check: (w) => {
      const held = w[OFF_ITEM_ON_HAND];
      return { done: held === 0x58 || held === 0x59 || held === 0x5a };
    },
  },
  {
    id: 'money_tree',
    title: 'Bell Tree',
    category: 'Secrets',
    desc: 'Receive the Hawker’s “Money Tree” offer in Year 2+ (30,000G+).',
    sprite: { type: 'tool', id: 0x0b },
    check: (w) => ({ done: (u16(w, OFF_FLAGS_68) & 0x0400) !== 0 }),
  },
  {
    id: 'peddler_trade',
    title: "Peddler's Trade",
    category: 'Secrets',
    desc: 'Accept the mysterious Fall trade with the traveling Peddler.',
    sprite: { type: 'sprite', id: 0x212 },
    check: (w, _fs, ctx) => ({
      done: (u16(w, OFF_FLAGS_66) & 0x4000) !== 0 || ctx.berryCollected('peddler_trade'),
    }),
  },
  {
    id: 'full_moon_berry',
    title: 'Full Moon Berry',
    category: 'Secrets',
    desc: 'Find the rare Full Moon Berry on the Mountain Summit.',
    sprite: { type: 'item', id: 0x05, kase: 1 },
    check: (w) => ({ done: w[OFF_ITEM_ON_HAND] === 0x05 }),
  },
  {
    id: 'catch_release',
    title: 'Catch & Release',
    category: 'Secrets',
    desc: 'Return your first catch back to the Mountain Pond.',
    sprite: { type: 'item', id: 0x07, kase: 1 },
    check: (_w, _fs, ctx) => ({ done: ctx.berryCollected('fishing_pond') }),
  },

  // Romance, Collection & Finale
  {
    id: 'heart_event',
    title: 'Heart to Heart',
    category: 'Romance',
    desc: 'Experience a bachelorette’s special heart event.',
    sprite: { type: 'item', id: 0x19, kase: 1 },
    check: (w) => ({
      done: (u16(w, OFF_FLAGS_6A) & 0xf000) !== 0 || (u16(w, OFF_FLAGS_6C) & 0x003f) !== 0,
    }),
  },
  {
    id: 'heartbreaker',
    title: 'Heartbreaker',
    category: 'Romance',
    desc: 'Reach 500+ affection with all 5 bachelorettes at once.',
    sprite: { type: 'item', id: 0x59, kase: 1 },
    check: (w) => {
      const n = countGirlsAt500(w);
      return { done: n >= 5, progress: `${n} / 5` };
    },
  },
  {
    id: 'almanac_complete',
    title: 'Grand Archivist',
    category: 'Collection',
    desc: 'Discover every entry in the Collection Almanac.',
    sprite: { type: 'tool', id: 0x08 },
    check: (_w, _fs, ctx) => {
      const total = ctx.almanacState?.total ?? 0;
      const found = ctx.almanacState?.discoveredCount ?? 0;
      return {
        done: total > 0 && found >= total,
        progress: total > 0 ? `${found} / ${total}` : '0 / 50',
      };
    },
  },
  {
    id: 'best_ending',
    title: 'Best Ending',
    category: 'Ending',
    desc: 'Reach the true happy family ending on Summer 30, Year 3 (2 children, 900+ happiness, cow, chicken, 10 berries, 10,000G, 100 dog hugs).',
    sprite: { type: 'item', id: 0x08, kase: 1 },
    check: (w) => {
      const met = countBestEndingCriteria(w);
      const mapId = w[OFF_MAP_ID];
      const onEnding = mapId === 0x3d || mapId === 0x4b;
      return { done: onEnding && met >= 7, progress: `${met} / 7` };
    },
  },
];

export class AchievementTracker {
  constructor() {
    this.unlocked = this.load();
    this.initialized = false;
    this.prev = null;
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return {};
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.unlocked));
    } catch {
      // Ignore quota errors
    }
  }

  update(wram, flavorStats, extra = {}) {
    const newlyUnlocked = [];
    let dirty = false;
    const mapId = wram ? wram[OFF_MAP_ID] : 0xff;
    const inGame = Boolean(wram && (mapId <= 0x3a || mapId === 0x3d || mapId === 0x4b));

    const berryMap = new Map();
    if (extra.berryState?.berries) {
      for (const b of extra.berryState.berries) {
        berryMap.set(b.id, Boolean(b.collected));
      }
    }
    const ctx = {
      prev: this.prev,
      almanacState: extra.almanacState || null,
      berryCollected: (id) => berryMap.get(id) === true,
    };

    const items = ACHIEVEMENT_DEFS.map((def) => {
      const already = Boolean(this.unlocked[def.id]);
      let done = already;
      let progress = '';

      if (inGame) {
        const res = def.check(wram, flavorStats, ctx);
        if (res.progress) progress = res.progress;
        if (!already && res.done) {
          done = true;
          this.unlocked[def.id] = Date.now();
          dirty = true;
          if (this.initialized) {
            newlyUnlocked.push(def);
          }
        }
      }

      return {
        ...def,
        earned: done,
        progress: done ? 'Earned' : progress,
      };
    });

    if (dirty) this.save();
    if (inGame) {
      this.prev = {
        mapId,
        moneyBase: u24(wram, OFF_MONEY_BASE),
        toolSelected: wram[OFF_TOOL_SELECTED],
      };
      if (!this.initialized) {
        this.initialized = true;
      }
    }

    const earnedCount = items.filter((a) => a.earned).length;
    return {
      total: items.length,
      earnedCount,
      items,
      newlyUnlocked,
    };
  }
}
