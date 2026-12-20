// Live WRAM Entity Scanner for Harvest Moon (USA) Map Pins & NPC Hover Tooltips.
// Reads Player ($7E:00D6/$00D8), Event Slots ($7E:B586, 48 x 64B), Game Objects
// ($7E:019C, 40 x 36B), Dog ($7F:1F2C/$1F30), and Wife marriage flags ($7F:1F66).

const EVENT_SLOTS_BASE = 0x00b586; // $7E:B586
const EVENT_SLOT_SIZE = 0x40;
const EVENT_SLOT_COUNT = 48;

const GOBJ_BASE = 0x00019c;        // $7E:019C
const GOBJ_SIZE = 0x24;
const GOBJ_COUNT = 40;
const GOBJ_IN_USE = 0x7777;

const COW_ARRAY_BASE = 0x00c1c6;   // $7E:C1C6 (12 x 16B)
const CHICK_ARRAY_BASE = 0x00c286; // $7E:C286 (12 x 8B)

const WIFE_NAMES = ['Maria', 'Ann', 'Nina', 'Ellen', 'Eve'];

function u16(wram, off) {
  return wram[off] | (wram[off + 1] << 8);
}

function getWifeName(wram) {
  const flags = u16(wram, 0x011f66); // $7F:1F66 bits 0..4
  for (let i = 0; i < 5; i++) {
    if (flags & (1 << i)) return `${WIFE_NAMES[i]} (Wife)`;
  }
  return 'Wife';
}

/**
 * Resolves a Harvest Moon SNES sprite ID + context to an NPC/animal name and pin category.
 * Returns null for non-character visual effects/props.
 */
function classifySprite(sprite, slotIndex, mapId, wram) {
  // Dedicated livestock slots (src/animals.c: COW_SLOT0 = 0x18, CHICKEN_SLOT0 = 0x24)
  if (slotIndex >= 0x18 && slotIndex <= 0x23) {
    const cowIdx = slotIndex - 0x18;
    const st = wram[COW_ARRAY_BASE + cowIdx * 16];
    const isAdult = (st & 0x08) !== 0;
    return { name: isAdult ? `Cow #${cowIdx + 1}` : `Calf #${cowIdx + 1}`, kind: 'animal' };
  }
  if (slotIndex >= 0x24 && slotIndex <= 0x2f) {
    const chIdx = slotIndex - 0x24;
    const st = wram[CHICK_ARRAY_BASE + chIdx * 8];
    const isAdult = (st & 0x08) !== 0;
    return { name: isAdult ? `Chicken #${chIdx + 1}` : `Chick #${chIdx + 1}`, kind: 'animal' };
  }

  // Bachelorettes (verified in native/wife.c)
  if (sprite >= 0x21e && sprite <= 0x225) return { name: 'Maria', kind: 'girl' };
  if (sprite >= 0x226 && sprite <= 0x22f) return { name: 'Ann', kind: 'girl' };
  if (sprite >= 0x23c && sprite <= 0x243) return { name: 'Ellen', kind: 'girl' };
  if (sprite >= 0x244 && sprite <= 0x24a) return { name: 'Eve', kind: 'girl' };
  if (sprite >= 0x24b && sprite <= 0x254) return { name: 'Nina', kind: 'girl' };
  if (sprite >= 0x2e2 && sprite <= 0x2e7) return { name: getWifeName(wram), kind: 'girl' };

  // Named Townsfolk (verified in docs/suitors/PLAN.md & native/suitors.c)
  if (sprite >= 0x25a && sprite <= 0x264) return { name: 'Carpenter', kind: 'npc' };
  if (sprite >= 0x265 && sprite <= 0x268) return { name: 'Fisherman', kind: 'npc' };
  if (sprite >= 0x269 && sprite <= 0x26f) return { name: 'Visitor', kind: 'npc' };
  if (sprite >= 0x270 && sprite <= 0x275) return { name: 'Shipper', kind: 'npc' };
  if (sprite >= 0x276 && sprite <= 0x27b) return { name: 'Shipper Trainee', kind: 'npc' };
  if (sprite >= 0x27c && sprite <= 0x284) return { name: 'Hunter', kind: 'npc' };
  if (sprite >= 0x285 && sprite <= 0x288) return { name: 'Bartender', kind: 'npc' };
  if (sprite >= 0x28f && sprite <= 0x295) return { name: 'Mayor', kind: 'npc' };
  if (sprite >= 0x296 && sprite <= 0x29c) return { name: "Ann's Dad", kind: 'npc' };
  if (sprite === 0x2a4) return { name: "Ellen's Dad", kind: 'npc' };
  if (sprite >= 0x2a5 && sprite <= 0x2a8) return { name: 'Priest', kind: 'npc' };
  if (sprite >= 0x2d9 && sprite <= 0x2e1) return { name: 'Parents', kind: 'npc' };

  // Animals (dog, horse, cows, chickens if spawned outside standard livestock slots)
  if (sprite >= 0x1b0 && sprite <= 0x1e5) return { name: 'Cow', kind: 'animal' };
  if (sprite >= 0x1e6 && sprite <= 0x1ff) return { name: 'Horse', kind: 'animal' };
  if (sprite >= 0x200 && sprite <= 0x21d) return { name: 'Chicken', kind: 'animal' };
  if (sprite >= 0x190 && sprite <= 0x1af) return { name: 'Dog', kind: 'animal' };

  // Context-aware indoor shopkeepers & townsfolk for remaining human sprite IDs ($255-$2D8)
  if (sprite >= 0x255 && sprite <= 0x2eb) {
    if (mapId === 0x1c || mapId === 0x1d) return { name: 'Florist', kind: 'npc' };
    if (mapId === 0x24) return { name: 'Livestock Dealer', kind: 'npc' };
    if (mapId === 0x25) return { name: 'Fortune Teller', kind: 'npc' };
    if (mapId === 0x20 || mapId === 0x21) return { name: "Ellen's Mom", kind: 'npc' };
    if (mapId === 0x18 || mapId === 0x19 || mapId === 0x1a) return { name: "Mayor's Wife", kind: 'npc' };
    if (mapId === 0x2a) return { name: 'Harvest Sprite', kind: 'npc' };
    return { name: 'Villager', kind: 'npc' };
  }

  return null;
}

function isNearExisting(pins, x, y, radius = 22) {
  const r2 = radius * radius;
  return pins.some((p) => {
    const dx = p.x - x;
    const dy = p.y - y;
    return dx * dx + dy * dy <= r2;
  });
}

/**
 * Scans live WRAM and returns all pins for the current map:
 *   { id, name, kind: 'player'|'girl'|'npc'|'animal', x, y, dir? }
 */
export function readMapPins(wram, mapW, mapH) {
  if (!wram) return [];
  const mapId = wram[0x0022];
  const pins = [];

  // 1. Player pin ($7E:00D6, $7E:00D8, $7E:00DA)
  const px = u16(wram, 0x00d6);
  const py = u16(wram, 0x00d8);
  const pdir = u16(wram, 0x00da);
  if (px <= mapW + 32 && py <= mapH + 32) {
    pins.push({
      id: 'player',
      name: 'You',
      kind: 'player',
      x: Math.min(Math.max(px, 8), mapW - 8),
      y: Math.min(Math.max(py, 8), mapH - 8),
      dir: pdir & 3,
    });
  }

  // 2. Active Event Slots ($7E:B586 + 0x40 * n)
  for (let n = 0; n < EVENT_SLOT_COUNT; n++) {
    const off = EVENT_SLOTS_BASE + n * EVENT_SLOT_SIZE;
    const inUse = wram[off];
    const flags = wram[off + 1];
    if ((inUse & 1) === 0 || (flags & 1) === 0) continue;

    const x = u16(wram, off + 0x1a);
    const y = u16(wram, off + 0x1c);
    if ((x === 0 && y === 0) || x > mapW + 24 || y > mapH + 24) continue;

    const sprite = u16(wram, off + 0x16);
    if (sprite === 0) continue;

    const info = classifySprite(sprite, n, mapId, wram);
    if (!info) continue;

    pins.push({
      id: `slot_${n}`,
      name: info.name,
      kind: info.kind,
      sprite,
      x: Math.min(Math.max(x, 8), mapW - 8),
      y: Math.min(Math.max(y, 8), mapH - 8),
    });
  }

  // 3. Dog fallback from persistent farm data ($7F:1F2C-$7F:1F30)
  const dogMap = wram[0x011f30];
  if (dogMap === mapId) {
    const dx = u16(wram, 0x011f2c);
    const dy = u16(wram, 0x011f2e);
    if (!(dx === 0 && dy === 0) && dx <= mapW + 24 && dy <= mapH + 24 && !isNearExisting(pins, dx, dy, 24)) {
      pins.push({
        id: 'dog',
        name: 'Dog',
        kind: 'animal',
        x: Math.min(Math.max(dx, 8), mapW - 8),
        y: Math.min(Math.max(dy, 8), mapH - 8),
      });
    }
  }

  // 4. Cross-check active Game Objects ($7E:019C) for any NPCs not bound to an event slot
  const playerGobjIdx = u16(wram, 0x0905);
  for (let i = 0; i < GOBJ_COUNT; i++) {
    if (i === playerGobjIdx) continue;
    const off = GOBJ_BASE + i * GOBJ_SIZE;
    if (u16(wram, off) !== GOBJ_IN_USE) continue;

    const sprite = u16(wram, off + 0x02);
    const x = u16(wram, off + 0x08);
    const y = u16(wram, off + 0x0a);
    if ((x === 0 && y === 0) || x > mapW + 24 || y > mapH + 24) continue;
    if (isNearExisting(pins, x, y, 22)) continue;

    const info = classifySprite(sprite, -1, mapId, wram);
    if (!info) continue;

    pins.push({
      id: `gobj_${i}`,
      name: info.name,
      kind: info.kind,
      sprite,
      x: Math.min(Math.max(x, 8), mapW - 8),
      y: Math.min(Math.max(y, 8), mapH - 8),
    });
  }

  return pins;
}
