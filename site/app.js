import { Nostalgist } from './vendor/nostalgist.js';
import { CANONICAL_US_MD5, normalizeAndVerifyRom } from './md5.js';
import {
  getCachedRom,
  saveCachedRom,
  clearCachedRom,
  saveQuickState,
  loadQuickState,
  deleteQuickState,
  listQuickStates,
  clearAllQuickStates,
  wipeAllStorage,
} from './storage.js?v=20261220n';
import { WramBridge } from './memory-map.js?v=20261220l';
import { RomUiKit } from './rom-ui.js?v=20261220l';
import { SnesMapRenderer } from './map-renderer.js?v=20261220l';
import { readMapPins } from './map-entities.js?v=20261220l';
import { JOURNAL_BUCKETS, TaskTracker } from './tasks.js?v=20261221a';
import { PowerBerryTracker } from './power-berries.js?v=20261220z';
import { FlavorStatsTracker, computePlayerSnapshot, swapEquippedTools } from './player-stats.js?v=20261221a';
import { ALMANAC_CATEGORIES, AlmanacTracker } from './almanac.js?v=20261221a';
import { computeFarmOverview } from './farm-overview.js?v=20261220l';
import { TownsfolkTracker } from './townsfolk.js?v=20261221a';
import { WEEKDAYS_SHORT, computeCalendarMonth } from './calendar.js?v=20261220l';
import { AchievementTracker } from './achievements.js?v=20261221a';
import {
  DaySummaryTracker,
  loadAutoSummaryPref,
  saveAutoSummaryPref,
} from './day-summary.js?v=20261221a';
import {
  devAddMoney,
  devAddWood,
  devAddFodder,
  devAddCow,
  devAddChicken,
  devUnlockAllTools,
  devRefillSeedsAndFeed,
  devRestoreStamina,
  devMaxStamina,
  devBoostHearts,
  devSetMorning,
  devNextDay,
  devSetWeather,
} from './dev-tools.js?v=20261220l';
import {
  SNES_ACTIONS,
  loadBindings,
  saveBindings,
  getDefaultBindings,
  buildRetroArchInputConfig,
  applyBindingsLive,
  eventCodeToRetroArchKey,
  formatRetroArchKey,
  formatGamepadBtn,
} from './keybinds.js?v=20261220x';
import {
  DEFAULT_GRAPHICS_PREFS,
  GRAPHICS_CYCLE_OPTIONS,
  GRAPHICS_LABELS,
  loadGraphicsPrefs,
  saveGraphicsPrefs,
  GraphicsEngine,
} from './graphics.js?v=20261221c';

const els = {
  appShell: document.getElementById('app-shell'),
  toolbar: document.getElementById('toolbar'),
  btnJournal: document.getElementById('btn-journal'),
  journalAlertDot: document.getElementById('journal-alert-dot'),
  btnMap: document.getElementById('btn-map'),
  btnOptions: document.getElementById('btn-options'),
  btnPause: document.getElementById('btn-pause'),
  btnQuickSave: document.getElementById('btn-quicksave'),
  btnMute: document.getElementById('btn-mute'),
  btnFullscreen: document.getElementById('btn-fullscreen'),

  loaderCard: document.getElementById('loader-card'),
  romPickerView: document.getElementById('rom-picker-view'),
  cachedRomView: document.getElementById('cached-rom-view'),
  cachedRomInfo: document.getElementById('cached-rom-info'),
  cachedRomWarn: document.getElementById('cached-rom-warn'),
  romMismatchView: document.getElementById('rom-mismatch-view'),
  romMismatchInfo: document.getElementById('rom-mismatch-info'),
  btnMismatchCancel: document.getElementById('btn-mismatch-cancel'),
  btnMismatchLaunch: document.getElementById('btn-mismatch-launch'),
  btnContinueSave: document.getElementById('btn-continue-save'),
  btnLaunchCached: document.getElementById('btn-launch-cached'),
  btnClearRom: document.getElementById('btn-clear-rom'),
  loaderStatus: document.getElementById('loader-status'),
  dropzone: document.getElementById('dropzone'),
  romInput: document.getElementById('rom-input'),

  viewport: document.getElementById('viewport'),
  canvas: document.getElementById('game-canvas'),
  shaderCanvas: document.getElementById('hm-shader-canvas'),
  atmoCanvas: document.getElementById('hm-atmo-canvas'),
  crtOverlay: document.getElementById('hm-crt-overlay'),
  toast: document.getElementById('hm-toast'),
  tileTargetLayer: document.getElementById('hm-tile-target-layer'),
  tileTargetBox: document.getElementById('hm-tile-target-box'),
  startHints: document.getElementById('hm-start-hints'),
  hintStart: document.getElementById('hm-hint-start'),
  hintConfirm: document.getElementById('hm-hint-confirm'),
  hintDelete: document.getElementById('hm-hint-delete'),
  padBadge: document.getElementById('pad-badge'),

  // Authentic SNES Modals (Options, Keybinds, Area Map)
  modalBackdrop: document.getElementById('hm-modal-backdrop'),
  btnHmKeybinds: document.getElementById('hm-btn-keybinds'),
  btnHmSummaryToggle: document.getElementById('hm-btn-summary-toggle'),
  btnHmSprintToggle: document.getElementById('hm-btn-sprint-toggle'),
  btnHmTargetToggle: document.getElementById('hm-btn-target-toggle'),
  volMaster: document.getElementById('hm-vol-master'),
  volMasterVal: document.getElementById('hm-vol-master-val'),
  btnMusicMute: document.getElementById('hm-btn-music-mute'),
  qsaveGrid: document.getElementById('hm-qsave-grid'),
  qsaveImportInput: document.getElementById('hm-qsave-import-input'),
  btnResetProgress: document.getElementById('hm-btn-reset-progress'),
  btnWipeAll: document.getElementById('hm-btn-wipe-all'),

  summaryMenu: document.getElementById('hm-summary-menu'),
  summaryTitle: document.getElementById('hm-summary-title'),
  summaryDates: document.getElementById('hm-summary-dates'),
  summaryBody: document.getElementById('hm-summary-body'),
  btnSummaryOk: document.getElementById('hm-btn-summary-ok'),

  keybindsMenu: document.getElementById('hm-keybinds-menu'),
  keybindsTitle: document.getElementById('hm-keybinds-title'),
  keybindsSub: document.getElementById('hm-keybinds-sub'),
  colAction: document.getElementById('hm-col-action'),
  colKey: document.getElementById('hm-col-key'),
  colPad: document.getElementById('hm-col-pad'),
  kbRows: document.getElementById('hm-kb-rows'),
  btnKbReset: document.getElementById('hm-btn-kb-reset'),
  btnKbBack: document.getElementById('hm-btn-kb-back'),

  mapMenu: document.getElementById('hm-map-menu'),
  mapTitle: document.getElementById('hm-map-title'),
  legYou: document.getElementById('hm-leg-you'),
  legGirl: document.getElementById('hm-leg-girl'),
  legNpc: document.getElementById('hm-leg-npc'),
  legAnimal: document.getElementById('hm-leg-animal'),
  btnMapClose: document.getElementById('hm-btn-map-close'),
  mapBody: document.getElementById('hm-map-body'),
  mapMessage: document.getElementById('hm-map-message'),
  mapFrame: document.getElementById('hm-map-frame'),
  mapCanvas: document.getElementById('hm-map-canvas'),
  pinsLayer: document.getElementById('hm-pins-layer'),
  mapTooltip: document.getElementById('hm-map-tooltip'),

  // Tabbed Game Menu & Task Tracker (TAB)
  journalMenu: document.getElementById('hm-journal-menu'),
  tabBtns: Array.from(document.querySelectorAll('.hm-tab-btn')),
  tabTasks: document.getElementById('hm-tab-tasks'),
  tabCalendar: document.getElementById('hm-tab-calendar'),
  tabBerries: document.getElementById('hm-tab-berries'),
  tabFarm: document.getElementById('hm-tab-farm'),
  tabTownsfolk: document.getElementById('hm-tab-townsfolk'),
  tabPlayer: document.getElementById('hm-tab-player'),
  tabAlmanac: document.getElementById('hm-tab-almanac'),
  tabAchievements: document.getElementById('hm-tab-achievements'),
  tabSettings: document.getElementById('hm-tab-settings'),
  tabGraphics: document.getElementById('hm-tab-graphics'),
  tabDev: document.getElementById('hm-tab-dev'),
  btnJournalClose: document.getElementById('hm-btn-journal-close'),
  panelTasks: document.getElementById('hm-panel-tasks'),
  panelCalendar: document.getElementById('hm-panel-calendar'),
  panelBerries: document.getElementById('hm-panel-berries'),
  panelFarm: document.getElementById('hm-panel-farm'),
  panelTownsfolk: document.getElementById('hm-panel-townsfolk'),
  panelPlayer: document.getElementById('hm-panel-player'),
  panelAlmanac: document.getElementById('hm-panel-almanac'),
  panelAchievements: document.getElementById('hm-panel-achievements'),
  panelSettings: document.getElementById('hm-panel-settings'),
  panelGraphics: document.getElementById('hm-panel-graphics'),
  panelDev: document.getElementById('hm-panel-dev'),
  settingsTitle: document.getElementById('hm-settings-title'),
  graphicsTitle: document.getElementById('hm-graphics-title'),
  btnGfxReset: document.getElementById('hm-btn-gfx-reset'),
  gfxShaderNote: document.getElementById('hm-gfx-shader-note'),
  gfxAtmoStatus: document.getElementById('hm-gfx-atmo-status'),
  jsubActive: document.getElementById('hm-jsub-active'),
  jsubPast: document.getElementById('hm-jsub-past'),
  berriesTitle: document.getElementById('hm-berries-title'),
  berriesCount: document.getElementById('hm-berries-count'),
  berriesGrid: document.getElementById('hm-berries-grid'),
  berryHintTitle: document.getElementById('hm-berry-hint-title'),
  berryHintStatus: document.getElementById('hm-berry-hint-status'),
  berryHintText: document.getElementById('hm-berry-hint-text'),
  taskList: document.getElementById('hm-task-list'),
  taskEmpty: document.getElementById('hm-task-empty'),
  taskCard: document.getElementById('hm-task-card'),
  taskTitle: document.getElementById('hm-task-title'),
  journalLoc: document.getElementById('hm-journal-loc'),
  taskStatus: document.getElementById('hm-task-status'),
  taskDesc: document.getElementById('hm-task-desc'),
  turnInBanner: document.getElementById('hm-turnin-banner'),
  turnInTag: document.getElementById('hm-turnin-tag'),
  turnInText: document.getElementById('hm-turnin-text'),
  hintWrap: document.getElementById('hm-hint-wrap'),
  btnToggleHint: document.getElementById('hm-btn-toggle-hint'),
  hintText: document.getElementById('hm-hint-text'),
  stepsLabel: document.getElementById('hm-steps-label'),
  stepList: document.getElementById('hm-step-list'),
  calToday: document.getElementById('hm-cal-today'),
  calClock: document.getElementById('hm-cal-clock'),
  calWeather: document.getElementById('hm-cal-weather'),
  calForecast: document.getElementById('hm-cal-forecast'),
  calPrev: document.getElementById('hm-cal-prev'),
  calNext: document.getElementById('hm-cal-next'),
  calGoToday: document.getElementById('hm-cal-go-today'),
  calMonthTitle: document.getElementById('hm-cal-month-title'),
  calWeekdays: document.getElementById('hm-cal-weekdays'),
  calGrid: document.getElementById('hm-cal-grid'),
  calDetailDate: document.getElementById('hm-cal-detail-date'),
  calDetailBadge: document.getElementById('hm-cal-detail-badge'),
  calDetailSub: document.getElementById('hm-cal-detail-sub'),
  calDetailWeather: document.getElementById('hm-cal-detail-weather'),
  calEventsList: document.getElementById('hm-cal-events-list'),
  calShopNote: document.getElementById('hm-cal-shop-note'),
  farmTitle: document.getElementById('hm-farm-title'),
  farmScroll: document.getElementById('hm-farm-scroll'),
  townsfolkTitle: document.getElementById('hm-townsfolk-title'),
  townsfolkScroll: document.getElementById('hm-townsfolk-scroll'),

  // Almanac Tab
  almanacTitle: document.getElementById('hm-almanac-title'),
  almanacCount: document.getElementById('hm-almanac-count'),
  almanacScroll: document.getElementById('hm-almanac-scroll'),
  almanacFilterBtns: Array.from(document.querySelectorAll('.hm-alm-filter')),

  // Achievements Tab
  achTitle: document.getElementById('hm-ach-title'),
  achCount: document.getElementById('hm-ach-count'),
  achGrid: document.getElementById('hm-ach-grid'),
  achDetailTitle: document.getElementById('hm-ach-detail-title'),
  achDetailStatus: document.getElementById('hm-ach-detail-status'),
  achDetailDesc: document.getElementById('hm-ach-detail-desc'),

  // Dev Tab
  devTitle: document.getElementById('hm-dev-title'),
  devScroll: document.getElementById('hm-dev-scroll'),

  // Player Tab
  scoreLabel: document.getElementById('hm-score-label'),
  scoreOverflow: document.getElementById('hm-score-overflow'),
  scoreValue: document.getElementById('hm-score-value'),
  statsScroll: document.getElementById('hm-stats-scroll'),
  heroName: document.getElementById('hm-hero-name'),
  heroDate: document.getElementById('hm-hero-date'),
  heroSprite: document.getElementById('hm-hero-sprite'),
  stamNums: document.getElementById('hm-stam-nums'),
  stamFill: document.getElementById('hm-stam-fill'),
  exhaustLine: document.getElementById('hm-exhaust-line'),
  slotEquipped: document.getElementById('hm-slot-equipped'),
  slotEquippedArt: document.getElementById('hm-slot-equipped-art'),
  slotEquippedName: document.getElementById('hm-slot-equipped-name'),
  slotEquippedDetail: document.getElementById('hm-slot-equipped-detail'),
  btnSwapTools: document.getElementById('hm-btn-swap-tools'),
  slotBackpack: document.getElementById('hm-slot-backpack'),
  slotBackpackArt: document.getElementById('hm-slot-backpack-art'),
  slotBackpackName: document.getElementById('hm-slot-backpack-name'),
  slotBackpackDetail: document.getElementById('hm-slot-backpack-detail'),
  slotHeldArt: document.getElementById('hm-slot-held-art'),
  slotHeldName: document.getElementById('hm-slot-held-name'),
};

const romUi = new RomUiKit();
const mapRenderer = new SnesMapRenderer();
const taskTracker = new TaskTracker();
const powerBerryTracker = new PowerBerryTracker();
const almanacTracker = new AlmanacTracker();
const townsfolkTracker = new TownsfolkTracker();
const flavorStatsTracker = new FlavorStatsTracker();
const achievementTracker = new AchievementTracker();
const daySummaryTracker = new DaySummaryTracker();
const graphicsEngine = new GraphicsEngine({
  shaderCanvas: els.shaderCanvas,
  atmoCanvas: els.atmoCanvas,
  crtOverlay: els.crtOverlay,
  viewport: els.viewport,
});
let graphicsPrefs = loadGraphicsPrefs();

let emulator = null;
let wramBridge = null;
let pollTimer = null;
let taskTimer = null;
let resizeObserver = null;
let isPaused = false;
let pausedBeforeMenu = false;
let isMuted = false;
let activeRomRecord = null;
let pendingMismatchRecord = null;
let bindings = loadBindings();

// Overlay state: 'closed' | 'options' | 'keybinds' | 'map' | 'journal'
let menuState = 'closed';
let activeJournalTab = 'tasks';
let journalSubTab = 'active'; // 'active' | 'past'
let selectedTaskId = null;
let latestTasks = [];
let latestBerryState = powerBerryTracker.update(null);
let latestAlmanacState = almanacTracker.update(null);
let latestTownsfolkState = townsfolkTracker.update(null);
let latestFlavorStats = flavorStatsTracker.load();
let latestAchState = achievementTracker.update(null, latestFlavorStats, {
  berryState: latestBerryState,
  almanacState: latestAlmanacState,
});
let focusedAchIdx = 0;
const SPRINT_MODE_STORAGE_KEY = 'hm_snes_sprint_mode_v1';
const TILE_TARGET_STORAGE_KEY = 'hm_snes_tile_target_v1';
const MUSIC_MUTE_STORAGE_KEY = 'hm_snes_music_muted_v1';

function loadTileTargetPref() {
  try {
    return localStorage.getItem(TILE_TARGET_STORAGE_KEY) !== '0';
  } catch {
    return true;
  }
}
function saveTileTargetPref(enabled) {
  try {
    localStorage.setItem(TILE_TARGET_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore quota errors
  }
}
const VOLUME_STORAGE_KEY = 'hm_snes_volume_v1';
const QSLOT_STORAGE_KEY = 'hm_snes_active_qslot_v1';
const QUICK_SLOTS = ['slot_1', 'slot_2', 'slot_3'];

function loadMusicMutePref() {
  try {
    return localStorage.getItem(MUSIC_MUTE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}
function saveMusicMutePref(muted) {
  try {
    localStorage.setItem(MUSIC_MUTE_STORAGE_KEY, muted ? '1' : '0');
  } catch {
    // Ignore quota errors
  }
}

function loadSprintModePref() {
  try {
    return localStorage.getItem(SPRINT_MODE_STORAGE_KEY) === 'toggle' ? 'toggle' : 'hold';
  } catch {
    return 'hold';
  }
}
function saveSprintModePref(mode) {
  try {
    localStorage.setItem(SPRINT_MODE_STORAGE_KEY, mode === 'toggle' ? 'toggle' : 'hold');
  } catch {
    // Ignore quota errors
  }
}
function loadMasterVolumePref() {
  try {
    const raw = localStorage.getItem(VOLUME_STORAGE_KEY);
    if (raw !== null) {
      const n = Number(raw);
      if (Number.isFinite(n)) return Math.max(0, Math.min(100, Math.round(n)));
    }
  } catch {
    // Ignore storage errors
  }
  return 100;
}
function saveMasterVolumePref(pct) {
  try {
    localStorage.setItem(VOLUME_STORAGE_KEY, String(pct));
  } catch {
    // Ignore quota errors
  }
}
function loadActiveQuickSlot() {
  try {
    const raw = localStorage.getItem(QSLOT_STORAGE_KEY);
    if (raw && QUICK_SLOTS.includes(raw)) return raw;
  } catch {
    // Ignore storage errors
  }
  return 'slot_1';
}
function saveActiveQuickSlot(slotKey) {
  try {
    localStorage.setItem(QSLOT_STORAGE_KEY, slotKey);
  } catch {
    // Ignore quota errors
  }
}

function slotDisplayName(slotKey) {
  const idx = QUICK_SLOTS.indexOf(slotKey);
  return idx >= 0 ? `Slot ${idx + 1}` : 'Slot 1';
}

function volumePctToDb(pct) {
  if (pct <= 0) return -80.0;
  // Smooth perceptual curve: 100% -> 0dB, 50% -> -12dB, 10% -> -40dB
  return Math.max(-80.0, 20 * Math.log10(pct / 100) * 1.4);
}

function applyAudioVolume() {
  if (!emulator) return;
  const mod = emulator.getEmscriptenModule();
  const db = isMuted || masterVolumePct <= 0 ? -80.0 : volumePctToDb(masterVolumePct);
  if (typeof mod?._cmd_set_volume === 'function') {
    mod._cmd_set_volume(db);
  }
}

const DEV_MODE_ENABLED = new URLSearchParams(window.location.search).get('dev') === '1';
if (DEV_MODE_ENABLED && els.tabDev) {
  els.tabDev.hidden = false;
}

let autoDaySummaryEnabled = loadAutoSummaryPref();
let sprintMode = loadSprintModePref(); // 'hold' | 'toggle'
let tileTargetEnabled = loadTileTargetPref();
let lastTileTargetSig = '';
let sprintLatched = false;
let musicMuted = loadMusicMutePref();
let uiPadPrevSprintToggle = false;
let masterVolumePct = loadMasterVolumePref();
let activeQuickSlot = loadActiveQuickSlot();
let quickSlotStates = { slot_1: null, slot_2: null, slot_3: null };
let pendingLoadConfirmSlot = null;
let pendingLoadConfirmTimer = null;
let pendingImportSlot = null;
let hasSelectedTabInSession = false;
let lastChosenTab = 'tasks';
let summaryPadPrevClose = false;
let devRendered = false;
const heldMoveKeys = new Set();
let syntheticRunDown = false;

function isFreeWalkState() {
  if (!emulator || isPaused || menuState !== 'closed' || !wramBridge?.isLocked()) return false;
  const wram = wramBridge.getWramView();
  if (!wram || wram[0x000022] > 0x3a) return false;
  const inputState = wram[0x00019a];
  const gameState = wram[0x0000d2] | (wram[0x0000d3] << 8);
  return inputState === 1 && (gameState & 0x4000) !== 0;
}

function setSyntheticRunHeld(wantDown) {
  if (!emulator) {
    syntheticRunDown = false;
    return;
  }
  if (wantDown && syntheticRunDown) return;
  if (!wantDown && !syntheticRunDown) return;
  try {
    if (wantDown) {
      emulator.pressDown('b');
      syntheticRunDown = true;
    } else {
      emulator.pressUp('b');
      syntheticRunDown = false;
    }
  } catch {
    syntheticRunDown = false;
  }
}

window.addEventListener('blur', () => {
  heldMoveKeys.clear();
  setSyntheticRunHeld(false);
});
let almanacFilter = 'all';
let focusedBerryIdx = 0;
let calViewYear = null;
let calViewSeason = null;
let selectedCalDay = 1;
let latestCalendarData = null;
let listeningTarget = null;
let padListenRaf = null;
let padBaseline = new Set();
let uiPadPrevMap = false;
let uiPadPrevJournal = false;
let uiPadPrevOpenJournal = false;
let uiPadPrevOpenPlayer = false;
let uiPadPrevToggleTarget = false;
let uiPadNavPrev = { left: false, right: false, up: false, down: false, lb: false, rb: false, back: false };
let lastRenderedMapMeta = null;
let toastTimer = null;
const toastQueue = [];
let toastActive = false;

function pumpToastQueue() {
  if (!els.toast || toastActive || toastQueue.length === 0) return;
  toastActive = true;
  const { msg, variant } = toastQueue.shift();
  els.toast.textContent = msg;
  els.toast.classList.toggle('error', variant === true || variant === 'error');
  els.toast.classList.toggle('quest', variant === 'quest');
  els.toast.hidden = false;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.hidden = true;
    toastActive = false;
    pumpToastQueue();
  }, variant === 'quest' ? 3200 : 2200);
}

function showToast(msg, variant = 'ok') {
  if (!els.toast) return;
  if (variant === 'quest') {
    toastQueue.push({ msg, variant });
    pumpToastQueue();
    return;
  }
  // Immediate override for direct user actions (Save/Load/Swap/Errors)
  toastQueue.length = 0;
  toastActive = false;
  toastQueue.push({ msg, variant });
  pumpToastQueue();
}

function getActivePadIndex() {
  const pad = Array.from(navigator.getGamepads?.() ?? []).find(Boolean);
  return pad ? pad.index : 0;
}

function setLoaderStatus(msg, isError = false) {
  if (!msg) {
    els.loaderStatus.hidden = true;
    els.loaderStatus.textContent = '';
    return;
  }
  els.loaderStatus.hidden = false;
  els.loaderStatus.style.color = isError ? 'var(--danger)' : 'var(--warn)';
  els.loaderStatus.textContent = msg;
}

function computeCanvasSize() {
  const rect = els.viewport.getBoundingClientRect();
  const availW = Math.max(256, Math.floor(rect.width));
  const availH = Math.max(224, Math.floor(rect.height));

  if (graphicsPrefs.integerScale) {
    const scale = Math.max(1, Math.floor(Math.min(availW / 256, availH / 224)));
    return { width: 256 * scale, height: 224 * scale };
  }

  let width = Math.floor(availH * (4 / 3));
  let height = availH;
  if (width > availW) {
    width = availW;
    height = Math.floor(availW * (3 / 4));
  }
  return { width, height };
}

function applyCanvasSize() {
  if (els.viewport.hidden) return;
  const size = computeCanvasSize();
  els.canvas.style.width = `${size.width}px`;
  els.canvas.style.height = `${size.height}px`;
  if (emulator) {
    try {
      emulator.resize(size);
    } catch {
      // Ignore transient resize errors
    }
  }
  if (menuState === 'map' && lastRenderedMapMeta) {
    fitMapFrame(lastRenderedMapMeta.pixelW, lastRenderedMapMeta.pixelH);
  }
  return size;
}

function fitMapFrame(pixelW, pixelH) {
  const rect = els.mapBody.getBoundingClientRect();
  const availW = Math.max(128, Math.floor(rect.width - 16));
  const availH = Math.max(128, Math.floor(rect.height - 16));
  const ratio = Math.min(availW / pixelW, availH / pixelH);
  const drawW = Math.max(128, Math.floor(pixelW * ratio));
  const drawH = Math.max(128, Math.floor(pixelH * ratio));
  els.mapFrame.style.width = `${drawW}px`;
  els.mapFrame.style.height = `${drawH}px`;
}

function ensureCanvasPreserveDrawingBuffer(canvas) {
  if (!canvas || canvas.__hmPreservePatched) return;
  const origGetContext = canvas.getContext.bind(canvas);
  canvas.getContext = function patchedGetContext(type, attrs) {
    if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') {
      return origGetContext(type, { ...(attrs || {}), preserveDrawingBuffer: true });
    }
    return origGetContext(type, attrs);
  };
  canvas.__hmPreservePatched = true;
}

function attachResizeHandling() {
  if (resizeObserver) resizeObserver.disconnect();
  resizeObserver = new ResizeObserver(() => {
    requestAnimationFrame(() => applyCanvasSize());
  });
  resizeObserver.observe(els.viewport);
  window.addEventListener('resize', () => requestAnimationFrame(() => applyCanvasSize()));
  document.addEventListener('fullscreenchange', () => {
    const isFs = Boolean(document.fullscreenElement);
    els.btnFullscreen.textContent = isFs ? 'Exit Fullscreen' : 'Fullscreen';
    if (isFs) {
      // Chromium Keyboard Lock: lets a single Escape press open/close Settings
      // instead of exiting fullscreen (holding Escape still exits fullscreen).
      navigator.keyboard?.lock?.(['Escape']).catch(() => {});
    } else {
      navigator.keyboard?.unlock?.();
    }
    if (menuState === 'closed' && els.canvas && !els.viewport.hidden) {
      els.canvas.focus({ preventScroll: true });
    }
    requestAnimationFrame(() => applyCanvasSize());
    setTimeout(() => applyCanvasSize(), 120);
  });
}

// ============================================================================
// Authentic SNES Options Menu, Keybind Remapper & Full-Screen Area Map
// ============================================================================
let hasEnteredGameplay = false;

function updateStartHintsOverlay() {
  if (!els.startHints) return;
  const pads = Array.from(navigator.getGamepads?.() ?? []).filter(Boolean);
  const usePad = pads.length > 0;
  if (usePad) {
    if (els.hintStart) els.hintStart.textContent = formatGamepadBtn(bindings.btns.start || '9');
    if (els.hintConfirm) els.hintConfirm.textContent = formatGamepadBtn(bindings.btns.a || '1');
    if (els.hintDelete) els.hintDelete.textContent = formatGamepadBtn(bindings.btns.b || '0');
  } else {
    if (els.hintStart) els.hintStart.textContent = formatRetroArchKey(bindings.keys.start || 'enter');
    if (els.hintConfirm) els.hintConfirm.textContent = formatRetroArchKey(bindings.keys.a || 'e');
    if (els.hintDelete) els.hintDelete.textContent = formatRetroArchKey(bindings.keys.b || 'shift');
  }
  const shouldShow = Boolean(emulator) && !hasEnteredGameplay && menuState === 'closed';
  els.startHints.hidden = !shouldShow;
}

function renderStaticSnesMenuLabels() {
  romUi.setText(els.summaryTitle, 'Day Complete', { color: '#FFE66D', scale: 2 });
  romUi.setText(els.btnSummaryOk, 'Start Day', { color: '#C5E89B', scale: 2 });
  romUi.setText(els.settingsTitle, 'Settings', { color: '#FFE66D', scale: 2 });

  romUi.setText(els.keybindsTitle, 'Keybinds', { color: '#FFE66D', scale: 2 });
  romUi.setText(els.keybindsSub, 'Click a slot, then press a key', { color: '#C8C8E8', scale: 2 });
  romUi.setText(els.colAction, 'Action', { color: '#FFE66D', scale: 2 });
  romUi.setText(els.colKey, 'Keyboard', { color: '#FFE66D', scale: 2 });
  romUi.setText(els.colPad, 'Controller', { color: '#FFE66D', scale: 2 });

  romUi.setText(els.btnKbReset, 'Reset Defaults', { color: '#FFB8A8', scale: 2 });
  romUi.setText(els.btnKbBack, 'Back', { color: '#FFFFFF', scale: 2 });

  romUi.setText(els.legYou, 'You', { color: '#FFE033', scale: 1 });
  romUi.setText(els.legGirl, 'Girl', { color: '#FF8FC0', scale: 1 });
  romUi.setText(els.legNpc, 'NPC', { color: '#8AD8FF', scale: 1 });
  romUi.setText(els.legAnimal, 'Animal', { color: '#C5E89B', scale: 1 });
  romUi.setText(els.btnMapClose, 'Close', { color: '#FFFFFF', scale: 2 });

  const mapKeyLabel = formatRetroArchKey(bindings.keys.map || 'm');
  els.btnMap.textContent = `Map (${mapKeyLabel})`;
  const journalKeyLabel = formatRetroArchKey(bindings.keys.journal || 'tab');
  els.btnJournal.childNodes[0].textContent = `Menu (${journalKeyLabel})`;

  // Journal Menu Tab labels (SNES ROM font)
  romUi.setText(els.tabTasks, 'Journal', { color: activeJournalTab === 'tasks' ? '#FFE66D' : '#FFFFFF', scale: 2 });
  romUi.setText(els.tabCalendar, 'Calendar', { color: activeJournalTab === 'calendar' ? '#FFE66D' : '#C8C8E8', scale: 2 });
  romUi.setText(els.tabBerries, 'Power Berries', { color: activeJournalTab === 'berries' ? '#FFE66D' : '#C8C8E8', scale: 2 });
  romUi.setText(els.tabFarm, 'Overview', { color: activeJournalTab === 'farm' ? '#FFE66D' : '#C8C8E8', scale: 2 });
  romUi.setText(els.tabTownsfolk, 'Townsfolk', { color: activeJournalTab === 'townsfolk' ? '#FFE66D' : '#C8C8E8', scale: 2 });
  romUi.setText(els.tabPlayer, 'Player', { color: activeJournalTab === 'player' ? '#FFE66D' : '#C8C8E8', scale: 2 });
  romUi.setText(els.tabAlmanac, 'Almanac', { color: activeJournalTab === 'almanac' ? '#FFE66D' : '#C8C8E8', scale: 2 });
  romUi.setText(els.tabAchievements, 'Milestones', { color: activeJournalTab === 'achievements' ? '#FFE66D' : '#C8C8E8', scale: 2 });
  romUi.setText(els.tabSettings, 'Settings', { color: activeJournalTab === 'settings' ? '#FFE66D' : '#C8C8E8', scale: 2 });
  romUi.setText(els.tabGraphics, 'Graphics', { color: activeJournalTab === 'graphics' ? '#FFE66D' : '#C8C8E8', scale: 2 });
  romUi.setText(els.tabDev, 'Dev', { color: activeJournalTab === 'dev' ? '#FFE66D' : '#FFB74D', scale: 2 });
  romUi.setText(els.btnJournalClose, 'Close', { color: '#FFFFFF', scale: 2 });
  romUi.setText(els.berriesTitle, 'Power Berries', { color: '#FFE66D', scale: 2 });
  romUi.setText(els.farmTitle, 'Farm Overview', { color: '#FFE66D', scale: 2 });
  romUi.setText(els.townsfolkTitle, 'Townsfolk', { color: '#FFE66D', scale: 2 });
  romUi.setText(els.achTitle, 'Milestones', { color: '#FFE66D', scale: 2 });
  romUi.setText(els.graphicsTitle, 'Graphics (Temp)', { color: '#FFE66D', scale: 2 });
  romUi.setText(els.devTitle, 'Dev Tools', { color: '#FFB74D', scale: 2 });

  romUi.setText(els.stepsLabel, 'Checklist', { color: '#FFE66D', scale: 1 });

  romUi.setText(els.scoreLabel, 'Ranch Score', { color: '#FFE66D', scale: 2 });
  romUi.setText(els.almanacTitle, 'Almanac', { color: '#FFE66D', scale: 2 });
}

function renderKeybindRows() {
  els.kbRows.innerHTML = '';

  for (const act of SNES_ACTIONS) {
    const row = document.createElement('div');
    row.className = 'hm-kb-row';

    const labelEl = document.createElement('div');
    labelEl.className = 'hm-kb-action';
    romUi.setText(labelEl, act.label, { color: act.isUiAction ? '#C5E89B' : '#FFFFFF', scale: 2 });

    const keyBtn = document.createElement('button');
    keyBtn.type = 'button';
    keyBtn.className = 'hm-bind-btn';
    const isListeningKey = listeningTarget?.actionId === act.id && listeningTarget?.mode === 'key';
    if (isListeningKey) {
      keyBtn.classList.add('listening');
      romUi.setText(keyBtn, 'Press key...', { color: '#FFE66D', scale: 2 });
    } else {
      romUi.setText(keyBtn, formatRetroArchKey(bindings.keys[act.id]), { color: '#FFFFFF', scale: 2 });
    }
    keyBtn.addEventListener('click', () => startListening(act.id, 'key'));

    const padBtn = document.createElement('button');
    padBtn.type = 'button';
    padBtn.className = 'hm-bind-btn';
    const isListeningPad = listeningTarget?.actionId === act.id && listeningTarget?.mode === 'btn';
    if (isListeningPad) {
      padBtn.classList.add('listening');
      romUi.setText(padBtn, 'Press btn...', { color: '#FFE66D', scale: 2 });
    } else {
      romUi.setText(padBtn, formatGamepadBtn(bindings.btns[act.id]), { color: '#D6F5D6', scale: 2 });
    }
    padBtn.addEventListener('click', () => startListening(act.id, 'btn'));

    row.append(labelEl, keyBtn, padBtn);
    els.kbRows.appendChild(row);
  }
}

function stopListening() {
  listeningTarget = null;
  if (padListenRaf) {
    cancelAnimationFrame(padListenRaf);
    padListenRaf = null;
  }
  padBaseline.clear();
}

function startListening(actionId, mode) {
  stopListening();
  listeningTarget = { actionId, mode };
  renderKeybindRows();

  if (mode === 'btn') {
    padBaseline.clear();
    const pads = Array.from(navigator.getGamepads?.() ?? []).filter(Boolean);
    for (const p of pads) {
      p.buttons.forEach((b, idx) => {
        if (b.pressed) padBaseline.add(`${p.index}:${idx}`);
      });
    }
    pollGamepadForBind();
  }
}

function pollGamepadForBind() {
  if (!listeningTarget || listeningTarget.mode !== 'btn') return;
  const pads = Array.from(navigator.getGamepads?.() ?? []).filter(Boolean);

  for (const p of pads) {
    for (let idx = 0; idx < p.buttons.length; idx++) {
      const key = `${p.index}:${idx}`;
      const pressed = p.buttons[idx]?.pressed;
      if (!pressed) {
        padBaseline.delete(key);
        continue;
      }
      if (pressed && !padBaseline.has(key)) {
        const actionId = listeningTarget.actionId;
        stopListening();
        bindings.btns[actionId] = String(idx);
        saveBindings(bindings);
        applyBindingsLive(emulator, bindings, p.index, { inGameplay: hasEnteredGameplay });
        renderKeybindRows();
        return;
      }
    }
  }
  padListenRaf = requestAnimationFrame(pollGamepadForBind);
}

function pauseForOverlay() {
  if (menuState === 'closed') {
    pausedBeforeMenu = isPaused;
    if (!isPaused) {
      emulator.pause();
      isPaused = true;
      els.btnPause.textContent = 'Resume';
    }
  }
}

function openKeybindsSubmenu() {
  stopListening();
  menuState = 'keybinds';
  els.modalBackdrop.hidden = false;
  els.keybindsMenu.hidden = false;
  els.mapMenu.hidden = true;
  els.journalMenu.hidden = true;
  els.summaryMenu.hidden = true;
  renderKeybindRows();
}

function renderSettingsView() {
  els.btnHmSummaryToggle.textContent = autoDaySummaryEnabled ? 'On' : 'Off';
  els.btnHmSummaryToggle.classList.toggle('on', autoDaySummaryEnabled);
  els.btnHmSummaryToggle.classList.toggle('off', !autoDaySummaryEnabled);

  els.btnHmSprintToggle.textContent = sprintMode === 'toggle' ? 'Toggle' : 'Hold';
  els.btnHmSprintToggle.classList.toggle('on', sprintMode === 'toggle');
  els.btnHmSprintToggle.classList.toggle('off', sprintMode !== 'toggle');

  if (els.btnHmTargetToggle) {
    els.btnHmTargetToggle.textContent = tileTargetEnabled ? 'On' : 'Off';
    els.btnHmTargetToggle.classList.toggle('on', tileTargetEnabled);
    els.btnHmTargetToggle.classList.toggle('off', !tileTargetEnabled);
  }

  els.volMaster.value = String(masterVolumePct);
  els.volMasterVal.textContent = isMuted ? 'Muted' : `${masterVolumePct}%`;

  els.btnMusicMute.textContent = musicMuted ? 'On' : 'Off';
  els.btnMusicMute.classList.toggle('on', musicMuted);
  els.btnMusicMute.classList.toggle('off', !musicMuted);

  syncDangerButtonsUI();
  renderQuickSaveSlotsUI();
}

function renderQuickSaveSlotsUI() {
  if (!els.qsaveGrid) return;
  els.qsaveGrid.innerHTML = '';

  for (const slotKey of QUICK_SLOTS) {
    const info = quickSlotStates[slotKey];
    const isActive = slotKey === activeQuickSlot;
    const isConfirming = pendingLoadConfirmSlot === slotKey;

    const card = document.createElement('div');
    card.className = `hm-qsave-card${isActive ? ' active-slot' : ''}`;

    const head = document.createElement('div');
    head.className = 'hm-qsave-head';
    const name = document.createElement('span');
    name.className = 'hm-qsave-name';
    name.textContent = slotDisplayName(slotKey);
    head.appendChild(name);
    if (isActive) {
      const tag = document.createElement('span');
      tag.className = 'hm-qsave-active-tag';
      tag.textContent = 'Active (F5)';
      head.appendChild(tag);
    }

    const meta = document.createElement('div');
    meta.className = 'hm-qsave-meta';
    if (info) {
      const dt = new Date(info.savedAt).toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      });
      const kb = Math.round((info.sizeBytes || 0) / 1024);
      const line1 = document.createElement('div');
      const strong = document.createElement('strong');
      strong.textContent = info.meta?.dateLabel
        ? `${info.meta.dateLabel} · ${(info.meta.gold ?? 0).toLocaleString()}G`
        : info.meta?.importedName
          ? info.meta.importedName
          : 'Saved Snapshot';
      line1.appendChild(strong);
      const line2 = document.createElement('div');
      line2.textContent = `${dt} (${kb} KB)`;
      meta.append(line1, line2);
    } else {
      meta.textContent = 'Empty slot';
    }

    const actions = document.createElement('div');
    actions.className = 'hm-qsave-actions';

    const row1 = document.createElement('div');
    row1.className = 'hm-qsave-row';

    if (!isActive) {
      const useBtn = document.createElement('button');
      useBtn.type = 'button';
      useBtn.className = 'hm-qsave-btn';
      useBtn.textContent = 'Set Active';
      useBtn.addEventListener('click', async () => {
        activeQuickSlot = slotKey;
        saveActiveQuickSlot(slotKey);
        await refreshQuickSaveStatus();
        renderQuickSaveSlotsUI();
        showToast(`Active Quick Save set to ${slotDisplayName(slotKey)}`);
      });
      row1.appendChild(useBtn);
    }

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'hm-qsave-btn';
    saveBtn.textContent = 'Save';
    saveBtn.addEventListener('click', async () => {
      pendingLoadConfirmSlot = null;
      await doQuickSave(slotKey);
      renderQuickSaveSlotsUI();
    });
    row1.appendChild(saveBtn);

    const loadBtn = document.createElement('button');
    loadBtn.type = 'button';
    loadBtn.className = `hm-qsave-btn load-btn${isConfirming ? ' confirm' : ''}`;
    loadBtn.disabled = !info;
    loadBtn.textContent = isConfirming ? 'Confirm?' : 'Load';
    loadBtn.addEventListener('click', async () => {
      if (!info) return;
      if (pendingLoadConfirmSlot !== slotKey) {
        pendingLoadConfirmSlot = slotKey;
        if (pendingLoadConfirmTimer) clearTimeout(pendingLoadConfirmTimer);
        pendingLoadConfirmTimer = setTimeout(() => {
          pendingLoadConfirmSlot = null;
          if (menuState === 'journal' && activeJournalTab === 'settings') renderQuickSaveSlotsUI();
        }, 3500);
        renderQuickSaveSlotsUI();
        return;
      }
      pendingLoadConfirmSlot = null;
      if (pendingLoadConfirmTimer) clearTimeout(pendingLoadConfirmTimer);
      await doQuickLoad(slotKey);
    });
    row1.appendChild(loadBtn);

    const row2 = document.createElement('div');
    row2.className = 'hm-qsave-row';

    const expBtn = document.createElement('button');
    expBtn.type = 'button';
    expBtn.className = 'hm-qsave-btn';
    expBtn.disabled = !info;
    expBtn.textContent = 'Export';
    expBtn.addEventListener('click', async () => {
      const saved = await loadQuickState(slotKey);
      if (!saved) return;
      const slug = (saved.meta?.dateLabel || 'save').replace(/[^a-zA-Z0-9]+/g, '-');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(saved.blob);
      a.download = `harvest-moon-${slotKey}-${slug}.state`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        URL.revokeObjectURL(a.href);
        a.remove();
      }, 250);
      showToast(`Exported ${slotDisplayName(slotKey)}!`);
    });
    row2.appendChild(expBtn);

    const impBtn = document.createElement('button');
    impBtn.type = 'button';
    impBtn.className = 'hm-qsave-btn';
    impBtn.textContent = 'Import';
    impBtn.addEventListener('click', () => {
      pendingImportSlot = slotKey;
      els.qsaveImportInput.value = '';
      els.qsaveImportInput.click();
    });
    row2.appendChild(impBtn);

    if (info) {
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'hm-qsave-btn danger-btn';
      delBtn.title = `Clear ${slotDisplayName(slotKey)}`;
      delBtn.textContent = '×';
      delBtn.addEventListener('click', async () => {
        pendingLoadConfirmSlot = null;
        await deleteQuickState(slotKey);
        await refreshQuickSaveStatus();
        renderQuickSaveSlotsUI();
        showToast(`Cleared ${slotDisplayName(slotKey)}`);
      });
      row2.appendChild(delBtn);
    }

    actions.append(row1, row2);

    card.append(head, meta, actions);
    els.qsaveGrid.appendChild(card);
  }
}

// ============================================================================
// Tabbed Main Menu (TAB / ESC): Journal, Townsfolk, Player, Calendar, Overview, Power Berries, Milestones, Almanac, Settings (+ Dev via ?dev=1)
// ============================================================================
const JOURNAL_TABS = [
  'tasks', 'townsfolk', 'player', 'calendar', 'farm', 'berries', 'achievements', 'almanac', 'settings', 'graphics',
  ...(DEV_MODE_ENABLED ? ['dev'] : []),
];

function setJournalTab(tabId, { userInitiated = false } = {}) {
  activeJournalTab = tabId;
  if (userInitiated) {
    hasSelectedTabInSession = true;
    lastChosenTab = tabId;
  }
  for (const btn of els.tabBtns) {
    btn.classList.toggle('active', btn.dataset.tab === tabId);
  }
  els.panelTasks.hidden = tabId !== 'tasks';
  els.panelCalendar.hidden = tabId !== 'calendar';
  els.panelBerries.hidden = tabId !== 'berries';
  els.panelFarm.hidden = tabId !== 'farm';
  els.panelTownsfolk.hidden = tabId !== 'townsfolk';
  els.panelPlayer.hidden = tabId !== 'player';
  els.panelAlmanac.hidden = tabId !== 'almanac';
  els.panelAchievements.hidden = tabId !== 'achievements';
  els.panelSettings.hidden = tabId !== 'settings';
  els.panelGraphics.hidden = tabId !== 'graphics';
  els.panelDev.hidden = tabId !== 'dev';
  els.btnOptions.classList.toggle('active', menuState === 'journal' && tabId === 'settings');
  renderStaticSnesMenuLabels();
  if (tabId === 'tasks') renderTasksView();
  if (tabId === 'calendar') renderCalendarView();
  if (tabId === 'berries') renderPowerBerriesView();
  if (tabId === 'farm') renderFarmOverviewView();
  if (tabId === 'townsfolk') renderTownsfolkView();
  if (tabId === 'player') renderPlayerView();
  if (tabId === 'almanac') renderAlmanacView();
  if (tabId === 'achievements') renderAchievementsView();
  if (tabId === 'settings') renderSettingsView();
  if (tabId === 'graphics') renderGraphicsView();
  if (tabId === 'dev') renderDevView();
}

function renderGraphicsView() {
  if (!els.panelGraphics) return;
  const shaderOk = graphicsEngine.isShaderSupported();
  if (els.gfxShaderNote) els.gfxShaderNote.hidden = shaderOk;
  if (els.gfxAtmoStatus) {
    const wram = wramBridge?.getWramView() ?? null;
    if (!wram || wram[0x000022] > 0x3a) {
      els.gfxAtmoStatus.textContent = 'Waiting for gameplay...';
    } else {
      const seasonNames = ['Spring', 'Summer', 'Autumn', 'Winter'];
      const mapId = wram[0x000022];
      const outdoor = (mapId >= 0x00 && mapId <= 0x14) || (mapId >= 0x31 && mapId <= 0x3a);
      const season = seasonNames[wram[0x011f19]] ?? 'Spring';
      const hour = wram[0x011f1c];
      const min = Math.floor((Math.max(0, Math.min(14, wram[0x011f1d])) / 15) * 60);
      const h12 = hour % 12 === 0 ? 12 : hour % 12;
      const ampm = hour < 12 ? 'AM' : 'PM';
      const wf = wram[0x000196] | (wram[0x000197] << 8);
      const weather = (wf & 0x0008) ? 'Snow' : ((wf & 0x0002) || (wf & 0x0310)) ? 'Rain' : 'Clear';
      els.gfxAtmoStatus.textContent = `${season} · ${h12}:${String(min).padStart(2, '0')} ${ampm} · ${weather} · ${outdoor ? 'Outdoors' : 'Indoors'}`;
    }
  }
  const shaderKeys = new Set([
    'sharpBilinear', 'edgeSmooth', 'crtBloomCurve', 'dedither',
    'richGrass', 'warmSoilWood', 'deepWater', 'tameSnow', 'autoSeasonal',
  ]);
  for (const btn of els.panelGraphics.querySelectorAll('[data-gfx-key]')) {
    const key = btn.dataset.gfxKey;
    const kind = btn.dataset.gfxKind;
    const val = graphicsPrefs[key];
    const disabled = !shaderOk && shaderKeys.has(key);
    btn.disabled = disabled;
    if (kind === 'cycle') {
      const label = GRAPHICS_LABELS[key]?.[val] ?? String(val);
      btn.textContent = label;
      btn.classList.toggle('on', val !== 'off');
      btn.classList.toggle('off', val === 'off');
    } else {
      const isOn = Boolean(val);
      btn.textContent = isOn ? 'On' : 'Off';
      btn.classList.toggle('on', isOn);
      btn.classList.toggle('off', !isOn);
    }
  }
}

function makeSectionHead(titleText, countText = '') {
  const head = document.createElement('div');
  head.className = 'hm-alm-sec-head';
  const t = document.createElement('span');
  t.className = 'hm-alm-sec-title';
  t.textContent = titleText;
  head.appendChild(t);
  if (countText) {
    const c = document.createElement('span');
    c.className = 'hm-alm-sec-count';
    c.textContent = countText;
    head.appendChild(c);
  }
  return head;
}

function makeHeartsBar(filled, total = 10) {
  const div = document.createElement('div');
  div.className = 'hm-hearts-row';
  const full = Math.max(0, Math.min(total, filled));
  const fSpan = document.createElement('span');
  fSpan.textContent = '♥'.repeat(full);
  const eSpan = document.createElement('span');
  eSpan.className = 'hm-hearts-empty';
  eSpan.textContent = '♥'.repeat(total - full);
  div.append(fSpan, eSpan);
  return div;
}

function makeCarePill(label, cls = '') {
  const pill = document.createElement('span');
  pill.className = `hm-care-pill${cls ? ` ${cls}` : ''}`;
  pill.textContent = label;
  return pill;
}

function renderFarmOverviewView() {
  const wram = wramBridge?.getWramView();
  const data = computeFarmOverview(wram, romUi);
  els.farmScroll.innerHTML = '';

  if (!data) {
    const empty = document.createElement('div');
    empty.className = 'hm-alm-empty';
    empty.textContent = 'Waiting for game memory…';
    els.farmScroll.appendChild(empty);
    return;
  }

  // 1. Farm Supplies Bar (Lumber, Fodder, Grass)
  const supSec = document.createElement('section');
  supSec.className = 'hm-alm-section';
  supSec.appendChild(makeSectionHead('Supplies & Pasture'));

  const supBar = document.createElement('div');
  supBar.className = 'hm-supplies-bar';
  const tiles = [
    { label: 'Lumber', value: `${data.supplies.wood}` },
    { label: 'Stored Fodder', value: `${data.supplies.fodder}` },
    { label: 'Planted Grass', value: `${data.supplies.plantedGrass} tiles` },
    { label: 'Grown Grass', value: `${data.supplies.grownGrass} tiles` },
  ];
  if (data.supplies.lumberNeeded > 0) {
    tiles.push({ label: 'Next Upgrade Wood', value: `${data.supplies.lumberNeeded}` });
  }
  for (const tl of tiles) {
    const box = document.createElement('div');
    box.className = 'hm-supply-tile';
    const l = document.createElement('span');
    l.className = 'hm-supply-label';
    l.textContent = tl.label;
    const v = document.createElement('span');
    v.className = 'hm-supply-val';
    v.textContent = tl.value;
    box.append(l, v);
    supBar.appendChild(box);
  }
  supSec.appendChild(supBar);
  els.farmScroll.appendChild(supSec);

  // 2. Owned Tools & Gear (read-only; visit shed to swap)
  const gearSec = document.createElement('section');
  gearSec.className = 'hm-alm-section';
  gearSec.appendChild(makeSectionHead('Owned Tools & Gear', `${data.ownedTools.length} owned`));

  const gearGrid = document.createElement('div');
  gearGrid.className = 'hm-gear-grid';
  for (const tool of data.ownedTools) {
    const card = document.createElement('div');
    card.className = `hm-gear-card loc-${tool.location}`;
    const url = romUi.getToolSpriteUrl(tool.id);
    if (url) {
      const img = document.createElement('img');
      img.className = 'hm-gear-icon';
      img.src = url;
      img.alt = tool.name;
      card.appendChild(img);
    } else {
      card.appendChild(document.createElement('span'));
    }

    const info = document.createElement('div');
    info.className = 'hm-gear-info';
    const name = document.createElement('span');
    name.className = 'hm-gear-name';
    name.textContent = tool.name;

    const meta = document.createElement('div');
    meta.className = 'hm-gear-meta';
    const badge = document.createElement('span');
    badge.className = `hm-loc-badge ${tool.location}`;
    badge.textContent = tool.location === 'equipped' ? 'Equipped' : tool.location === 'backpack' ? 'Backpack' : 'Shed';
    meta.appendChild(badge);
    if (tool.detail) {
      const det = document.createElement('span');
      det.style.color = '#c5e89b';
      det.style.fontWeight = '700';
      det.textContent = tool.detail;
      meta.appendChild(det);
    }

    info.append(name, meta);
    card.appendChild(info);
    gearGrid.appendChild(card);
  }
  gearSec.appendChild(gearGrid);
  els.farmScroll.appendChild(gearSec);

  // 3. Cows Roster
  const cowSec = document.createElement('section');
  cowSec.className = 'hm-alm-section';
  cowSec.appendChild(makeSectionHead('Cows', `${data.cows.length} / 12`));

  if (data.cows.length === 0) {
    const none = document.createElement('div');
    none.className = 'hm-alm-note';
    none.style.padding = '4px 6px';
    none.textContent = 'No cows yet.';
    cowSec.appendChild(none);
  } else {
    const cowGrid = document.createElement('div');
    cowGrid.className = 'hm-livestock-grid';
    const cowUrl = romUi.getSpriteUrl(0x1c7, { boxW: 24, boxH: 24 });
    for (const c of data.cows) {
      const card = document.createElement('div');
      card.className = 'hm-animal-card';

      const iconBox = document.createElement('div');
      iconBox.className = 'hm-alm-icon-box';
      if (cowUrl) {
        const img = document.createElement('img');
        img.className = 'hm-alm-sprite';
        img.src = cowUrl;
        img.alt = c.name;
        iconBox.appendChild(img);
      }

      const body = document.createElement('div');
      body.className = 'hm-npc-info';

      const top = document.createElement('div');
      top.className = 'hm-animal-top';
      const n = document.createElement('span');
      n.className = 'hm-animal-name';
      n.textContent = `${c.name} · ${c.stage}`;
      const milk = document.createElement('span');
      milk.className = 'hm-alm-chip';
      milk.textContent = c.isAdult ? `Milk: ${c.milkTier}` : c.mapName;
      top.append(n, milk);

      const hearts = makeHeartsBar(c.hearts, 10);
      hearts.title = `Affection: ${c.happiness} / 255`;

      const chips = document.createElement('div');
      chips.className = 'hm-care-chips';
      chips.appendChild(makeCarePill(c.fed ? '✓ Fed' : 'Fed', c.fed ? 'done' : ''));
      chips.appendChild(makeCarePill(c.brushed ? '✓ Brushed' : 'Brushed', c.brushed ? 'done' : ''));
      chips.appendChild(makeCarePill(c.talked ? '✓ Pet' : 'Pet', c.talked ? 'done' : ''));
      if (c.isAdult) {
        chips.appendChild(makeCarePill(c.milked ? '✓ Milked' : 'Milked', c.milked ? 'done' : ''));
      }
      for (const st of c.statuses) {
        chips.appendChild(makeCarePill(st, st === 'Pregnant' ? 'info' : 'alert'));
      }

      body.append(top, hearts, chips);
      card.append(iconBox, body);
      cowGrid.appendChild(card);
    }
    cowSec.appendChild(cowGrid);
  }
  els.farmScroll.appendChild(cowSec);

  // 4. Chickens Roster
  const chickSec = document.createElement('section');
  chickSec.className = 'hm-alm-section';
  chickSec.appendChild(makeSectionHead('Chickens', `${data.chickens.length} / 12`));

  if (data.chickens.length === 0) {
    const none = document.createElement('div');
    none.className = 'hm-alm-note';
    none.style.padding = '4px 6px';
    none.textContent = 'No chickens yet.';
    chickSec.appendChild(none);
  } else {
    const chGrid = document.createElement('div');
    chGrid.className = 'hm-livestock-grid';
    const henUrl = romUi.getSpriteUrl(0x212, { boxW: 24, boxH: 24 });
    for (const ch of data.chickens) {
      const card = document.createElement('div');
      card.className = 'hm-animal-card';

      const iconBox = document.createElement('div');
      iconBox.className = 'hm-alm-icon-box';
      if (henUrl) {
        const img = document.createElement('img');
        img.className = 'hm-alm-sprite';
        img.src = henUrl;
        img.alt = ch.name;
        iconBox.appendChild(img);
      }

      const body = document.createElement('div');
      body.className = 'hm-npc-info';

      const top = document.createElement('div');
      top.className = 'hm-animal-top';
      const n = document.createElement('span');
      n.className = 'hm-animal-name';
      n.textContent = ch.name;
      const loc = document.createElement('span');
      loc.className = 'hm-alm-chip';
      loc.textContent = ch.mapName;
      top.append(n, loc);

      const chips = document.createElement('div');
      chips.className = 'hm-care-chips';
      if (ch.isAdult) {
        chips.appendChild(makeCarePill(ch.fed ? '✓ Fed' : 'Fed', ch.fed ? 'done' : ''));
        if (ch.hasEgg) chips.appendChild(makeCarePill('Egg Ready!', 'info'));
      } else {
        chips.appendChild(makeCarePill(ch.stage, 'info'));
      }
      if (ch.hungry) chips.appendChild(makeCarePill('Hungry', 'alert'));

      body.append(top, chips);
      card.append(iconBox, body);
      chGrid.appendChild(card);
    }
    chickSec.appendChild(chGrid);
  }
  els.farmScroll.appendChild(chickSec);

  // 5. Pets (Dog & Horse)
  const petSec = document.createElement('section');
  petSec.className = 'hm-alm-section';
  petSec.appendChild(makeSectionHead('Companions'));

  const petGrid = document.createElement('div');
  petGrid.className = 'hm-livestock-grid';

  if (data.pets.dog) {
    const card = document.createElement('div');
    card.className = 'hm-animal-card';
    const iconBox = document.createElement('div');
    iconBox.className = 'hm-alm-icon-box';
    const dUrl = romUi.getSpriteUrl(0x190, { boxW: 24, boxH: 24 });
    if (dUrl) {
      const img = document.createElement('img');
      img.className = 'hm-alm-sprite';
      img.src = dUrl;
      img.alt = data.pets.dog.name;
      iconBox.appendChild(img);
    }
    const body = document.createElement('div');
    body.className = 'hm-npc-info';
    const n = document.createElement('span');
    n.className = 'hm-animal-name';
    n.textContent = `${data.pets.dog.name} (Dog)`;
    const chips = document.createElement('div');
    chips.className = 'hm-care-chips';
    chips.appendChild(makeCarePill(`Hugs: ${data.pets.dog.hugs}`, 'info'));
    chips.appendChild(makeCarePill(data.pets.dog.location));
    body.append(n, chips);
    card.append(iconBox, body);
    petGrid.appendChild(card);
  }

  if (data.pets.horse) {
    const card = document.createElement('div');
    card.className = 'hm-animal-card';
    const iconBox = document.createElement('div');
    iconBox.className = 'hm-alm-icon-box';
    const hUrl = romUi.getSpriteUrl(0x1e6, { boxW: 24, boxH: 24 });
    if (hUrl) {
      const img = document.createElement('img');
      img.className = 'hm-alm-sprite';
      img.src = hUrl;
      img.alt = data.pets.horse.name;
      iconBox.appendChild(img);
    }
    const body = document.createElement('div');
    body.className = 'hm-npc-info';
    const n = document.createElement('span');
    n.className = 'hm-animal-name';
    n.textContent = `${data.pets.horse.name} (Horse)`;
    const chips = document.createElement('div');
    chips.className = 'hm-care-chips';
    chips.appendChild(makeCarePill(data.pets.horse.grown ? 'Adult (Shipping Ready)' : `Colt (${data.pets.horse.ageDays}d)`, 'info'));
    body.append(n, chips);
    card.append(iconBox, body);
    petGrid.appendChild(card);
  }

  if (!data.pets.dog && !data.pets.horse) {
    const none = document.createElement('div');
    none.className = 'hm-alm-note';
    none.textContent = 'No pets yet.';
    petSec.appendChild(none);
  } else {
    petSec.appendChild(petGrid);
  }
  els.farmScroll.appendChild(petSec);
}

function renderTownsfolkView() {
  const { bachelorettes, others } = latestTownsfolkState;
  els.townsfolkScroll.innerHTML = '';

  // 1. Bachelorettes (with live ROM portraits, affection, Spoken/Gifted daily checkmarks)
  const gSec = document.createElement('section');
  gSec.className = 'hm-alm-section';
  gSec.appendChild(makeSectionHead('Bachelorettes', '5'));

  const gGrid = document.createElement('div');
  gGrid.className = 'hm-girls-grid';

  for (const g of bachelorettes) {
    const card = document.createElement('div');
    card.className = `hm-girl-card${g.married ? ' married' : ''}`;

    const faceBox = document.createElement('div');
    faceBox.className = 'hm-face-box';
    const faceUrl = romUi.getGirlFaceUrl(g.id);
    if (faceUrl) {
      const img = document.createElement('img');
      img.className = 'hm-face-img';
      img.src = faceUrl;
      img.alt = g.name;
      faceBox.appendChild(img);
    }

    const body = document.createElement('div');
    body.className = 'hm-npc-info';

    const top = document.createElement('div');
    top.className = 'hm-animal-top';
    const nameEl = document.createElement('span');
    nameEl.className = 'hm-animal-name';
    nameEl.textContent = g.married ? `${g.name} (Wife)` : g.name;

    const pts = document.createElement('span');
    pts.className = 'hm-alm-shipped';
    pts.textContent = `${g.heartsRaw} pts`;
    top.append(nameEl, pts);

    const role = document.createElement('div');
    role.className = 'hm-npc-role';
    role.textContent = g.role;

    const hearts = makeHeartsBar(g.heartsCount, 10);

    const chips = document.createElement('div');
    chips.className = 'hm-care-chips';
    chips.appendChild(makeCarePill(g.spoken ? '✓ Spoken' : 'Spoken', g.spoken ? 'done' : ''));
    chips.appendChild(makeCarePill(g.gifted ? '✓ Gifted' : 'Gifted', g.gifted ? 'done' : ''));
    if (g.maxedScore) chips.appendChild(makeCarePill('MAX', 'done'));
    if (g.overflows) chips.appendChild(makeCarePill('!WRAP', 'alert'));

    const where = document.createElement('div');
    where.className = 'hm-npc-line';
    where.textContent = `Where: ${g.location}`;

    const loves = document.createElement('div');
    loves.className = 'hm-npc-line';
    loves.textContent = `Loves: ${g.loves}`;

    body.append(top, role, hearts, chips, where, loves);
    card.append(faceBox, body);
    gGrid.appendChild(card);
  }
  gSec.appendChild(gGrid);
  els.townsfolkScroll.appendChild(gSec);

  // 2. Key Townspeople Directory
  const oSec = document.createElement('section');
  oSec.className = 'hm-alm-section';
  oSec.appendChild(makeSectionHead('Village Residents', `${others.length}`));

  const oGrid = document.createElement('div');
  oGrid.className = 'hm-villagers-grid';

  for (const v of others) {
    const card = document.createElement('div');
    card.className = 'hm-villager-card';

    const nameEl = document.createElement('span');
    nameEl.className = 'hm-animal-name';
    nameEl.textContent = v.name;

    const role = document.createElement('div');
    role.className = 'hm-npc-role';
    role.textContent = v.role;

    const where = document.createElement('div');
    where.className = 'hm-npc-line';
    where.textContent = `Where: ${v.where}`;

    const sched = document.createElement('div');
    sched.className = 'hm-npc-line';
    sched.textContent = v.schedule;

    card.append(nameEl, role, where, sched);
    oGrid.appendChild(card);
  }
  oSec.appendChild(oGrid);
  els.townsfolkScroll.appendChild(oSec);
}

function getAlmanacSpriteUrl(spec, silhouette) {
  if (!spec) return null;
  if (spec.type === 'item') return romUi.getItemSpriteUrl(spec.id, spec.kase ?? 1, 18, silhouette);
  if (spec.type === 'tool') return romUi.getToolSpriteUrl(spec.id, silhouette);
  if (spec.type === 'sprite') return romUi.getSpriteUrl(spec.id, { boxW: 24, boxH: 24, silhouette });
  return null;
}

function renderAlmanacView() {
  const { total, discoveredCount, items } = latestAlmanacState;
  els.almanacCount.textContent = `${discoveredCount} / ${total} Discovered`;

  for (const btn of els.almanacFilterBtns) {
    btn.classList.toggle('active', btn.dataset.afilter === almanacFilter);
  }

  els.almanacScroll.innerHTML = '';
  let renderedSections = 0;

  for (const cat of ALMANAC_CATEGORIES) {
    const catAll = items.filter((it) => it.category === cat.id);
    const catFound = catAll.filter((it) => it.discovered).length;
    const catVisible = catAll.filter((it) => {
      if (almanacFilter === 'found') return it.discovered;
      if (almanacFilter === 'missing') return !it.discovered;
      return true;
    });
    if (catVisible.length === 0) continue;
    renderedSections++;

    const sec = document.createElement('section');
    sec.className = 'hm-alm-section';

    const head = document.createElement('div');
    head.className = 'hm-alm-sec-head';
    const title = document.createElement('span');
    title.className = 'hm-alm-sec-title';
    title.textContent = cat.label;
    const count = document.createElement('span');
    count.className = 'hm-alm-sec-count';
    count.textContent = `${catFound} / ${catAll.length}`;
    head.append(title, count);

    const grid = document.createElement('div');
    grid.className = 'hm-alm-grid';

    for (const item of catVisible) {
      const card = document.createElement('div');
      card.className = `hm-alm-card${item.discovered ? ' discovered' : ''}`;

      const iconBox = document.createElement('div');
      iconBox.className = 'hm-alm-icon-box';
      const spriteUrl = getAlmanacSpriteUrl(item.sprite, !item.discovered);
      if (spriteUrl) {
        const img = document.createElement('img');
        img.className = 'hm-alm-sprite';
        img.src = spriteUrl;
        img.alt = item.discovered ? item.name : 'Undiscovered item';
        iconBox.appendChild(img);
      }

      const body = document.createElement('div');
      body.className = 'hm-alm-body';

      const top = document.createElement('div');
      top.className = 'hm-alm-top';
      const nameEl = document.createElement('span');
      nameEl.className = 'hm-alm-name';
      nameEl.textContent = item.name;
      top.appendChild(nameEl);

      if (item.shipped !== null) {
        const shipBadge = document.createElement('span');
        shipBadge.className = 'hm-alm-shipped';
        shipBadge.textContent = `Shipped: ${item.shipped}`;
        top.appendChild(shipBadge);
      }

      const chips = document.createElement('div');
      chips.className = 'hm-alm-chips';

      if (item.seasons) {
        for (const s of item.seasons) {
          const sc = document.createElement('span');
          sc.className = `hm-alm-chip season-${s}`;
          sc.textContent = s;
          chips.appendChild(sc);
        }
      }

      for (const st of item.stats || []) {
        const chip = document.createElement('span');
        chip.className = 'hm-alm-chip';
        chip.textContent = `${st.label}: `;
        const strong = document.createElement('strong');
        strong.textContent = st.value;
        chip.appendChild(strong);
        chips.appendChild(chip);
      }

      body.append(top, chips);

      if (item.note) {
        const note = document.createElement('div');
        note.className = 'hm-alm-note';
        note.textContent = item.note;
        body.appendChild(note);
      }

      card.append(iconBox, body);
      grid.appendChild(card);
    }

    sec.append(head, grid);
    els.almanacScroll.appendChild(sec);
  }

  if (renderedSections === 0) {
    const empty = document.createElement('div');
    empty.className = 'hm-alm-empty';
    empty.textContent =
      almanacFilter === 'found'
        ? 'No items discovered yet — play to fill out your Almanac!'
        : 'Everything discovered! Congratulations!';
    els.almanacScroll.appendChild(empty);
  }
}

function makeStatGroup(title) {
  const group = document.createElement('div');
  group.className = 'hm-stat-group';
  const h = document.createElement('div');
  h.className = 'hm-stat-group-title';
  h.textContent = title;
  group.appendChild(h);
  return group;
}

function addStatRow(group, label, valueText, ptsText, { maxed = false, overflows = false } = {}) {
  const row = document.createElement('div');
  row.className = 'hm-stat-row';

  const nameEl = document.createElement('span');
  nameEl.className = 'hm-stat-name';
  nameEl.textContent = label;

  const valEl = document.createElement('span');
  valEl.className = 'hm-stat-val';
  valEl.textContent = valueText;
  if (maxed) {
    const mp = document.createElement('span');
    mp.className = 'hm-max-pill';
    mp.textContent = 'MAX';
    valEl.appendChild(mp);
  }
  if (overflows) {
    const op = document.createElement('span');
    op.className = 'hm-overflow-pill';
    op.title = 'Original SNES ROM wraps this value past 511/655,360G — true value tracked here!';
    op.textContent = '!WRAP';
    valEl.appendChild(op);
  }

  const ptsEl = document.createElement('span');
  ptsEl.className = 'hm-stat-pts';
  ptsEl.textContent = ptsText;

  row.append(nameEl, valEl, ptsEl);
  group.appendChild(row);
}

function renderSlotArt(container, url) {
  container.innerHTML = '';
  if (url) {
    const img = document.createElement('img');
    img.src = url;
    img.alt = '';
    container.appendChild(img);
  } else {
    const dash = document.createElement('span');
    dash.className = 'hm-empty-dash';
    dash.textContent = '—';
    container.appendChild(dash);
  }
}

function renderPlayerView() {
  const wram = wramBridge?.getWramView();
  const snap = computePlayerSnapshot(wram, romUi);
  if (!snap) {
    romUi.setText(els.heroName, 'Player', { color: '#FFE66D', scale: 2 });
    els.heroDate.textContent = 'Waiting for game memory…';
    els.statsScroll.innerHTML = '';
    return;
  }

  const { player, score, stats } = snap;

  // ── Left Column: Ranch Master Score Breakdown ──────────────────────────
  els.scoreValue.textContent = `${score.fixedTotal} / 999`;
  els.scoreValue.classList.toggle('maxed', score.maxed);
  if (score.hasOverflowBug) {
    els.scoreOverflow.hidden = false;
    els.scoreOverflow.textContent = `Vanilla ROM would score ${score.vanillaTotal} (overflow bug)`;
  } else {
    els.scoreOverflow.hidden = true;
  }

  els.statsScroll.innerHTML = '';

  // Core Group
  const coreG = makeStatGroup('Core & Ranch');
  addStatRow(coreG, 'Money', `${stats.gold.toLocaleString()}G`, `+${stats.moneyFixedPts}/78`, {
    maxed: stats.moneyMaxed,
    overflows: stats.moneyOverflows,
  });
  addStatRow(coreG, 'Max Stamina', `${player.maxStamina} / 200`, `+${stats.staminaPts}/50`, {
    maxed: stats.staminaMaxed,
  });
  addStatRow(coreG, 'Happiness', `${stats.happiness}`, `+${stats.happinessPts}`);
  addStatRow(coreG, 'Ranch Dev', `${stats.ranchDev}%`, `+${stats.devPts}`);
  els.statsScroll.appendChild(coreG);

  // Livestock Group
  const liveG = makeStatGroup('Livestock');
  addStatRow(liveG, 'Cows', `${stats.cows}`, `+${stats.cowPts}`);
  addStatRow(liveG, 'Cow Happiness', `${stats.cowCountAlive} active`, `+${stats.cowHappinessPts}`);
  addStatRow(liveG, 'Chickens', `${stats.chickens}`, `+${stats.chickenPts}`);
  els.statsScroll.appendChild(liveG);

  // Crops Shipped Group
  const shipG = makeStatGroup('Crops Shipped');
  addStatRow(shipG, 'Turnips', `${stats.shipped.turnips.rawVal}`, `+${stats.shipped.turnips.fixedPts}/31`, stats.shipped.turnips);
  addStatRow(shipG, 'Potatoes', `${stats.shipped.potatoes.rawVal}`, `+${stats.shipped.potatoes.fixedPts}/31`, stats.shipped.potatoes);
  addStatRow(shipG, 'Tomatoes', `${stats.shipped.tomatoes.rawVal}`, `+${stats.shipped.tomatoes.fixedPts}/31`, stats.shipped.tomatoes);
  addStatRow(shipG, 'Corn', `${stats.shipped.corn.rawVal}`, `+${stats.shipped.corn.fixedPts}/31`, stats.shipped.corn);
  els.statsScroll.appendChild(shipG);

  // Bachelorette Affection Group
  const girlsG = makeStatGroup('Affection');
  for (const g of stats.girls) {
    addStatRow(girlsG, g.name, `${g.rawVal}`, `+${g.fixedPts}/31`, g);
  }
  els.statsScroll.appendChild(girlsG);

  // Milestones Group
  const msG = makeStatGroup('Bonus Milestones');
  const msGrid = document.createElement('div');
  msGrid.className = 'hm-milestones-grid';
  for (const m of stats.milestones) {
    const pill = document.createElement('span');
    pill.className = `hm-milestone-pill${m.done ? ' done' : ''}`;
    pill.textContent = `${m.done ? '✓ ' : ''}${m.label} (+${m.pts})`;
    msGrid.appendChild(pill);
  }
  msG.appendChild(msGrid);
  els.statsScroll.appendChild(msG);

  // Flavor & Records Group (Weather/Forecast moved to Calendar tab)
  const extraG = makeStatGroup('Flavor & Records');
  addStatRow(extraG, 'Days on Ranch', `${stats.totalDaysPlayed}`, '');
  addStatRow(extraG, 'Total Crops Shipped', `${stats.totalShipped.toLocaleString()}`, '');
  addStatRow(extraG, 'Power Berries', `${player.powerBerries} / 10`, '');
  addStatRow(extraG, 'Moles Dug Up', `${latestFlavorStats.molesDug}`, '');
  addStatRow(extraG, 'Treasure Dug', `${latestFlavorStats.treasuresDug}`, '');
  addStatRow(extraG, 'Dog Hugs', `${stats.dogHugs}`, '');
  if (stats.hasHorse) {
    addStatRow(extraG, 'Horse Age', stats.horseAgeDays >= 0x15 ? `${stats.horseAgeDays}d (Grown)` : `${stats.horseAgeDays}d (Colt)`, '');
  }
  if (stats.isMarried) {
    addStatRow(extraG, 'Days Married', `${stats.daysMarried}`, '');
  }
  els.statsScroll.appendChild(extraG);

  // ── Right Column: Player Sprite, Stamina & Tools ───────────────────────
  romUi.setText(els.heroName, player.name, { color: '#FFE66D', scale: 2 });
  els.heroDate.textContent = `${player.dateLabel}  •  ${player.clock}`;

  const playerSpriteUrl = romUi.getPlayerSpriteUrl();
  if (playerSpriteUrl) {
    els.heroSprite.src = playerSpriteUrl;
    els.heroSprite.hidden = false;
  } else {
    els.heroSprite.hidden = true;
  }

  const pct = Math.max(0, Math.min(100, (player.curStamina / player.maxStamina) * 100));
  els.stamNums.textContent = `${player.curStamina} / ${player.maxStamina}`;
  els.stamFill.style.width = `${pct}%`;
  els.stamFill.classList.toggle('low', pct < 25);
  els.stamFill.classList.toggle('warn', pct >= 25 && pct < 50);

  if (player.exhaustion > 0) {
    els.exhaustLine.hidden = false;
    els.exhaustLine.textContent = `Exhaustion: ${player.exhaustion}`;
  } else {
    els.exhaustLine.hidden = true;
  }

  // Equipped & Backpack Tools (click to swap live!)
  renderSlotArt(els.slotEquippedArt, romUi.getToolSpriteUrl(player.equipped.id));
  els.slotEquippedName.textContent = player.equipped.name;
  els.slotEquippedDetail.textContent = player.equipped.detail;

  renderSlotArt(els.slotBackpackArt, romUi.getToolSpriteUrl(player.backpack.id));
  els.slotBackpackName.textContent = player.backpack.name;
  els.slotBackpackDetail.textContent = player.backpack.detail;

  // Held Item Slot
  renderSlotArt(els.slotHeldArt, player.heldItem.id ? romUi.getItemSpriteUrl(player.heldItem.id, 1, 16) : null);
  els.slotHeldName.textContent = player.heldItem.name;
  els.slotHeldName.classList.toggle('empty', player.heldItem.id === 0);
}

function handleSwapTools() {
  const wram = wramBridge?.getWramView();
  if (!wram) return;
  if (swapEquippedTools(wram)) {
    const newEquipped = computePlayerSnapshot(wram, romUi)?.player?.equipped?.name ?? 'Tool';
    showToast(`Equipped: ${newEquipped}`);
    renderPlayerView();
  }
}

function updateBerryHint(index) {
  const berry = latestBerryState.berries[index];
  if (!berry) return;
  focusedBerryIdx = index;

  const slots = els.berriesGrid.querySelectorAll('.hm-berry-slot');
  slots.forEach((el, i) => {
    el.classList.toggle('focused', i === index);
  });

  els.berryHintTitle.textContent = `#${index + 1} — ${berry.title}`;
  els.berryHintStatus.hidden = false;
  els.berryHintStatus.className = `hm-status-badge ${berry.collected ? 'completed' : 'active'}`;
  els.berryHintStatus.textContent = berry.collected ? 'Collected' : 'Not Yet Found';
  els.berryHintText.textContent = berry.hint;
}

function renderPowerBerriesView() {
  const sprites = romUi.getPowerBerrySprites();
  const { totalCount, berries } = latestBerryState;
  const bonus = totalCount * 10;
  els.berriesCount.textContent = `${totalCount} / 10 Collected  (+${bonus} Max Stamina)`;

  els.berriesGrid.innerHTML = '';
  berries.forEach((berry, idx) => {
    const slot = document.createElement('button');
    slot.type = 'button';
    slot.className = `hm-berry-slot${berry.collected ? ' collected' : ''}${idx === focusedBerryIdx ? ' focused' : ''}`;
    slot.setAttribute('aria-label', `${berry.title} (${berry.collected ? 'Collected' : 'Not found'})`);

    const num = document.createElement('span');
    num.className = 'hm-berry-num';
    num.textContent = String(idx + 1).padStart(2, '0');
    slot.appendChild(num);

    if (berry.collected) {
      const check = document.createElement('span');
      check.className = 'hm-berry-check';
      check.textContent = '✓';
      slot.appendChild(check);
    }

    if (sprites) {
      const img = document.createElement('img');
      img.className = 'hm-berry-sprite';
      img.alt = berry.collected ? berry.title : 'Uncollected Power Berry';
      img.src = berry.collected ? sprites.colorUrl : sprites.silhouetteUrl;
      slot.appendChild(img);
    } else {
      const fallback = document.createElement('span');
      fallback.textContent = berry.collected ? '🍓' : '?';
      fallback.style.fontSize = '2.2rem';
      fallback.style.filter = berry.collected ? 'none' : 'brightness(0)';
      slot.appendChild(fallback);
    }

    slot.addEventListener('mouseenter', () => updateBerryHint(idx));
    slot.addEventListener('focus', () => updateBerryHint(idx));
    slot.addEventListener('click', () => updateBerryHint(idx));
    els.berriesGrid.appendChild(slot);
  });

  updateBerryHint(Math.min(Math.max(focusedBerryIdx, 0), berries.length - 1));
}

function updateCalendarDetail(dayObj) {
  if (!dayObj) return;
  selectedCalDay = dayObj.day;

  for (const cell of els.calGrid.querySelectorAll('.hm-cal-cell')) {
    cell.classList.toggle('selected', Number(cell.dataset.day) === dayObj.day);
  }

  els.calDetailDate.textContent = `${dayObj.seasonName} ${dayObj.day}`;
  els.calDetailSub.textContent = `${dayObj.weekdayName} · Year ${dayObj.year + 1}`;

  if (dayObj.isToday) {
    els.calDetailBadge.hidden = false;
    els.calDetailBadge.className = 'hm-status-badge ready';
    els.calDetailBadge.textContent = 'Today';
  } else if (dayObj.isTomorrow) {
    els.calDetailBadge.hidden = false;
    els.calDetailBadge.className = 'hm-status-badge open';
    els.calDetailBadge.textContent = 'Tomorrow';
  } else if (dayObj.isPast) {
    els.calDetailBadge.hidden = false;
    els.calDetailBadge.className = 'hm-status-badge resolved';
    els.calDetailBadge.textContent = 'Past';
  } else {
    els.calDetailBadge.hidden = true;
  }

  if (dayObj.weather) {
    els.calDetailWeather.hidden = false;
    const prefix = dayObj.isToday ? 'Current Weather' : 'Forecast';
    els.calDetailWeather.textContent = `${dayObj.weather.icon} ${prefix}: ${dayObj.weather.label}`;
  } else {
    els.calDetailWeather.hidden = true;
  }

  els.calEventsList.innerHTML = '';
  if (dayObj.events.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'hm-alm-note';
    empty.textContent = 'No special events scheduled for this day.';
    els.calEventsList.appendChild(empty);
  } else {
    for (const ev of dayObj.events) {
      const box = document.createElement('div');
      box.className = 'hm-cal-event-item';
      const title = document.createElement('div');
      title.className = 'hm-cal-event-title';
      title.textContent = `${ev.icon} ${ev.title}`;
      const place = document.createElement('div');
      place.className = 'hm-cal-event-place';
      place.textContent = ev.place;
      const desc = document.createElement('div');
      desc.className = 'hm-cal-event-desc';
      desc.textContent = ev.detail;
      box.append(title, place, desc);
      els.calEventsList.appendChild(box);
    }
  }

  els.calShopNote.textContent = dayObj.shopsClosed
    ? 'Weekend: Tool, Flower & Animal shops are closed (Bar & Restaurant stay open).'
    : 'Weekday: Village shops open 9:00 AM – 5:00 PM (Mon–Fri).';
}

function renderCalendarView() {
  const wram = wramBridge?.getWramView();
  const data = computeCalendarMonth(wram, calViewYear, calViewSeason);
  latestCalendarData = data;

  if (!data) {
    els.calToday.textContent = 'Waiting…';
    els.calClock.textContent = '—';
    els.calWeather.textContent = '—';
    els.calForecast.textContent = '—';
    els.calGrid.innerHTML = '';
    return;
  }

  if (calViewYear === null || calViewSeason === null) {
    calViewYear = data.current.year;
    calViewSeason = data.current.season;
    selectedCalDay = data.current.day;
  }

  els.calToday.textContent = `Y${data.current.year + 1} ${data.current.seasonName} ${data.current.day} (${data.current.weekdayName.slice(0, 3)})`;
  els.calClock.textContent = data.current.clock;
  els.calWeather.textContent = `${data.current.todayWeather.icon} ${data.current.todayWeather.label}`;
  els.calForecast.textContent = `${data.current.tomorrowWeather.icon} ${data.current.tomorrowWeather.label}`;
  els.calMonthTitle.textContent = `Year ${data.view.yearDisplay} · ${data.view.seasonName}`;

  if (els.calWeekdays.children.length === 0) {
    for (let i = 0; i < 7; i++) {
      const wd = document.createElement('div');
      wd.textContent = WEEKDAYS_SHORT[i];
      if (i === 0) wd.className = 'sun';
      if (i === 6) wd.className = 'sat';
      els.calWeekdays.appendChild(wd);
    }
  }

  els.calGrid.innerHTML = '';
  for (let s = 0; s < data.view.firstWeekday; s++) {
    const spacer = document.createElement('div');
    spacer.className = 'hm-cal-spacer';
    els.calGrid.appendChild(spacer);
  }

  for (const dayObj of data.days) {
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.dataset.day = String(dayObj.day);
    const hasFest = dayObj.events.some((e) => e.kind === 'festival' || e.kind === 'milestone' || e.kind === 'family');
    cell.className =
      `hm-cal-cell${dayObj.isPast ? ' past' : ''}${dayObj.shopsClosed ? ' weekend' : ''}${hasFest ? ' has-festival' : ''}${dayObj.isToday ? ' today' : ''}${dayObj.day === selectedCalDay ? ' selected' : ''}`;

    const top = document.createElement('div');
    top.className = 'hm-cal-cell-top';
    const num = document.createElement('span');
    num.className = 'hm-cal-num';
    num.textContent = String(dayObj.day);
    top.appendChild(num);

    if (dayObj.weather) {
      const wi = document.createElement('span');
      wi.className = 'hm-cal-wicon';
      wi.textContent = dayObj.weather.icon;
      top.appendChild(wi);
    }

    const badges = document.createElement('div');
    badges.className = 'hm-cal-badges';
    for (const ev of dayObj.events) {
      const pill = document.createElement('span');
      pill.className = `hm-cal-pill ${ev.kind}`;
      pill.textContent = `${ev.icon} ${ev.short}`;
      badges.appendChild(pill);
    }

    cell.append(top, badges);
    cell.addEventListener('mouseenter', () => updateCalendarDetail(dayObj));
    cell.addEventListener('focus', () => updateCalendarDetail(dayObj));
    cell.addEventListener('click', () => updateCalendarDetail(dayObj));
    els.calGrid.appendChild(cell);
  }

  const sel = data.days.find((d) => d.day === selectedCalDay) || data.days[0];
  updateCalendarDetail(sel);
}

function shiftCalendarSeason(delta) {
  if (!latestCalendarData) return;
  let totalMonths = (calViewYear ?? latestCalendarData.current.year) * 4 + (calViewSeason ?? latestCalendarData.current.season) + delta;
  if (totalMonths < 0) totalMonths = 0;
  calViewYear = Math.floor(totalMonths / 4);
  calViewSeason = totalMonths % 4;
  selectedCalDay = Math.min(selectedCalDay, 30);
  renderCalendarView();
}

function moveCalendarSelection(delta) {
  if (!latestCalendarData) return;
  const next = Math.max(1, Math.min(30, selectedCalDay + delta));
  const dayObj = latestCalendarData.days.find((d) => d.day === next);
  if (dayObj) updateCalendarDetail(dayObj);
}

function updateAchievementDetail(index) {
  const list = latestAchState?.items || [];
  if (list.length === 0) return;
  const idx = ((index % list.length) + list.length) % list.length;
  focusedAchIdx = idx;
  const ach = list[idx];

  const boxes = els.achGrid.querySelectorAll('.hm-ach-box');
  boxes.forEach((b, i) => b.classList.toggle('focused', i === idx));

  els.achDetailTitle.textContent = ach.title;
  els.achDetailStatus.hidden = false;
  els.achDetailStatus.className = `hm-status-badge ${ach.earned ? 'resolved' : 'open'}`;
  els.achDetailStatus.textContent = ach.earned ? 'Earned' : ach.progress || ach.category;
  els.achDetailDesc.textContent = `${ach.category} · ${ach.desc}`;
}

function renderAchievementsView() {
  const { total, earnedCount, items } = latestAchState;
  els.achCount.textContent = `${earnedCount} / ${total} Earned`;
  els.achGrid.innerHTML = '';

  items.forEach((ach, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `hm-ach-box${ach.earned ? ' earned' : ''}${idx === focusedAchIdx ? ' focused' : ''}`;
    btn.setAttribute('aria-label', `${ach.title} (${ach.earned ? 'Earned' : 'Locked'})`);

    const url = getAlmanacSpriteUrl(ach.sprite, !ach.earned);
    if (url) {
      const img = document.createElement('img');
      img.className = 'hm-ach-sprite';
      img.src = url;
      img.alt = '';
      btn.appendChild(img);
    }

    const title = document.createElement('span');
    title.className = 'hm-ach-box-title';
    title.textContent = ach.title;
    btn.appendChild(title);

    btn.addEventListener('mouseenter', () => updateAchievementDetail(idx));
    btn.addEventListener('focus', () => updateAchievementDetail(idx));
    btn.addEventListener('click', () => updateAchievementDetail(idx));
    els.achGrid.appendChild(btn);
  });

  if (items.length > 0) {
    updateAchievementDetail(Math.min(focusedAchIdx, items.length - 1));
  }
}

function runDevAction(fn) {
  const wram = wramBridge?.getWramView();
  const msg = fn(wram);
  if (wram) {
    const res = taskTracker.update(wram);
    latestTasks = res.entries;
    latestBerryState = powerBerryTracker.update(wram);
    latestAlmanacState = almanacTracker.update(wram);
    latestTownsfolkState = townsfolkTracker.update(wram);
    latestFlavorStats = flavorStatsTracker.update(wram);
    latestAchState = achievementTracker.update(wram, latestFlavorStats, {
      berryState: latestBerryState,
      almanacState: latestAlmanacState,
    });
  }
  showToast(msg);
}

function renderDevView() {
  if (devRendered) return;
  devRendered = true;

  const groups = [
    {
      title: 'Money & Supplies',
      actions: [
        { label: '+1,000G', sub: 'Add gold', run: (w) => devAddMoney(w, 1000) },
        { label: '+10,000G', sub: 'Add gold', run: (w) => devAddMoney(w, 10000) },
        { label: '+100,000G', sub: 'Add gold', run: (w) => devAddMoney(w, 100000) },
        { label: '+100 Lumber', sub: 'House upgrade wood', run: (w) => devAddWood(w, 100) },
        { label: '+100 Fodder', sub: 'Silo animal feed', run: (w) => devAddFodder(w, 100) },
      ],
    },
    {
      title: 'Livestock',
      actions: [
        { label: 'Gain Cow', sub: 'Add adult cow to Barn', run: (w) => devAddCow(w) },
        { label: 'Gain Chicken', sub: 'Add adult hen to Coop', run: (w) => devAddChicken(w) },
      ],
    },
    {
      title: 'Tools & Seeds',
      actions: [
        { label: 'Unlock All Tools', sub: 'All normal, Gold & gear in Shed', run: (w) => devUnlockAllTools(w) },
        { label: '99 Seeds & Feed', sub: 'All crop seeds + feed bags', run: (w) => devRefillSeedsAndFeed(w) },
      ],
    },
    {
      title: 'Player & Romance',
      actions: [
        { label: 'Restore Stamina', sub: 'Full bar + clear exhaustion', run: (w) => devRestoreStamina(w) },
        { label: 'Max Stamina (200)', sub: '200 stamina + 10/10 Berries', run: (w) => devMaxStamina(w) },
        { label: '+100 Hearts (All)', sub: 'All 5 bachelorettes', run: (w) => devBoostHearts(w, 100) },
      ],
    },
    {
      title: 'Calendar & Weather',
      actions: [
        { label: 'Set 6:00 AM', sub: 'Reset clock to morning', run: (w) => devSetMorning(w) },
        { label: 'Next Day (+1)', sub: 'Advance date & weekday', run: (w) => devNextDay(w) },
        { label: 'Set Sunny', sub: 'Today & tomorrow sunny', run: (w) => devSetWeather(w, 'sunny') },
        { label: 'Set Rain / Snow', sub: 'Today & tomorrow wet', run: (w) => devSetWeather(w, 'rain') },
      ],
    },
  ];

  els.devScroll.innerHTML = '';
  for (const grp of groups) {
    const sec = document.createElement('section');
    sec.className = 'hm-alm-section';
    sec.appendChild(makeSectionHead(grp.title));

    const grid = document.createElement('div');
    grid.className = 'hm-dev-grid';
    for (const act of grp.actions) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hm-dev-btn';
      const lbl = document.createElement('span');
      lbl.className = 'hm-dev-btn-label';
      lbl.textContent = act.label;
      const sub = document.createElement('span');
      sub.className = 'hm-dev-btn-sub';
      sub.textContent = act.sub;
      btn.append(lbl, sub);
      btn.addEventListener('click', () => runDevAction(act.run));
      grid.appendChild(btn);
    }
    sec.appendChild(grid);
    els.devScroll.appendChild(sec);
  }
}

function renderTasksView() {
  els.jsubActive.classList.toggle('active', journalSubTab === 'active');
  els.jsubPast.classList.toggle('active', journalSubTab === 'past');
  els.taskList.innerHTML = '';

  const allowedBuckets = journalSubTab === 'past' ? ['past'] : ['now', 'upcoming', 'curiosities'];
  const visibleEntries = latestTasks.filter((t) => allowedBuckets.includes(t.bucket));

  if (visibleEntries.length === 0) {
    selectedTaskId = null;
    els.taskCard.hidden = true;
    els.taskEmpty.hidden = false;
    els.taskEmpty.textContent =
      journalSubTab === 'past'
        ? 'No past notes recorded yet.'
        : 'Nothing active right now. Explore the farm, town, and crossroads to add notes!';
    return;
  }

  if (!visibleEntries.some((t) => t.id === selectedTaskId)) {
    selectedTaskId = visibleEntries[0].id;
  }

  for (const bucket of JOURNAL_BUCKETS) {
    if (!allowedBuckets.includes(bucket.id)) continue;
    const groupEntries = visibleEntries.filter((t) => t.bucket === bucket.id);
    if (groupEntries.length === 0) continue;

    const grp = document.createElement('div');
    grp.className = 'hm-journal-group';

    const head = document.createElement('div');
    head.className = 'hm-journal-group-head';
    const hTitle = document.createElement('span');
    hTitle.textContent = bucket.label;
    const hCount = document.createElement('span');
    hCount.className = 'hm-journal-group-count';
    hCount.textContent = String(groupEntries.length);
    head.append(hTitle, hCount);
    grp.appendChild(head);

    for (const entry of groupEntries) {
      const itemBtn = document.createElement('button');
      itemBtn.type = 'button';
      itemBtn.className = `hm-task-item${entry.id === selectedTaskId ? ' selected' : ''}`;

      const left = document.createElement('span');
      left.className = 'hm-journal-item-row';
      const dot = document.createElement('span');
      dot.className = `hm-journal-dot ${entry.status}`;
      dot.textContent =
        entry.status === 'resolved'
          ? '✓'
          : entry.status === 'ready'
            ? '!'
            : entry.kind === 'curiosity'
              ? '?'
              : '○';
      const titleSpan = document.createElement('span');
      titleSpan.className = 'hm-task-item-title';
      titleSpan.textContent = entry.title;
      left.append(dot, titleSpan);

      const metaSpan = document.createElement('span');
      metaSpan.className = `hm-task-item-meta ${entry.status}`;
      if (entry.kind === 'upcoming') {
        metaSpan.textContent = entry.badgeText;
      } else if (entry.steps.length > 0 && entry.status !== 'resolved') {
        const doneSteps = entry.steps.filter((s) => s.done).length;
        metaSpan.textContent = `${doneSteps}/${entry.steps.length}`;
      } else if (entry.status === 'resolved') {
        metaSpan.textContent = '✓';
      } else if (entry.status === 'ready') {
        metaSpan.textContent = '!';
      } else {
        metaSpan.textContent = '';
      }

      itemBtn.append(left, metaSpan);
      itemBtn.addEventListener('click', () => {
        selectedTaskId = entry.id;
        renderTasksView();
      });
      grp.appendChild(itemBtn);
    }

    els.taskList.appendChild(grp);
  }

  const activeEntry = latestTasks.find((t) => t.id === selectedTaskId) || latestTasks[0];
  renderTaskDetail(activeEntry);
}

function renderTaskDetail(entry) {
  els.taskEmpty.hidden = true;
  els.taskCard.hidden = false;

  romUi.setText(els.taskTitle, entry.title, { color: '#FFE66D', scale: 2 });

  if (entry.location) {
    els.journalLoc.hidden = false;
    els.journalLoc.textContent = entry.location;
  } else {
    els.journalLoc.hidden = true;
  }

  els.taskStatus.className = `hm-status-badge ${entry.status}`;
  els.taskStatus.textContent = entry.badgeText || entry.status;

  els.taskDesc.textContent = entry.description;

  if (entry.noteBanner) {
    els.turnInBanner.hidden = false;
    els.turnInTag.textContent =
      entry.status === 'ready'
        ? 'READY'
        : entry.kind === 'upcoming'
          ? 'UPCOMING'
          : 'NOTE';
    els.turnInText.textContent = entry.noteBanner;
  } else {
    els.turnInBanner.hidden = true;
    els.turnInText.textContent = '';
  }

  // Opt-in Hint toggle for Curiosities (zero-spoiler default!)
  if (entry.hint) {
    const shown = taskTracker.isHintShown(entry.id);
    els.hintWrap.hidden = false;
    els.btnToggleHint.textContent = shown ? 'Hide Hint' : 'Show Hint';
    els.hintText.hidden = !shown;
    els.hintText.textContent = entry.hint;
  } else {
    els.hintWrap.hidden = true;
    els.hintText.hidden = true;
    els.hintText.textContent = '';
  }

  // Checklists only for explicit multi-step guidelines
  if (entry.steps && entry.steps.length > 0) {
    els.stepsLabel.hidden = false;
    els.stepList.hidden = false;
    els.stepList.innerHTML = '';
    for (const step of entry.steps) {
      const li = document.createElement('li');
      li.className = `hm-step-row${step.done ? ' done' : ''}`;

      const left = document.createElement('span');
      left.className = 'hm-step-left';

      const check = document.createElement('span');
      check.className = 'hm-check';
      check.textContent = step.done ? '✓' : '';

      const txt = document.createElement('span');
      txt.className = 'hm-step-text';
      txt.textContent = step.label;

      left.append(check, txt);
      li.appendChild(left);

      if (step.progress) {
        const prog = document.createElement('span');
        prog.className = 'hm-step-progress';
        prog.textContent = step.progress;
        li.appendChild(prog);
      }

      els.stepList.appendChild(li);
    }
  } else {
    els.stepsLabel.hidden = true;
    els.stepList.hidden = true;
    els.stepList.innerHTML = '';
  }
}

async function openJournalMenu(tabId = null) {
  if (!emulator) return;
  const targetTab = tabId ?? (hasSelectedTabInSession ? lastChosenTab : 'tasks');
  stopListening();
  pendingLoadConfirmSlot = null;

  if (wramBridge && !wramBridge.isLocked()) {
    await wramBridge.ensureLocked();
  }
  const wram = wramBridge?.getWramView();
  if (wram) {
    const res = taskTracker.update(wram);
    latestTasks = res.entries;
    latestBerryState = powerBerryTracker.update(wram);
    latestAlmanacState = almanacTracker.update(wram);
    latestTownsfolkState = townsfolkTracker.update(wram);
    latestFlavorStats = flavorStatsTracker.update(wram);
    latestAchState = achievementTracker.update(wram, latestFlavorStats, {
      berryState: latestBerryState,
      almanacState: latestAlmanacState,
    });
    calViewYear = wram[0x011f18];
    calViewSeason = wram[0x011f19];
    selectedCalDay = Math.max(1, Math.min(30, wram[0x011f1b] || 1));
  }

  taskTracker.clearUnread();
  els.journalAlertDot.hidden = true;

  pauseForOverlay();
  menuState = 'journal';
  els.modalBackdrop.hidden = false;
  els.keybindsMenu.hidden = true;
  els.mapMenu.hidden = true;
  els.journalMenu.hidden = false;
  els.summaryMenu.hidden = true;
  els.btnJournal.classList.add('active');
  els.btnOptions.classList.toggle('active', targetTab === 'settings');
  els.btnMap.classList.remove('active');

  setJournalTab(targetTab);
}

function showPinTooltip(pin, pinEl) {
  const pctX = (pin.x / lastRenderedMapMeta.pixelW) * 100;
  const pctY = (pin.y / lastRenderedMapMeta.pixelH) * 100;
  const color =
    pin.kind === 'player'
      ? '#FFE033'
      : pin.kind === 'girl'
        ? '#FF9AC6'
        : pin.kind === 'animal'
          ? '#C5E89B'
          : '#FFFFFF';

  romUi.setText(els.mapTooltip, pin.name, { color, scale: 2 });
  els.mapTooltip.style.left = `${Math.min(Math.max(pctX, 8), 92)}%`;
  els.mapTooltip.style.top = `${pctY}%`;
  els.mapTooltip.classList.toggle('below', pctY < 14);
  els.mapTooltip.hidden = false;
  pinEl.classList.add('hovered');
}

function hidePinTooltip() {
  els.mapTooltip.hidden = true;
  for (const el of els.pinsLayer.querySelectorAll('.hm-pin.hovered')) {
    el.classList.remove('hovered');
  }
}

function renderMapPins(pins, pixelW, pixelH) {
  els.pinsLayer.innerHTML = '';
  hidePinTooltip();

  for (const pin of pins) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `hm-pin kind-${pin.kind}`;
    btn.style.left = `${(pin.x / pixelW) * 100}%`;
    btn.style.top = `${(pin.y / pixelH) * 100}%`;
    btn.setAttribute('aria-label', pin.name);

    if (pin.kind === 'player' && typeof pin.dir === 'number') {
      const arrow = document.createElement('span');
      arrow.className = `hm-player-dir dir-${pin.dir}`;
      btn.appendChild(arrow);
    }

    btn.addEventListener('mouseenter', () => showPinTooltip(pin, btn));
    btn.addEventListener('mouseleave', hidePinTooltip);
    btn.addEventListener('focus', () => showPinTooltip(pin, btn));
    btn.addEventListener('blur', hidePinTooltip);
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      showPinTooltip(pin, btn);
    });

    els.pinsLayer.appendChild(btn);
  }
}

async function openAreaMap() {
  if (!emulator || !wramBridge) return;
  stopListening();

  // Lock WRAM BEFORE pausing so RetroArch can answer the initial READ_CORE_MEMORY probe if needed
  if (!wramBridge.isLocked()) {
    await wramBridge.ensureLocked();
  }

  pauseForOverlay();
  menuState = 'map';
  renderStaticSnesMenuLabels();

  els.modalBackdrop.hidden = false;
  els.keybindsMenu.hidden = true;
  els.mapMenu.hidden = false;
  els.journalMenu.hidden = true;
  els.summaryMenu.hidden = true;
  els.btnMap.classList.add('active');
  els.btnOptions.classList.remove('active');
  els.btnJournal.classList.remove('active');

  // Wait one frame for .hm-map-body layout so we can fit the rendered map cleanly
  await new Promise((r) => requestAnimationFrame(r));

  const wram = wramBridge.getWramView();
  const meta = wram ? mapRenderer.renderCurrentMapToCanvas(els.mapCanvas, wram) : null;

  if (!meta) {
    lastRenderedMapMeta = null;
    els.mapFrame.hidden = true;
    els.mapMessage.hidden = false;
    romUi.setText(els.mapTitle, 'Area Map', { color: '#FFE66D', scale: 2 });
    const msg = wram ? 'No area map on this screen' : 'Waiting for game memory...';
    romUi.setText(els.mapMessage, msg, { color: '#FFFFFF', scale: 2 });
    return;
  }

  lastRenderedMapMeta = meta;
  els.mapMessage.hidden = true;
  els.mapFrame.hidden = false;
  romUi.setText(els.mapTitle, meta.name, { color: '#FFE66D', scale: 2 });
  fitMapFrame(meta.pixelW, meta.pixelH);

  const pins = readMapPins(wram, meta.pixelW, meta.pixelH);
  renderMapPins(pins, meta.pixelW, meta.pixelH);
}

function makeSummaryCard(title) {
  const card = document.createElement('div');
  card.className = 'hm-sum-card';
  const h = document.createElement('div');
  h.className = 'hm-sum-card-title';
  h.textContent = title;
  card.appendChild(h);
  return card;
}

function addSummaryRow(grid, label, value, cls = '') {
  const row = document.createElement('div');
  row.className = `hm-sum-row${cls ? ` ${cls}` : ''}`;
  const l = document.createElement('span');
  l.textContent = label;
  const v = document.createElement('strong');
  v.textContent = value;
  row.append(l, v);
  grid.appendChild(row);
}

function openDaySummary(summary) {
  if (!emulator || !summary) return;
  stopListening();
  pauseForOverlay();

  menuState = 'summary';
  renderStaticSnesMenuLabels();
  els.summaryDates.textContent = `${summary.finishedDate}  →  ${summary.newDate}`;
  els.summaryBody.innerHTML = '';

  // 1. Earnings & Shipping Card
  const earnCard = makeSummaryCard('Earnings & Shipping');
  const earnGrid = document.createElement('div');
  earnGrid.className = 'hm-sum-grid';
  const gSign = summary.goldDelta > 0 ? '+' : '';
  addSummaryRow(
    earnGrid,
    'Net Gold Change',
    `${gSign}${summary.goldDelta.toLocaleString()}G`,
    summary.goldDelta > 0 ? 'positive' : summary.goldDelta < 0 ? 'warn' : '',
  );
  if (summary.shippingPayout > 0) {
    addSummaryRow(earnGrid, 'Shipping Box Payout', `+${summary.shippingPayout.toLocaleString()}G`, 'positive');
  }
  addSummaryRow(earnGrid, 'Current Gold', `${summary.newGold.toLocaleString()}G`);
  earnCard.appendChild(earnGrid);

  const allShipped = [...summary.cropsShipped, ...summary.otherShipped];
  if (allShipped.length > 0) {
    const pills = document.createElement('div');
    pills.className = 'hm-sum-pills';
    for (const s of allShipped) {
      const p = document.createElement('span');
      p.className = 'hm-sum-pill highlight';
      p.textContent = `${s.name} ×${s.count}`;
      pills.appendChild(p);
    }
    earnCard.appendChild(pills);
  }
  els.summaryBody.appendChild(earnCard);

  // 2. Farm & Animals Card
  const care = summary.care;
  const hasFarmActivity =
    care.cowsTotal > 0 ||
    care.hensTotal > 0 ||
    summary.woodDelta > 0 ||
    summary.fodderDelta > 0 ||
    summary.molesDug > 0 ||
    summary.treasuresDug > 0 ||
    summary.overnightNotes.length > 0;

  if (hasFarmActivity) {
    const farmCard = makeSummaryCard('Farm & Animals');
    const farmGrid = document.createElement('div');
    farmGrid.className = 'hm-sum-grid';
    if (care.cowsTotal > 0) {
      addSummaryRow(farmGrid, 'Cows Fed', `${care.cowsFed} / ${care.cowsTotal}`);
      addSummaryRow(farmGrid, 'Cows Brushed', `${care.cowsBrushed} / ${care.cowsTotal}`);
      addSummaryRow(farmGrid, 'Cows Pet', `${care.cowsPet} / ${care.cowsTotal}`);
      if (care.cowsAdult > 0) addSummaryRow(farmGrid, 'Cows Milked', `${care.cowsMilked} / ${care.cowsAdult}`);
    }
    if (care.hensTotal > 0) {
      addSummaryRow(farmGrid, 'Chickens Fed', `${care.hensFed} / ${care.hensAdultCoop}`);
    }
    if (summary.woodDelta > 0) addSummaryRow(farmGrid, 'Lumber Gathered', `+${summary.woodDelta}`, 'positive');
    if (summary.fodderDelta > 0) addSummaryRow(farmGrid, 'Fodder Stored', `+${summary.fodderDelta}`, 'positive');
    if (summary.molesDug > 0) addSummaryRow(farmGrid, 'Moles Dug Up', `${summary.molesDug}`);
    if (summary.treasuresDug > 0) addSummaryRow(farmGrid, 'Treasures Dug', `${summary.treasuresDug}`);
    if (farmGrid.children.length > 0) farmCard.appendChild(farmGrid);

    if (summary.overnightNotes.length > 0) {
      const pills = document.createElement('div');
      pills.className = 'hm-sum-pills';
      for (const note of summary.overnightNotes) {
        const p = document.createElement('span');
        const isWarn = /sick|cranky/i.test(note);
        p.className = `hm-sum-pill${isWarn ? ' alert' : ' highlight'}`;
        p.textContent = note;
        pills.appendChild(p);
      }
      farmCard.appendChild(pills);
    }
    els.summaryBody.appendChild(farmCard);
  }

  // 3. Town, Weather & Highlights Card
  const townCard = makeSummaryCard('Town, Weather & Highlights');
  const wGrid = document.createElement('div');
  wGrid.className = 'hm-sum-grid';
  addSummaryRow(wGrid, 'Today', `${summary.todayWeather.icon} ${summary.todayWeather.label}`);
  addSummaryRow(wGrid, 'Tomorrow', `${summary.tomorrowWeather.icon} ${summary.tomorrowWeather.label}`);
  townCard.appendChild(wGrid);

  if (summary.relations.length > 0) {
    const pills = document.createElement('div');
    pills.className = 'hm-sum-pills';
    for (const r of summary.relations) {
      const parts = [r.name];
      if (r.delta > 0) parts.push(`+${r.delta}`);
      const tags = [];
      if (r.spoken) tags.push('Spoken');
      if (r.gifted) tags.push('Gifted');
      if (tags.length > 0) parts.push(`(${tags.join(', ')})`);
      const p = document.createElement('span');
      p.className = 'hm-sum-pill';
      p.textContent = parts.join(' ');
      pills.appendChild(p);
    }
    townCard.appendChild(pills);
  }

  if (summary.highlights.length > 0) {
    const pills = document.createElement('div');
    pills.className = 'hm-sum-pills';
    for (const h of summary.highlights) {
      const p = document.createElement('span');
      p.className = 'hm-sum-pill highlight';
      p.textContent = `★ ${h.text}`;
      pills.appendChild(p);
    }
    townCard.appendChild(pills);
  }
  els.summaryBody.appendChild(townCard);

  els.modalBackdrop.hidden = false;
  els.keybindsMenu.hidden = true;
  els.mapMenu.hidden = true;
  els.journalMenu.hidden = true;
  els.summaryMenu.hidden = false;
  els.btnOptions.classList.remove('active');
  els.btnMap.classList.remove('active');
  els.btnJournal.classList.remove('active');
  clearDangerConfirm();
  updateStartHintsOverlay();
  els.btnSummaryOk.focus();
}

function closeMenus() {
  stopListening();
  hidePinTooltip();
  menuState = 'closed';
  els.modalBackdrop.hidden = true;
  els.keybindsMenu.hidden = true;
  els.mapMenu.hidden = true;
  els.journalMenu.hidden = true;
  els.summaryMenu.hidden = true;
  els.btnOptions.classList.remove('active');
  els.btnMap.classList.remove('active');
  els.btnJournal.classList.remove('active');
  clearDangerConfirm();
  updateStartHintsOverlay();

  if (emulator && !pausedBeforeMenu && isPaused) {
    emulator.resume();
    isPaused = false;
    els.btnPause.textContent = 'Pause';
  }
  els.canvas.focus();
}

// Capture-phase keyboard handler: intercepts ESC, Map hotkey & menu input BEFORE RetroArch sees it!
window.addEventListener(
  'keydown',
  (e) => {
    if (!emulator) return;

    // Block all RetroArch / browser F-key menus except F5 (our Quick Save).
    if (/^F([1-4]|6|7|8|9|10|11|12)$/.test(e.code)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }

    // Track currently held movement keys for Always Sprint
    const moveRa = eventCodeToRetroArchKey(e.code);
    if (
      moveRa &&
      (moveRa === bindings.keys.up ||
        moveRa === bindings.keys.down ||
        moveRa === bindings.keys.left ||
        moveRa === bindings.keys.right)
    ) {
      heldMoveKeys.add(moveRa);
    }

    // 1. Rebinding a keyboard slot
    if (listeningTarget?.mode === 'key') {
      e.preventDefault();
      e.stopImmediatePropagation();

      if (e.code === 'Escape') {
        stopListening();
        renderKeybindRows();
        return;
      }

      const raKey = eventCodeToRetroArchKey(e.code);
      if (raKey) {
        const actionId = listeningTarget.actionId;
        stopListening();
        bindings.keys[actionId] = raKey;
        saveBindings(bindings);
        applyBindingsLive(emulator, bindings, getActivePadIndex(), { inGameplay: hasEnteredGameplay });
        renderStaticSnesMenuLabels();
        updateStartHintsOverlay();
        renderKeybindRows();
      }
      return;
    }

    // 2. Summary modal closes with Enter / Space / Escape
    if (menuState === 'summary' && (e.code === 'Enter' || e.code === 'Space' || e.code === 'Escape')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      closeMenus();
      return;
    }

    // 2. ESC key navigation
    if (e.code === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();

      if (listeningTarget) {
        stopListening();
        renderKeybindRows();
      } else if (menuState === 'keybinds') {
        openJournalMenu('settings');
      } else if (menuState === 'map' || menuState === 'journal' || menuState === 'summary') {
        closeMenus();
      } else {
        openJournalMenu('settings');
      }
      return;
    }

    // 3. Quick Save (F5) hotkey while playing (no Quick Load shortcut to prevent accidental loads)
    if (menuState === 'closed' && !e.repeat) {
      if (e.code === 'F5') {
        e.preventDefault();
        e.stopImmediatePropagation();
        doQuickSave();
        return;
      }
    }

    // 4. Area Map (M), Main Menu (Tab), Journal (J), & Player (C) hotkeys
    const pressedRaKey = eventCodeToRetroArchKey(e.code);
    const mapKey = bindings.keys.map || 'm';
    if (pressedRaKey && mapKey !== 'nul' && pressedRaKey === mapKey && (menuState === 'closed' || menuState === 'map')) {
      if (!e.repeat) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (menuState === 'map') closeMenus();
        else openAreaMap();
      }
      return;
    }

    const journalKey = bindings.keys.journal || 'tab';
    if (pressedRaKey && journalKey !== 'nul' && pressedRaKey === journalKey && (menuState === 'closed' || menuState === 'journal')) {
      if (!e.repeat) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (menuState === 'journal') closeMenus();
        else openJournalMenu();
      }
      return;
    }

    const openJournalKey = bindings.keys.open_journal || 'j';
    if (pressedRaKey && openJournalKey !== 'nul' && pressedRaKey === openJournalKey && (menuState === 'closed' || menuState === 'journal')) {
      if (!e.repeat) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (menuState === 'journal' && activeJournalTab === 'tasks') closeMenus();
        else openJournalMenu('tasks');
      }
      return;
    }

    const openPlayerKey = bindings.keys.open_player || 'c';
    if (pressedRaKey && openPlayerKey !== 'nul' && pressedRaKey === openPlayerKey && (menuState === 'closed' || menuState === 'journal')) {
      if (!e.repeat) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (menuState === 'journal' && activeJournalTab === 'player') closeMenus();
        else openJournalMenu('player');
      }
      return;
    }

    const toggleTargetKey = bindings.keys.toggle_target || 't';
    if (pressedRaKey && toggleTargetKey !== 'nul' && pressedRaKey === toggleTargetKey && menuState === 'closed') {
      if (!e.repeat) {
        e.preventDefault();
        e.stopImmediatePropagation();
        toggleTileTarget();
      }
      return;
    }

    // Sprint Mode = Toggle: tap Run/Cancel key once during free-walk to latch sprint on/off
    const runKey = bindings.keys.b || 'shift';
    if (
      sprintMode === 'toggle' &&
      pressedRaKey &&
      runKey !== 'nul' &&
      pressedRaKey === runKey &&
      isFreeWalkState()
    ) {
      if (!e.repeat) {
        sprintLatched = !sprintLatched;
        setSyntheticRunHeld(sprintLatched);
        showToast(sprintLatched ? 'Sprint: ON' : 'Sprint: OFF');
      }
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }

    // 5. Navigation inside Journal Menu (Power Berries grid + tab switching)
    if (menuState === 'journal') {
      if (e.code === 'KeyW') {
        e.preventDefault();
        e.stopImmediatePropagation();
        const nextIdx = (JOURNAL_TABS.indexOf(activeJournalTab) + 1) % JOURNAL_TABS.length;
        setJournalTab(JOURNAL_TABS[nextIdx], { userInitiated: true });
        return;
      }
      if (e.code === 'KeyQ') {
        e.preventDefault();
        e.stopImmediatePropagation();
        const prevIdx = (JOURNAL_TABS.indexOf(activeJournalTab) - 1 + JOURNAL_TABS.length) % JOURNAL_TABS.length;
        setJournalTab(JOURNAL_TABS[prevIdx], { userInitiated: true });
        return;
      }

      if (activeJournalTab === 'berries') {
        let nextBerry = focusedBerryIdx;
        if (e.code === 'ArrowRight') nextBerry = (focusedBerryIdx + 1) % 10;
        else if (e.code === 'ArrowLeft') nextBerry = (focusedBerryIdx + 9) % 10;
        else if (e.code === 'ArrowDown') nextBerry = (focusedBerryIdx + 5) % 10;
        else if (e.code === 'ArrowUp') nextBerry = (focusedBerryIdx + 5) % 10;
        if (nextBerry !== focusedBerryIdx) {
          e.preventDefault();
          e.stopImmediatePropagation();
          updateBerryHint(nextBerry);
          return;
        }
      } else if (activeJournalTab === 'calendar') {
        if (e.code === 'ArrowRight') { e.preventDefault(); e.stopImmediatePropagation(); moveCalendarSelection(1); return; }
        if (e.code === 'ArrowLeft')  { e.preventDefault(); e.stopImmediatePropagation(); moveCalendarSelection(-1); return; }
        if (e.code === 'ArrowDown')  { e.preventDefault(); e.stopImmediatePropagation(); moveCalendarSelection(7); return; }
        if (e.code === 'ArrowUp')    { e.preventDefault(); e.stopImmediatePropagation(); moveCalendarSelection(-7); return; }
      } else if (activeJournalTab === 'achievements') {
        if (e.code === 'ArrowRight') { e.preventDefault(); e.stopImmediatePropagation(); updateAchievementDetail(focusedAchIdx + 1); return; }
        if (e.code === 'ArrowLeft')  { e.preventDefault(); e.stopImmediatePropagation(); updateAchievementDetail(focusedAchIdx - 1); return; }
        if (e.code === 'ArrowDown')  { e.preventDefault(); e.stopImmediatePropagation(); updateAchievementDetail(focusedAchIdx + 7); return; }
        if (e.code === 'ArrowUp')    { e.preventDefault(); e.stopImmediatePropagation(); updateAchievementDetail(focusedAchIdx - 7); return; }
      } else {
        if (e.code === 'ArrowRight') {
          e.preventDefault();
          e.stopImmediatePropagation();
          const nextIdx = (JOURNAL_TABS.indexOf(activeJournalTab) + 1) % JOURNAL_TABS.length;
          setJournalTab(JOURNAL_TABS[nextIdx], { userInitiated: true });
          return;
        }
        if (e.code === 'ArrowLeft') {
          e.preventDefault();
          e.stopImmediatePropagation();
          const prevIdx = (JOURNAL_TABS.indexOf(activeJournalTab) - 1 + JOURNAL_TABS.length) % JOURNAL_TABS.length;
          setJournalTab(JOURNAL_TABS[prevIdx], { userInitiated: true });
          return;
        }
      }
    }

    // 6. While any SNES modal is open, block keys from leaking into the emulator
    if (menuState !== 'closed') {
      e.stopImmediatePropagation();
      return;
    }

    // 5. Prevent arrows/space from scrolling page while playing
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
      if (document.activeElement === els.canvas || document.activeElement === document.body) {
        e.preventDefault();
      }
    }
  },
  true,
);

window.addEventListener(
  'keyup',
  (e) => {
    if (!emulator) return;
    if (/^F([1-4]|6|7|8|9|10|11|12)$/.test(e.code)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    const mapKey = bindings.keys.map || 'm';
    const journalKey = bindings.keys.journal || 'tab';
    const openJournalKey = bindings.keys.open_journal || 'j';
    const openPlayerKey = bindings.keys.open_player || 'c';
    const toggleTargetKey = bindings.keys.toggle_target || 't';
    const runKey = bindings.keys.b || 'shift';
    const releasedRaKey = eventCodeToRetroArchKey(e.code);
    if (releasedRaKey) heldMoveKeys.delete(releasedRaKey);
    if (
      menuState !== 'closed' ||
      e.code === 'Escape' ||
      (sprintMode === 'toggle' && releasedRaKey && releasedRaKey === runKey && isFreeWalkState()) ||
      (releasedRaKey &&
        (releasedRaKey === mapKey ||
          releasedRaKey === journalKey ||
          releasedRaKey === openJournalKey ||
          releasedRaKey === openPlayerKey ||
          releasedRaKey === toggleTargetKey))
    ) {
      e.stopImmediatePropagation();
    }
  },
  true,
);

// Unified controller focus helper for menus, lists, settings, keybinds & dev tab
const padFocusIdxByContext = {};
const padRepeatState = { dir: null, nextAt: 0 };
let uiPadPrevConfirm = false;
let uiPadPrevAltL = false;
let uiPadPrevAltR = false;
let uiPadPrevMapBack = false;

function clearPadFocusVisuals() {
  document.querySelectorAll('.hm-pad-focus').forEach((el) => el.classList.remove('hm-pad-focus'));
}

function getFocusableElementsForContext(ctx) {
  if (ctx === 'settings') {
    return Array.from(
      els.panelSettings.querySelectorAll(
        '#hm-btn-keybinds, #hm-btn-summary-toggle, #hm-btn-sprint-toggle, #hm-btn-target-toggle, #hm-vol-master, #hm-btn-music-mute, .hm-qsave-btn:not(:disabled), #hm-btn-reset-progress, #hm-btn-wipe-all',
      ),
    ).filter((el) => !el.hidden && el.offsetParent !== null);
  }
  if (ctx === 'keybinds') {
    return Array.from(
      els.keybindsMenu.querySelectorAll('.hm-bind-btn:not(:disabled), #hm-btn-kb-reset, #hm-btn-kb-back'),
    ).filter((el) => !el.hidden && el.offsetParent !== null);
  }
  if (ctx === 'graphics') {
    return Array.from(
      els.panelGraphics.querySelectorAll('#hm-btn-gfx-reset, [data-gfx-key]:not(:disabled)'),
    ).filter((el) => !el.hidden && el.offsetParent !== null);
  }
  if (ctx === 'dev') {
    return Array.from(els.panelDev.querySelectorAll('.hm-dev-btn:not(:disabled)'));
  }
  if (ctx === 'player') {
    return Array.from(els.panelPlayer.querySelectorAll('button:not(:disabled), [role="button"]'))
      .filter((el) => !el.hidden && el.offsetParent !== null);
  }
  if (ctx === 'almanac') {
    return Array.from(els.panelAlmanac.querySelectorAll('.hm-alm-filter'));
  }
  return [];
}

function setPadFocusIndex(ctx, idx) {
  const list = getFocusableElementsForContext(ctx);
  clearPadFocusVisuals();
  if (list.length === 0) return null;
  const clamped = ((idx % list.length) + list.length) % list.length;
  padFocusIdxByContext[ctx] = clamped;
  const target = list[clamped];
  target.classList.add('hm-pad-focus');
  try {
    target.scrollIntoView({ block: 'nearest', behavior: 'auto' });
  } catch {
    // Ignore scroll errors
  }
  return target;
}

function getFocusedPadElement(ctx) {
  const list = getFocusableElementsForContext(ctx);
  if (list.length === 0) return null;
  const cur = padFocusIdxByContext[ctx] ?? 0;
  const clamped = ((cur % list.length) + list.length) % list.length;
  padFocusIdxByContext[ctx] = clamped;
  return list[clamped];
}

function stepJournalTaskSelection(delta) {
  const items = Array.from(els.taskList.querySelectorAll('.hm-task-item'));
  if (items.length === 0) return;
  let curIdx = items.findIndex((b) => b.classList.contains('selected'));
  if (curIdx < 0) curIdx = 0;
  const nextIdx = Math.max(0, Math.min(items.length - 1, curIdx + delta));
  const nextBtn = items[nextIdx];
  if (nextBtn) {
    nextBtn.click();
    // Re-query after renderTasksView() replaces DOM
    const fresh = els.taskList.querySelector('.hm-task-item.selected');
    if (fresh) {
      fresh.scrollIntoView({ block: 'nearest', behavior: 'auto' });
    }
  }
}

function adjustVolumeFromPad(delta) {
  const next = Math.max(0, Math.min(100, masterVolumePct + delta));
  if (next === masterVolumePct) return;
  masterVolumePct = next;
  if (masterVolumePct > 0 && isMuted) {
    isMuted = false;
    els.btnMute.textContent = 'Mute';
  }
  saveMasterVolumePref(masterVolumePct);
  applyAudioVolume();
  if (els.volMaster) els.volMaster.value = String(masterVolumePct);
  if (els.volMasterVal) els.volMasterVal.textContent = isMuted ? 'Muted' : `${masterVolumePct}%`;
}

function computeRepeatDirection(left, right, up, down) {
  const dir = up ? 'up' : down ? 'down' : left ? 'left' : right ? 'right' : null;
  const now = performance.now();
  if (!dir) {
    padRepeatState.dir = null;
    padRepeatState.nextAt = 0;
    return null;
  }
  if (padRepeatState.dir !== dir) {
    padRepeatState.dir = dir;
    padRepeatState.nextAt = now + 320;
    return dir;
  }
  if (now >= padRepeatState.nextAt) {
    padRepeatState.nextAt = now + 95;
    return dir;
  }
  return null;
}

function getVisibleJournalTabs() {
  const params = new URLSearchParams(window.location.search);
  return params.get('dev') === '1'
    ? JOURNAL_TABS
    : JOURNAL_TABS.filter((t) => t !== 'dev');
}

// Poll controller shortcuts & full menu navigation
function pollUiGamepadShortcut() {
  if (emulator && !listeningTarget) {
    const pads = Array.from(navigator.getGamepads?.() ?? []).filter(Boolean);

    // 1. Area Map shortcut (R1 / RB default)
    if (bindings.btns.map && bindings.btns.map !== 'nul') {
      const idx = parseInt(bindings.btns.map, 10);
      if (!Number.isNaN(idx)) {
        const isDown = pads.some((p) => p.buttons[idx]?.pressed);
        if (isDown && !uiPadPrevMap && (menuState === 'closed' || menuState === 'map')) {
          if (menuState === 'map') closeMenus();
          else openAreaMap();
        }
        uiPadPrevMap = isDown;
      }
    }

    // 2. Main Menu shortcut (Start default — opens Player tab after gameplay starts)
    const journalBtnStr =
      bindings.btns.journal && bindings.btns.journal !== 'nul'
        ? bindings.btns.journal
        : (bindings.btns.start || '9');
    if (hasEnteredGameplay && journalBtnStr && journalBtnStr !== 'nul') {
      const idx = parseInt(journalBtnStr, 10);
      if (!Number.isNaN(idx)) {
        const isDown = pads.some((p) => p.buttons[idx]?.pressed);
        if (isDown && !uiPadPrevJournal && (menuState === 'closed' || menuState === 'journal' || menuState === 'map')) {
          if (menuState === 'closed') openJournalMenu('player');
          else closeMenus();
        }
        uiPadPrevJournal = isDown;
      }
    } else {
      uiPadPrevJournal = false;
    }

    // 3. Direct Journal shortcut (unbound on controller by default)
    if (bindings.btns.open_journal && bindings.btns.open_journal !== 'nul') {
      const idx = parseInt(bindings.btns.open_journal, 10);
      if (!Number.isNaN(idx)) {
        const isDown = pads.some((p) => p.buttons[idx]?.pressed);
        if (isDown && !uiPadPrevOpenJournal && menuState === 'closed') {
          openJournalMenu('tasks');
        }
        uiPadPrevOpenJournal = isDown;
      }
    }

    // 4. Direct Player shortcut (L1 / LB default — only opens when menu is closed so L1 switches tabs inside menu!)
    if (bindings.btns.open_player && bindings.btns.open_player !== 'nul') {
      const idx = parseInt(bindings.btns.open_player, 10);
      if (!Number.isNaN(idx)) {
        const isDown = pads.some((p) => p.buttons[idx]?.pressed);
        if (isDown && !uiPadPrevOpenPlayer && menuState === 'closed') {
          openJournalMenu('player');
        }
        uiPadPrevOpenPlayer = isDown;
      }
    }

    // 5. Tile Target toggle shortcut (Select / View default)
    if (bindings.btns.toggle_target && bindings.btns.toggle_target !== 'nul') {
      const idx = parseInt(bindings.btns.toggle_target, 10);
      if (!Number.isNaN(idx)) {
        const isDown = pads.some((p) => p.buttons[idx]?.pressed);
        if (isDown && !uiPadPrevToggleTarget && menuState === 'closed') {
          toggleTileTarget();
        }
        uiPadPrevToggleTarget = isDown;
      }
    }

    // 6. Full menu navigation inside Journal Menu, Keybinds, Map & Day Summary
    if (menuState === 'journal' && pads.length > 0) {
      const p = pads[0];
      const left = Boolean(p.buttons[14]?.pressed || (p.axes?.[0] ?? 0) < -0.55);
      const right = Boolean(p.buttons[15]?.pressed || (p.axes?.[0] ?? 0) > 0.55);
      const up = Boolean(p.buttons[12]?.pressed || (p.axes?.[1] ?? 0) < -0.55);
      const down = Boolean(p.buttons[13]?.pressed || (p.axes?.[1] ?? 0) > 0.55);
      const lb = Boolean(p.buttons[4]?.pressed);
      const rb = Boolean(p.buttons[5]?.pressed);
      const confirmIdx = Number.isNaN(parseInt(bindings.btns.a, 10)) ? 1 : parseInt(bindings.btns.a, 10);
      const backIdx = Number.isNaN(parseInt(bindings.btns.b, 10)) ? 0 : parseInt(bindings.btns.b, 10);
      const confirm = Boolean(p.buttons[confirmIdx]?.pressed);
      const back = Boolean(p.buttons[backIdx]?.pressed);
      const xBtn = Boolean(p.buttons[2]?.pressed);
      const yBtn = Boolean(p.buttons[3]?.pressed);

      const tabs = getVisibleJournalTabs();
      const repDir = computeRepeatDirection(left, right, up, down);

      if (lb && !uiPadNavPrev.lb) {
        clearPadFocusVisuals();
        const prevIdx = (tabs.indexOf(activeJournalTab) - 1 + tabs.length) % tabs.length;
        setJournalTab(tabs[prevIdx], { userInitiated: true });
      } else if (rb && !uiPadNavPrev.rb) {
        clearPadFocusVisuals();
        const nextIdx = (tabs.indexOf(activeJournalTab) + 1) % tabs.length;
        setJournalTab(tabs[nextIdx], { userInitiated: true });
      } else if (back && !uiPadNavPrev.back) {
        clearPadFocusVisuals();
        closeMenus();
      } else if (activeJournalTab === 'tasks') {
        clearPadFocusVisuals();
        if (repDir === 'down') stepJournalTaskSelection(1);
        else if (repDir === 'up') stepJournalTaskSelection(-1);
        else if (repDir === 'left' && journalSubTab !== 'active') {
          journalSubTab = 'active';
          renderTasksView();
        } else if (repDir === 'right' && journalSubTab !== 'past') {
          journalSubTab = 'past';
          renderTasksView();
        } else if (confirm && !uiPadPrevConfirm && !els.hintWrap.hidden && els.btnToggleHint) {
          els.btnToggleHint.click();
        }
      } else if (activeJournalTab === 'berries') {
        clearPadFocusVisuals();
        if (repDir === 'right') updateBerryHint((focusedBerryIdx + 1) % 10);
        else if (repDir === 'left') updateBerryHint((focusedBerryIdx + 9) % 10);
        else if (repDir === 'down' || repDir === 'up') updateBerryHint((focusedBerryIdx + 5) % 10);
      } else if (activeJournalTab === 'calendar') {
        clearPadFocusVisuals();
        if (repDir === 'right') moveCalendarSelection(1);
        else if (repDir === 'left') moveCalendarSelection(-1);
        else if (repDir === 'down') moveCalendarSelection(7);
        else if (repDir === 'up') moveCalendarSelection(-7);
        else if (xBtn && !uiPadPrevAltL && els.calPrev) els.calPrev.click();
        else if (yBtn && !uiPadPrevAltR && els.calNext) els.calNext.click();
      } else if (activeJournalTab === 'achievements') {
        clearPadFocusVisuals();
        if (repDir === 'right') updateAchievementDetail(focusedAchIdx + 1);
        else if (repDir === 'left') updateAchievementDetail(focusedAchIdx - 1);
        else if (repDir === 'down') updateAchievementDetail(focusedAchIdx + 7);
        else if (repDir === 'up') updateAchievementDetail(focusedAchIdx - 7);
        const focusedAch = els.achGrid.querySelector('.hm-ach-box.focused');
        if (focusedAch) focusedAch.scrollIntoView({ block: 'nearest', behavior: 'auto' });
      } else if (activeJournalTab === 'townsfolk') {
        clearPadFocusVisuals();
        if (repDir === 'down') els.townsfolkScroll.scrollTop += 110;
        else if (repDir === 'up') els.townsfolkScroll.scrollTop -= 110;
      } else if (activeJournalTab === 'farm') {
        clearPadFocusVisuals();
        if (repDir === 'down') els.farmScroll.scrollTop += 110;
        else if (repDir === 'up') els.farmScroll.scrollTop -= 110;
      } else if (activeJournalTab === 'almanac') {
        clearPadFocusVisuals();
        if (repDir === 'down') els.almanacScroll.scrollTop += 120;
        else if (repDir === 'up') els.almanacScroll.scrollTop -= 120;
        else if (repDir === 'right' || repDir === 'left') {
          const filters = els.almanacFilterBtns;
          if (filters.length > 0) {
            const cur = Math.max(0, filters.findIndex((b) => b.classList.contains('active')));
            const nxt = (cur + (repDir === 'right' ? 1 : filters.length - 1)) % filters.length;
            filters[nxt].click();
          }
        }
      } else if (activeJournalTab === 'player') {
        if (repDir === 'down' || repDir === 'up') {
          const list = getFocusableElementsForContext('player');
          if (list.length > 0) {
            const cur = padFocusIdxByContext.player ?? -1;
            setPadFocusIndex('player', cur + (repDir === 'down' ? 1 : -1));
          } else {
            els.panelPlayer.scrollTop += repDir === 'down' ? 90 : -90;
          }
        } else if (confirm && !uiPadPrevConfirm) {
          const target = getFocusedPadElement('player');
          if (target) target.click();
        }
      } else if (activeJournalTab === 'settings') {
        const curEl = getFocusedPadElement('settings');
        if (curEl && curEl.id === 'hm-vol-master' && (repDir === 'left' || repDir === 'right')) {
          adjustVolumeFromPad(repDir === 'right' ? 5 : -5);
        } else if (repDir === 'down' || repDir === 'up') {
          const cur = padFocusIdxByContext.settings ?? -1;
          setPadFocusIndex('settings', cur + (repDir === 'down' ? 1 : -1));
        } else if (repDir === 'left' || repDir === 'right') {
          const cur = padFocusIdxByContext.settings ?? -1;
          setPadFocusIndex('settings', cur + (repDir === 'right' ? 1 : -1));
        } else if (confirm && !uiPadPrevConfirm && curEl) {
          if (curEl.tagName === 'INPUT') adjustVolumeFromPad(5);
          else {
            curEl.click();
            // Re-sync focus highlight if Quick Save buttons refreshed
            setPadFocusIndex('settings', padFocusIdxByContext.settings ?? 0);
          }
        } else if (!curEl?.classList?.contains('hm-pad-focus')) {
          // Ensure visible focus when first landing on Settings via controller
        }
      } else if (activeJournalTab === 'graphics') {
        if (repDir === 'down' || repDir === 'right') {
          const cur = padFocusIdxByContext.graphics ?? -1;
          setPadFocusIndex('graphics', cur + 1);
        } else if (repDir === 'up' || repDir === 'left') {
          const cur = padFocusIdxByContext.graphics ?? 0;
          setPadFocusIndex('graphics', cur - 1);
        } else if (confirm && !uiPadPrevConfirm) {
          const target = getFocusedPadElement('graphics');
          if (target) target.click();
        }
      } else if (activeJournalTab === 'dev') {
        if (repDir === 'down' || repDir === 'right') {
          const cur = padFocusIdxByContext.dev ?? -1;
          setPadFocusIndex('dev', cur + 1);
        } else if (repDir === 'up' || repDir === 'left') {
          const cur = padFocusIdxByContext.dev ?? 0;
          setPadFocusIndex('dev', cur - 1);
        } else if (confirm && !uiPadPrevConfirm) {
          const target = getFocusedPadElement('dev');
          if (target) target.click();
        }
      }

      uiPadNavPrev = { left, right, up, down, lb, rb, back };
      uiPadPrevConfirm = confirm;
      uiPadPrevAltL = xBtn;
      uiPadPrevAltR = yBtn;
      uiPadPrevMapBack = false;
    } else if (menuState === 'keybinds' && pads.length > 0) {
      const p = pads[0];
      const left = Boolean(p.buttons[14]?.pressed || (p.axes?.[0] ?? 0) < -0.55);
      const right = Boolean(p.buttons[15]?.pressed || (p.axes?.[0] ?? 0) > 0.55);
      const up = Boolean(p.buttons[12]?.pressed || (p.axes?.[1] ?? 0) < -0.55);
      const down = Boolean(p.buttons[13]?.pressed || (p.axes?.[1] ?? 0) > 0.55);
      const confirmIdx = Number.isNaN(parseInt(bindings.btns.a, 10)) ? 1 : parseInt(bindings.btns.a, 10);
      const backIdx = Number.isNaN(parseInt(bindings.btns.b, 10)) ? 0 : parseInt(bindings.btns.b, 10);
      const confirm = Boolean(p.buttons[confirmIdx]?.pressed);
      const back = Boolean(p.buttons[backIdx]?.pressed);
      const repDir = computeRepeatDirection(left, right, up, down);

      if (back && !uiPadNavPrev.back) {
        clearPadFocusVisuals();
        openJournalMenu('settings');
      } else if (repDir === 'down') {
        const cur = padFocusIdxByContext.keybinds ?? -2;
        setPadFocusIndex('keybinds', cur + 2);
      } else if (repDir === 'up') {
        const cur = padFocusIdxByContext.keybinds ?? 2;
        setPadFocusIndex('keybinds', cur - 2);
      } else if (repDir === 'right') {
        const cur = padFocusIdxByContext.keybinds ?? -1;
        setPadFocusIndex('keybinds', cur + 1);
      } else if (repDir === 'left') {
        const cur = padFocusIdxByContext.keybinds ?? 1;
        setPadFocusIndex('keybinds', cur - 1);
      } else if (confirm && !uiPadPrevConfirm) {
        const target = getFocusedPadElement('keybinds');
        if (target) target.click();
      }

      uiPadNavPrev = { left, right, up, down, lb: false, rb: false, back };
      uiPadPrevConfirm = confirm;
      uiPadPrevMapBack = false;
    } else if (menuState === 'map' && pads.length > 0) {
      const p = pads[0];
      const backIdx = Number.isNaN(parseInt(bindings.btns.b, 10)) ? 0 : parseInt(bindings.btns.b, 10);
      const back = Boolean(p.buttons[backIdx]?.pressed);
      if (back && !uiPadPrevMapBack) closeMenus();
      uiPadPrevMapBack = back;
      clearPadFocusVisuals();
      padRepeatState.dir = null;
      uiPadNavPrev = { left: false, right: false, up: false, down: false, lb: false, rb: false, back: false };
      uiPadPrevConfirm = false;
    } else if (menuState === 'summary' && pads.length > 0) {
      const p = pads[0];
      const up = Boolean(p.buttons[12]?.pressed || (p.axes?.[1] ?? 0) < -0.55);
      const down = Boolean(p.buttons[13]?.pressed || (p.axes?.[1] ?? 0) > 0.55);
      const repDir = computeRepeatDirection(false, false, up, down);
      const summaryScroll = els.summaryMenu.querySelector('.hm-summary-scroll');
      if (summaryScroll && repDir === 'down') summaryScroll.scrollTop += 90;
      else if (summaryScroll && repDir === 'up') summaryScroll.scrollTop -= 90;
      const dismiss = Boolean(p.buttons[0]?.pressed || p.buttons[1]?.pressed || p.buttons[9]?.pressed);
      if (dismiss && !summaryPadPrevClose) closeMenus();
      summaryPadPrevClose = dismiss;
      uiPadNavPrev = { left: false, right: false, up: false, down: false, lb: false, rb: false, back: false };
      uiPadPrevConfirm = false;
      uiPadPrevMapBack = false;
    } else {
      summaryPadPrevClose = false;
      padRepeatState.dir = null;
      uiPadNavPrev = { left: false, right: false, up: false, down: false, lb: false, rb: false, back: false };
      uiPadPrevConfirm = false;
      uiPadPrevAltL = false;
      uiPadPrevAltR = false;
      uiPadPrevMapBack = false;
      clearPadFocusVisuals();
    }
  }
  // Sprint Mode = Toggle: also allow controller Run button to toggle latch during free-walk
  if (sprintMode === 'toggle' && emulator && !listeningTarget && bindings.btns.b && bindings.btns.b !== 'nul') {
    const bIdx = parseInt(bindings.btns.b, 10);
    if (!Number.isNaN(bIdx)) {
      const pads = Array.from(navigator.getGamepads?.() ?? []).filter(Boolean);
      const isDown = pads.some((p) => p.buttons[bIdx]?.pressed);
      if (isDown && !uiPadPrevSprintToggle && isFreeWalkState()) {
        sprintLatched = !sprintLatched;
        showToast(sprintLatched ? 'Sprint: ON' : 'Sprint: OFF');
      }
      uiPadPrevSprintToggle = isDown;
    }
  } else {
    uiPadPrevSprintToggle = false;
  }

  // Keep Run latched ONLY while Sprint Mode = Toggle, sprintLatched = true, and player is free-walking
  setSyntheticRunHeld(sprintMode === 'toggle' && sprintLatched && isFreeWalkState());

  // Mute Music: hold HM_WANTED_SONG ($7E:0110) at 0xFF ("no music") while keeping SFX intact
  if (musicMuted && emulator && wramBridge?.isLocked()) {
    const wram = wramBridge.getWramView();
    if (wram && wram[0x000022] <= 0x3a && wram[0x000110] !== 0xff) {
      wram[0x000110] = 0xff;
    }
  }
  updateTileTargetOverlay();
  if (emulator && !els.viewport.hidden) {
    graphicsEngine.renderFrame(els.canvas, graphicsPrefs, wramBridge?.getWramView() ?? null);
  }
  requestAnimationFrame(pollUiGamepadShortcut);
}
requestAnimationFrame(pollUiGamepadShortcut);

const TILE_TARGET_SINGLE = new Set([0x01, 0x02, 0x03, 0x04, 0x10, 0x13, 0x14]);
const TILE_TARGET_SQUARE = new Set([0x05, 0x06, 0x07, 0x08, 0x0c, 0x11, 0x15]);

function hideTileTargetOverlay() {
  if (lastTileTargetSig !== 'hidden' && els.tileTargetLayer) {
    els.tileTargetLayer.hidden = true;
    lastTileTargetSig = 'hidden';
  }
}

function updateTileTargetOverlay() {
  const layer = els.tileTargetLayer;
  const box = els.tileTargetBox;
  if (!layer || !box) return;

  if (
    !tileTargetEnabled ||
    !emulator ||
    !wramBridge?.isLocked() ||
    menuState !== 'closed' ||
    isPaused ||
    !hasEnteredGameplay
  ) {
    hideTileTargetOverlay();
    return;
  }

  const wram = wramBridge.getWramView();
  if (!wram) {
    hideTileTargetOverlay();
    return;
  }

  const mapId = wram[0x000022];
  const onOutdoorToolMap = (mapId >= 0x00 && mapId <= 0x03) || (mapId >= 0x10 && mapId <= 0x13);
  const inputState = wram[0x00019a];
  const gameState = wram[0x0000d2] | (wram[0x0000d3] << 8);
  const playerAction = wram[0x0000d4] | (wram[0x0000d5] << 8);
  if (!onOutdoorToolMap || inputState !== 1 || (gameState & 0x4000) === 0 || playerAction === 2) {
    hideTileTargetOverlay();
    return;
  }

  const toolId = wram[0x000921];
  const px = wram[0x0000d6] | (wram[0x0000d7] << 8);
  const py = wram[0x0000d8] | (wram[0x0000d9] << 8);
  const dir = wram[0x0000da] | (wram[0x0000db] << 8);
  const ptx = px >> 4;
  const pty = py >> 4;

  let tx = 0;
  let ty = 0;
  let cols = 1;
  let rows = 1;
  let aoeClass = '';

  if (TILE_TARGET_SINGLE.has(toolId)) {
    if (dir === 0) { tx = ptx; ty = pty + 1; }
    else if (dir === 1) { tx = ptx; ty = pty - 1; }
    else if (dir === 2) { tx = ptx + 1; ty = pty; }
    else { tx = ptx - 1; ty = pty; }
  } else if (TILE_TARGET_SQUARE.has(toolId)) {
    tx = ptx - 1;
    ty = pty - 1;
    cols = 3;
    rows = 3;
    aoeClass = 'aoe-square';
  } else if (toolId === 0x12) {
    // Golden Hoe: 6-tile line ahead
    if (dir === 0) { tx = ptx; ty = pty + 1; cols = 1; rows = 6; aoeClass = 'aoe-line-v'; }
    else if (dir === 1) { tx = ptx; ty = pty - 6; cols = 1; rows = 6; aoeClass = 'aoe-line-v'; }
    else if (dir === 2) { tx = ptx + 1; ty = pty; cols = 6; rows = 1; aoeClass = 'aoe-line-h'; }
    else { tx = ptx - 6; ty = pty; cols = 6; rows = 1; aoeClass = 'aoe-line-h'; }
  } else {
    hideTileTargetOverlay();
    return;
  }

  const camX = wram[0x0000f5] | (wram[0x0000f6] << 8);
  const camY = wram[0x0000f7] | (wram[0x0000f8] << 8);
  const vpRect = els.viewport.getBoundingClientRect();
  const cvRect = els.canvas.getBoundingClientRect();
  if (cvRect.width < 10 || cvRect.height < 10) {
    hideTileTargetOverlay();
    return;
  }

  const lx = Math.round(cvRect.left - vpRect.left);
  const ly = Math.round(cvRect.top - vpRect.top);
  const lw = Math.round(cvRect.width);
  const lh = Math.round(cvRect.height);

  const scaleX = lw / 256;
  const scaleY = lh / 224;
  const pxX = (tx * 16 - camX) * scaleX;
  const pxY = (ty * 16 - camY) * scaleY;
  const pxW = cols * 16 * scaleX;
  const pxH = rows * 16 * scaleY;

  const sig = `${lx},${ly},${lw},${lh}|${pxX.toFixed(1)},${pxY.toFixed(1)},${pxW.toFixed(1)},${pxH.toFixed(1)}|${aoeClass}`;
  if (sig === lastTileTargetSig) return;
  lastTileTargetSig = sig;

  layer.hidden = false;
  layer.style.left = `${lx}px`;
  layer.style.top = `${ly}px`;
  layer.style.width = `${lw}px`;
  layer.style.height = `${lh}px`;

  box.className = `hm-tile-target-box${aoeClass ? ` ${aoeClass}` : ''}`;
  box.style.width = `${pxW.toFixed(1)}px`;
  box.style.height = `${pxH.toFixed(1)}px`;
  box.style.transform = `translate3d(${pxX.toFixed(1)}px, ${pxY.toFixed(1)}px, 0)`;
}

// Modal button wiring
els.btnJournal.addEventListener('click', () => {
  if (menuState === 'journal') closeMenus();
  else openJournalMenu();
});

els.btnJournalClose.addEventListener('click', () => closeMenus());

for (const btn of els.tabBtns) {
  btn.addEventListener('click', () => setJournalTab(btn.dataset.tab, { userInitiated: true }));
}

els.jsubActive.addEventListener('click', () => {
  journalSubTab = 'active';
  renderTasksView();
});

els.jsubPast.addEventListener('click', () => {
  journalSubTab = 'past';
  renderTasksView();
});

els.btnToggleHint.addEventListener('click', () => {
  if (!selectedTaskId) return;
  taskTracker.toggleHint(selectedTaskId);
  renderTasksView();
});

els.calPrev.addEventListener('click', () => shiftCalendarSeason(-1));
els.calNext.addEventListener('click', () => shiftCalendarSeason(1));
els.calGoToday.addEventListener('click', () => {
  if (!latestCalendarData) return;
  calViewYear = latestCalendarData.current.year;
  calViewSeason = latestCalendarData.current.season;
  selectedCalDay = latestCalendarData.current.day;
  renderCalendarView();
});

els.slotEquipped.addEventListener('click', handleSwapTools);
els.slotBackpack.addEventListener('click', handleSwapTools);
els.btnSwapTools.addEventListener('click', handleSwapTools);

for (const btn of els.almanacFilterBtns) {
  btn.addEventListener('click', () => {
    almanacFilter = btn.dataset.afilter;
    renderAlmanacView();
  });
}

els.btnMap.addEventListener('click', () => {
  if (menuState === 'map') closeMenus();
  else openAreaMap();
});

els.btnOptions.addEventListener('click', () => {
  if (menuState === 'journal' && activeJournalTab === 'settings') closeMenus();
  else openJournalMenu('settings');
});

els.btnHmKeybinds.addEventListener('click', () => openKeybindsSubmenu());
els.btnHmSummaryToggle.addEventListener('click', () => {
  autoDaySummaryEnabled = !autoDaySummaryEnabled;
  saveAutoSummaryPref(autoDaySummaryEnabled);
  renderSettingsView();
});
els.btnHmSprintToggle.addEventListener('click', () => {
  sprintMode = sprintMode === 'hold' ? 'toggle' : 'hold';
  sprintLatched = false;
  setSyntheticRunHeld(false);
  saveSprintModePref(sprintMode);
  renderSettingsView();
  showToast(sprintMode === 'toggle' ? 'Sprint Mode: Toggle (tap Run key)' : 'Sprint Mode: Hold (original)');
});
function toggleTileTarget() {
  tileTargetEnabled = !tileTargetEnabled;
  saveTileTargetPref(tileTargetEnabled);
  if (!tileTargetEnabled) hideTileTargetOverlay();
  renderSettingsView();
  showToast(tileTargetEnabled ? 'Tile Targeting Square: On' : 'Tile Targeting Square: Off');
}
els.btnHmTargetToggle?.addEventListener('click', toggleTileTarget);

if (els.panelGraphics) {
  for (const btn of els.panelGraphics.querySelectorAll('[data-gfx-key]')) {
    btn.addEventListener('click', () => {
      const key = btn.dataset.gfxKey;
      const kind = btn.dataset.gfxKind;
      if (kind === 'cycle') {
        const opts = GRAPHICS_CYCLE_OPTIONS[key] || ['off'];
        const nextIdx = (opts.indexOf(graphicsPrefs[key]) + 1) % opts.length;
        graphicsPrefs[key] = opts[nextIdx];
      } else {
        graphicsPrefs[key] = !graphicsPrefs[key];
      }
      saveGraphicsPrefs(graphicsPrefs);
      if (key === 'integerScale') {
        applyCanvasSize();
      }
      renderGraphicsView();
      if (emulator && !els.viewport.hidden) {
        graphicsEngine.renderFrame(els.canvas, graphicsPrefs, wramBridge?.getWramView() ?? null);
      }
      if (!graphicsEngine.isShaderSupported()) {
        renderGraphicsView();
      }
    });
  }
}
els.btnGfxReset?.addEventListener('click', () => {
  graphicsPrefs = { ...DEFAULT_GRAPHICS_PREFS };
  saveGraphicsPrefs(graphicsPrefs);
  applyCanvasSize();
  renderGraphicsView();
  if (emulator && !els.viewport.hidden) {
    graphicsEngine.renderFrame(els.canvas, graphicsPrefs, wramBridge?.getWramView() ?? null);
  }
  showToast('All graphics enhancements reset to Off');
});
els.volMaster.addEventListener('input', () => {
  masterVolumePct = Number(els.volMaster.value);
  if (masterVolumePct > 0 && isMuted) {
    isMuted = false;
    els.btnMute.textContent = 'Mute';
  }
  saveMasterVolumePref(masterVolumePct);
  applyAudioVolume();
  els.volMasterVal.textContent = isMuted ? 'Muted' : `${masterVolumePct}%`;
});
els.btnMusicMute.addEventListener('click', () => {
  musicMuted = !musicMuted;
  saveMusicMutePref(musicMuted);
  renderSettingsView();
  showToast(
    musicMuted
      ? 'Mute Music: On (applies on next area change)'
      : 'Mute Music: Off (music resumes on next area change)',
  );
});

const PROGRESS_STORAGE_KEYS = [
  'hm_snes_achievements_v1',
  'hm_snes_almanac_v1',
  'hm_snes_flavor_stats_v1',
  'hm_snes_power_berries_v1',
  'hm_snes_journal_v2',
  'hm_snes_tasks_v1',
  'hm_snes_townsfolk_daily_v1',
  'hm_snes_active_qslot_v1',
];

let pendingDangerAction = null; // 'progress' | 'all' | null
let pendingDangerTimer = null;

function clearDangerConfirm() {
  pendingDangerAction = null;
  if (pendingDangerTimer) {
    clearTimeout(pendingDangerTimer);
    pendingDangerTimer = null;
  }
  syncDangerButtonsUI();
}

function syncDangerButtonsUI() {
  if (els.btnResetProgress) {
    const armed = pendingDangerAction === 'progress';
    els.btnResetProgress.textContent = armed ? 'Confirm Reset?' : 'Reset Progress';
    els.btnResetProgress.classList.toggle('confirm', armed);
  }
  if (els.btnWipeAll) {
    const armed = pendingDangerAction === 'all';
    els.btnWipeAll.textContent = armed ? 'Confirm Wipe?' : 'Wipe All';
    els.btnWipeAll.classList.toggle('confirm', armed);
  }
}

function clearEmulatorSaveFiles() {
  try {
    const fs = emulator?.getEmscriptenFS?.();
    if (!fs) return;
    const saveDirs = [
      '/home/web_user/retroarch/userdata/saves',
      '/home/web_user/retroarch/userdata/saves/Snes9x',
    ];
    for (const dir of saveDirs) {
      if (!fs.analyzePath?.(dir)?.exists) continue;
      for (const entry of fs.readdir(dir)) {
        if (entry === '.' || entry === '..') continue;
        const full = `${dir}/${entry}`;
        try {
          if (fs.isFile(fs.stat(full).mode)) fs.unlink(full);
        } catch {
          // Ignore individual unlink failures
        }
      }
    }
  } catch {
    // Ignore if emulator FS is unavailable
  }
}

async function performResetProgress() {
  clearDangerConfirm();
  try {
    clearEmulatorSaveFiles();
    for (const key of PROGRESS_STORAGE_KEYS) {
      try {
        localStorage.removeItem(key);
      } catch {
        // Ignore storage errors
      }
    }
    await clearAllQuickStates();
    try {
      sessionStorage.setItem('hm_snes_auto_fresh', '1');
    } catch {
      // Ignore sessionStorage errors
    }
    window.location.reload();
  } catch (err) {
    console.error('Reset progress failed:', err);
    showToast(`Reset failed: ${err.message}`, true);
  }
}

async function performWipeAllData() {
  clearDangerConfirm();
  try {
    clearEmulatorSaveFiles();
    try {
      const toRemove = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('hm_snes_')) toRemove.push(k);
      }
      for (const k of toRemove) localStorage.removeItem(k);
    } catch {
      // Ignore storage errors
    }
    try {
      sessionStorage.removeItem('hm_snes_auto_fresh');
    } catch {
      // Ignore sessionStorage errors
    }
    await wipeAllStorage();
    window.location.reload();
  } catch (err) {
    console.error('Wipe all data failed:', err);
    showToast(`Wipe failed: ${err.message}`, true);
  }
}

function armDangerButton(action) {
  if (pendingDangerAction === action) {
    if (action === 'progress') performResetProgress();
    else performWipeAllData();
    return;
  }
  clearDangerConfirm();
  pendingDangerAction = action;
  syncDangerButtonsUI();
  pendingDangerTimer = setTimeout(() => {
    clearDangerConfirm();
  }, 4000);
}

els.btnResetProgress?.addEventListener('click', () => armDangerButton('progress'));
els.btnWipeAll?.addEventListener('click', () => armDangerButton('all'));
els.btnSummaryOk.addEventListener('click', () => closeMenus());
els.btnKbBack.addEventListener('click', () => openJournalMenu('settings'));
els.btnMapClose.addEventListener('click', () => closeMenus());

els.btnKbReset.addEventListener('click', () => {
  stopListening();
  bindings = getDefaultBindings();
  saveBindings(bindings);
  applyBindingsLive(emulator, bindings, getActivePadIndex(), { inGameplay: hasEnteredGameplay });
  renderStaticSnesMenuLabels();
  updateStartHintsOverlay();
  renderKeybindRows();
});

els.modalBackdrop.addEventListener('click', (e) => {
  if (e.target === els.modalBackdrop && !listeningTarget) {
    closeMenus();
  }
});

// ============================================================================
// Startup, ROM Loader & Emulator Lifecycle
// ============================================================================
async function migrateLegacyQuickSave() {
  try {
    const slot1 = await loadQuickState('slot_1');
    if (slot1) return;
    const legacy = await loadQuickState('slot_quick');
    if (legacy) {
      await saveQuickState('slot_1', legacy.blob, legacy.meta || {});
      await deleteQuickState('slot_quick');
    }
  } catch {
    // Ignore migration errors
  }
}

function getBestContinueSlot() {
  if (quickSlotStates[activeQuickSlot]) return activeQuickSlot;
  let bestKey = null;
  let bestTime = -1;
  for (const key of QUICK_SLOTS) {
    const st = quickSlotStates[key];
    if (st && st.savedAt > bestTime) {
      bestTime = st.savedAt;
      bestKey = key;
    }
  }
  return bestKey;
}

async function refreshQuickSaveStatus() {
  await migrateLegacyQuickSave();
  quickSlotStates = await listQuickStates(QUICK_SLOTS);
  const bestKey = getBestContinueSlot();

  if (els.btnQuickSave) {
    els.btnQuickSave.textContent = `Quick Save (${slotDisplayName(activeQuickSlot)} · F5)`;
  }

  if (bestKey && quickSlotStates[bestKey]) {
    const dt = new Date(quickSlotStates[bestKey].savedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    if (els.btnContinueSave) {
      els.btnContinueSave.hidden = false;
      els.btnContinueSave.textContent = `Continue Quick Save (${slotDisplayName(bestKey)} · ${dt})`;
      els.btnLaunchCached.classList.remove('primary');
    }
  } else {
    if (els.btnContinueSave) {
      els.btnContinueSave.hidden = true;
      els.btnLaunchCached.classList.add('primary');
    }
  }
}

async function initStartupView() {
  await refreshQuickSaveStatus();
  const cached = await getCachedRom();
  if (cached?.bytes) {
    activeRomRecord = cached;
    romUi.loadFromRom(cached.bytes);
    mapRenderer.loadFromRom(cached.bytes);
    let autoFresh = false;
    try {
      if (sessionStorage.getItem('hm_snes_auto_fresh') === '1') {
        sessionStorage.removeItem('hm_snes_auto_fresh');
        autoFresh = true;
      }
    } catch {
      // Ignore sessionStorage errors
    }
    if (autoFresh) {
      await bootEmulator(cached, null);
      return;
    }
    showCachedView(cached);
  } else {
    showPickerView();
  }
}

function showPickerView() {
  pendingMismatchRecord = null;
  els.romPickerView.hidden = false;
  els.cachedRomView.hidden = true;
  els.romMismatchView.hidden = true;
}

function showCachedView(record) {
  pendingMismatchRecord = null;
  els.romPickerView.hidden = true;
  els.cachedRomView.hidden = false;
  els.romMismatchView.hidden = true;
  const badge = record.isCanonicalUs ? 'Verified US v1.0' : 'Non-standard dump';
  els.cachedRomInfo.textContent = `${record.fileName} (${(record.bytes.byteLength / 1048576).toFixed(2)} MB • ${badge})`;
  if (els.cachedRomWarn) els.cachedRomWarn.hidden = Boolean(record.isCanonicalUs);
}

function showMismatchWarning(record) {
  pendingMismatchRecord = record;
  els.romPickerView.hidden = true;
  els.cachedRomView.hidden = true;
  els.romMismatchView.hidden = false;
  els.romMismatchInfo.textContent =
    `${record.fileName} · ${(record.bytes.byteLength / 1048576).toFixed(2)} MB · MD5 ${record.hash.slice(0, 12)}… (expected ${CANONICAL_US_MD5.slice(0, 12)}…)`;
  setLoaderStatus('');
}

async function commitAndBootRom(record) {
  await saveCachedRom(record);
  activeRomRecord = record;
  romUi.loadFromRom(record.bytes);
  mapRenderer.loadFromRom(record.bytes);
  const notes = [];
  if (record.strippedHeader) notes.push('auto-stripped 512B .smc header');
  if (!record.isCanonicalUs) notes.push('launching non-standard ROM dump');
  setLoaderStatus(notes.join(' • '));
  await bootEmulator(record);
}

async function handleRomFile(file) {
  if (!file) return;
  setLoaderStatus('Verifying ROM checksum…');

  try {
    const buf = await file.arrayBuffer();
    const { bytes, hash, strippedHeader, isCanonicalUs } = normalizeAndVerifyRom(buf);

    if (bytes.byteLength < 512 * 1024 || bytes.byteLength > 8 * 1024 * 1024) {
      setLoaderStatus('File size does not look like a valid SNES ROM.', true);
      return;
    }

    const record = {
      fileName: file.name,
      bytes: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      hash,
      isCanonicalUs,
      strippedHeader,
      cachedAt: Date.now(),
    };

    if (!isCanonicalUs) {
      showMismatchWarning(record);
      return;
    }

    await commitAndBootRom(record);
  } catch (err) {
    console.error(err);
    setLoaderStatus(`Failed to load ROM: ${err.message}`, true);
  }
}

async function bootEmulator(record, initialStateBlob = null) {
  setLoaderStatus(initialStateBlob ? 'Booting & restoring Quick Save…' : 'Booting Snes9x WebAssembly core…');
  els.btnLaunchCached.disabled = true;
  if (els.btnContinueSave) els.btnContinueSave.disabled = true;

  try {
    romUi.loadFromRom(record.bytes);
    mapRenderer.loadFromRom(record.bytes);

    const coreJsUrl = new URL('./vendor/snes9x_libretro.js', import.meta.url);
    const coreWasmUrl = new URL('./vendor/snes9x_libretro.wasm', import.meta.url);
    const romBlob = new Blob([record.bytes], { type: 'application/octet-stream' });

    els.loaderCard.hidden = true;
    els.viewport.hidden = false;
    els.toolbar.hidden = false;
    els.appShell.classList.add('playing');
    hasEnteredGameplay = Boolean(initialStateBlob);
    updateStartHintsOverlay();
    renderStaticSnesMenuLabels();

    await new Promise((r) => requestAnimationFrame(r));
    const initialSize = applyCanvasSize();

    const launchOpts = {
      element: els.canvas,
      size: initialSize,
      style: {
        width: `${initialSize.width}px`,
        height: `${initialSize.height}px`,
        outline: 'none',
        border: '0',
        boxShadow: 'none',
      },
      core: {
        name: 'snes9x',
        js: coreJsUrl,
        wasm: coreWasmUrl,
      },
      rom: {
        fileName: 'HarvestMoon.sfc',
        fileContent: romBlob,
      },
      retroarchConfig: {
        savestate_auto_load: Boolean(initialStateBlob),
        savestate_auto_save: false,
        savestate_thumbnail_enable: false,
        sort_savestates_enable: true,
        savestate_directory: '/home/web_user/retroarch/userdata/states',
        video_smooth: false,
        audio_volume: isMuted || masterVolumePct <= 0 ? -80.0 : volumePctToDb(masterVolumePct),
        ...buildRetroArchInputConfig(bindings, getActivePadIndex(), { inGameplay: Boolean(initialStateBlob) }),
      },
    };
    if (initialStateBlob) {
      launchOpts.state = initialStateBlob;
    }

    ensureCanvasPreserveDrawingBuffer(els.canvas);
    emulator = await Nostalgist.launch(launchOpts);

    // Ensure RetroArch savestate directory exists in Emscripten virtual FS
    try {
      const fs = emulator.getEmscriptenFS();
      fs?.mkdirTree('/home/web_user/retroarch/userdata/states/Snes9x');
    } catch {
      // Ignore if directory already exists
    }

    attachResizeHandling();
    applyCanvasSize();
    applyAudioVolume();
    els.canvas.focus();
    await refreshQuickSaveStatus();

    const emMod = emulator.getEmscriptenModule();
    wramBridge = new WramBridge(emMod);

    if (initialStateBlob) {
      showToast('Quick Save restored!');
    }

    startTelemetryLoop();
  } catch (err) {
    console.error(err);
    els.viewport.hidden = true;
    els.toolbar.hidden = true;
    els.loaderCard.hidden = false;
    els.appShell.classList.remove('playing');
    els.btnLaunchCached.disabled = false;
    if (els.btnContinueSave) els.btnContinueSave.disabled = false;
    setLoaderStatus(`Emulator launch failed: ${err.message}`, true);
  }
}

function startTelemetryLoop() {
  if (pollTimer) clearInterval(pollTimer);
  if (taskTimer) clearInterval(taskTimer);

  pollTimer = setInterval(async () => {
    if (!wramBridge || isPaused) return;
    await wramBridge.ensureLocked();
  }, 500);

  // Fast 100ms task & Power Berry watcher catches single-button interactions smoothly
  taskTimer = setInterval(() => {
    if (!wramBridge || isPaused || !wramBridge.isLocked()) return;
    const wram = wramBridge.getWramView();
    if (!wram) return;

    if (!hasEnteredGameplay) {
      const mapId = wram[0x000022];
      const inputState = wram[0x00019a];
      let hasPlayerName = false;
      for (let i = 0; i < 4; i++) {
        const ch = wram[0x000881 + i];
        if (ch !== 0x00 && ch !== 0xb1) {
          hasPlayerName = true;
          break;
        }
      }
      if (mapId <= 0x3a && inputState !== 0x04 && inputState !== 0x05 && hasPlayerName) {
        hasEnteredGameplay = true;
        applyBindingsLive(emulator, bindings, getActivePadIndex(), { inGameplay: true });
      }
      updateStartHintsOverlay();
    }

    const { entries, notifications } = taskTracker.update(wram);
    latestTasks = entries;

    const berryRes = powerBerryTracker.update(wram);
    latestBerryState = berryRes;

    const almanacRes = almanacTracker.update(wram);
    latestAlmanacState = almanacRes;

    latestTownsfolkState = townsfolkTracker.update(wram);
    latestFlavorStats = flavorStatsTracker.update(wram);
    const achRes = achievementTracker.update(wram, latestFlavorStats, {
      berryState: berryRes,
      almanacState: almanacRes,
    });
    latestAchState = achRes;

    if (berryRes.newlyCollected) {
      daySummaryTracker.recordHighlight('berry', `Power Berry: ${berryRes.newlyCollected.title}`);
      showToast(`Power Berry Found: ${berryRes.newlyCollected.title}! (${berryRes.totalCount}/10)`, 'quest');
    }
    if (almanacRes.newlyDiscovered) {
      daySummaryTracker.recordHighlight('almanac', `Almanac: ${almanacRes.newlyDiscovered.name}`);
      showToast(`Almanac: Discovered ${almanacRes.newlyDiscovered.name}!`, 'quest');
    }
    for (const ach of achRes.newlyUnlocked) {
      daySummaryTracker.recordHighlight('milestone', `Milestone: ${ach.title}`);
      showToast(`Milestone Unlocked: ${ach.title}!`, 'quest');
    }
    for (const note of notifications) {
      daySummaryTracker.recordHighlight('journal', note.title);
      showToast(note.text, 'quest');
    }

    const daySummary = daySummaryTracker.update(wram, latestFlavorStats, latestTownsfolkState);
    if (daySummary && autoDaySummaryEnabled && menuState === 'closed') {
      openDaySummary(daySummary);
    }

    const hasReady = entries.some((t) => t.status === 'ready');
    els.journalAlertDot.hidden = !(taskTracker.hasUnreadAlert || hasReady);
  }, 100);
}

// Toolbar interactions
// Prevent any top-bar browser button from retaining keyboard focus
// (so Space / Enter / Tab never re-trigger toolbar buttons during play).
els.toolbar.addEventListener('mousedown', (e) => {
  if (e.target.closest('button')) e.preventDefault();
});
els.toolbar.addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  btn.blur();
  if (menuState === 'closed' && els.canvas && !els.viewport.hidden) {
    els.canvas.focus({ preventScroll: true });
  }
});

// Ensure newly-focused toolbar buttons (e.g., programmatic focus) yield back to the game
els.toolbar.addEventListener('focusin', (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  btn.blur();
  if (menuState === 'closed' && els.canvas && !els.viewport.hidden) {
    els.canvas.focus({ preventScroll: true });
  }
});

els.btnPause.addEventListener('click', () => {
  if (!emulator || menuState !== 'closed') return;
  if (isPaused) {
    emulator.resume();
    isPaused = false;
    els.btnPause.textContent = 'Pause';
    els.canvas.focus();
  } else {
    emulator.pause();
    isPaused = true;
    els.btnPause.textContent = 'Resume';
  }
});

function captureStateFromFs(fs) {
  const candidates = [
    '/home/web_user/retroarch/userdata/states/Snes9x/HarvestMoon.state',
    '/home/web_user/retroarch/userdata/states/HarvestMoon.state',
  ];
  for (const p of candidates) {
    try {
      const st = fs.stat(p);
      if (st && st.size > 0) {
        const data = fs.readFile(p);
        return { path: p, blob: new Blob([data], { type: 'application/octet-stream' }) };
      }
    } catch {
      // Try next path
    }
  }
  return null;
}

async function doQuickSave(slotKey = activeQuickSlot) {
  if (!emulator) return;
  const targetSlot = QUICK_SLOTS.includes(slotKey) ? slotKey : activeQuickSlot;
  els.btnQuickSave.disabled = true;
  const wasPaused = isPaused;
  try {
    const fs = emulator.getEmscriptenFS();
    const mod = emulator.getEmscriptenModule();
    fs?.mkdirTree('/home/web_user/retroarch/userdata/states/Snes9x');

    for (const p of [
      '/home/web_user/retroarch/userdata/states/Snes9x/HarvestMoon.state',
      '/home/web_user/retroarch/userdata/states/HarvestMoon.state',
    ]) {
      try { fs?.unlink(p); } catch {}
    }

    if (wasPaused) emulator.resume();
    if (typeof mod?._cmd_save_state === 'function') {
      mod._cmd_save_state();
    } else {
      emulator.sendCommand('SAVE_STATE');
    }

    let found = null;
    let lastSize = -1;
    for (let i = 0; i < 50; i++) {
      await new Promise((r) => setTimeout(r, 50));
      const hit = captureStateFromFs(fs);
      if (hit) {
        if (lastSize > 0 && hit.blob.size === lastSize) {
          found = hit;
          break;
        }
        lastSize = hit.blob.size;
      }
    }
    if (wasPaused) emulator.pause();

    if (!found) {
      throw new Error('Emulator did not write savestate file');
    }

    const wram = wramBridge?.getWramView();
    const pSnap = wram ? computePlayerSnapshot(wram, romUi) : null;
    const meta = pSnap
      ? { dateLabel: pSnap.player.dateLabel, gold: pSnap.stats.gold }
      : {};

    await saveQuickState(targetSlot, found.blob, meta);
    await refreshQuickSaveStatus();
    if (menuState === 'journal' && activeJournalTab === 'settings') renderQuickSaveSlotsUI();
    showToast(`Saved to ${slotDisplayName(targetSlot)}! (${Math.round(found.blob.size / 1024)} KB)`);
    if (menuState === 'closed') els.canvas.focus();
  } catch (err) {
    console.error('Quick save failed:', err);
    showToast(`Save failed: ${err.message}`, true);
  } finally {
    els.btnQuickSave.disabled = false;
  }
}

async function doQuickLoad(slotKey = activeQuickSlot) {
  if (!emulator) return;
  const targetSlot = QUICK_SLOTS.includes(slotKey) ? slotKey : activeQuickSlot;
  const saved = await loadQuickState(targetSlot);
  if (!saved) {
    showToast(`${slotDisplayName(targetSlot)} is empty`, true);
    return;
  }
  try {
    const fs = emulator.getEmscriptenFS();
    const mod = emulator.getEmscriptenModule();
    const bytes = new Uint8Array(await saved.blob.arrayBuffer());

    fs.mkdirTree('/home/web_user/retroarch/userdata/states/Snes9x');
    fs.writeFile('/home/web_user/retroarch/userdata/states/Snes9x/HarvestMoon.state', bytes);
    fs.writeFile('/home/web_user/retroarch/userdata/states/HarvestMoon.state', bytes);

    if (menuState !== 'closed') {
      pausedBeforeMenu = false;
      closeMenus();
    } else if (isPaused) {
      emulator.resume();
      isPaused = false;
      els.btnPause.textContent = 'Pause';
    }

    if (typeof mod?._cmd_load_state === 'function') {
      mod._cmd_load_state();
    } else {
      emulator.sendCommand('LOAD_STATE');
    }

    showToast(`Loaded ${slotDisplayName(targetSlot)}!`);
    els.canvas.focus();
  } catch (err) {
    console.error('Quick load failed:', err);
    showToast(`Load failed: ${err.message}`, true);
  }
}

els.btnQuickSave.addEventListener('click', () => doQuickSave(activeQuickSlot));

els.btnMute.addEventListener('click', () => {
  if (!emulator) return;
  isMuted = !isMuted;
  applyAudioVolume();
  els.btnMute.textContent = isMuted ? 'Unmute' : 'Mute';
  if (els.volMasterVal) els.volMasterVal.textContent = isMuted ? 'Muted' : `${masterVolumePct}%`;
  els.canvas.focus();
});

els.btnFullscreen.addEventListener('click', async () => {
  try {
    if (!document.fullscreenElement) {
      await els.viewport.requestFullscreen();
      navigator.keyboard?.lock?.(['Escape']).catch(() => {});
    } else {
      navigator.keyboard?.unlock?.();
      await document.exitFullscreen();
    }
  } finally {
    els.btnFullscreen.blur();
    if (menuState === 'closed') els.canvas.focus({ preventScroll: true });
  }
});

// ROM Picker & Drag-and-Drop events
els.romInput.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (file) handleRomFile(file);
});

els.dropzone.addEventListener('dragover', (e) => {
  e.preventDefault();
  els.dropzone.classList.add('dragover');
});

els.dropzone.addEventListener('dragleave', () => {
  els.dropzone.classList.remove('dragover');
});

els.dropzone.addEventListener('drop', (e) => {
  e.preventDefault();
  els.dropzone.classList.remove('dragover');
  const file = e.dataTransfer?.files?.[0];
  if (file) handleRomFile(file);
});

els.btnContinueSave.addEventListener('click', async () => {
  if (!activeRomRecord) return;
  const bestKey = getBestContinueSlot();
  if (!bestKey) return;
  const saved = await loadQuickState(bestKey);
  await bootEmulator(activeRomRecord, saved?.blob ?? null);
});

els.btnLaunchCached.addEventListener('click', () => {
  if (activeRomRecord) bootEmulator(activeRomRecord, null);
});

els.btnClearRom.addEventListener('click', async () => {
  await clearCachedRom();
  activeRomRecord = null;
  setLoaderStatus('');
  showPickerView();
});

els.qsaveImportInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  const slotKey = pendingImportSlot;
  pendingImportSlot = null;
  if (!file || !slotKey) return;
  try {
    const buf = await file.arrayBuffer();
    if (buf.byteLength < 1024 || buf.byteLength > 2 * 1024 * 1024) {
      showToast('Invalid save state file size', true);
      return;
    }
    const blob = new Blob([buf], { type: 'application/octet-stream' });
    await saveQuickState(slotKey, blob, { importedName: file.name });
    await refreshQuickSaveStatus();
    renderQuickSaveSlotsUI();
    showToast(`Imported into ${slotDisplayName(slotKey)}!`);
  } catch (err) {
    console.error('Import failed:', err);
    showToast(`Import failed: ${err.message}`, true);
  }
});

els.btnMismatchCancel.addEventListener('click', () => {
  els.romInput.value = '';
  setLoaderStatus('');
  showPickerView();
});

els.btnMismatchLaunch.addEventListener('click', async () => {
  if (!pendingMismatchRecord) return;
  const rec = pendingMismatchRecord;
  pendingMismatchRecord = null;
  try {
    await commitAndBootRom(rec);
  } catch (err) {
    console.error(err);
    setLoaderStatus(`Failed to load ROM: ${err.message}`, true);
    showPickerView();
  }
});

// Gamepad status indicator
function updateGamepadUI() {
  const pads = Array.from(navigator.getGamepads?.() ?? []).filter(Boolean);
  if (pads.length > 0) {
    const pad = pads[0];
    const shortName = pad.id.replace(/\s*\([^)]*\)/g, '').trim().slice(0, 24) || 'Controller';
    els.padBadge.textContent = `Controller: ${shortName}`;
    els.padBadge.classList.add('connected');
  } else {
    els.padBadge.textContent = 'No Controller';
    els.padBadge.classList.remove('connected');
  }
  updateStartHintsOverlay();
}

window.addEventListener('gamepadconnected', updateGamepadUI);
window.addEventListener('gamepaddisconnected', updateGamepadUI);
updateGamepadUI();

initStartupView();
