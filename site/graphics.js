// Experimental Graphics Enhancements for Harvest Moon (USA).
// Keeps original SNES artwork untouched while adding individually toggleable:
//   1. CSS color grading, CRT overlays & WRAM-driven dynamic atmosphere
//   2. Integer scaling & live WebGL post-processing shaders
//   3. Live season-aware palette refinements (zero ROM modification / instant toggle)

const STORAGE_KEY = 'hm_snes_graphics_v1';

const OFF_MAP_ID        = 0x000022;
const OFF_WEATHER_FLAGS = 0x000196;
const OFF_SEASON        = 0x011f19; // 0=Spring, 1=Summer, 2=Autumn, 3=Winter
const OFF_HOUR          = 0x011f1c; // 0..23
const OFF_MINUTES       = 0x011f1d; // 0..14

export const DEFAULT_GRAPHICS_PREFS = {
  // 1. Color grading (CSS)
  colorTone: 'off',       // 'off' | 'warm' | 'vibrant' | 'muted'
  brightness: 'off',      // 'off' | 'low' | 'med'
  contrast: 'off',        // 'off' | 'low' | 'med'

  // 1. CRT overlays (CSS)
  scanlines: 'off',       // 'off' | 'subtle' | 'medium'
  apertureGrille: false,
  vignette: 'off',        // 'off' | 'subtle' | 'medium'
  phosphorGlow: false,

  // 1. Dynamic atmosphere (WRAM + 2D canvas overlay)
  timeOfDayTint: false,
  nightFireflies: false,
  seasonalParticles: false,
  weatherPolish: false,

  // 2. Scaling & Shaders (layout + WebGL)
  integerScale: false,
  sharpBilinear: false,
  edgeSmooth: false,
  crtBloomCurve: false,
  dedither: false,

  // 3. Palette Refinements (live WebGL selective color grading)
  richGrass: false,
  warmSoilWood: false,
  deepWater: false,
  tameSnow: false,
  autoSeasonal: false,
};

export const GRAPHICS_CYCLE_OPTIONS = {
  colorTone:  ['off', 'warm', 'vibrant', 'muted'],
  brightness: ['off', 'low', 'med'],
  contrast:   ['off', 'low', 'med'],
  scanlines:  ['off', 'subtle', 'medium'],
  vignette:   ['off', 'subtle', 'medium'],
};

export const GRAPHICS_LABELS = {
  colorTone:  { off: 'Off', warm: 'Warm Cozy', vibrant: 'Vibrant', muted: 'Muted Soft' },
  brightness: { off: 'Off', low: '+5%', med: '+10%' },
  contrast:   { off: 'Off', low: '+5%', med: '+10%' },
  scanlines:  { off: 'Off', subtle: 'Subtle', medium: 'Medium' },
  vignette:   { off: 'Off', subtle: 'Subtle', medium: 'Medium' },
};

export function loadGraphicsPrefs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_GRAPHICS_PREFS };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_GRAPHICS_PREFS, ...(parsed && typeof parsed === 'object' ? parsed : {}) };
  } catch {
    return { ...DEFAULT_GRAPHICS_PREFS };
  }
}

export function saveGraphicsPrefs(prefs) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore quota errors
  }
}

export function needsWebGlPass(prefs) {
  return Boolean(
    prefs.sharpBilinear ||
    prefs.edgeSmooth ||
    prefs.crtBloomCurve ||
    prefs.dedither ||
    prefs.richGrass ||
    prefs.warmSoilWood ||
    prefs.deepWater ||
    prefs.tameSnow ||
    prefs.autoSeasonal,
  );
}

export function needsAtmospherePass(prefs) {
  return Boolean(
    prefs.timeOfDayTint ||
    prefs.nightFireflies ||
    prefs.seasonalParticles ||
    prefs.weatherPolish,
  );
}

export function buildCssFilter(prefs) {
  const parts = [];
  if (prefs.colorTone === 'warm') parts.push('sepia(0.11) saturate(1.06)');
  else if (prefs.colorTone === 'vibrant') parts.push('saturate(1.18) contrast(1.04)');
  else if (prefs.colorTone === 'muted') parts.push('saturate(0.84) brightness(0.99) sepia(0.05)');

  if (prefs.brightness === 'low') parts.push('brightness(1.05)');
  else if (prefs.brightness === 'med') parts.push('brightness(1.10)');

  if (prefs.contrast === 'low') parts.push('contrast(1.05)');
  else if (prefs.contrast === 'med') parts.push('contrast(1.10)');

  if (prefs.phosphorGlow) {
    parts.push('contrast(1.03) brightness(1.03)');
  }
  return parts.length > 0 ? parts.join(' ') : 'none';
}

function isOutdoorMap(mapId) {
  // Farm (0..3), Town (4..7), Festivals (8..11), Crossroads (12..15),
  // Mountain (16..19), Summit (20), Beanstalk tops (0x31..0x3A)
  return (mapId >= 0x00 && mapId <= 0x14) || (mapId >= 0x31 && mapId <= 0x3a);
}

function u16(wram, off) {
  return wram[off] | (wram[off + 1] << 8);
}

// ── WebGL Post-Processing & Selective Palette Shader ────────────────────────
const VERT_SRC = `
  attribute vec2 a_pos;
  varying vec2 v_uv;
  void main() {
    v_uv = a_pos * 0.5 + 0.5;
    v_uv.y = 1.0 - v_uv.y;
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }
`;

const FRAG_SRC = `
  precision mediump float;
  uniform sampler2D u_tex;
  uniform vec2 u_srcSize;
  uniform vec2 u_dstSize;
  uniform float u_time;
  uniform float u_season;

  uniform float u_sharp;
  uniform float u_smooth;
  uniform float u_crt;
  uniform float u_dedither;

  uniform float u_richGrass;
  uniform float u_warmSoil;
  uniform float u_deepWater;
  uniform float u_tameSnow;
  uniform float u_autoSeason;

  varying vec2 v_uv;

  vec2 curveUv(vec2 uv) {
    vec2 c = uv * 2.0 - 1.0;
    c *= vec2(1.0 + 0.032 * c.y * c.y, 1.0 + 0.038 * c.x * c.x);
    return c * 0.5 + 0.5;
  }

  vec2 sharpUv(vec2 uv, vec2 src, vec2 dst) {
    vec2 texel = uv * src;
    vec2 boxSize = clamp(src / max(dst, vec2(1.0)), vec2(1e-4), vec2(1.0));
    vec2 txOffset = texel - 0.5;
    vec2 t = fract(txOffset);
    vec2 center = floor(txOffset) + 0.5;
    vec2 sharpT = clamp((t - 0.5) / boxSize + 0.5, 0.0, 1.0);
    return (center + sharpT) / src;
  }

  vec3 rgb2hsv(vec3 c) {
    vec4 K = vec4(0.0, -1.0/3.0, 2.0/3.0, -1.0);
    vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
    vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
    float d = q.x - min(q.w, q.y);
    float e = 1.0e-10;
    return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
  }

  vec3 hsv2rgb(vec3 c) {
    vec4 K = vec4(1.0, 2.0/3.0, 1.0/3.0, 3.0);
    vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
    return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
  }

  vec3 sampleBase(vec2 uv) {
    vec2 inv = 1.0 / u_srcSize;
    vec2 sUv = u_sharp > 0.5 ? sharpUv(uv, u_srcSize, u_dstSize) : uv;
    vec3 col = texture2D(u_tex, sUv).rgb;

    if (u_dedither > 0.5) {
      vec3 l = texture2D(u_tex, sUv - vec2(inv.x * 0.65, 0.0)).rgb;
      vec3 r = texture2D(u_tex, sUv + vec2(inv.x * 0.65, 0.0)).rgb;
      col = col * 0.56 + (l + r) * 0.22;
    }

    if (u_smooth > 0.5) {
      // Lightweight smart edge-aware smoothing (EPX-inspired)
      vec3 n = texture2D(u_tex, uv + vec2(0.0, -inv.y * 0.55)).rgb;
      vec3 s = texture2D(u_tex, uv + vec2(0.0,  inv.y * 0.55)).rgb;
      vec3 w = texture2D(u_tex, uv + vec2(-inv.x * 0.55, 0.0)).rgb;
      vec3 e = texture2D(u_tex, uv + vec2( inv.x * 0.55, 0.0)).rgb;
      vec3 avg = (n + s + w + e) * 0.25;
      float diff = length(col - avg);
      float k = smoothstep(0.0, 0.26, 0.26 - diff);
      col = mix(col, mix(col, avg, 0.55), k * 0.72);
    }

    return col;
  }

  vec3 applyPaletteRefinements(vec3 col) {
    vec3 hsv = rgb2hsv(col);
    float h = hsv.x;
    float s = hsv.y;
    float v = hsv.z;

    // Richer Grass Greens (hue ~0.20..0.44, moderate+ saturation)
    if (u_richGrass > 0.5) {
      float gm = smoothstep(0.18, 0.24, h) * (1.0 - smoothstep(0.42, 0.48, h)) * smoothstep(0.14, 0.30, s);
      if (gm > 0.01) {
        h = mix(h, h + 0.022, gm);
        s = mix(s, clamp(s * 1.14, 0.0, 1.0), gm);
        v = mix(v, v * 0.94, gm);
      }
    }

    // Warmer Soil & Wood (hue ~0.03..0.14)
    if (u_warmSoil > 0.5) {
      float sm = smoothstep(0.02, 0.05, h) * (1.0 - smoothstep(0.12, 0.17, h)) * smoothstep(0.18, 0.38, s) * (1.0 - smoothstep(0.85, 0.98, v));
      if (sm > 0.01) {
        h = mix(h, max(0.04, h - 0.008), sm);
        s = mix(s, clamp(s * 1.12, 0.0, 1.0), sm);
        v = mix(v, v * 0.96, sm);
      }
    }

    // Deeper Water Blues (hue ~0.49..0.68)
    if (u_deepWater > 0.5) {
      float wm = smoothstep(0.47, 0.52, h) * (1.0 - smoothstep(0.67, 0.72, h)) * smoothstep(0.16, 0.35, s);
      if (wm > 0.01) {
        h = mix(h, h + 0.015, wm);
        s = mix(s, clamp(s * 1.16, 0.0, 1.0), wm);
        v = mix(v, v * 0.92, wm);
      }
    }

    // Tame Winter Snow Glare (low saturation, very bright whites/ice)
    if (u_tameSnow > 0.5) {
      float sn = (1.0 - smoothstep(0.06, 0.18, s)) * smoothstep(0.76, 0.92, v);
      if (sn > 0.01) {
        col = hsv2rgb(vec3(h, s, v));
        vec3 softSnow = vec3(0.86, 0.90, 0.96) * v;
        col = mix(col, softSnow, sn * 0.55);
        hsv = rgb2hsv(col);
        h = hsv.x; s = hsv.y; v = hsv.z;
      }
    }

    col = hsv2rgb(vec3(h, clamp(s, 0.0, 1.0), clamp(v, 0.0, 1.0)));

    // Auto Seasonal Grading (subtle polish tuned to each season)
    if (u_autoSeason > 0.5) {
      if (u_season < 0.5) {
        col *= vec3(1.02, 1.03, 0.99); // Spring: fresh light warmth
      } else if (u_season < 1.5) {
        col *= vec3(1.04, 1.01, 0.96); // Summer: golden sunshine
      } else if (u_season < 2.5) {
        col *= vec3(1.06, 0.99, 0.92); // Autumn: cozy amber
      } else {
        col *= vec3(0.95, 0.98, 1.05); // Winter: crisp cool blue
      }
    }

    return clamp(col, 0.0, 1.0);
  }

  void main() {
    vec2 uv = u_crt > 0.5 ? curveUv(v_uv) : v_uv;
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
      gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
      return;
    }

    vec3 col = sampleBase(uv);

    if (u_crt > 0.5) {
      vec2 inv = 1.0 / u_srcSize;
      // Subtle phosphor bloom from neighbors
      vec3 bloom = (
        texture2D(u_tex, uv + vec2(-inv.x * 1.4, 0.0)).rgb +
        texture2D(u_tex, uv + vec2( inv.x * 1.4, 0.0)).rgb +
        texture2D(u_tex, uv + vec2(0.0, -inv.y * 1.4)).rgb +
        texture2D(u_tex, uv + vec2(0.0,  inv.y * 1.4)).rgb
      ) * 0.25;
      col += max(bloom - 0.35, 0.0) * 0.28;
      // Slight curved tube corner shadow
      vec2 edge = smoothstep(vec2(0.0), vec2(0.03), uv) * smoothstep(vec2(0.0), vec2(0.03), 1.0 - uv);
      col *= (0.72 + 0.28 * edge.x * edge.y);
      // Very gentle scanline modulation
      float scan = 0.94 + 0.06 * sin(uv.y * u_srcSize.y * 6.2831853);
      col *= scan;
    }

    col = applyPaletteRefinements(col);
    gl_FragColor = vec4(col, 1.0);
  }
`;

export class GraphicsEngine {
  constructor({ shaderCanvas, atmoCanvas, crtOverlay, viewport }) {
    this.shaderCanvas = shaderCanvas;
    this.atmoCanvas = atmoCanvas;
    this.crtOverlay = crtOverlay;
    this.viewport = viewport;

    this.gl = null;
    this.program = null;
    this.tex = null;
    this.uniforms = null;
    this.glReady = false;
    this.glFailed = false;

    this.atmoCtx = atmoCanvas?.getContext('2d') ?? null;
    this.particles = [];
    this.fireflies = [];
    this.lastTime = performance.now();
    this.initParticles();
  }

  initParticles() {
    this.particles = [];
    for (let i = 0; i < 28; i++) {
      this.particles.push({
        x: Math.random(),
        y: Math.random(),
        speedY: 0.04 + Math.random() * 0.08,
        driftX: (Math.random() - 0.5) * 0.04,
        phase: Math.random() * Math.PI * 2,
        size: 1.5 + Math.random() * 2.2,
      });
    }
    this.fireflies = [];
    for (let i = 0; i < 16; i++) {
      this.fireflies.push({
        x: Math.random(),
        y: 0.15 + Math.random() * 0.78,
        phase: Math.random() * Math.PI * 2,
        speed: 0.4 + Math.random() * 0.9,
        vx: (Math.random() - 0.5) * 0.015,
        vy: (Math.random() - 0.5) * 0.01,
      });
    }
  }

  ensureGl() {
    if (this.glReady || this.glFailed || !this.shaderCanvas) return this.glReady;
    try {
      const gl =
        this.shaderCanvas.getContext('webgl', { alpha: false, antialias: false, premultipliedAlpha: false }) ||
        this.shaderCanvas.getContext('experimental-webgl');
      if (!gl) {
        this.glFailed = true;
        return false;
      }

      const compile = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
          throw new Error(gl.getShaderInfoLog(s) || 'Shader compile failed');
        }
        return s;
      };

      const prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT_SRC));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG_SRC));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(prog) || 'Program link failed');
      }
      gl.useProgram(prog);

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const posLoc = gl.getAttribLocation(prog, 'a_pos');
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

      const u = {};
      for (const name of [
        'u_tex', 'u_srcSize', 'u_dstSize', 'u_time', 'u_season',
        'u_sharp', 'u_smooth', 'u_crt', 'u_dedither',
        'u_richGrass', 'u_warmSoil', 'u_deepWater', 'u_tameSnow', 'u_autoSeason',
      ]) {
        u[name] = gl.getUniformLocation(prog, name);
      }

      this.gl = gl;
      this.program = prog;
      this.tex = tex;
      this.uniforms = u;
      this.glReady = true;
      return true;
    } catch (err) {
      console.warn('WebGL graphics shader unavailable:', err);
      this.glFailed = true;
      return false;
    }
  }

  isShaderSupported() {
    return !this.glFailed;
  }

  syncOverlaysLayout(sourceCanvas, prefs) {
    if (!sourceCanvas || !this.viewport || this.viewport.hidden) return null;
    const vpRect = this.viewport.getBoundingClientRect();
    const cvRect = sourceCanvas.getBoundingClientRect();
    if (cvRect.width < 10 || cvRect.height < 10) return null;

    const lx = Math.round(cvRect.left - vpRect.left);
    const ly = Math.round(cvRect.top - vpRect.top);
    const lw = Math.round(cvRect.width);
    const lh = Math.round(cvRect.height);

    const applyRect = (el) => {
      if (!el) return;
      el.style.left = `${lx}px`;
      el.style.top = `${ly}px`;
      el.style.width = `${lw}px`;
      el.style.height = `${lh}px`;
    };

    applyRect(this.shaderCanvas);
    applyRect(this.atmoCanvas);
    applyRect(this.crtOverlay);

    // Apply CSS filter on whichever canvas is visually on top (shader or raw canvas)
    const filter = buildCssFilter(prefs);
    const useGl = needsWebGlPass(prefs) && !this.glFailed;
    if (useGl && this.shaderCanvas) {
      sourceCanvas.style.filter = 'none';
      this.shaderCanvas.style.filter = filter;
    } else {
      sourceCanvas.style.filter = filter;
      if (this.shaderCanvas) this.shaderCanvas.style.filter = 'none';
    }

    // Apply CRT overlay CSS classes
    if (this.crtOverlay) {
      const hasAnyCrt =
        prefs.scanlines !== 'off' ||
        prefs.apertureGrille ||
        prefs.vignette !== 'off' ||
        prefs.phosphorGlow;
      this.crtOverlay.hidden = !hasAnyCrt;
      this.crtOverlay.dataset.scanlines = prefs.scanlines;
      this.crtOverlay.dataset.grille = prefs.apertureGrille ? '1' : '0';
      this.crtOverlay.dataset.vignette = prefs.vignette;
      this.crtOverlay.dataset.glow = prefs.phosphorGlow ? '1' : '0';
    }

    return { lx, ly, lw, lh };
  }

  renderFrame(sourceCanvas, prefs, wram) {
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    const rect = this.syncOverlaysLayout(sourceCanvas, prefs);
    if (!rect) return;

    const season = wram ? wram[OFF_SEASON] : 0;
    const mapId = wram ? wram[OFF_MAP_ID] : 0x5c;
    const hour = wram ? wram[OFF_HOUR] : 12;
    const rawMin = wram ? wram[OFF_MINUTES] : 0;
    const weatherFlags = wram ? u16(wram, OFF_WEATHER_FLAGS) : 0;
    const inGame = Boolean(wram && mapId <= 0x3a);
    const outdoor = inGame && isOutdoorMap(mapId);

    // ── WebGL Post-Process & Palette Pass ────────────────────────────────
    const wantGl = needsWebGlPass(prefs);
    if (wantGl && this.ensureGl()) {
      const gl = this.gl;
      const sc = this.shaderCanvas;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.max(256, Math.round(rect.lw * dpr));
      const targetH = Math.max(224, Math.round(rect.lh * dpr));
      if (sc.width !== targetW || sc.height !== targetH) {
        sc.width = targetW;
        sc.height = targetH;
      }
      sc.hidden = false;
      gl.viewport(0, 0, targetW, targetH);
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);
      } catch {
        // Ignore transient WebGL upload failures
        return;
      }

      const filterMode =
        prefs.sharpBilinear || prefs.edgeSmooth || prefs.crtBloomCurve || prefs.dedither
          ? gl.LINEAR
          : gl.NEAREST;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filterMode);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filterMode);

      const u = this.uniforms;
      gl.uniform1i(u.u_tex, 0);
      gl.uniform2f(u.u_srcSize, sourceCanvas.width || 256, sourceCanvas.height || 224);
      gl.uniform2f(u.u_dstSize, targetW, targetH);
      gl.uniform1f(u.u_time, now * 0.001);
      gl.uniform1f(u.u_season, season);

      gl.uniform1f(u.u_sharp, prefs.sharpBilinear ? 1 : 0);
      gl.uniform1f(u.u_smooth, prefs.edgeSmooth ? 1 : 0);
      gl.uniform1f(u.u_crt, prefs.crtBloomCurve ? 1 : 0);
      gl.uniform1f(u.u_dedither, prefs.dedither ? 1 : 0);

      gl.uniform1f(u.u_richGrass, prefs.richGrass ? 1 : 0);
      gl.uniform1f(u.u_warmSoil, prefs.warmSoilWood ? 1 : 0);
      gl.uniform1f(u.u_deepWater, prefs.deepWater ? 1 : 0);
      gl.uniform1f(u.u_tameSnow, prefs.tameSnow ? 1 : 0);
      gl.uniform1f(u.u_autoSeason, prefs.autoSeasonal ? 1 : 0);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    } else if (this.shaderCanvas) {
      this.shaderCanvas.hidden = true;
    }

    // ── Dynamic Atmosphere Overlay (2D Canvas) ───────────────────────────
    if (!this.atmoCanvas || !this.atmoCtx) return;
    if (!needsAtmospherePass(prefs) || !inGame) {
      this.atmoCanvas.hidden = true;
      return;
    }

    const ac = this.atmoCanvas;
    if (ac.width !== rect.lw || ac.height !== rect.lh) {
      ac.width = rect.lw;
      ac.height = rect.lh;
    }
    ac.hidden = false;

    const ctx = this.atmoCtx;
    ctx.clearRect(0, 0, rect.lw, rect.lh);

    const timeOfDay = hour + (rawMin / 15);
    const isRain = (weatherFlags & 0x0002) !== 0 || (weatherFlags & 0x0310) !== 0;
    const isSnow = (weatherFlags & 0x0008) !== 0;
    const isNight = timeOfDay >= 19.0 || timeOfDay < 5.5;

    // 1. Time-of-day tint
    if (prefs.timeOfDayTint) {
      if (outdoor) {
        if (timeOfDay >= 5.5 && timeOfDay < 8.0) {
          const a = (1 - (timeOfDay - 5.5) / 2.5) * 0.14;
          ctx.fillStyle = `rgba(255, 200, 140, ${a.toFixed(3)})`;
          ctx.fillRect(0, 0, rect.lw, rect.lh);
        } else if (timeOfDay >= 16.0 && timeOfDay < 19.0) {
          const t = (timeOfDay - 16.0) / 3.0;
          const a = Math.sin(t * Math.PI) * 0.22;
          ctx.fillStyle = `rgba(255, 148, 72, ${a.toFixed(3)})`;
          ctx.fillRect(0, 0, rect.lw, rect.lh);
        } else if (isNight) {
          ctx.fillStyle = 'rgba(20, 32, 74, 0.22)';
          ctx.fillRect(0, 0, rect.lw, rect.lh);
        }
      } else if (isNight) {
        // Warm cozy hearth glow indoors at night
        const grad = ctx.createRadialGradient(
          rect.lw * 0.5, rect.lh * 0.48, rect.lw * 0.08,
          rect.lw * 0.5, rect.lh * 0.5, rect.lw * 0.65,
        );
        grad.addColorStop(0, 'rgba(255, 188, 100, 0.06)');
        grad.addColorStop(1, 'rgba(18, 12, 24, 0.18)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, rect.lw, rect.lh);
      }
    }

    // 2. Night fireflies (outdoors Spring/Summer/Autumn when clear)
    if (prefs.nightFireflies && outdoor && isNight && !isRain && !isSnow && season !== 3) {
      for (const f of this.fireflies) {
        f.x += f.vx * dt;
        f.y += f.vy * dt + Math.sin(now * 0.001 + f.phase) * 0.004 * dt;
        if (f.x < -0.05) f.x = 1.05;
        if (f.x > 1.05) f.x = -0.05;
        if (f.y < 0.08) f.y = 0.88;
        if (f.y > 0.92) f.y = 0.15;
        const glow = 0.3 + 0.7 * Math.max(0, Math.sin(now * 0.002 * f.speed + f.phase));
        const gx = f.x * rect.lw;
        const gy = f.y * rect.lh;
        const r = Math.max(4, rect.lw * 0.008);
        const rad = ctx.createRadialGradient(gx, gy, 0.5, gx, gy, r);
        rad.addColorStop(0, `rgba(255, 248, 165, ${(0.85 * glow).toFixed(3)})`);
        rad.addColorStop(1, 'rgba(255, 230, 90, 0)');
        ctx.fillStyle = rad;
        ctx.beginPath();
        ctx.arc(gx, gy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 3. Seasonal drifting particles (Spring petals & Autumn leaves on clear days)
    if (prefs.seasonalParticles && outdoor && !isRain && !isSnow && (season === 0 || season === 2)) {
      const color = season === 0 ? 'rgba(255, 198, 218, 0.75)' : 'rgba(232, 134, 52, 0.72)';
      ctx.fillStyle = color;
      for (const p of this.particles) {
        p.y += p.speedY * dt;
        p.x += (p.driftX + Math.sin(now * 0.0015 + p.phase) * 0.025) * dt;
        if (p.y > 1.05) { p.y = -0.04; p.x = Math.random(); }
        if (p.x < -0.05) p.x = 1.05;
        if (p.x > 1.05) p.x = -0.05;
        ctx.save();
        ctx.translate(p.x * rect.lw, p.y * rect.lh);
        ctx.rotate(now * 0.0012 + p.phase);
        ctx.fillRect(-p.size, -p.size * 0.5, p.size * 2, p.size);
        ctx.restore();
      }
    }

    // 4. Ambient rain / snow polish synced to live weather
    if (prefs.weatherPolish && outdoor && (isRain || isSnow)) {
      if (isRain) {
        ctx.strokeStyle = 'rgba(180, 215, 255, 0.30)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (const p of this.particles) {
          p.y += (0.9 + p.speedY * 5) * dt;
          p.x -= 0.16 * dt;
          if (p.y > 1.05) { p.y = -0.05; p.x = Math.random(); }
          if (p.x < -0.05) p.x = 1.05;
          const rx = p.x * rect.lw;
          const ry = p.y * rect.lh;
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - 4, ry + 13);
        }
        ctx.stroke();
      } else if (isSnow) {
        ctx.fillStyle = 'rgba(240, 248, 255, 0.55)';
        for (const p of this.particles) {
          p.y += (0.11 + p.speedY) * dt;
          p.x += Math.sin(now * 0.001 + p.phase) * 0.03 * dt;
          if (p.y > 1.05) { p.y = -0.04; p.x = Math.random(); }
          if (p.x < -0.05) p.x = 1.05;
          if (p.x > 1.05) p.x = -0.05;
          ctx.beginPath();
          ctx.arc(p.x * rect.lw, p.y * rect.lh, p.size * 0.85, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
}
