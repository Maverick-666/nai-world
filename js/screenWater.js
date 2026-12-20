/**
 * 全屏持久玻璃水滴遮挡与擦拭系统（ScreenWaterOverlay）
 *
 * - 覆盖整个浏览器视口（z-index: 9999），盖住画布及页面全部按钮
 * - 免选抹布工具：直接在有水区域按下拖动即自动显现 prop-cloth 实时擦拭
 * - 仅已擦净区域放行底层交互；未擦净区域精准拦截 pointer/touch/click
 * - 必须擦净 >= 94% 才会收起；未擦完的状态跨物种、跨刷新永久保留在 localStorage
 */

export const LS_SCREEN_WATER_KEY = "nai_world_screen_water_v1";
export const GRID_COLS = 48;
export const GRID_ROWS = 28;
export const CLEAR_THRESHOLD = 0.94;
export const WET_INTERCEPT_THRESHOLD = 64;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function encodeBytes(u8) {
  let bin = "";
  for (let i = 0; i < u8.length; i++) {
    bin += String.fromCharCode(u8[i]);
  }
  if (typeof btoa === "function") return btoa(bin);
  return Buffer.from(u8).toString("base64");
}

function decodeBytes(b64, expectedLen) {
  if (typeof b64 !== "string" || !b64) return null;
  try {
    let bin;
    if (typeof atob === "function") {
      bin = atob(b64);
      if (bin.length !== expectedLen) return null;
      const out = new Uint8Array(expectedLen);
      for (let i = 0; i < expectedLen; i++) out[i] = bin.charCodeAt(i);
      return out;
    }
    const buf = Buffer.from(b64, "base64");
    if (buf.length !== expectedLen) return null;
    return new Uint8Array(buf);
  } catch {
    return null;
  }
}

export class ScreenWaterOverlay {
  constructor(opts = {}) {
    this.audio = opts.audio || null;
    this.storage = opts.storage || (typeof localStorage !== "undefined" ? localStorage : null);
    this.doc = opts.document ?? (typeof document !== "undefined" ? document : null);
    this.win = opts.window ?? (typeof window !== "undefined" ? window : null);

    this.cols = GRID_COLS;
    this.rows = GRID_ROWS;
    this.grid = new Uint8Array(this.cols * this.rows);
    this.droplets = [];
    this.active = false;
    this.isNight = false;

    this.wiping = false;
    this.activePointerId = null;
    this.hoverWet = false;
    this.isTouch = false;
    this.cursorX = 0;
    this.cursorY = 0;
    this.lastWipeX = 0;
    this.lastWipeY = 0;
    this.clothTilt = 0;
    this.lastBlockedAt = 0;
    this.wipeSoundCd = 0;
    this.fadeOutAlpha = 0;
    this._saveTimer = null;
    this._needsMaskRebuild = false;

    this.vw = this.win?.innerWidth || 1280;
    this.vh = this.win?.innerHeight || 720;
    this.dpr = 1;

    this.canvas = null;
    this.ctx = null;
    this.hudEl = null;
    this.maskCanvas = null;
    this.maskCtx = null;
    this.fogCanvas = null;
    this.clothImg = null;
    this.clothLoaded = false;

    if (this.doc?.body) {
      this._mountDOM();
    }
    this.loadState();
    if (this.active) this._loadCloth();
  }

  _mountDOM() {
    const cvs = this.doc.createElement("canvas");
    cvs.id = "screenWaterCanvas";
    cvs.className = "screen-water-canvas";
    cvs.setAttribute("aria-hidden", "true");
    cvs.hidden = true;
    this.doc.body.appendChild(cvs);
    this.canvas = cvs;
    this.ctx = cvs.getContext("2d");

    const hud = this.doc.createElement("div");
    hud.className = "screen-water-hud";
    hud.setAttribute("aria-hidden", "true");
    hud.hidden = true;
    this.doc.body.appendChild(hud);
    this.hudEl = hud;

    // 480x280 离屏 Alpha 擦拭掩膜 + 冷凝雾图层
    this.maskCanvas = this.doc.createElement("canvas");
    this.maskCanvas.width = 480;
    this.maskCanvas.height = 280;
    this.maskCtx = this.maskCanvas.getContext("2d");

    this.fogCanvas = this._buildFogTexture(480, 280);

    this._bindEvents();
    this._syncViewportSize();
  }

  _buildFogTexture(w, h) {
    const c = this.doc.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d");

    // 柔润潮湿水雾底膜（边缘略浓，中间仍隐约透出奶世界轮廓）
    const grad = g.createRadialGradient(w * 0.5, h * 0.48, w * 0.12, w * 0.5, h * 0.5, w * 0.68);
    grad.addColorStop(0, "rgba(224, 240, 250, 0.28)");
    grad.addColorStop(0.55, "rgba(210, 232, 246, 0.42)");
    grad.addColorStop(1, "rgba(196, 224, 242, 0.56)");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);

    // 细腻微型冷凝水汽斑点
    let seed = 13579;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 650; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 1.2 + rand() * 5.2;
      g.fillStyle = `rgba(255, 255, 255, ${(0.04 + rand() * 0.08).toFixed(3)})`;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    return c;
  }

  _syncViewportSize() {
    if (!this.win || !this.canvas) return;
    this.vw = Math.max(300, this.win.innerWidth || 1280);
    this.vh = Math.max(200, this.win.innerHeight || 720);
    this.dpr = Math.min(this.win.devicePixelRatio || 1, 2);
    const pw = Math.round(this.vw * this.dpr);
    const ph = Math.round(this.vh * this.dpr);
    if (this.canvas.width !== pw || this.canvas.height !== ph) {
      this.canvas.width = pw;
      this.canvas.height = ph;
    }
  }

  _bindEvents() {
    if (!this.win) return;

    this.win.addEventListener("resize", () => this._syncViewportSize());

    // Capture 阶段精准拦截未擦净区域，放行已擦净区域
    this.win.addEventListener(
      "touchstart",
      (e) => {
        if (!this.active) return;
        this.isTouch = true;
        const t = e.touches?.[0];
        if (!t) return;
        if (this.isWetAtClient(t.clientX, t.clientY)) {
          this.lastBlockedAt = Date.now();
          e.preventDefault();
          e.stopImmediatePropagation();
        }
      },
      { capture: true, passive: false }
    );

    this.win.addEventListener(
      "pointerdown",
      (e) => {
        if (!this.active) return;
        this.isTouch = e.pointerType === "touch";
        this.cursorX = e.clientX;
        this.cursorY = e.clientY;
        const wet = this.isWetAtClient(e.clientX, e.clientY);
        this.hoverWet = wet;
        this._syncHoverCursorClass();
        if (!wet) return;

        this.lastBlockedAt = Date.now();
        this.wiping = true;
        this.activePointerId = e.pointerId;
        this.lastWipeX = e.clientX;
        this.lastWipeY = e.clientY;
        e.preventDefault();
        e.stopImmediatePropagation();

        this.wipeSegment(e.clientX, e.clientY, e.clientX, e.clientY, 120);
        this._scheduleSave();
      },
      { capture: true }
    );

    this.win.addEventListener(
      "pointermove",
      (e) => {
        if (!this.active) return;
        this.isTouch = e.pointerType === "touch";
        this.cursorX = e.clientX;
        this.cursorY = e.clientY;

        if (this.wiping && (this.activePointerId === null || e.pointerId === this.activePointerId)) {
          e.preventDefault();
          e.stopImmediatePropagation();
          const dx = e.clientX - this.lastWipeX;
          const dy = e.clientY - this.lastWipeY;
          const dist = Math.hypot(dx, dy);
          const speed = Math.min(1800, dist * 45);
          this.clothTilt += (clamp(dx * 0.015, -0.35, 0.35) - this.clothTilt) * 0.35;
          this.wipeSegment(this.lastWipeX, this.lastWipeY, e.clientX, e.clientY, speed);
          this.lastWipeX = e.clientX;
          this.lastWipeY = e.clientY;
          this._scheduleSave();
          return;
        }

        const wet = this.isWetAtClient(e.clientX, e.clientY);
        if (wet !== this.hoverWet) {
          this.hoverWet = wet;
          this._syncHoverCursorClass();
        }
      },
      { capture: true }
    );

    const endWipe = (e) => {
      if (!this.wiping) return;
      if (this.activePointerId !== null && e.pointerId !== undefined && e.pointerId !== this.activePointerId) return;
      this.wiping = false;
      this.activePointerId = null;
      this.clothTilt = 0;
      if (this.isTouch) this.hoverWet = false;
      this._syncHoverCursorClass();
      this.saveState();
    };
    this.win.addEventListener("pointerup", endWipe, { capture: true });
    this.win.addEventListener("pointercancel", endWipe, { capture: true });

    this.win.addEventListener(
      "mousedown",
      (e) => {
        if (!this.active) return;
        if (this.isWetAtClient(e.clientX, e.clientY)) {
          this.lastBlockedAt = Date.now();
          e.preventDefault();
          e.stopImmediatePropagation();
        }
      },
      { capture: true }
    );

    this.win.addEventListener(
      "click",
      (e) => {
        if (!this.active) return;
        const isSynthetic = e.detail === 0;
        if ((!isSynthetic && this.isWetAtClient(e.clientX, e.clientY)) || Date.now() - this.lastBlockedAt < 450) {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
      },
      { capture: true }
    );

    const flushSave = () => {
      if (this.active) this.saveState();
    };
    this.win.addEventListener("pagehide", flushSave);
    this.doc?.addEventListener("visibilitychange", () => {
      if (this.doc.visibilityState === "hidden") flushSave();
    });
  }

  _syncHoverCursorClass() {
    if (!this.doc?.documentElement) return;
    const hideCursor = this.active && !this.isTouch && (this.wiping || this.hoverWet);
    this.doc.documentElement.classList.toggle("is-water-hover-wet", hideCursor);
  }

  _loadCloth() {
    if (this.clothImg || typeof Image === "undefined") return;
    this.clothImg = new Image();
    this.clothImg.onload = () => { this.clothLoaded = true; };
    this.clothImg.src = "assets/images/prop-cloth.webp";
  }

  /** 对外触发全屏喷水（默认覆盖 100% 玻璃面积 + 约 132 颗真实立体水滴） */
  spray(opts = {}) {
    this._loadCloth();
    this.grid.fill(255);
    this.active = true;
    this.fadeOutAlpha = 1;
    this.droplets = [];

    const count = opts.count || 132;
    for (let i = 0; i < count; i++) {
      // 大水滴 18%、中水滴 38%、细腻微水珠 44%
      const tier = i < count * 0.18 ? 2 : i < count * 0.56 ? 1 : 0;
      const rNorm =
        tier === 2
          ? 0.011 + Math.random() * 0.009
          : tier === 1
          ? 0.0055 + Math.random() * 0.0045
          : 0.0022 + Math.random() * 0.0028;
      this.droplets.push({
        u: 0.02 + Math.random() * 0.96,
        v: 0.02 + Math.random() * 0.94,
        rNorm,
        vyNorm: tier === 2 ? 0.0045 + Math.random() * 0.0075 : tier === 1 ? 0.001 + Math.random() * 0.0024 : 0,
        trail: tier === 2 ? 0.008 + Math.random() * 0.025 : 0,
        wobble: Math.random() * Math.PI * 2,
      });
    }

    this._needsMaskRebuild = true;
    this._syncDOMVisibility();
    this._updateHud();
    this.saveState();
  }

  /** 判断某视口坐标是否仍被水膜覆盖（未擦净则返回 true 拦截交互） */
  isWetAtClient(clientX, clientY) {
    if (!this.active) return false;
    const u = clamp(clientX / (this.vw || 1), 0, 0.9999);
    const v = clamp(clientY / (this.vh || 1), 0, 0.9999);
    const col = Math.min(this.cols - 1, Math.floor(u * this.cols));
    const row = Math.min(this.rows - 1, Math.floor(v * this.rows));
    return this.grid[row * this.cols + col] >= WET_INTERCEPT_THRESHOLD;
  }

  /** 抹布笔刷半径（随视口小边等比，控制到必须认真擦满全屏） */
  getBrushRadiusPx() {
    return clamp(Math.min(this.vw, this.vh) * 0.082, 42, 66);
  }

  /** 沿线段擦拭水膜与水滴 */
  wipeSegment(x0, y0, x1, y1, speed = 220) {
    if (!this.active) return;
    const brushR = this.getBrushRadiusPx();
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(1, Math.ceil(dist / Math.max(8, brushR * 0.28)));
    let wipedAnyWet = false;

    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const cx = x0 + (x1 - x0) * t;
      const cy = y0 + (y1 - y0) * t;
      const cu = cx / (this.vw || 1);
      const cv = cy / (this.vh || 1);
      const ru = brushR / (this.vw || 1);
      const rv = brushR / (this.vh || 1);

      const cMin = Math.max(0, Math.floor((cu - ru) * this.cols));
      const cMax = Math.min(this.cols - 1, Math.floor((cu + ru) * this.cols));
      const rMin = Math.max(0, Math.floor((cv - rv) * this.rows));
      const rMax = Math.min(this.rows - 1, Math.floor((cv + rv) * this.rows));

      for (let rr = rMin; rr <= rMax; rr++) {
        for (let cc = cMin; cc <= cMax; cc++) {
          const cellU = (cc + 0.5) / this.cols;
          const cellV = (rr + 0.5) / this.rows;
          const d = Math.hypot((cellU - cu) * this.vw, (cellV - cv) * this.vh);
          if (d <= brushR) {
            const idx = rr * this.cols + cc;
            const prev = this.grid[idx];
            if (prev > 0) {
              if (prev >= WET_INTERCEPT_THRESHOLD) wipedAnyWet = true;
              const falloff = d < brushR * 0.62 ? 1 : 1 - (d - brushR * 0.62) / (brushR * 0.38);
              const next = Math.max(0, Math.round(prev * (1 - clamp(falloff, 0.2, 1))));
              this.grid[idx] = next < 18 ? 0 : next;
            }
          }
        }
      }

      // 擦除离屏 Mask 纹理
      if (this.maskCtx) {
        const mw = this.maskCanvas.width;
        const mh = this.maskCanvas.height;
        const mx = cu * mw;
        const my = cv * mh;
        const mrx = Math.max(12, ru * mw);
        const mry = Math.max(12, rv * mh);
        this.maskCtx.save();
        this.maskCtx.globalCompositeOperation = "destination-out";
        this.maskCtx.translate(mx, my);
        this.maskCtx.scale(1, mry / mrx);
        const rg = this.maskCtx.createRadialGradient(0, 0, mrx * 0.45, 0, 0, mrx);
        rg.addColorStop(0, "rgba(0,0,0,1)");
        rg.addColorStop(0.75, "rgba(0,0,0,0.88)");
        rg.addColorStop(1, "rgba(0,0,0,0)");
        this.maskCtx.fillStyle = rg;
        this.maskCtx.beginPath();
        this.maskCtx.arc(0, 0, mrx, 0, Math.PI * 2);
        this.maskCtx.fill();
        this.maskCtx.restore();
      }

      // 抹去被擦到的玻璃水滴
      for (let i = this.droplets.length - 1; i >= 0; i--) {
        const d = this.droplets[i];
        const dd = Math.hypot((d.u - cu) * this.vw, (d.v - cv) * this.vh);
        if (dd <= brushR * 0.92) {
          this.droplets.splice(i, 1);
        }
      }
    }

    if (wipedAnyWet && this.wipeSoundCd <= 0 && this.audio?.playGlassWipe) {
      this.audio.playGlassWipe(speed);
      this.wipeSoundCd = 0.095;
    }

    const cleared = this.getClearedRatio();
    this._updateHud(cleared);
    if (cleared >= CLEAR_THRESHOLD) {
      this.clearAll();
    }
  }

  /** 返回已被彻底擦净的网格比例 (0..1) */
  getClearedRatio() {
    let clean = 0;
    const total = this.grid.length;
    for (let i = 0; i < total; i++) {
      if (this.grid[i] < WET_INTERCEPT_THRESHOLD) clean += 1;
    }
    return clean / total;
  }

  clearAll() {
    this.active = false;
    this.wiping = false;
    this.activePointerId = null;
    this.hoverWet = false;
    this.grid.fill(0);
    this.droplets = [];
    this.fadeOutAlpha = 0;
    this._syncHoverCursorClass();
    this._syncDOMVisibility();
    if (this._saveTimer) {
      clearTimeout(this._saveTimer);
      this._saveTimer = null;
    }
    try {
      this.storage?.removeItem(LS_SCREEN_WATER_KEY);
    } catch {
      // ignore storage error
    }
  }

  _scheduleSave() {
    if (this._saveTimer) return;
    this._saveTimer = setTimeout(() => {
      this._saveTimer = null;
      this.saveState();
    }, 180);
  }

  saveState() {
    if (!this.storage) return;
    if (!this.active || this.getClearedRatio() >= CLEAR_THRESHOLD) {
      try {
        this.storage.removeItem(LS_SCREEN_WATER_KEY);
      } catch {
        // ignore
      }
      return;
    }
    const payload = {
      v: 1,
      active: true,
      cols: this.cols,
      rows: this.rows,
      gridB64: encodeBytes(this.grid),
      droplets: this.droplets.slice(0, 140).map((d) => ({
        u: Math.round(d.u * 1000) / 1000,
        v: Math.round(d.v * 1000) / 1000,
        rNorm: Math.round(d.rNorm * 10000) / 10000,
        vyNorm: Math.round(d.vyNorm * 10000) / 10000,
        trail: Math.round(d.trail * 1000) / 1000,
      })),
    };
    try {
      this.storage.setItem(LS_SCREEN_WATER_KEY, JSON.stringify(payload));
    } catch {
      // ignore quota/private mode error
    }
  }

  loadState() {
    if (!this.storage) return false;
    try {
      const raw = this.storage.getItem(LS_SCREEN_WATER_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.active || parsed.cols !== this.cols || parsed.rows !== this.rows) {
        return false;
      }
      const grid = decodeBytes(parsed.gridB64, this.cols * this.rows);
      if (!grid) return false;
      this.grid = grid;
      if (this.getClearedRatio() >= CLEAR_THRESHOLD) {
        this.clearAll();
        return false;
      }
      this.active = true;
      this.fadeOutAlpha = 1;
      this.droplets = Array.isArray(parsed.droplets)
        ? parsed.droplets.map((d) => ({
            u: clamp(Number(d.u) || 0.5, 0.01, 0.99),
            v: clamp(Number(d.v) || 0.5, 0.01, 0.98),
            rNorm: clamp(Number(d.rNorm) || 0.006, 0.002, 0.025),
            vyNorm: clamp(Number(d.vyNorm) || 0, 0, 0.016),
            trail: clamp(Number(d.trail) || 0, 0, 0.045),
            wobble: Math.random() * Math.PI * 2,
          }))
        : [];
      this._needsMaskRebuild = true;
      this._syncDOMVisibility();
      this._updateHud();
      return true;
    } catch {
      return false;
    }
  }

  _rebuildMaskFromGrid() {
    if (!this.maskCtx) return;
    const mw = this.maskCanvas.width;
    const mh = this.maskCanvas.height;
    const cw = mw / this.cols;
    const ch = mh / this.rows;
    this.maskCtx.clearRect(0, 0, mw, mh);
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const val = this.grid[r * this.cols + c];
        if (val <= 0) continue;
        this.maskCtx.fillStyle = `rgba(255,255,255,${(val / 255).toFixed(3)})`;
        this.maskCtx.fillRect(c * cw - 0.6, r * ch - 0.6, cw + 1.2, ch + 1.2);
      }
    }
    this._needsMaskRebuild = false;
  }

  _syncDOMVisibility() {
    if (this.canvas) this.canvas.hidden = !this.active;
    if (this.hudEl) this.hudEl.hidden = !this.active;
  }

  _updateHud(cleared = this.getClearedRatio()) {
    if (!this.hudEl || !this.active) return;
    const pct = Math.min(99, Math.round((cleared / CLEAR_THRESHOLD) * 100));
    this.hudEl.textContent =
      pct <= 2
        ? "💧 镜头被奶象喷湿啦！直接用抹布擦净屏幕才能继续点击"
        : `🧻 擦拭屏幕水滴中 · ${pct}%（未擦处暂不可点击）`;
  }

  tick(dt, isNight = false) {
    if (!this.active) return;
    this.isNight = Boolean(isNight);
    this.wipeSoundCd = Math.max(0, this.wipeSoundCd - dt);

    // 较重的大水滴顺着玻璃极其缓慢地向下粘滞滑动
    for (let i = 0; i < this.droplets.length; i++) {
      const d = this.droplets[i];
      if (d.vyNorm > 0) {
        const col = Math.min(this.cols - 1, Math.floor(d.u * this.cols));
        const row = Math.min(this.rows - 1, Math.floor(d.v * this.rows));
        const wet = this.grid[row * this.cols + col] >= WET_INTERCEPT_THRESHOLD;
        if (wet) {
          d.v += d.vyNorm * dt;
          d.u = clamp(d.u + Math.sin(d.wobble + d.v * 18) * 0.0005 * dt, 0.02, 0.98);
          d.trail = Math.min(0.045, d.trail + d.vyNorm * dt * 0.4);
          if (d.v > 0.99) d.v = 0.03;
        }
      }
    }

    if (this.canvas && this.ctx) {
      this._render();
    }
  }

  _render() {
    this._syncViewportSize();
    if (this._needsMaskRebuild) {
      this._rebuildMaskFromGrid();
    }
    const ctx = this.ctx;
    const w = this.vw;
    const h = this.vh;
    const baseSide = Math.max(w, h);

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // 1. 冷凝水雾图层 + Alpha 擦拭掩膜裁切
    if (this.fogCanvas && this.maskCanvas) {
      ctx.save();
      ctx.globalAlpha = this.isNight ? 0.78 : 0.92;
      ctx.drawImage(this.fogCanvas, 0, 0, w, h);
      ctx.globalCompositeOperation = "destination-in";
      ctx.drawImage(this.maskCanvas, 0, 0, w, h);
      ctx.restore();
    }

    // 2. 真实立体折射玻璃水滴与缓慢重力湿痕
    for (let i = 0; i < this.droplets.length; i++) {
      const d = this.droplets[i];
      const col = Math.min(this.cols - 1, Math.floor(d.u * this.cols));
      const row = Math.min(this.rows - 1, Math.floor(d.v * this.rows));
      const wetness = this.grid[row * this.cols + col] / 255;
      if (wetness < 0.22) continue;

      const x = d.u * w;
      const y = d.v * h;
      const r = Math.max(2.2, d.rNorm * baseSide);

      ctx.save();
      ctx.globalAlpha = clamp(wetness * 1.15, 0, 0.95);

      // 滑落尾迹细湿痕
      if (d.trail > 0.004 && r > 7) {
        const th = d.trail * h;
        const tg = ctx.createLinearGradient(x, y - th, x, y);
        tg.addColorStop(0, "rgba(255, 255, 255, 0)");
        tg.addColorStop(1, "rgba(225, 244, 255, 0.34)");
        ctx.strokeStyle = tg;
        ctx.lineWidth = Math.max(1.5, r * 0.28);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x, y - th);
        ctx.lineTo(x, y - r * 0.4);
        ctx.stroke();
      }

      // 下方柔和折射投影
      ctx.fillStyle = this.isNight ? "rgba(6, 14, 28, 0.34)" : "rgba(38, 52, 64, 0.24)";
      ctx.beginPath();
      ctx.ellipse(x + r * 0.14, y + r * 0.26, r * 0.96, r * 1.08, 0, 0, Math.PI * 2);
      ctx.fill();

      // 立体凸透镜水珠本体（上暗缘 + 底部亮折射弧）
      const dg = ctx.createRadialGradient(x - r * 0.18, y - r * 0.28, r * 0.12, x, y, r * 1.08);
      dg.addColorStop(0, "rgba(255, 255, 255, 0.45)");
      dg.addColorStop(0.5, "rgba(218, 240, 254, 0.16)");
      dg.addColorStop(0.86, "rgba(154, 198, 224, 0.46)");
      dg.addColorStop(1, "rgba(255, 255, 255, 0.72)");
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 0.94, r * 1.08, 0, 0, Math.PI * 2);
      ctx.fill();

      // 底部聚焦焦散亮斑
      if (r >= 4.5) {
        ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
        ctx.lineWidth = Math.max(1, r * 0.13);
        ctx.beginPath();
        ctx.arc(x, y + r * 0.16, r * 0.66, 0.36, Math.PI - 0.36);
        ctx.stroke();
      }

      // 左上角 crisp 高光点 + 次反光点
      ctx.fillStyle = "rgba(255, 255, 255, 0.94)";
      ctx.beginPath();
      ctx.ellipse(x - r * 0.32, y - r * 0.36, Math.max(1, r * 0.24), Math.max(0.8, r * 0.15), -0.45, 0, Math.PI * 2);
      ctx.fill();

      if (r >= 8) {
        ctx.fillStyle = "rgba(255, 255, 255, 0.56)";
        ctx.beginPath();
        ctx.arc(x + r * 0.28, y + r * 0.32, r * 0.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 3. 自动显现写实微湿抹布擦拭光标（无需选工具，擦拭中或悬停湿区即显）
    const showCloth = this.wiping || (!this.isTouch && this.hoverWet);
    if (showCloth && this.clothLoaded && this.clothImg) {
      const clothW = clamp(Math.min(w, h) * 0.18, 92, 138);
      const clothH = clothW * (this.clothImg.naturalHeight / (this.clothImg.naturalWidth || 1));
      ctx.save();
      ctx.translate(this.cursorX, this.cursorY);
      ctx.rotate(this.clothTilt + (this.wiping ? -0.08 : 0.04));
      const pressScale = this.wiping ? 0.94 : 1.0;
      ctx.scale(pressScale, pressScale);

      ctx.shadowColor = "rgba(22, 34, 48, 0.28)";
      ctx.shadowBlur = this.wiping ? 10 : 18;
      ctx.shadowOffsetX = this.wiping ? 4 : 8;
      ctx.shadowOffsetY = this.wiping ? 6 : 14;
      ctx.drawImage(this.clothImg, -clothW * 0.42, -clothH * 0.44, clothW, clothH);
      ctx.restore();
    }

    ctx.restore();
  }
}
