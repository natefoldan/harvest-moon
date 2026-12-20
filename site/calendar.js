// Full-Month Calendar & Weather View for Harvest Moon (USA).
// Verified WRAM addresses from HarvestMoonSnesDecomp:
//   $7F:1F18 Year (0 = Y1), $7F:1F19 Season (0..3),
//   $7F:1F1A Weekday (0=Sun..6=Sat), $7F:1F1B Day (1..30),
//   $7F:1F1C Hour (0..23), $7F:1F1D Minutes (0..14 -> 60m scale),
//   $7E:0196 Today's weather flags, $7E:098C Tomorrow's weather code.

const OFF_WEATHER_FLAGS = 0x000196; // $7E:0196 (u16)
const OFF_WEATHER_TMR   = 0x00098c; // $7E:098C (u8)
const OFF_YEAR          = 0x011f18; // $7F:1F18 (u8)
const OFF_SEASON        = 0x011f19; // $7F:1F19 (u8)
const OFF_WEEKDAY       = 0x011f1a; // $7F:1F1A (u8, 0=Sun..6=Sat)
const OFF_DAY           = 0x011f1b; // $7F:1F1B (u8, 1..30)
const OFF_HOUR          = 0x011f1c; // $7F:1F1C (u8)
const OFF_MINUTES       = 0x011f1d; // $7F:1F1D (u8, 0..14)
const OFF_FLAGS_6C      = 0x011f6c; // $7F:1F6C (u16, 0x0080 anniv, 0x0100/0x0200 child bdays)

export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const WEEKDAYS_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// Note: Original Harvest Moon (SNES) has NO villager birthdays.
// Family anniversary / children's birthdays only trigger dynamically via $7F:1F6C today flags.
const FESTIVALS = [
  {
    season: 0, day: 1, minYear: 1,
    icon: '🌄', short: 'New Year',
    title: "New Year's Festival",
    kind: 'festival',
    place: 'Mountain Summit',
    detail: 'Starts Year 2+. Gather with the village at sunrise to celebrate the new year.',
  },
  {
    season: 0, day: 23, minYear: 0,
    icon: '🌸', short: 'Flower',
    title: 'Flower Festival',
    kind: 'festival',
    place: 'Town Square',
    detail: 'Dance with a bachelorette and browse the Peddler’s special seasonal stall.',
  },
  {
    season: 1, day: 30, minYear: 2, maxYear: 2,
    icon: '⭐', short: 'Finale',
    title: 'Ranch Evaluation',
    kind: 'milestone',
    place: 'Farm',
    detail: 'Final day of the 2.5-year campaign. Your parents return to review your ranch.',
  },
  {
    season: 2, day: 12, minYear: 0,
    icon: '🍲', short: 'Harvest',
    title: 'Harvest Festival',
    kind: 'festival',
    place: 'Town Square',
    detail: 'Bring something edible to add to the town stew and enjoy music in Town Square.',
  },
  {
    season: 2, day: 20, minYear: 0,
    icon: '🥚', short: 'Egg Fest',
    title: 'Egg Festival',
    kind: 'festival',
    place: 'Town Square',
    detail: 'Join the annual egg hunt competition in Town Square.',
  },
  {
    season: 3, day: 10, minYear: 0,
    icon: '🎂', short: 'Thanks',
    title: 'Thanksgiving',
    kind: 'festival',
    place: 'Town Square / Farm',
    detail: 'A sweet winter holiday — friends who think fondly of you may bring cake.',
  },
  {
    season: 3, day: 24, minYear: 0,
    icon: '✨', short: 'Starry',
    title: 'Starry Night',
    kind: 'festival',
    place: 'Town / Mountain / Church',
    detail: 'A romantic evening under the winter sky. Pick a spot to meet someone special.',
  },
];

const TOMORROW_WEATHER_INFO = {
  0: { label: 'Sunny', icon: '☀️' },
  1: { label: 'Rain', icon: '🌧️' },
  2: { label: 'Snow', icon: '❄️' },
  3: { label: 'Hurricane', icon: '🌀' },
  4: { label: 'Heavy Storm', icon: '⛈️' },
  5: { label: 'Thunderstorm', icon: '⛈️' },
  6: { label: 'Flower Fest', icon: '🌸' },
  7: { label: 'Harvest Fest', icon: '🍲' },
  8: { label: 'Thanksgiving', icon: '🎂' },
  9: { label: 'Starry Night', icon: '✨' },
  10: { label: "New Year's", icon: '🌄' },
  11: { label: 'Egg Festival', icon: '🥚' },
};

function u16(wram, off) {
  return wram[off] | (wram[off + 1] << 8);
}

export function formatGameClock(hour, rawMinutes) {
  const scaledMin = Math.floor((Math.max(0, Math.min(14, rawMinutes)) / 15) * 60);
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  const ampm = hour < 12 ? 'AM' : 'PM';
  return `${h12}:${String(scaledMin).padStart(2, '0')} ${ampm}`;
}

export function getTodayWeather(wram) {
  const flags = u16(wram, OFF_WEATHER_FLAGS);
  const season = wram[OFF_SEASON];
  const day = wram[OFF_DAY];
  const year = wram[OFF_YEAR];

  const todayFest = FESTIVALS.find(
    (f) => f.season === season && f.day === day && year >= f.minYear && (f.maxYear === undefined || year <= f.maxYear),
  );
  if (todayFest && todayFest.kind === 'festival') {
    return { label: `${todayFest.short} (Clear)`, icon: todayFest.icon };
  }
  if (flags & 0x0010) return { label: 'Hurricane', icon: '🌀' };
  if (flags & 0x0300) return { label: 'Stormy', icon: '⛈️' };
  if (flags & 0x0008) return { label: 'Snow', icon: '❄️' };
  if (flags & 0x0002) return { label: 'Rain', icon: '🌧️' };
  if (flags & 0x0004) return { label: 'Hot & Sunny', icon: '☀️' };
  return { label: season === 3 ? 'Clear & Cold' : 'Sunny', icon: season === 3 ? '🌤️' : '☀️' };
}

export function getTomorrowWeather(wram) {
  const code = wram[OFF_WEATHER_TMR];
  return TOMORROW_WEATHER_INFO[code] ?? { label: 'Sunny', icon: '☀️' };
}

function getAbsDay(year, season, day) {
  return year * 120 + season * 30 + (day - 1);
}

export function computeCalendarMonth(wram, viewYear, viewSeason) {
  if (!wram) return null;

  const curYear = wram[OFF_YEAR];
  const curSeason = wram[OFF_SEASON];
  const curDay = Math.max(1, Math.min(30, wram[OFF_DAY] || 1));
  const curWeekday = wram[OFF_WEEKDAY] % 7;
  const hour = wram[OFF_HOUR];
  const rawMin = wram[OFF_MINUTES];
  const f6c = u16(wram, OFF_FLAGS_6C);

  const targetYear = viewYear ?? curYear;
  const targetSeason = viewSeason ?? curSeason;

  const todayAbs = getAbsDay(curYear, curSeason, curDay);
  const firstDayAbs = getAbsDay(targetYear, targetSeason, 1);
  const firstWeekday = (((curWeekday + (firstDayAbs - todayAbs)) % 7) + 7) % 7;

  const todayWeather = getTodayWeather(wram);
  const tomorrowWeather = getTomorrowWeather(wram);

  const days = [];
  for (let d = 1; d <= 30; d++) {
    const abs = getAbsDay(targetYear, targetSeason, d);
    const weekday = (firstWeekday + (d - 1)) % 7;
    const isToday = abs === todayAbs;
    const isTomorrow = abs === todayAbs + 1;
    const isPast = abs < todayAbs;

    const events = [];
    for (const f of FESTIVALS) {
      if (f.season === targetSeason && f.day === d && targetYear >= f.minYear && (f.maxYear === undefined || targetYear <= f.maxYear)) {
        events.push({
          icon: f.icon,
          short: f.short,
          title: f.title,
          kind: f.kind,
          place: f.place,
          detail: f.detail,
        });
      }
    }

    // Dynamic family day markers on Today
    if (isToday && (f6c & 0x0080)) {
      events.push({
        icon: '💍', short: 'Anniv.',
        title: 'Wedding Anniversary',
        kind: 'family',
        place: 'Farmhouse',
        detail: 'A special anniversary day to celebrate with your spouse!',
      });
    }
    if (isToday && (f6c & 0x0300)) {
      events.push({
        icon: '🎉', short: 'B-Day',
        title: "Child's Birthday",
        kind: 'family',
        place: 'Farmhouse',
        detail: 'Celebrate your little one’s birthday at home today!',
      });
    }

    // Sunday Peddler
    if (weekday === 0) {
      events.push({
        icon: '🧳', short: 'Peddler',
        title: 'Sunday Peddler',
        kind: 'peddler',
        place: 'Town Square',
        detail: 'Visits Town Square on sunny Sundays and buys goods at higher prices.',
      });
    }

    const shopsClosed = weekday === 0 || weekday === 6;

    days.push({
      day: d,
      year: targetYear,
      season: targetSeason,
      seasonName: SEASONS[targetSeason] ?? 'Spring',
      weekday,
      weekdayName: WEEKDAYS_FULL[weekday],
      isToday,
      isTomorrow,
      isPast,
      shopsClosed,
      events,
      weather: isToday ? todayWeather : isTomorrow ? tomorrowWeather : null,
    });
  }

  return {
    current: {
      year: curYear,
      season: curSeason,
      seasonName: SEASONS[curSeason] ?? 'Spring',
      day: curDay,
      weekdayName: WEEKDAYS_FULL[curWeekday],
      clock: formatGameClock(hour, rawMin),
      todayWeather,
      tomorrowWeather,
    },
    view: {
      year: targetYear,
      yearDisplay: targetYear + 1,
      season: targetSeason,
      seasonName: SEASONS[targetSeason] ?? 'Spring',
      firstWeekday,
    },
    days,
  };
}
