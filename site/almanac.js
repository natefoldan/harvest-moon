// Live WRAM-backed Collection Almanac & Discovery Tracker for Harvest Moon (USA).
// Tracks first-time item discovery persistently in localStorage.
// NOTE: Intentionally omits "how/where obtained" spoilers.

const STORAGE_KEY = 'hm_snes_almanac_v1';

// WRAM offsets (0-based into 128 KB WRAM buffer)
const OFF_MAP_ID        = 0x000022; // $7E:0022
const OFF_ITEM_ON_HAND  = 0x00091d; // $7E:091D (u8)
const OFF_TOOL_SELECTED = 0x000921; // $7E:0921 (u8)
const OFF_TOOL_BACKPACK = 0x000923; // $7E:0923 (u8)
const OFF_SEEDS_GRASS   = 0x000927; // $7E:0927
const OFF_SEEDS_CORN    = 0x000928; // $7E:0928
const OFF_SEEDS_TOMATO  = 0x000929; // $7E:0929
const OFF_SEEDS_POTATO  = 0x00092a; // $7E:092A
const OFF_SEEDS_TURNIP  = 0x00092b; // $7E:092B
const OFF_FEED_COW      = 0x00092c; // $7E:092C
const OFF_FEED_CHICK    = 0x00092d; // $7E:092D
const OFF_SHED_BASE     = 0x011f00; // $7F:1F00..$7F:1F03 (SHED_ITEM_TABLE bitmasks)
const OFF_COW_N         = 0x011f0a; // $7F:1F0A
const OFF_CHICKEN_N     = 0x011f0b; // $7F:1F0B
const OFF_STORED_GRASS  = 0x011f10; // $7F:1F10 (u16)
const OFF_PLANTED_GRASS = 0x011f29; // $7F:1F29 (u16)
const OFF_POWER_BERRIES = 0x011f36; // $7F:1F36
const OFF_SHIP_CORN     = 0x011f4a; // $7F:1F4A (u16)
const OFF_SHIP_TOMATO   = 0x011f4c; // $7F:1F4C (u16)
const OFF_SHIP_TURNIP   = 0x011f4e; // $7F:1F4E (u16)
const OFF_SHIP_POTATO   = 0x011f50; // $7F:1F50 (u16)
const OFF_FLAGS_64      = 0x011f64; // $7F:1F64
const OFF_FLAGS_66      = 0x011f66; // $7F:1F66
const OFF_FLAGS_68      = 0x011f68; // $7F:1F68
const OFF_FLAGS_6A      = 0x011f6a; // $7F:1F6A
const OFF_FLAGS_6E      = 0x011f6e; // $7F:1F6E

function u16(wram, off) {
  return wram[off] | (wram[off + 1] << 8);
}

function hasTool(wram, toolId) {
  if (!toolId || toolId > 0x1a) return false;
  if (wram[OFF_TOOL_SELECTED] === toolId || wram[OFF_TOOL_BACKPACK] === toolId) return true;
  const row = Math.floor((toolId - 1) / 8);
  const mask = 1 << ((toolId - 1) % 8);
  return (wram[OFF_SHED_BASE + row] & mask) !== 0;
}

function isHolding(wram, itemId) {
  return wram[OFF_ITEM_ON_HAND] === itemId;
}

export const ALMANAC_CATEGORIES = [
  { id: 'crops',    label: 'Crops & Pasture' },
  { id: 'seeds',    label: 'Seeds' },
  { id: 'tools',    label: 'Tools & Upgrades' },
  { id: 'animals',  label: 'Livestock & Care' },
  { id: 'forage',   label: 'Forageables & Fish' },
  { id: 'special',  label: 'Special & Festival' },
];

// Each entry specifies:
//   id, category, name, sprite: { type: 'item'|'tool'|'sprite', id, kase? }
//   stats: array of { label, value } (NO "how obtained"!)
//   seasons?: ['Spring', ...]
//   shippedOffset?: WRAM u16 offset for live shipped total
//   note?: short functional effect note (NO source/location!)
//   isOwned(wram): live WRAM check for discovery
export const ALMANAC_ITEMS = [
  // ── Crops & Pasture ────────────────────────────────────────────────────
  {
    id: 'crop_turnip',
    category: 'crops',
    name: 'Turnip',
    sprite: { type: 'item', id: 0x13, kase: 1 },
    seasons: ['Spring'],
    shippedOffset: OFF_SHIP_TURNIP,
    stats: [
      { label: 'Sell', value: '60G' },
      { label: 'Profit/Bag', value: '+340G' },
      { label: 'Profit/Day', value: '85.0G' },
      { label: 'Grow', value: '4d' },
    ],
    note: 'Single harvest crop.',
    isOwned: (w) => isHolding(w, 0x13) || u16(w, OFF_SHIP_TURNIP) > 0,
  },
  {
    id: 'crop_potato',
    category: 'crops',
    name: 'Potato',
    sprite: { type: 'item', id: 0x12, kase: 1 },
    seasons: ['Spring'],
    shippedOffset: OFF_SHIP_POTATO,
    stats: [
      { label: 'Sell', value: '80G' },
      { label: 'Profit/Bag', value: '+520G' },
      { label: 'Profit/Day', value: '86.7G' },
      { label: 'Grow', value: '6d' },
    ],
    note: 'Single harvest crop.',
    isOwned: (w) => isHolding(w, 0x12) || u16(w, OFF_SHIP_POTATO) > 0,
  },
  {
    id: 'crop_tomato',
    category: 'crops',
    name: 'Tomato',
    sprite: { type: 'item', id: 0x11, kase: 1 },
    seasons: ['Summer'],
    shippedOffset: OFF_SHIP_TOMATO,
    stats: [
      { label: 'Sell', value: '100G' },
      { label: '1st Bag', value: '+600G' },
      { label: 'Profit/Day', value: '85.7G / 300G' },
      { label: 'Grow', value: '7d / 3d' },
    ],
    note: 'Regrows every 3 days (1st / regrow).',
    isOwned: (w) => isHolding(w, 0x11) || u16(w, OFF_SHIP_TOMATO) > 0,
  },
  {
    id: 'crop_corn',
    category: 'crops',
    name: 'Corn',
    sprite: { type: 'item', id: 0x10, kase: 1 },
    seasons: ['Summer'],
    shippedOffset: OFF_SHIP_CORN,
    stats: [
      { label: 'Sell', value: '120G' },
      { label: '1st Bag', value: '+780G' },
      { label: 'Profit/Day', value: '70.9G / 360G' },
      { label: 'Grow', value: '11d / 3d' },
    ],
    note: 'Regrows every 3 days (1st / regrow).',
    isOwned: (w) => isHolding(w, 0x10) || u16(w, OFF_SHIP_CORN) > 0,
  },
  {
    id: 'crop_grass',
    category: 'crops',
    name: 'Pasture Grass',
    sprite: { type: 'tool', id: 0x1a },
    seasons: ['Spring', 'Summer', 'Autumn'],
    stats: [
      { label: 'Sell', value: '—' },
      { label: 'Grow', value: '9d' },
      { label: 'Regrow', value: '7d' },
      { label: 'Water', value: 'None' },
    ],
    note: 'Cut into livestock fodder.',
    isOwned: (w) => u16(w, OFF_PLANTED_GRASS) > 0 || u16(w, OFF_STORED_GRASS) > 0,
  },

  // ── Seeds ──────────────────────────────────────────────────────────────
  {
    id: 'seed_turnip',
    category: 'seeds',
    name: 'Turnip Seeds',
    sprite: { type: 'tool', id: 0x08 },
    seasons: ['Spring'],
    stats: [
      { label: 'Buy', value: '200G' },
      { label: 'Yield', value: '3×3 (9)' },
      { label: 'Grow', value: '4d' },
    ],
    note: 'Single harvest.',
    isOwned: (w) => hasTool(w, 0x08) || w[OFF_SEEDS_TURNIP] > 0 || u16(w, OFF_SHIP_TURNIP) > 0,
  },
  {
    id: 'seed_potato',
    category: 'seeds',
    name: 'Potato Seeds',
    sprite: { type: 'tool', id: 0x07 },
    seasons: ['Spring'],
    stats: [
      { label: 'Buy', value: '200G' },
      { label: 'Yield', value: '3×3 (9)' },
      { label: 'Grow', value: '6d' },
    ],
    note: 'Single harvest.',
    isOwned: (w) => hasTool(w, 0x07) || w[OFF_SEEDS_POTATO] > 0 || u16(w, OFF_SHIP_POTATO) > 0,
  },
  {
    id: 'seed_tomato',
    category: 'seeds',
    name: 'Tomato Seeds',
    sprite: { type: 'tool', id: 0x06 },
    seasons: ['Summer'],
    stats: [
      { label: 'Buy', value: '300G' },
      { label: 'Yield', value: '3×3 (9)' },
      { label: 'Grow', value: '7d / 3d' },
    ],
    note: 'Regrows every 3 days.',
    isOwned: (w) => hasTool(w, 0x06) || w[OFF_SEEDS_TOMATO] > 0 || u16(w, OFF_SHIP_TOMATO) > 0,
  },
  {
    id: 'seed_corn',
    category: 'seeds',
    name: 'Corn Seeds',
    sprite: { type: 'tool', id: 0x05 },
    seasons: ['Summer'],
    stats: [
      { label: 'Buy', value: '300G' },
      { label: 'Yield', value: '3×3 (9)' },
      { label: 'Grow', value: '11d / 3d' },
    ],
    note: 'Regrows every 3 days.',
    isOwned: (w) => hasTool(w, 0x05) || w[OFF_SEEDS_CORN] > 0 || u16(w, OFF_SHIP_CORN) > 0,
  },
  {
    id: 'seed_grass',
    category: 'seeds',
    name: 'Grass Seeds',
    sprite: { type: 'tool', id: 0x0c },
    seasons: ['Spring', 'Summer', 'Autumn'],
    stats: [
      { label: 'Buy', value: '500G' },
      { label: 'Yield', value: '3×3 (9)' },
      { label: 'Grow', value: '9d / 7d' },
    ],
    note: 'Needs no watering.',
    isOwned: (w) => hasTool(w, 0x0c) || w[OFF_SEEDS_GRASS] > 0 || u16(w, OFF_PLANTED_GRASS) > 0,
  },

  // ── Tools & Upgrades ───────────────────────────────────────────────────
  {
    id: 'tool_hoe',
    category: 'tools',
    name: 'Hoe',
    sprite: { type: 'tool', id: 0x02 },
    stats: [{ label: 'Stam', value: '-2' }, { label: 'Area', value: '1 tile' }],
    note: 'Tills soil for planting.',
    isOwned: (w) => hasTool(w, 0x02),
  },
  {
    id: 'tool_ghoe',
    category: 'tools',
    name: 'Golden Hoe',
    sprite: { type: 'tool', id: 0x12 },
    stats: [{ label: 'Buy', value: '2,000G' }, { label: 'Stam', value: '-8' }, { label: 'Area', value: '6 line' }],
    note: 'Tills 6 tiles in a row.',
    isOwned: (w) => hasTool(w, 0x12) || (u16(w, OFF_FLAGS_6A) & 0x0080) !== 0,
  },
  {
    id: 'tool_can',
    category: 'tools',
    name: 'Watering Can',
    sprite: { type: 'tool', id: 0x10 },
    stats: [{ label: 'Stam', value: '-2' }, { label: 'Cap', value: '20 uses' }],
    note: 'Waters 1 tile at a time.',
    isOwned: (w) => hasTool(w, 0x10),
  },
  {
    id: 'tool_sprinkler',
    category: 'tools',
    name: 'Sprinkler',
    sprite: { type: 'tool', id: 0x15 },
    stats: [{ label: 'Buy', value: '2,000G' }, { label: 'Stam', value: '-8' }, { label: 'Area', value: '3×3' }],
    note: 'Infinite water supply.',
    isOwned: (w) => hasTool(w, 0x15),
  },
  {
    id: 'tool_sickle',
    category: 'tools',
    name: 'Sickle',
    sprite: { type: 'tool', id: 0x01 },
    stats: [{ label: 'Stam', value: '-2' }, { label: 'Area', value: '1 tile' }],
    note: 'Cuts weeds & grass.',
    isOwned: (w) => hasTool(w, 0x01),
  },
  {
    id: 'tool_gsickle',
    category: 'tools',
    name: 'Golden Sickle',
    sprite: { type: 'tool', id: 0x11 },
    stats: [{ label: 'Stam', value: '-8' }, { label: 'Area', value: '3×3' }],
    note: 'Cuts a 3×3 grass patch.',
    isOwned: (w) => hasTool(w, 0x11),
  },
  {
    id: 'tool_axe',
    category: 'tools',
    name: 'Axe',
    sprite: { type: 'tool', id: 0x04 },
    stats: [{ label: 'Stam', value: '-2' }, { label: 'Stump', value: '6 hits' }],
    note: 'Chops wood into lumber.',
    isOwned: (w) => hasTool(w, 0x04),
  },
  {
    id: 'tool_gaxe',
    category: 'tools',
    name: 'Golden Axe',
    sprite: { type: 'tool', id: 0x14 },
    stats: [{ label: 'Stam', value: '-8' }, { label: 'Stump', value: '1 hit' }],
    note: 'Clears stumps in one swing.',
    isOwned: (w) => hasTool(w, 0x14),
  },
  {
    id: 'tool_hammer',
    category: 'tools',
    name: 'Hammer',
    sprite: { type: 'tool', id: 0x03 },
    stats: [{ label: 'Stam', value: '-2' }, { label: 'Rock', value: '6 hits' }],
    note: 'Smashes rocks & fixes fences.',
    isOwned: (w) => hasTool(w, 0x03),
  },
  {
    id: 'tool_ghammer',
    category: 'tools',
    name: 'Golden Hammer',
    sprite: { type: 'tool', id: 0x13 },
    stats: [{ label: 'Stam', value: '-4' }, { label: 'Rock', value: '1 hit' }],
    note: 'Smashes boulders in one hit.',
    isOwned: (w) => hasTool(w, 0x13) || (u16(w, OFF_FLAGS_68) & 0x8000) !== 0,
  },
  {
    id: 'tool_brush',
    category: 'tools',
    name: 'Brush',
    sprite: { type: 'tool', id: 0x0f },
    stats: [{ label: 'Buy', value: '800G' }, { label: 'Stam', value: '-1' }],
    note: 'Raises cow happiness.',
    isOwned: (w) => hasTool(w, 0x0f),
  },
  {
    id: 'tool_milker',
    category: 'tools',
    name: 'Milker',
    sprite: { type: 'tool', id: 0x0e },
    stats: [{ label: 'Buy', value: '1,800G' }, { label: 'Stam', value: '0' }],
    note: 'Milks adult cows daily.',
    isOwned: (w) => hasTool(w, 0x0e),
  },
  {
    id: 'tool_bell',
    category: 'tools',
    name: 'Cow Bell',
    sprite: { type: 'tool', id: 0x0b },
    stats: [{ label: 'Stam', value: '-1' }],
    note: 'Calls nearby cows over.',
    isOwned: (w) => hasTool(w, 0x0b) || w[OFF_COW_N] > 0,
  },
  {
    id: 'tool_paint',
    category: 'tools',
    name: 'Paint',
    sprite: { type: 'tool', id: 0x0d },
    stats: [{ label: 'Buy', value: '1,500G' }, { label: 'Stam', value: '-2' }],
    note: 'Repaints your farmhouse.',
    isOwned: (w) => hasTool(w, 0x0d) || (u16(w, OFF_FLAGS_66) & 0x1e00) !== 0,
  },

  // ── Livestock & Care ───────────────────────────────────────────────────
  {
    id: 'an_chicken',
    category: 'animals',
    name: 'Chicken',
    sprite: { type: 'sprite', id: 0x212 },
    stats: [{ label: 'Buy', value: '1,000G' }, { label: 'Sell', value: '500G' }, { label: 'Score', value: '+3 pts' }],
    note: 'Lays 1 Egg daily when fed.',
    isOwned: (w) => w[OFF_CHICKEN_N] > 0,
  },
  {
    id: 'an_cow',
    category: 'animals',
    name: 'Cow',
    sprite: { type: 'sprite', id: 0x1c7 },
    stats: [{ label: 'Buy', value: '5,000G' }, { label: 'Sell', value: '5k-10kG' }, { label: 'Score', value: '+3 pts' }],
    note: 'Produces Milk as an adult.',
    isOwned: (w) => w[OFF_COW_N] > 0,
  },
  {
    id: 'care_cfeed',
    category: 'animals',
    name: 'Chicken Feed',
    sprite: { type: 'tool', id: 0x19 },
    stats: [{ label: 'Buy', value: '300G' }, { label: 'Qty', value: '10 bags' }],
    note: 'Feeds 1 chicken per bag.',
    isOwned: (w) => hasTool(w, 0x19) || w[OFF_FEED_CHICK] > 0,
  },
  {
    id: 'care_fodder',
    category: 'animals',
    name: 'Cow Fodder',
    sprite: { type: 'tool', id: 0x1a },
    stats: [{ label: 'Buy', value: '600G' }, { label: 'Qty', value: '10 bags' }],
    note: 'Feeds 1 cow per unit.',
    isOwned: (w) => hasTool(w, 0x1a) || w[OFF_FEED_COW] > 0 || u16(w, OFF_STORED_GRASS) > 0,
  },
  {
    id: 'care_med',
    category: 'animals',
    name: 'Cow Medicine',
    sprite: { type: 'tool', id: 0x09 },
    stats: [{ label: 'Buy', value: '1,000G' }, { label: 'Stam', value: '-1' }],
    note: 'Cures a sick cow.',
    isOwned: (w) => hasTool(w, 0x09),
  },
  {
    id: 'care_potion',
    category: 'animals',
    name: 'Miracle Potion',
    sprite: { type: 'tool', id: 0x0a },
    stats: [{ label: 'Buy', value: '4,000G' }, { label: 'Stam', value: '-1' }],
    note: 'Impregnates an adult cow.',
    isOwned: (w) => hasTool(w, 0x0a) || (u16(w, OFF_FLAGS_64) & 0x0004) !== 0,
  },
  {
    id: 'prod_egg',
    category: 'animals',
    name: 'Egg',
    sprite: { type: 'item', id: 0x14, kase: 1 },
    stats: [{ label: 'Ship', value: '50G' }, { label: 'Peddler', value: '100G' }],
    note: 'Ship or incubate for 3 days.',
    isOwned: (w) => isHolding(w, 0x14),
  },
  {
    id: 'prod_milk_s',
    category: 'animals',
    name: 'Small Milk',
    sprite: { type: 'item', id: 0x15, kase: 1 },
    stats: [{ label: 'Ship', value: '150G' }, { label: 'Peddler', value: '200G' }],
    note: 'Low-affection cow milk.',
    isOwned: (w) => isHolding(w, 0x15),
  },
  {
    id: 'prod_milk_m',
    category: 'animals',
    name: 'Medium Milk',
    sprite: { type: 'item', id: 0x16, kase: 1 },
    stats: [{ label: 'Ship', value: '250G' }, { label: 'Peddler', value: '300G' }],
    note: 'Mid-affection cow milk.',
    isOwned: (w) => isHolding(w, 0x16),
  },
  {
    id: 'prod_milk_l',
    category: 'animals',
    name: 'Large Milk',
    sprite: { type: 'item', id: 0x17, kase: 1 },
    stats: [{ label: 'Ship', value: '350G' }, { label: 'Peddler', value: '400G' }],
    note: 'High-affection cow milk.',
    isOwned: (w) => isHolding(w, 0x17),
  },

  // ── Forageables & Fish ─────────────────────────────────────────────────
  {
    id: 'for_grapes',
    category: 'forage',
    name: 'Wild Grapes',
    sprite: { type: 'item', id: 0x03, kase: 1 },
    seasons: ['Spring', 'Summer'],
    stats: [{ label: 'Ship', value: '150G' }, { label: 'Peddler', value: '200G' }, { label: 'Stam', value: '+10' }],
    note: 'Edible wild fruit.',
    isOwned: (w) => isHolding(w, 0x03),
  },
  {
    id: 'for_herb',
    category: 'forage',
    name: 'Medicinal Herb',
    sprite: { type: 'item', id: 0x18, kase: 1 },
    seasons: ['Spring', 'Summer', 'Autumn'],
    stats: [{ label: 'Ship', value: '200G' }, { label: 'Peddler', value: '200G' }],
    note: 'Valuable wild herb.',
    isOwned: (w) => isHolding(w, 0x18),
  },
  {
    id: 'for_fruit',
    category: 'forage',
    name: 'Tropical Fruit',
    sprite: { type: 'item', id: 0x04, kase: 1 },
    seasons: ['Summer'],
    stats: [{ label: 'Ship', value: '200G' }, { label: 'Peddler', value: '300G' }, { label: 'Stam', value: '+10' }],
    note: 'Sweet seasonal fruit.',
    isOwned: (w) => isHolding(w, 0x04),
  },
  {
    id: 'for_shroom',
    category: 'forage',
    name: 'Mushroom',
    sprite: { type: 'item', id: 0x01, kase: 1 },
    seasons: ['Autumn'],
    stats: [{ label: 'Ship', value: '150G' }, { label: 'Peddler', value: '200G' }, { label: 'Stam', value: '+10' }],
    note: 'Edible autumn fungus.',
    isOwned: (w) => isHolding(w, 0x01),
  },
  {
    id: 'for_poison',
    category: 'forage',
    name: 'Poison Mushroom',
    sprite: { type: 'item', id: 0x02, kase: 1 },
    seasons: ['Autumn'],
    stats: [{ label: 'Ship', value: '200G' }, { label: 'Peddler', value: '300G' }, { label: 'Stam', value: '-10' }],
    note: 'Do not eat — sell instead.',
    isOwned: (w) => isHolding(w, 0x02),
  },
  {
    id: 'for_fullmoon',
    category: 'forage',
    name: 'Full Moon Berry',
    sprite: { type: 'item', id: 0x05, kase: 1 },
    seasons: ['Autumn'],
    stats: [{ label: 'Ship', value: '600G' }, { label: 'Peddler', value: '600G' }, { label: 'Stam', value: '+50' }],
    note: 'Rare restorative berry.',
    isOwned: (w) => isHolding(w, 0x05),
  },
  {
    id: 'for_fish',
    category: 'forage',
    name: 'Fish',
    sprite: { type: 'item', id: 0x07, kase: 1 },
    seasons: ['Spring', 'Summer', 'Autumn'],
    stats: [{ label: 'Ship', value: '300G' }, { label: 'Peddler', value: '300G' }, { label: 'Stam', value: '+10' }],
    note: 'High-value catch.',
    isOwned: (w) => isHolding(w, 0x07),
  },
  {
    id: 'for_flower',
    category: 'forage',
    name: 'Flower',
    sprite: { type: 'item', id: 0x19, kase: 1 },
    seasons: ['Spring', 'Summer', 'Autumn'],
    stats: [{ label: 'Sell', value: '—' }, { label: 'Stam', value: '—' }],
    note: 'Popular gift item.',
    isOwned: (w) => isHolding(w, 0x19),
  },

  // ── Special & Festival ─────────────────────────────────────────────────
  {
    id: 'sp_berry',
    category: 'special',
    name: 'Power Berry',
    sprite: { type: 'item', id: 0x08, kase: 1 },
    stats: [{ label: 'Max Stam', value: '+10' }],
    note: 'Permanently boosts stamina.',
    isOwned: (w) => isHolding(w, 0x08) || w[OFF_POWER_BERRIES] > 0,
  },
  {
    id: 'sp_feather',
    category: 'special',
    name: 'Blue Feather',
    sprite: { type: 'tool', id: 0x18 },
    stats: [{ label: 'Buy', value: '1,000G' }],
    note: 'Used to propose marriage.',
    isOwned: (w) => hasTool(w, 0x18) || (u16(w, OFF_FLAGS_66) & 0x001f) !== 0,
  },
  {
    id: 'sp_snowflower',
    category: 'special',
    name: 'Snow Flower',
    sprite: { type: 'tool', id: 0x17 },
    seasons: ['Winter'],
    stats: [{ label: 'Seed', value: '2,000G' }],
    note: 'Rare winter blossom.',
    isOwned: (w) => hasTool(w, 0x17) || (w[OFF_MAP_ID] === 0x34 && w[OFF_ITEM_ON_HAND] === 0x08),
  },
  {
    id: 'sp_perfume',
    category: 'special',
    name: 'Perfume',
    sprite: { type: 'item', id: 0x58, kase: 1 },
    stats: [{ label: 'Buy', value: '1,000G' }],
    note: 'High-affection gift.',
    isOwned: (w) => isHolding(w, 0x58) || isHolding(w, 0x59) || isHolding(w, 0x5a),
  },
  {
    id: 'sp_cake',
    category: 'special',
    name: 'Cake',
    sprite: { type: 'item', id: 0x06, kase: 1 },
    stats: [{ label: 'Buy', value: '500G' }, { label: 'Stam', value: '+50' }],
    note: 'Sweet treat & loved gift.',
    isOwned: (w) => isHolding(w, 0x06),
  },
  {
    id: 'sp_beans',
    category: 'special',
    name: 'Magic Beans',
    sprite: { type: 'tool', id: 0x16 },
    seasons: ['Spring'],
    stats: [{ label: 'Sell', value: '—' }],
    note: 'Mysterious sprouting seed.',
    isOwned: (w) => hasTool(w, 0x16),
  },
  {
    id: 'sp_diamond',
    category: 'special',
    name: 'Blue Diamond',
    sprite: { type: 'tool', id: 0x17 },
    stats: [{ label: 'Sell', value: '—' }],
    note: 'Rare sparkling gem.',
    isOwned: (w) => hasTool(w, 0x17),
  },
  {
    id: 'sp_goldegg',
    category: 'special',
    name: 'Golden Egg',
    sprite: { type: 'item', id: 0x14, kase: 1 },
    stats: [{ label: 'Peddler', value: '10,000G' }],
    note: 'Legendary golden egg.',
    isOwned: (w) => w[OFF_MAP_ID] === 0x2c && (u16(w, OFF_FLAGS_68) & 0x0200) !== 0,
  },
];

export class AlmanacTracker {
  constructor() {
    this.persisted = this.loadPersisted();
    this.initialized = false;
  }

  loadPersisted() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return { discovered: parsed.discovered || {} };
      }
    } catch {
      // Ignore storage errors
    }
    return { discovered: {} };
  }

  savePersisted() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.persisted));
    } catch {
      // Ignore quota errors
    }
  }

  update(wram) {
    let dirty = false;
    let newlyDiscovered = null;
    const inGameplay = wram && wram[OFF_MAP_ID] <= 0x3a;

    if (inGameplay) {
      for (const item of ALMANAC_ITEMS) {
        if (this.persisted.discovered[item.id]) continue;
        if (item.isOwned(wram)) {
          this.persisted.discovered[item.id] = Date.now();
          dirty = true;
          if (this.initialized) newlyDiscovered = item;
        }
      }
      this.initialized = true;
      if (dirty) this.savePersisted();
    }

    const items = ALMANAC_ITEMS.map((item) => ({
      ...item,
      discovered: Boolean(this.persisted.discovered[item.id]),
      shipped: wram && item.shippedOffset ? u16(wram, item.shippedOffset) : null,
    }));

    const discoveredCount = items.filter((i) => i.discovered).length;
    return {
      total: items.length,
      discoveredCount,
      items,
      newlyDiscovered,
    };
  }
}
