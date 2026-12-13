/**
 * 全站统一响应式视口与触屏手感核心底座（ViewportMetrics）
 *
 * 彻底消除各场景写死桌面像素、手机端角色/道具偏大、手指遮挡目标、窄屏热区难按等系统性问题。
 * 所有现有 10 大生境、跨图联动剧场、专属手部以及未来新增物种均统一从此模块获取：
 *   1. scale / entityScale / cursorScale / handScale：按画布宽统一等比缩放
 *   2. touchHitMultiplier（触屏自动 1.38x 热区加成）
 *   3. getTouchOffsetY（精准瞄准/拖拽道具自动上移至指尖上方，手指不再挡目标）
 *   4. mapClientToCanvas（统一支持正常模式与 iOS CSS 90° 强制横屏沉浸模式的精准坐标映射）
 */

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function detectInitialCoarsePointer() {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  try {
    return window.matchMedia("(pointer: coarse)").matches;
  } catch {
    return false;
  }
}

const PRECISION_TOOLS = new Set([
  "cat:secondary",      // 羽毛逗猫棒
  "cat:tertiary",       // 红点激光笔
  "scorpion:secondary", // UV 紫光手电
  "scorpion:quaternary",// 空镊子
  "shrimp:tertiary",    // 顶部大抄网
  "crab:secondary",     // 拔河小树枝
  "mouse:tertiary",     // 猫咪金铃铛
  "pterosaur:tertiary", // 史前大芭蕉扇
  "capybara:tertiary",  // 桧木水瓢
  "teabag:secondary",   // 奶茶包 / 细嘴热水壶
]);

const DROP_THROW_TOOLS = new Set([
  "fox:secondary", "fox:tertiary", "panda:secondary", "panda:tertiary",
  "bird:secondary",     // 小米勺
  "elephant:secondary", // 香蕉
  "elephant:tertiary",  // 红泥巴团
  "elephant:quaternary",// 大西瓜
  "rabbit:secondary",   // 胡萝卜
  "mouse:secondary",    // 奶酪
  "shrimp:secondary",   // 绿藻片
  "scorpion:tertiary",  // 面包虫
  "dog:secondary",      // 飞盘
  "dog:tertiary",       // 大骨头
  "penguin:secondary",  // 银小鱼
  "penguin:tertiary",   // 实心雪球
  "pterosaur:secondary",// 远古小银鱼
  "turtle:secondary",   // 脆嫩生菜叶
  "snake:secondary",    // 鲜嫩小肉块
  "capybara:secondary", // 温泉小橘子
  "chicken:secondary",  // 散玉米粒
  "chicken:tertiary",   // 小石子
]);

class ViewportMetrics {
  constructor() {
    this.width = 960;
    this.height = 600;
    this.dpr = 1;
    this.scale = 1;
    this.entityScale = 1;
    this.cursorScale = 1;
    this.handScale = 1;

    this.isTouch = detectInitialCoarsePointer();
    this.isCompact = false;
    this.isForcedLandscape = false;
    this.isLandscapeImmersive = false;
    this.touchHitMultiplier = this.isTouch ? 1.38 : 1.0;
    this.touchVisualOffsetY = this.isTouch ? 28 : 0;
  }

  /** 画布尺寸或横竖屏状态变化时由 main.js 统一调用 */
  update(width, height, dpr = 1, opts = {}) {
    this.width = Math.max(280, Number(width) || 960);
    this.height = Math.max(200, Number(height) || 600);
    this.dpr = dpr || 1;

    if (typeof opts.isForcedLandscape === "boolean") {
      this.isForcedLandscape = opts.isForcedLandscape;
    }
    if (typeof opts.isLandscapeImmersive === "boolean") {
      this.isLandscapeImmersive = opts.isLandscapeImmersive;
    }

    const winW = typeof window !== "undefined" ? window.innerWidth : this.width;
    this.isCompact = this.width <= 640 || winW <= 640;

    // 统一以 920px 桌面标准画布为 1.0 基准
    const raw = this.width / 920;
    this.scale = clamp(raw, 0.40, 1.14);
    this.entityScale = clamp(raw, 0.48, 1.14);
    this.cursorScale = clamp(raw, 0.54, 1.08);
    this.handScale = clamp(raw, 0.42, 1.16);

    this._syncTouchDerived();
  }

  setTouch(isTouch) {
    const next = Boolean(isTouch);
    if (this.isTouch !== next) {
      this.isTouch = next;
      this._syncTouchDerived();
    }
  }

  _syncTouchDerived() {
    this.touchHitMultiplier = this.isTouch ? 1.38 : 1.0;
    this.touchVisualOffsetY = this.isTouch
      ? Math.round(28 * clamp(this.width / 440, 0.84, 1.15))
      : 0;
  }

  /** 统一实体缩放（传入 canvasW 以兼容场景独立调用） */
  getEntityScale(canvasW = this.width, min = 0.48, max = 1.14) {
    return clamp((canvasW || this.width) / 920, min, max);
  }

  /** 统一道具/光标/特效缩放 */
  getPropScale(canvasW = this.width, min = 0.50, max = 1.12) {
    return clamp((canvasW || this.width) / 920, min, max);
  }

  /** 触屏热区放大倍率（触屏 1.38x，桌面鼠标准确 1.0x） */
  hitMult(isTouchOverride) {
    const touch = typeof isTouchOverride === "boolean" ? isTouchOverride : this.isTouch;
    return touch ? 1.38 : 1.0;
  }

  /** 将桌面基准像素半径按当前画布宽等比缩放，并在触屏上自动叠加易按加成 */
  scaledHit(basePx, canvasW = this.width, isTouchOverride) {
    return basePx * this.getPropScale(canvasW, 0.46, 1.12) * this.hitMult(isTouchOverride);
  }

  /**
   * 触屏防指尖遮挡偏移（像素，需从触点 y 中减去）：
   * - 精准瞄准/拖拽道具（激光笔、逗猫棒、UV 手电、镊子、大抄网、树枝、铃铛、沙漠拖石）：上移 ~30px
   * - 投喂/抛投道具（食物、雪球、飞盘、骨头）：轻度上移 ~18px
   * - 直接拍摸（手掌）与点击触发（冰钓竿、网球扔出）：0px 精准落指
   */
  getTouchOffsetY(speciesId, tool, isTouchOverride, isQuest = false, questPhase = "") {
    const touch = typeof isTouchOverride === "boolean" ? isTouchOverride : this.isTouch;
    if (!touch) return 0;

    const unit = clamp(this.width / 440, 0.84, 1.15);
    if (isQuest) {
      if (questPhase === "desert_rock") return Math.round(30 * unit);
      return 0;
    }

    const key = `${speciesId}:${tool}`;
    if (PRECISION_TOOLS.has(key)) {
      return Math.round(30 * unit);
    }
    if (DROP_THROW_TOOLS.has(key)) {
      return Math.round(18 * unit);
    }
    return 0;
  }

  /**
   * 将浏览器 clientX/clientY 精准映射为画布逻辑坐标（自动兼容 CSS 90° 强制横屏旋转！）
   */
  mapClientToCanvas(clientX, clientY, canvasEl, opts = {}) {
    const rect = canvasEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return { x: this.width * 0.5, y: this.height * 0.5 };

    let x;
    let y;
    if (this.isForcedLandscape) {
      // 顺时针旋转 90° 时：屏幕 Y 对应画布 +X，屏幕右→左 对应画布 +Y
      x = ((clientY - rect.top) / rect.height) * this.width;
      y = ((rect.right - clientX) / rect.width) * this.height;
    } else {
      x = ((clientX - rect.left) / rect.width) * this.width;
      y = ((clientY - rect.top) / rect.height) * this.height;
    }

    const offY = this.getTouchOffsetY(
      opts.speciesId || "",
      opts.tool || "primary",
      opts.isTouch,
      Boolean(opts.isQuest),
      opts.questPhase || ""
    );

    if (offY > 0) {
      y = clamp(y - offY, 8, this.height - 8);
    }

    return {
      x: clamp(x, 0, this.width),
      y: clamp(y, 0, this.height),
    };
  }
}

export const viewport = new ViewportMetrics();
