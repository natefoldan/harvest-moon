// Townsfolk & Bachelorette Tracker for Harvest Moon (USA).
// Tracks exact affection (0..999, continuing past 511), daily Spoken & Gifted
// checkmarks (reset every morning at 6:00 AM), roles, schedules, and gift tastes.

const STORAGE_KEY = 'hm_snes_townsfolk_daily_v1';

const OFF_MAP_ID        = 0x000022;
const OFF_ITEM_ON_HAND  = 0x00091d;
const OFF_YEAR          = 0x011f18;
const OFF_SEASON        = 0x011f19;
const OFF_DAY           = 0x011f1b;
const OFF_FLAGS_66      = 0x011f66;
const OFF_SLOTS         = 0x00b586;

const GIRL_DEFS = [
  {
    id: 'maria',
    name: 'Maria',
    heartsOff: 0x011f1f,
    wifeBit: 0x01,
    spriteRange: [0x21e, 0x225],
    role: "Mayor's Daughter",
    location: "Mayor's House / Church",
    schedule: 'Sun–Fri: Church or home · Town Square on festivals',
    loves: 'Flowers, Wild Grapes, Cake, Milk',
  },
  {
    id: 'ann',
    name: 'Ann',
    heartsOff: 0x011f21,
    wifeBit: 0x02,
    spriteRange: [0x226, 0x22f],
    role: 'Tool Shop Daughter & Tinker',
    location: 'Tool Shop / Town',
    schedule: 'Mon–Fri: Tool Shop · Sat–Sun: Outdoors / Home',
    loves: 'Corn, Potato, Flowers, Eggs',
  },
  {
    id: 'nina',
    name: 'Nina',
    heartsOff: 0x011f23,
    wifeBit: 0x04,
    spriteRange: [0x24b, 0x254],
    role: 'Flower Shop Helper',
    location: 'Flower Shop / Town',
    schedule: 'Mon–Fri: Flower Shop · Weekends: Mountain / Home',
    loves: 'Flowers, Cake, Wild Grapes, Herbs',
  },
  {
    id: 'ellen',
    name: 'Ellen',
    heartsOff: 0x011f25,
    wifeBit: 0x08,
    spriteRange: [0x23c, 0x243],
    role: 'Restaurant Helper & Animal Lover',
    location: 'Restaurant / Crossroads',
    schedule: 'Daily: Restaurant & nearby yard · Loves animals',
    loves: 'Eggs, Milk, Herbs, Cake, Flowers',
  },
  {
    id: 'eve',
    name: 'Eve',
    heartsOff: 0x011f27,
    wifeBit: 0x10,
    spriteRange: [0x244, 0x24a],
    role: 'Bar Singer & Waitress',
    location: 'Bar (Evenings) / Town',
    schedule: 'Evenings: Bar · Daytime: Around Town / Mountain',
    loves: 'Wild Grapes, Flowers, Perfume, Juice',
  },
];

export const KEY_TOWNSFOLK = [
  { name: 'Mayor', role: 'Town Mayor (Maria’s Dad)', where: "Mayor's House / Town Square", schedule: 'Leads festivals & town events' },
  { name: "Ann's Dad", role: 'Tool Shop Owner', where: 'Tool Shop (Town)', schedule: 'Mon–Fri, 9:00–17:00' },
  { name: 'Florist', role: 'Seed & Flower Shop Owner', where: 'Flower Shop (Town)', schedule: 'Mon–Fri, 9:00–17:00' },
  { name: 'Livestock Dealer', role: 'Sells Animals & Feed', where: 'Animal Shop (Town)', schedule: 'Mon–Fri, 9:00–17:00' },
  { name: 'Bartender', role: 'Runs the Town Bar', where: 'Bar (Town)', schedule: 'Evenings (17:00+)' },
  { name: "Ellen's Mom", role: 'Restaurant Owner', where: 'Restaurant (Town)', schedule: 'Daily daytime' },
  { name: 'Priest', role: 'Church Minister', where: 'Church (Town)', schedule: 'Daily · Hosts weddings' },
  { name: 'Carpenters', role: 'Build House Extensions', where: 'Mountain / Carpenters’ Hut', schedule: 'Work on Mountain daily' },
  { name: 'Shipper & Trainee', role: 'Collect Shipping Bin', where: 'Farm (17:00) / Bar (Night)', schedule: 'Daily pickup at 17:00' },
  { name: 'Peddler', role: 'Traveling Merchant', where: 'Town Square', schedule: 'Sunny Sundays & Festivals' },
  { name: 'Fortune Teller', role: 'Gives Relationship Hints', where: 'Fortune Tent (Town)', schedule: 'Daytime' },
  { name: 'Fisherman', role: 'Regular at Mountain Pond', where: 'Mountain Pond', schedule: 'Daytime (Spring–Autumn)' },
  { name: 'Hunter', role: 'Mountain Woodsman (Eve’s Grandpa)', where: 'Mountain', schedule: 'Daytime' },
  { name: 'Visitor', role: 'Eve’s Regular Fan', where: 'Bar (Town)', schedule: 'Evenings' },
];

// Exact ROM AffectionToHearts ($81:D1C5) lookup table ($81:D1E8)
const HEART_RANGE_ENDS = [49, 119, 199, 249, 299, 399, 499, 599, 799, 999];

function affectionToHearts(raw) {
  for (let h = 0; h < HEART_RANGE_ENDS.length; h++) {
    if (raw <= HEART_RANGE_ENDS[h]) return h;
  }
  return 10;
}

function u16(wram, off) {
  return wram[off] | (wram[off + 1] << 8);
}

function getDayKey(wram) {
  return `Y${wram[OFF_YEAR]}-S${wram[OFF_SEASON]}-D${wram[OFF_DAY]}`;
}

export class TownsfolkTracker {
  constructor() {
    this.state = this.loadState();
    this.prevHearts = {};
    this.prevDayKey = null;
  }

  loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return { dayKey: '', talked: {}, gifted: {} };
  }

  saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore quota errors
    }
  }

  /**
   * Monitors live WRAM event slots & affection changes to check off
   * Spoken Today and Gifted Today automatically (resetting every morning).
   */
  update(wram) {
    if (!wram || wram[OFF_MAP_ID] > 0x3a) {
      return {
        bachelorettes: GIRL_DEFS.map((g) => ({
          ...g,
          heartsRaw: 0,
          heartsCount: 0,
          married: false,
          spoken: false,
          gifted: false,
          overflows: false,
        })),
        others: KEY_TOWNSFOLK,
      };
    }

    const dayKey = getDayKey(wram);
    let dirty = false;

    if (this.state.dayKey !== dayKey) {
      this.state = { dayKey, talked: {}, gifted: {} };
      this.prevDayKey = dayKey;
      dirty = true;
    }

    // 1. Check event slot presses ($7E:B586 + 0x40 * n, offset +0x0C = SLOT_PRESSED)
    const holdingItem = wram[OFF_ITEM_ON_HAND] !== 0;
    for (let n = 0; n < 48; n++) {
      const off = OFF_SLOTS + n * 0x40;
      if ((wram[off] & 1) === 0) continue;
      if (wram[off + 0x0c] === 0) continue; // not pressed
      const sprite = u16(wram, off + 0x16);
      if (!sprite) continue;
      const girl = GIRL_DEFS.find(
        (g) => sprite >= g.spriteRange[0] && sprite <= g.spriteRange[1],
      );
      if (girl) {
        if (holdingItem) {
          if (!this.state.gifted[girl.id]) {
            this.state.gifted[girl.id] = true;
            dirty = true;
          }
        } else if (!this.state.talked[girl.id]) {
          this.state.talked[girl.id] = true;
          dirty = true;
        }
      }
    }

    // 2. Also detect daily affection gains directly (covers edge cases like dialogue/gifts)
    const f66 = u16(wram, OFF_FLAGS_66);
    const bachelorettes = GIRL_DEFS.map((g) => {
      const raw = u16(wram, g.heartsOff);
      const prev = this.prevHearts[g.id];
      if (this.prevDayKey === dayKey && typeof prev === 'number' && raw > prev) {
        const delta = raw - prev;
        if (delta >= 12) {
          if (!this.state.gifted[g.id]) {
            this.state.gifted[g.id] = true;
            dirty = true;
          }
        } else if (!this.state.talked[g.id]) {
          this.state.talked[g.id] = true;
          dirty = true;
        }
      }
      this.prevHearts[g.id] = raw;

      return {
        ...g,
        heartsRaw: raw,
        heartsCount: affectionToHearts(raw),
        married: (f66 & g.wifeBit) !== 0,
        spoken: Boolean(this.state.talked[g.id]),
        gifted: Boolean(this.state.gifted[g.id]),
        overflows: raw >= 512,
        maxedScore: raw >= 511,
      };
    });

    this.prevDayKey = dayKey;
    if (dirty) this.saveState();

    return {
      bachelorettes,
      others: KEY_TOWNSFOLK,
    };
  }
}
