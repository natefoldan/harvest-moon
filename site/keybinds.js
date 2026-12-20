// Persistent Keyboard & Controller Keybind Manager + RetroArch live config sync.

const STORAGE_KEY = 'hm_snes_keybinds_v3';
const RETROARCH_CFG_PATH = '/home/web_user/retroarch/userdata/retroarch.cfg';

export const SNES_ACTIONS = [
  { id: 'up',      label: 'Move Up',         defaultKey: 'w',      defaultBtn: '12' },
  { id: 'down',    label: 'Move Down',       defaultKey: 's',      defaultBtn: '13' },
  { id: 'left',    label: 'Move Left',       defaultKey: 'a',      defaultBtn: '14' },
  { id: 'right',   label: 'Move Right',      defaultKey: 'd',      defaultBtn: '15' },
  { id: 'a',       label: 'Confirm',         defaultKey: 'e',      defaultBtn: '1'  },
  { id: 'b',       label: 'Run/Cancel',      defaultKey: 'shift',  defaultBtn: '0'  },
  { id: 'y',       label: 'Use Tool',        defaultKey: 'space',  defaultBtn: '2'  },
  { id: 'x',       label: 'Swap Item',       defaultKey: 'r',      defaultBtn: '3'  },
  { id: 'l',             label: 'Whistle Dog',     defaultKey: 'q',      defaultBtn: '6'  },
  { id: 'r',             label: 'Whistle Horse',   defaultKey: 'f',      defaultBtn: '7'  },
  { id: 'start',         label: 'Start',           defaultKey: 'enter',  defaultBtn: '9'  },
  { id: 'select',        label: 'Select',          defaultKey: 'rshift', defaultBtn: 'nul' },
  { id: 'map',           label: 'Area Map',        defaultKey: 'm',      defaultBtn: '5', isUiAction: true },
  { id: 'journal',       label: 'Main Menu',       defaultKey: 'tab',    defaultBtn: '9', isUiAction: true },
  { id: 'open_journal',  label: 'Journal',         defaultKey: 'j',      defaultBtn: 'nul', isUiAction: true },
  { id: 'open_player',   label: 'Player',          defaultKey: 'c',      defaultBtn: '4', isUiAction: true },
  { id: 'toggle_target', label: 'Tile Target',     defaultKey: 't',      defaultBtn: '8', isUiAction: true },
];

// Map KeyboardEvent.code -> RetroArch retroarch.cfg key name
const CODE_TO_RA = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  Enter: 'enter',
  Space: 'space',
  ShiftLeft: 'shift',
  ShiftRight: 'rshift',
  ControlLeft: 'ctrl',
  ControlRight: 'rctrl',
  AltLeft: 'alt',
  AltRight: 'ralt',
  Tab: 'tab',
  Backspace: 'backspace',
  Delete: 'del',
  Insert: 'insert',
  Home: 'home',
  End: 'end',
  PageUp: 'pageup',
  PageDown: 'pagedown',
  Minus: 'minus',
  Equal: 'equals',
  BracketLeft: 'leftbracket',
  BracketRight: 'rightbracket',
  Semicolon: 'semicolon',
  Quote: 'quote',
  Comma: 'comma',
  Period: 'period',
  Slash: 'slash',
  Backquote: 'backquote',
  NumpadEnter: 'kp_enter',
  NumpadAdd: 'kp_plus',
  NumpadSubtract: 'kp_minus',
  NumpadMultiply: 'multiply',
  NumpadDivide: 'divide',
  NumpadDecimal: 'kp_period',
};

const RA_KEY_LABELS = {
  up: 'Up',
  down: 'Down',
  left: 'Left',
  right: 'Right',
  enter: 'Enter',
  space: 'Space',
  shift: 'LShift',
  rshift: 'RShift',
  ctrl: 'LCtrl',
  rctrl: 'RCtrl',
  alt: 'LAlt',
  ralt: 'RAlt',
  tab: 'Tab',
  backspace: 'Bksp',
  del: 'Del',
  insert: 'Ins',
  home: 'Home',
  end: 'End',
  pageup: 'PgUp',
  pagedown: 'PgDn',
  minus: '-',
  equals: '+',
  leftbracket: '[',
  rightbracket: ']',
  semicolon: ':',
  quote: "'",
  comma: ',',
  period: '.',
  slash: '/',
  backquote: 'Grave',
  kp_enter: 'NumEnt',
  kp_plus: 'Num+',
  kp_minus: 'Num-',
  multiply: 'Num*',
  divide: 'Num/',
  kp_period: 'Num.',
};

const GAMEPAD_BTN_LABELS = {
  '0': 'Btn A/Cross',
  '1': 'Btn B/Circ',
  '2': 'Btn X/Sq',
  '3': 'Btn Y/Tri',
  '4': 'L1 / LB',
  '5': 'R1 / RB',
  '6': 'L2 / LT',
  '7': 'R2 / RT',
  '8': 'Select/View',
  '9': 'Start/Menu',
  '10': 'L3',
  '11': 'R3',
  '12': 'DPad Up',
  '13': 'DPad Down',
  '14': 'DPad Left',
  '15': 'DPad Right',
};

export function eventCodeToRetroArchKey(code) {
  if (!code || code === 'Escape') return null;
  if (code in CODE_TO_RA) return CODE_TO_RA[code];
  if (/^Key[A-Z]$/.test(code)) return code.slice(3).toLowerCase();
  if (/^Digit[0-9]$/.test(code)) return `num${code.slice(5)}`;
  if (/^Numpad[0-9]$/.test(code)) return `keypad${code.slice(6)}`;
  return null;
}

export function formatRetroArchKey(raKey) {
  if (!raKey || raKey === 'nul') return 'None';
  if (raKey in RA_KEY_LABELS) return RA_KEY_LABELS[raKey];
  if (raKey.length === 1) return raKey.toUpperCase();
  if (/^num[0-9]$/.test(raKey)) return raKey.slice(3);
  if (/^keypad[0-9]$/.test(raKey)) return `Num${raKey.slice(6)}`;
  return raKey;
}

export function formatGamepadBtn(btnIdx) {
  const s = String(btnIdx ?? '');
  if (!s || s === 'nul') return 'None';
  return GAMEPAD_BTN_LABELS[s] ?? `Btn ${s}`;
}

export function getDefaultBindings() {
  const keys = {};
  const btns = {};
  for (const act of SNES_ACTIONS) {
    keys[act.id] = act.defaultKey;
    btns[act.id] = act.defaultBtn;
  }
  return { keys, btns };
}

export function loadBindings() {
  const defaults = getDefaultBindings();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      keys: { ...defaults.keys, ...(parsed.keys || {}) },
      btns: { ...defaults.btns, ...(parsed.btns || {}) },
    };
  } catch {
    return defaults;
  }
}

export function saveBindings(bindings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bindings));
  } catch {
    // Ignore storage quota issues
  }
}

// Disable every RetroArch built-in menu and hotkey so players can never open
// emulator UI (F1 Quick Menu, F5 Desktop Menu, F2-F4/F6-F12, Pause, Reset, etc.).
export const RETROARCH_DISABLED_HOTKEYS = [
  'input_menu_toggle',
  'input_menu_toggle_btn',
  'input_desktop_menu_toggle',
  'input_exit_emulator',
  'input_exit_emulator_btn',
  'input_enable_hotkey',
  'input_enable_hotkey_btn',
  'input_save_state',
  'input_save_state_btn',
  'input_load_state',
  'input_load_state_btn',
  'input_state_slot_increase',
  'input_state_slot_decrease',
  'input_pause_toggle',
  'input_reset',
  'input_screenshot',
  'input_toggle_fast_forward',
  'input_hold_fast_forward',
  'input_rewind',
  'input_slowmotion',
  'input_hold_slowmotion',
  'input_frame_advance',
  'input_audio_mute',
  'input_volume_up',
  'input_volume_down',
  'input_toggle_fullscreen',
  'input_grab_mouse_toggle',
  'input_game_focus_toggle',
  'input_shader_next',
  'input_shader_prev',
  'input_shader_toggle',
  'input_cheat_toggle',
  'input_cheat_index_plus',
  'input_cheat_index_minus',
  'input_osk_toggle',
  'input_fps_toggle',
  'input_overlay_next',
  'input_netplay_game_watch',
  'input_movie_record_toggle',
  'input_recording_toggle',
  'input_streaming_toggle',
  'input_ai_service',
  'input_send_debug_info',
  'input_disk_eject_toggle',
  'input_disk_next',
  'input_disk_prev',
  'input_turbo',
  'input_runahead_toggle',
];

export function buildRetroArchInputConfig(bindings, padIndex = 0, opts = {}) {
  const cfg = {
    input_autodetect_enable: false,
    input_player1_joypad_index: padIndex,
    input_player1_analog_dpad_mode: 1,
    input_player1_l_x_minus_axis: '-0',
    input_player1_l_x_plus_axis: '+0',
    input_player1_l_y_minus_axis: '-1',
    input_player1_l_y_plus_axis: '+1',
    input_menu_toggle_gamepad_combo: '0',
    input_quit_gamepad_combo: '0',
    menu_enable_widgets: false,
  };

  for (const hk of RETROARCH_DISABLED_HOTKEYS) {
    cfg[hk] = 'nul';
  }

  for (const act of SNES_ACTIONS) {
    if (act.isUiAction) continue;
    cfg[`input_player1_${act.id}`] = bindings.keys[act.id] || 'nul';
    cfg[`input_player1_${act.id}_btn`] = bindings.btns[act.id] || 'nul';
  }

  // Once in active gameplay, if Main Menu shares the controller Start button,
  // suppress SNES Start on the pad so our custom Main Menu opens cleanly without
  // the original status menu popping up underneath.
  const journalBtn = bindings.btns.journal && bindings.btns.journal !== 'nul'
    ? bindings.btns.journal
    : (bindings.btns.start || '9');
  if (opts.inGameplay && journalBtn === (bindings.btns.start || '9')) {
    cfg.input_player1_start_btn = 'nul';
  }

  return cfg;
}

/**
 * Rewrites RetroArch's live retroarch.cfg in Emscripten FS and triggers _cmd_reload_config
 * so new keybinds take effect immediately with zero restart or lost progress.
 */
export function applyBindingsLive(emulator, bindings, padIndex = 0, opts = {}) {
  if (!emulator) return false;
  try {
    const fs = emulator.getEmscriptenFS();
    const mod = emulator.getEmscriptenModule();
    if (!fs || !mod) return false;

    const existing = fs.readFile(RETROARCH_CFG_PATH, { encoding: 'utf8' });
    const updates = buildRetroArchInputConfig(bindings, padIndex, opts);
    const lines = existing.split(/\r?\n/);
    const seen = new Set();

    const nextLines = lines.map((line) => {
      const m = /^\s*([a-zA-Z0-9_]+)\s*=/.exec(line);
      if (m && m[1] in updates) {
        seen.add(m[1]);
        return `${m[1]} = "${updates[m[1]]}"`;
      }
      return line;
    });

    for (const [k, v] of Object.entries(updates)) {
      if (!seen.has(k)) {
        nextLines.push(`${k} = "${v}"`);
      }
    }

    fs.writeFile(RETROARCH_CFG_PATH, `${nextLines.join('\n')}\n`);

    if (typeof mod._cmd_reload_config === 'function') {
      mod._cmd_reload_config();
      return true;
    }
    if (typeof mod.EmscriptenSendCommand === 'function') {
      mod.EmscriptenSendCommand('RELOAD_CONFIG');
      return true;
    }
    return false;
  } catch (err) {
    console.error('Failed to live-reload RetroArch keybinds:', err);
    return false;
  }
}
