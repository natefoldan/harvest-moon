// Milestones Tracker for Harvest Moon (USA).
// Evaluates 22 milestones against live SNES WRAM + lifetime flavor stats.
// Earned milestones persist in localStorage so unlocks are never lost.

const STORAGE_KEY = 'hm_snes_achievements_v1';

const OFF_MAP_ID         = 0x000022;
const OFF_TOOL_SELECTED  = 0x000921;
const OFF_TOOL_BACKPACK  = 0x000923;
const OFF_MAX_STAMINA    = 0x000917;
const OFF_SHED_ROW3      = 0x011f02; // 01 g.sickle, 02 g.hoe, 04 g.hammer, 08 g.axe
const OFF_MONEY_BASE     = 0x011f04; // 24b (x10G)
const OFF_COW_N          = 0x011f0a;
const OFF_CHICKEN_N      = 0x011f0b;
const OFF_HEARTS_BASE    = 0x011f1f; // 5 x u16
const OFF_POWER_BERRIES  = 0x011f36;
const OFF_SHIP_CORN      = 0x011f4a;
const OFF_SHIP_TOMATO    = 0x011f4c;
const OFF_SHIP_TURNIP    = 0x011f4e;
const OFF_SHIP_POTATO    = 0x011f50;
const OFF_DOG_HUGS       = 0x011f52;
const OFF_FLAGS_64       = 0x011f64;
const OFF_FLAGS_66       = 0x011f66;
const OFF_FLAGS_68       = 0x011f68;
const OFF_FLAGS_6C       = 0x011f6c;
const OFF_FLAGS_6E       = 0x011f6e;

function u16(wram, off) {
  return wram[off] | (wram[off + 1] << 8);
}

function u24(wram, off) {
  return wram[off] | (wram[off + 1] << 8) | (wram[off + 2] << 16);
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
    check: (w) => ({ done: (u16(w, OFF_FLAGS_6E) & 0x0008) !== 0 }),
  },
  {
    id: 'child_2',
    title: 'Full House',
    category: 'Romance',
    desc: 'Welcome your second child.',
    sprite: { type: 'item', id: 0x06, kase: 1 },
    check: (w) => ({ done: (u16(w, OFF_FLAGS_6E) & 0x0004) !== 0 }),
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
];

export class AchievementTracker {
  constructor() {
    this.unlocked = this.load();
    this.initialized = false;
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

  update(wram, flavorStats) {
    const newlyUnlocked = [];
    let dirty = false;
    const inGame = Boolean(wram && wram[OFF_MAP_ID] <= 0x3a);

    const items = ACHIEVEMENT_DEFS.map((def) => {
      const already = Boolean(this.unlocked[def.id]);
      let done = already;
      let progress = '';

      if (inGame) {
        const res = def.check(wram, flavorStats);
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
    if (inGame && !this.initialized) {
      this.initialized = true;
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
