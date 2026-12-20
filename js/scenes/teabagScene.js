import { poses, drawDoze, drawReach, tugPose, tugTime } from "./teaBath.js?v=5.0.0";
import { TeaSwirl, spinFrames, hitSpoon, drawSpoon, drawSwirl, drawDizzyStars } from "./teaSwirl.js?v=5.0.0";
import { sizeMultiplier } from "../size.js";
import { loadImageWithRetry } from "../imgLoader.js";
import { viewport } from "../viewport.js?v=4.0.0-p0";

const DROP_DURATION = 1.43; // 与 quest-tomato-hit.mp3 0.22s 后 1.43s 处 BOOM! 完全同步
const POUR_DURATION = 4.87; // 与倒水音效 teabag-pour.mp3 时长精确匹配

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function easeOutCubic(t) {
  const u = 1 - clamp(t, 0, 1);
  return 1 - u * u * u;
}

function easeInOutQuad(t) {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 2 * x * x : 1 - ((-2 * x + 2) ** 2) / 2;
}

function mixNum(a, b, t) {
  return a + (b - a) * clamp(t, 0, 1);
}

function coverRect(w, h, imgW = 1586, imgH = 992) {
  const scale = Math.max(w / imgW, h / imgH);
  const dw = imgW * scale;
  const dh = imgH * scale;
  return { x: (w - dw) * 0.5, y: (h - dh) * 0.55, w: dw, h: dh };
}

// 沿夜景原画的窗框和桌沿裁剪，跟随背景一起缩放、裁切。
function drawTeaRain(ctx, r, time) {
  ctx.save();
  ctx.translate(r.x, r.y);
  ctx.scale(r.w / 950, r.h / 595);
  ctx.beginPath();
  ctx.moveTo(84, 259);
  ctx.lineTo(84, 173);
  ctx.lineTo(163, 120);
  ctx.lineTo(150, 0);
  ctx.lineTo(802, 0);
  ctx.lineTo(802, 259);
  ctx.closePath();
  ctx.clip();

  ctx.lineCap = "round";
  ctx.strokeStyle = "#c6eaff";
  for (let layer = 0; layer < 2; layer++) {
    ctx.globalAlpha = layer ? .34 : .18;
    ctx.lineWidth = Math.max(.76, 530 / r.w) * (layer ? 1.45 : 1);
    ctx.beginPath();
    const count = layer ? 48 : 96;
    for (let i = 0; i < count; i++) {
      const speed = 280 + (i * 73 % 195) + layer * 260;
      const fall = time * speed + i * 127 + layer * 73;
      const y = fall % 285;
      const x = 87 + (i * i * 47 + i * 23 + Math.floor(fall / 285) * 307) % 743 - y * .07;
      const length = speed * .021;
      ctx.moveTo(x, y);
      ctx.lineTo(x + length * .07, y - length);
    }
    ctx.stroke();
  }

  // 叶尖先蓄水，再垂直滴落。
  ctx.fillStyle = "#e0f5ff";
  for (const [x, y, period] of [[231, 111, 2.8], [282, 93, 3.7], [486, 72, 2.2], [536, 66, 3.3]]) {
    const age = (time + x * .01) % period;
    const t = Math.max(0, age - period + .55);
    const size = Math.min(1, age / (period - .55));
    ctx.globalAlpha = .75 * size;
    ctx.beginPath();
    ctx.ellipse(x, y + size * 2 + 820 * t * t, 1.7 * size, 2.4 * size + 8 * t, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.lineWidth = 1;
  for (let i = 0; i < 12; i++) {
    const cycle = time * 1.45 + i * .618;
    const age = cycle % 1;
    const x = 194 + (i * 193 + Math.floor(cycle) * 119) % 520;
    const y = 234 + (i * 13) % 22;
    ctx.globalAlpha = .4 * (1 - age);
    ctx.strokeStyle = Math.abs(x - 660) < 32 ? "#ffd58a" : "#b4e4fa";
    ctx.beginPath();
    ctx.ellipse(x, y, 1 + age * 14, .5 + age * 2.2, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * NO. 17 🧋 奶茶包（万物可奶）：晴雨茶室
 * - 原型图取自小红书「奶mo大王」
 * - 完整茶席闭环玩法：
 *   1) 🧋 从天而降（初见端倪）：清水玻璃杯起手，选茶包点击杯中，1.43s BOOM! 砸入水中炸开多层立体水花
 *   2) ✋ 浸水泡茶（茶香四溢）：手掌捏着茶包在清水中揉晃，水色从透明渐变成浓郁琥珀红茶
 *   3) ✨ 3D 前倾喝茶惊魂（逃离虎口）：点击右侧大杯柄，水杯凌空 3D 朝屏幕下方透视倾斜（无手参与），茶包吓跳摔趴木桌
 *   4) 💨 划飞惨叫与喝茶加满（被抛弃了 · 重返战场）：
 *      - 手掌把摔趴茶包捡回杯中，或将其划飞出屏幕触发惨叫「被抛弃了」；
 *      - 被扔出后茶杯留原茶水待点，再次点击茶杯会端起喝光、发出喝茶声，杯子变空后工具栏出现热水壶；
 *      - 选中热水壶点击空茶杯，伴随 4.87s 真实倒水声加满清水后茶壶收起、茶包归位，再次入杯解锁「重返战场」！
 */
export class TeabagScene {
  constructor(audio) {
    this.audio = audio;
    this.habitat = { bgLoaded: false, spritesReady: false };

    this.meta = {
      id: "teabag",
      tag: "NAI MASHUP SERIES · 万物可奶",
      name: "奶茶包",
      latin: "Nai-Teabag",
      desc: "奶茶包躲在茶罐里，怕下水，泡舒服了又舍不得出来。原型图取自小红书「奶mo大王」。",
      tips: [
        { label: "🧋 从天而降：", text: "点两次茶罐，或直接把奶茶包拖到杯里。" },
        { label: "✋ 浸水泡茶：", text: "轻点杯中茶包四次，或按住来回晃，泡出琥珀红茶。" },
        { label: "🤏 捏捏肚子：", text: "泡好后按住肚子，看看它能挤出几滴茶。松手后再捏一次试试。" },
        { label: "🥄 茶杯漩涡：", text: "泡好后点右边的金茶匙。按住加速，左右拖动换方向，松手看它缓过来。" },
        { label: "🍃 再泡五分钟：", text: "让它安静地打个盹，再试着拉几次左边的黄茶签。" },
        { label: "🫖 弃包重泡：", text: "点右侧大杯柄看茶包吓跳；把茶包划飞后可点茶杯喝光再用热水壶重添清水！" },
        { label: "🎨 原型出处：", text: "原型图取自小红书「奶mo大王」。" },
      ],
      secondaryToolLabel: "奶茶包",
      secondaryToolTitle: "投入奶茶包（一次性）",
      sizeTitle: "奶茶包体型调节",
      scaleLabel: "茶包大小",
      plumpLabel: "圆鼓程度",
      photoCaption: "杯里泡泡茶的奶茶包",
      photoLaughCaption: "杯里泡泡茶的奶茶包",
      dayTag: "SUNLIT TEA ROOM",
      nightTag: "RAINY NIGHT TEA ROOM",
    };

    this.sprites = {};
    this.w = 900;
    this.h = 620;
    this.night = false;
    this.time = 0;

    this.scale = 1;
    this.plump = 1;

    // 茶包状态机："absent" | "dropping" | "in_cup" | "sprawled" | "yeeted"
    this.bagState = "absent";
    // 茶杯液体状态机："ready_for_bag" | "occupied" | "drink_ready" | "drinking" | "empty" | "pouring"
    this.cupPhase = "ready_for_bag";
    this.liquidLevel = 1;
    this.steepProgress = 0;
    this.hasRefilledAfterDrink = false;
    this.tinPress = null;
    this.peekTime = null;
    this.restTime = 0;
    this.pulls = 0;
    this.brace = 0;
    this.tug = null;
    this.swirl = null;
    this.lastSqueeze = -Infinity;
    this.guardUntil = 0;
    this.tapStart = null;

    // 高空下落轨迹（1.43s 对齐 BOOM!）
    this.dropT = 0;
    this.tableJump = false;
    this.cupBumpY = 0;
    this.cupBumpVel = 0;

    // 杯内拖拽物理（相对杯中心局部偏移）
    this.draggingBag = false;
    this.bagOffsetX = 0;
    this.bagOffsetY = 0;
    this.bagVelX = 0;
    this.bagVelY = 0;
    this.bagSquishX = 1;
    this.bagSquishY = 1;
    this.bagTilt = 0;
    this.rubSoundCooldown = 0;
    this.wasSubmerged = true;

    // 桌面摔趴拖拽与飞出屏幕物理
    this.sprawlPos = { x: 640, y: 490 };
    this.draggingSprawl = false;
    this.dragVx = 0;
    this.dragVy = 0;
    this._lastDragPt = null;
    this._lastDragTs = 0;
    this._dragSamples = [];
    this.yeetPos = { x: 640, y: 490 };
    this.yeetVel = { vx: 0, vy: 0, rot: 0, vrot: 0 };
    this.yeetT = 0;

    // 棉绳纸标物理摆动
    this.tagAngle = 0;
    this.tagAngVel = 0;

    // 立体多层水花 + 泡茶茶雾 + 气泡 + 涟漪 + 蒸汽
    this.splashPlumes = [];
    this.splashCrown = null;
    this.splashMist = [];
    this.splashDrops = [];
    this.teaWisps = [];
    this.steamPuffs = [];
    this.bubbles = [];
    this.droplets = [];
    this.ripples = [];
    this.bubbleTimer = 0;
    this.dripTimer = 0;
    this.wispTimer = 0;
    this.pourRippleTimer = 0;

    // 3D 前倾喝茶吓跳彩蛋状态机（无手参与）
    this.eggSeq = null;
    // 玩家把剩下的一杯茶真喝光（3D 前倾 + 液面消退）
    this.drinkCupSeq = null;
    // 热水壶向空杯倒水序列（4.87s 精确对齐倒水音效）
    this.pourSeq = null;

    // 图鉴标志（5 态）
    this.didDropFlag = false;
    this.didSteepFlag = false;
    this.didDrinkEggFlag = false;
    this.didTugFlag = false;
    this.didAbandonedFlag = false;
    this.didComebackFlag = false;
  }

  get hasBag() {
    return this.bagState !== "absent";
  }

  getSecondaryToolMode() {
    if (this.bagState === "absent" && this.cupPhase === "empty") return "kettle";
    if (this.bagState === "absent" && this.cupPhase === "ready_for_bag") return "teabag";
    return "none";
  }

  isSecondaryToolAvailable() {
    return this.getSecondaryToolMode() !== "none";
  }

  get spoonReady() {
    return this.bagState === "in_cup" && this.steepProgress === 1 && !this.eggSeq && !this.tug;
  }

  isCupTilting() {
    return Boolean(this.eggSeq || this.drinkCupSeq || this.pourSeq || this.tug || (this.swirl && this.swirl.glide < .55));
  }

  init(w, h) {
    this.w = w;
    this.h = h;
    if (this.sprites["bg-day"]) return;

    const specs = [
      ["bg-day", "assets/images/bg-tearoom-day.webp", "high"],
      ["bg-night", "assets/images/bg-tearoom-night.webp", "low"],
      ["cup-empty", "assets/images/teatime-v5/cup-empty.webp", "high"],
      ["cup-clear", "assets/images/teatime-v5/cup-clear.webp", "high"],
      ["cup", "assets/images/teatime-v5/cup.webp", "high"],
      ["tin", "assets/images/teabag-tin.webp", "high"],
      ["poses", "assets/images/teatime-v5/poses.webp", "high"],
      ["tug", "assets/images/teabag-tug.webp", "auto"],
      ["reach", "assets/images/teabag-reach.webp", "auto"],
      ["idle", "assets/images/teabag-idle.webp", "high"],
      ["squeeze", "assets/images/teabag-squeeze.webp", "auto"],
      ["spin", "assets/images/teatime-v5/spin.webp", "auto"],
      ["spoon", "assets/images/teabag-spoon.webp", "auto"],
      ["sprawl", "assets/images/teabag-sprawl.webp", "auto"],
      ["kettle", "assets/images/teabag-kettle.webp", "auto"],
    ];
    for (const [key, url, priority] of specs) {
      const img = new Image();
      this.sprites[key] = img;
      loadImageWithRetry(img, url, {
        priority,
        onLoad: () => this._syncReady(),
      });
    }
  }

  _syncReady() {
    const bgOk = Boolean(
      this.sprites[this.night ? "bg-night" : "bg-day"]?.naturalWidth ||
        this.sprites["bg-day"]?.naturalWidth
    );
    const fgOk = Boolean(
      this.sprites["cup-empty"]?.naturalWidth &&
        this.sprites["cup-clear"]?.naturalWidth &&
        this.sprites.cup?.naturalWidth &&
        this.sprites.idle?.naturalWidth &&
        this.sprites.poses?.naturalWidth &&
        this.sprites.spin?.naturalWidth &&
        this.sprites.spoon?.naturalWidth &&
        this.sprites.tug?.naturalWidth &&
        this.sprites.reach?.naturalWidth &&
        this.sprites.tin?.naturalWidth
    );
    this.habitat.bgLoaded = bgOk;
    this.habitat.spritesReady = fgOk;
  }

  onResize(_pw, _ph, w, h) {
    this.onToolChange();
    this.w = w;
    this.h = h;
  }

  setNightMode(isNight) {
    this.night = Boolean(isNight);
    this._syncReady();
  }

  setSizeParams(scale, plump) {
    this.sizeLevels = { scale, plump };
    this.scale = sizeMultiplier(scale, 0.72, 1.32);
    this.plump = sizeMultiplier(plump, 0.78, 1.3);
  }

  getSizeParams() {
    return this.sizeLevels ?? { scale: 5, plump: 5 };
  }

  getAmbienceMetric() {
    return this.draggingBag || this.draggingSprawl || this.pourSeq ? 0.55 : 0.25;
  }

  /** 计算杯子与防误触热区几何 */
  getCupLayout(w = this.w, h = this.h) {
    const s = viewport.getEntityScale(w);
    const cupW = Math.min(w * 0.44, h * 0.62, 340 * s);
    const cupH = cupW * (738 / 820);
    // 杯身重心偏左（~40% 屏幕宽），右侧留出宽敞木桌面供茶包跳出摔趴
    const cylCenterX = w * (w < 540 ? 0.36 : 0.41);
    const cupX = cylCenterX - cupW * 0.33;
    const cupBottom = Math.min(h * 0.86, h - 42 * s);
    const cupTop = cupBottom - cupH;

    // 玻璃杯内部液面与杯底边界（对齐 teabag-cup.webp / teabag-cup-clear.webp / teabag-cup-empty.webp）
    const innerLeft = cupX + cupW * 0.065;
    const innerRight = cupX + cupW * 0.595;
    const rimY = cupTop + cupH * 0.07;
    const teaSurfaceY = cupTop + cupH * 0.265;
    const sideX = (cupX + cupW + w) / 2;
    const tinW = Math.min(cupW * .62, (w - sideX) * 1.72);
    const tinY = cupBottom - tinW * .57;
    const innerBottom = cupTop + cupH * 0.835;

    // 严格隔离的右侧 C 形玻璃杯柄热区（左界在 cupX + 0.71*cupW，留足防误触缓冲）
    const handleBox = {
      left: cupX + cupW * 0.71,
      right: cupX + cupW * 1.04,
      top: cupTop + cupH * 0.14,
      bottom: cupTop + cupH * 0.80,
      gripX: cupX + cupW * 0.88,
      gripY: cupTop + cupH * 0.47,
    };

    const baseH = Math.min(cupH * 0.52, (innerRight - innerLeft) * 0.86);
    const teabagH = baseH * this.scale;
    // 杯壁限制横向空间，放大时逐步收窄增幅，避免高档在杯口被截断。
    const baseW = baseH * (708 / 760);
    const widthScale = this.scale * this.plump;
    const teabagW = baseW * (widthScale <= 1 ? widthScale : 1 + (widthScale - 1) * 0.30);
    const restX = cylCenterX;
    const restY = innerBottom - teabagH * 0.46;

    // 右侧桌面摔趴落点
    const sprawlX = Math.min(w - teabagW * 0.62, cupX + cupW * 1.15 + 42 * s);
    const sprawlY = cupBottom - cupH * 0.03;

    return {
      s,
      cupX,
      cupTop,
      cupBottom,
      cupW,
      cupH,
      cylCenterX,
      innerLeft,
      innerRight,
      rimY,
      teaSurfaceY,
      innerBottom,
      handleBox,
      teabagW,
      teabagH,
      restX,
      restY,
      sprawlX,
      sprawlY,
      sideX, tinW, tinY,
      spoonY: cupBottom - cupW * .235,
    };
  }

  _getCurrentSurfaceY(L) {
    return mixNum(L.innerBottom - 4 * L.s, L.teaSurfaceY, this.liquidLevel);
  }

  getEntityPosition() {
    const L = this.getCupLayout();
    if (this.swirl) {
      const pose = this.swirl.bag(L);
      return { x: pose.bagWorldX, y: pose.bagWorldY };
    }
    if (this.cupPhase === "ready_for_bag") return { x: L.sideX, y: L.tinY - L.teabagH*.13 };
    if (this.bagState === "sprawled") return { ...this.sprawlPos };
    if (this.bagState === "yeeted") return { ...this.yeetPos };
    if (this.bagState === "absent") return { x: L.cylCenterX, y: this._getCurrentSurfaceY(L) };
    return {
      x: L.restX + this.bagOffsetX,
      y: L.restY + this.bagOffsetY,
    };
  }

  _hitSide(pt, L) {
    return this.cupPhase === "ready_for_bag" && !this.holdingTool &&
      Math.abs(pt.x - L.sideX) <= L.tinW * .54 &&
      pt.y >= L.tinY - L.teabagH * .72 && pt.y <= L.cupBottom + 5;
  }

  _hitTag(pt, isTouch, L) {
    const x = L.innerLeft - 22 * L.s;
    const y = L.rimY + L.cupH * .27 + 10 * L.s;
    return Math.hypot(pt.x - x, pt.y - y) < Math.max(20, 24 * L.s * viewport.hitMult(isTouch));
  }

  _hitTeabagInCup(pt, isTouch, L) {
    if (this.bagState !== "in_cup") return false;
    const x = L.restX + this.bagOffsetX;
    const y = L.restY + this.bagOffsetY;
    const hit = viewport.hitMult(isTouch);
    const nearTag = this._hitTag(pt, isTouch, L);
    const nearBag =
      Math.abs(pt.x - x) <= L.teabagW * 0.56 * hit &&
      Math.abs(pt.y - y) <= L.teabagH * 0.58 * hit;
    return nearBag || nearTag;
  }

  _hitSprawledBag(pt, isTouch, L) {
    if (this.bagState !== "sprawled") return false;
    const hit = viewport.hitMult(isTouch);
    const halfW = L.teabagW * 0.74 * hit;
    const halfH = L.teabagH * 0.66 * hit;
    return (
      Math.abs(pt.x - this.sprawlPos.x) <= halfW &&
      Math.abs(pt.y - this.sprawlPos.y) <= halfH
    );
  }

  _hitCupLiquid(pt, isTouch, L) {
    const pad = isTouch ? 24 : 14;
    return (
      pt.x >= L.innerLeft - pad &&
      pt.x <= L.innerRight + pad &&
      pt.y >= L.rimY - pad * 1.6 &&
      pt.y <= L.innerBottom + pad
    );
  }

  _hitWholeCup(pt, isTouch, L) {
    return this._hitCupLiquid(pt, isTouch, L) || (
      pt.x >= L.cupX &&
      pt.x <= L.cupX + L.cupW * 1.05 &&
      pt.y >= L.rimY - 12 &&
      pt.y <= L.cupBottom + 10
    );
  }

  _hitHandleHotspot(pt, isTouch, L) {
    // 严格只允许茶包在杯中时点击右侧大杯柄，且左界绝不侵入杯身缓冲区
    if (this.bagState !== "in_cup") return false;
    const pad = isTouch ? 10 : 4;
    const minLeft = L.cupX + L.cupW * 0.69;
    return (
      pt.x >= Math.max(minLeft, L.handleBox.left - pad) &&
      pt.x <= L.handleBox.right + pad &&
      pt.y >= L.handleBox.top - pad &&
      pt.y <= L.handleBox.bottom + pad
    );
  }

  isHoveringEasterHotspot(pt, input) {
    if (this.isCupTilting() || this.draggingBag || this.draggingSprawl || input?.tool !== "primary") {
      return false;
    }
    const L = this.getCupLayout();
    if (this.spoonReady && hitSpoon(pt, L)) return true;
    if (this._hitSide(pt, L) || (this.steepProgress === 1 && this.bagState === "in_cup" && this._hitTag(pt, input.isTouch, L))) return true;
    if (this.cupPhase === "drink_ready" && this.bagState === "absent") {
      return this._hitWholeCup(pt, input?.isTouch, L);
    }
    if (this.bagState !== "in_cup") return false;
    if (this._hitTeabagInCup(pt, input?.isTouch, L)) return false;
    return this._hitHandleHotspot(pt, input?.isTouch, L);
  }

  onToolChange() {
    this.swirl = null;
    this.tinPress = null;
    this.tapStart = null;
    this.draggingBag = false;
    this.draggingSprawl = false;
  }

  onKeyAction() {
    if (this.isCupTilting()) return;
    if (this.bagState === "in_cup") {
      this._triggerDrinkEasterEgg();
    } else if (this.cupPhase === "drink_ready" && this.bagState === "absent") {
      this._startDrinkCup();
    }
  }

  onPointerDown(pt, input) {
    if (this.isCupTilting() || this.bagState === "dropping" || this.bagState === "yeeted") return;
    const L = this.getCupLayout();
    const tool = input?.tool || "primary";

    if (tool === "primary" && this._hitSide(pt, L)) {
      this.tinPress = { x: pt.x, y: pt.y };
      return;
    }

    if (tool === "secondary") {
      const mode = this.getSecondaryToolMode();
      if (mode === "teabag" && this._hitCupLiquid(pt, input?.isTouch, L)) {
        this._startSkyDrop();
      } else if (mode === "kettle" && this._hitCupLiquid(pt, input?.isTouch, L)) {
        this._startKettlePour();
      }
      return;
    }

    if (this.spoonReady && hitSpoon(pt, L)) {
      this.swirl = new TeaSwirl(pt.x);
      this.restTime = this.brace = 0;
      this.audio?.playCupLift?.(1480);
      return;
    }
    if (this.bagState === "sprawled" && this._hitSprawledBag(pt, input?.isTouch, L)) {
      const now = performance.now();
      this.draggingSprawl = true;
      this.dragVx = 0;
      this.dragVy = 0;
      this._lastDragPt = { x: pt.x, y: pt.y };
      this._lastDragTs = now;
      this._dragSamples = [{ x: pt.x, y: pt.y, t: now }];
      this.audio?.playTeaDip?.(0.45, this.steepProgress);
      return;
    }

    if (this.bagState === "in_cup" && this._hitTeabagInCup(pt, input?.isTouch, L)) {
      this.swirl = null;
      this.draggingBag = true;
      this.tapStart = { x: pt.x, y: pt.y, t: this.time, tag: this._hitTag(pt, input?.isTouch, L) };
      this.restTime = 0;
      this.bagSquishX = 1.07;
      this.bagSquishY = 0.93;
      if (!this.tapStart.tag || this.steepProgress < 1) this.audio?.playTeaDip?.(.7, this.steepProgress);
      this._spawnTeaBubbles(L.restX + this.bagOffsetX, L.restY + this.bagOffsetY, 5);
      return;
    }

    if (this.bagState === "in_cup" && this._hitHandleHotspot(pt, input?.isTouch, L)) {
      this._triggerDrinkEasterEgg();
      return;
    }

    // 茶包被扔掉后，点击茶杯 -> 端起喝光茶水！
    if (this.bagState === "absent" && this.cupPhase === "drink_ready" && this._hitWholeCup(pt, input?.isTouch, L)) {
      this._startDrinkCup();
    }
  }

  onPointerMove(pt, input, _w, _h, dist) {
    if (this.tapStart?.squeeze) return;
    if (this.swirl?.held) {
      this.swirl.move(pt.x);
      return;
    }
    if (this.isCupTilting() || this.bagState === "dropping" || this.bagState === "yeeted") return;
    const L = this.getCupLayout();

    if (this.tinPress) {
      const press = this.tinPress;
      if (Math.hypot(pt.x - press.x, pt.y - press.y) > 6 || press.pos) {
        press.pos = { x: pt.x, y: pt.y };
      }
      return;
    }

    // 1. 桌面上摔趴茶包被手掌拎起移动
    if (this.draggingSprawl && input?.down && this.bagState === "sprawled") {
      const now = performance.now();
      const dtMs = Math.max(8, now - (this._lastDragTs || now - 16));
      if (this._lastDragPt) {
        const instVx = ((pt.x - this._lastDragPt.x) / dtMs) * 1000;
        const instVy = ((pt.y - this._lastDragPt.y) / dtMs) * 1000;
        this.dragVx = this.dragVx * 0.4 + instVx * 0.6;
        this.dragVy = this.dragVy * 0.4 + instVy * 0.6;
      }
      this._lastDragPt = { x: pt.x, y: pt.y };
      this._lastDragTs = now;
      this._dragSamples.push({ x: pt.x, y: pt.y, t: now });
      while (this._dragSamples.length > 2 && now - this._dragSamples[0].t > 140) {
        this._dragSamples.shift();
      }
      this.sprawlPos.x += (pt.x - this.sprawlPos.x) * 0.9;
      this.sprawlPos.y += (pt.y - this.sprawlPos.y) * 0.9;
      this.bagTilt = clamp(this.dragVx * 0.00035, -0.35, 0.35);

      // 捏住直接拖出画面四边时立刻触发甩飞惨叫，无需等到画布外松手
      const crossedEdge =
        pt.x <= 20 || pt.x >= this.w - 20 || pt.y <= 16 || pt.y >= this.h - 16;
      if (crossedEdge) {
        this.draggingSprawl = false;
        const v = this._computeThrowVelocity();
        this.dragVx = v.vx;
        this.dragVy = v.vy;
        this._launchYeetOffScreen(this.sprawlPos.x, this.sprawlPos.y);
      }
      return;
    }

    // 2. 杯中捏住茶包在清水/茶水中揉晃泡茶
    if (this.draggingBag && input?.down && this.bagState === "in_cup") {
      if (this.tapStart?.tag && this.steepProgress === 1) {
        this.tagAngle = clamp((pt.x - this.tapStart.x) / (32 * L.s), -.8, .8);
        this.brace = .2;
        return;
      }
      if (this.tapStart) {
        if (Math.hypot(pt.x-this.tapStart.x, pt.y-this.tapStart.y) < 6) return;
        this.tapStart = null;
      }
      const maxLift = -(L.restY - (L.rimY - L.teabagH * 0.36));
      const targetOffY = clamp(pt.y - L.restY, maxLift, 16 * L.s);
      const proposedY = L.restY + targetOffY;
      // 茶包肚皮在杯沿下方时保持在玻璃内壁安全距内，提至杯口上方空中时则自然放宽水平范围且不被裁切
      const belowRim = proposedY > L.rimY + L.teabagH * 0.08;
      const innerWallMargin = Math.max(8 * L.s, (L.innerRight - L.innerLeft - L.teabagW * 0.86) * 0.5);
      const halfSpanX = belowRim ? innerWallMargin : (L.innerRight - L.innerLeft) * 0.34;
      const targetOffX = clamp(pt.x - L.restX, -halfSpanX, halfSpanX);

      const dx = targetOffX - this.bagOffsetX;
      const dy = targetOffY - this.bagOffsetY;
      this.bagVelX = (this.bagVelX + dx * 0.48) * 0.7;
      this.bagVelY = (this.bagVelY + dy * 0.48) * 0.7;
      this.bagOffsetX += dx * 0.56;
      this.bagOffsetY += dy * 0.56;
      this.bagTilt = clamp(this.bagVelX * 0.012, -0.24, 0.24);
      this.tagAngVel += clamp(dx * 0.03, -0.5, 0.5);

      this._advanceSteep(dist, L);

      if (this.rubSoundCooldown <= 0 && dist > 3) {
        this.rubSoundCooldown = 0.22;
        this._spawnTeaBubbles(L.restX + this.bagOffsetX, L.restY + this.bagOffsetY, 2);
        this.bagSquishX = 1.05;
        this.bagSquishY = 0.95;
      }
      return;
    }

    // 悬停按住滑动轻揉杯中茶包也能泡茶
    if (
      this.bagState === "in_cup" &&
      input?.tool === "primary" &&
      input?.down &&
      this._hitTeabagInCup(pt, input?.isTouch, L) &&
      dist > 1.5
    ) {
      this.bagTilt = clamp((pt.x - (L.restX + this.bagOffsetX)) * 0.0028, -0.14, 0.14);
      this.bagSquishX = 1.06;
      this.bagSquishY = 0.94;
      this._advanceSteep(dist * 0.85, L);
      if (this.rubSoundCooldown <= 0) {
        this.rubSoundCooldown = 0.26;
        this.audio?.playTeaDip?.(0.5, this.steepProgress);
        this._spawnTeaBubbles(L.restX + this.bagOffsetX, L.restY + this.bagOffsetY, 4);
      }
    }
  }

  _computeThrowVelocity() {
    if (!this._dragSamples || this._dragSamples.length < 2) {
      return { vx: this.dragVx, vy: this.dragVy };
    }
    const last = this._dragSamples[this._dragSamples.length - 1];
    // 1) 最近 130ms 整体净速度
    let oldest = this._dragSamples[0];
    for (let i = 0; i < this._dragSamples.length - 1; i++) {
      if (last.t - this._dragSamples[i].t <= 130) {
        oldest = this._dragSamples[i];
        break;
      }
    }
    const netDtSec = Math.max(0.012, (last.t - oldest.t) / 1000);
    let bestVx = (last.x - oldest.x) / netDtSec;
    let bestVy = (last.y - oldest.y) / netDtSec;
    let bestSpd = Math.hypot(bestVx, bestVy);

    // 2) 最近 110ms 内峰值瞬时甩动速度（避免松手前几毫秒停顿吞掉甩出力度）
    for (let i = this._dragSamples.length - 1; i > 0; i--) {
      const a = this._dragSamples[i - 1];
      const b = this._dragSamples[i];
      if (last.t - a.t > 110) break;
      const segDt = Math.max(0.008, (b.t - a.t) / 1000);
      const svx = (b.x - a.x) / segDt;
      const svy = (b.y - a.y) / segDt;
      const spd = Math.hypot(svx, svy);
      if (spd > bestSpd) {
        bestSpd = spd;
        bestVx = svx;
        bestVy = svy;
      }
    }
    return bestSpd >= Math.hypot(this.dragVx, this.dragVy)
      ? { vx: bestVx, vy: bestVy }
      : { vx: this.dragVx, vy: this.dragVy };
  }

  onPointerUp(cancelled = false) {
    if (this.swirl?.held) {
      if (cancelled) this.swirl = null;
      else this.swirl.release();
      return;
    }
    const press = this.tinPress;
    this.tinPress = null;
    const tap = this.tapStart;
    this.tapStart = null;
    if (cancelled) {
      this.draggingBag = this.draggingSprawl = false;
      return;
    }
    if (press) {
      const L = this.getCupLayout();
      if (press.pos) {
        if (Math.abs(press.pos.x - L.restX) < L.cupW * .36 && press.pos.y >= 0 && press.pos.y <= L.cupBottom) {
          this._startSkyDrop(true, true);
        }
      } else if (this.peekTime === null) {
        this.peekTime = 0;
        this.audio?.playTeaPeek?.();
      } else this._startSkyDrop(true);
      return;
    }
    if (this.draggingSprawl && this.bagState === "sprawled") {
      this.draggingSprawl = false;
      const L = this.getCupLayout();
      const vel = this._computeThrowVelocity();
      this.dragVx = vel.vx;
      this.dragVy = vel.vy;
      this._dragSamples = [];
      const speed = Math.hypot(this.dragVx, this.dragVy);
      const { x, y } = this.sprawlPos;

      // Option A: 拖回水杯上方松手 -> 落回茶杯扑通进水（仅放回继续泡茶，不触发「重返战场」）
      const overCup =
        x >= L.innerLeft - 28 * L.s &&
        x <= L.innerRight + 28 * L.s &&
        y >= L.cupTop - 95 * L.s &&
        y <= L.cupBottom + 10 * L.s;

      if (overCup) {
        this.bagState = "in_cup";
        this.cupPhase = "occupied";
        const innerMargin = Math.max(8 * L.s, (L.innerRight - L.innerLeft - L.teabagW * 0.86) * 0.5);
        this.bagOffsetX = clamp(x - L.restX, -innerMargin, innerMargin);
        this.bagOffsetY = clamp(L.teaSurfaceY - L.restY + 12 * L.s, -40 * L.s, 0);
        this.bagVelX = 0;
        this.bagVelY = 140;
        this.bagTilt = 0;
        this.bagSquishX = 1.2;
        this.bagSquishY = 0.8;
        this.cupBumpY = 8 * L.s;
        this.audio?.playTeaDip?.(1.0, this.steepProgress);
        this._spawnBigWaterSplash(L.restX + this.bagOffsetX, L.teaSurfaceY, L, 0.72);
        return;
      }

      // Option B: 鼠标/触屏轻甩、拖近四边或凌空往外一抛 -> 惨叫飞出屏幕，解锁「被抛弃了」
      const nearEdge = x < 96 || x > this.w - 96 || y < 84 || y > this.h - 84;
      const airToss = y < L.cupTop + L.cupH * 0.35 && speed >= 180;

      if (speed >= 280 || nearEdge || airToss) {
        this._launchYeetOffScreen(x, y);
        return;
      }

      // 轻放在木桌面上继续摔趴
      const floorY = L.sprawlY - L.teabagH * 0.24;
      this.sprawlPos.x = clamp(x, L.cupX + L.cupW * 0.96, this.w - L.teabagW * 0.56);
      this.sprawlPos.y = clamp(y, floorY - 6 * L.s, floorY + 8 * L.s);
      if (this.sprawlPos.y < floorY) this.sprawlPos.y = floorY;
      this.bagTilt = 0;
      this.audio?.playTeaDip?.(0.35, this.steepProgress);
      return;
    }

    if (this.draggingBag) {
      this.draggingBag = false;
      const L = this.getCupLayout();
      if (tap?.squeeze) {
        this.lastSqueeze = this.time;
        if (tap.squeeze === "guard") this.guardUntil = this.time + 1.15;
        this.bagVelY = (tap.squeeze === "guard" ? .8 : 1.55) * L.teabagH;
        this.bagSquishX = 1.08;
        this.bagSquishY = .92;
        this._spawnTeaBubbles(L.restX, L.teaSurfaceY + L.teabagH * .32, 5);
        return;
      }
      if (this.steepProgress === 1 && (tap?.tag || (!tap && L.restY + this.bagOffsetY < L.rimY))) {
        this._pullTag();
      } else if (tap && this.time - tap.t < .4) {
        this.bagVelY = -76 * L.s;
        if (this.steepProgress < 1) this._advanceSteep(L.cupW * .45, L);
        else this._spawnTeaBubbles(L.restX, L.teaSurfaceY + L.teabagH * .4, 6);
      }
      this.bagSquishX = 0.94;
      this.bagSquishY = 1.06;
    }
  }

  _pullTag() {
    this.restTime = 0;
    this.tagAngVel = 4;
    this.brace = .8;
    this.audio?.playTeaTag?.(this.pulls);
    if (++this.pulls === 3) {
      this.pulls = 0;
      this.tug = { t: 0 };
    }
  }

  _launchYeetOffScreen(x, y) {
    this.bagState = "yeeted";
    this.didAbandonedFlag = true;
    this.yeetT = 0;
    this.yeetPos = { x, y };

    let vx = this.dragVx;
    let vy = this.dragVy;
    const speed = Math.hypot(vx, vy);
    if (speed < 620) {
      const toLeft = x;
      const toRight = this.w - x;
      const toTop = y;
      const minD = Math.min(toLeft, toRight, toTop);
      if (minD === toLeft) {
        vx = -1050;
        vy = -220;
      } else if (minD === toTop) {
        vx = x >= this.w * 0.5 ? 420 : -420;
        vy = -1020;
      } else {
        vx = 1080;
        vy = -260;
      }
    } else {
      const boost = Math.max(960 / speed, 1.18);
      vx *= boost;
      vy *= boost;
    }
    this.yeetVel = {
      vx,
      vy,
      rot: this.bagTilt,
      vrot: (vx >= 0 ? 1 : -1) * (10 + Math.random() * 4),
    };
    this.audio?.playCrabScream?.();
  }

  _startSkyDrop(tableJump = false, dragged = false) {
    this.bagState = "dropping";
    this.cupPhase = "occupied";
    this.dropT = dragged ? DROP_DURATION : 0;
    this.tableJump = tableJump;
    this.bagOffsetX = 0;
    this.bagOffsetY = 0;
    this.bagTilt = 0;
    if (!dragged) this.audio?.playQuestTomatoHit?.(.23);
  }

  _startDrinkCup() {
    if (this.drinkCupSeq || this.cupPhase !== "drink_ready" || this.bagState !== "absent") return;
    this.cupPhase = "drinking";
    this.drinkCupSeq = { phase: "lift_drink", t: 0 };
    this.audio?.playTeaDrink?.();
  }

  _startKettlePour() {
    if (this.pourSeq || this.cupPhase !== "empty" || this.bagState !== "absent") return;
    this.cupPhase = "pouring";
    this.pourSeq = { t: 0 };
    this.liquidLevel = 0;
    this.steepProgress = 0;
    this.pourRippleTimer = 0;
    this.audio?.playTeaPour?.();
  }

  _advanceSteep(dist, L) {
    if (dist <= 0.5 || this.bagState !== "in_cup") return;
    const bagY = L.restY + this.bagOffsetY;
    const isSubmerged = bagY + L.teabagH * 0.12 > L.teaSurfaceY;
    if (!isSubmerged) return;

    const prev = this.steepProgress;
    if (prev < 1) {
      this.steepProgress = clamp(prev + dist / (L.cupW * 1.8), 0, 1);
      if (this.wispTimer <= 0) {
        this.wispTimer = 0.065;
        this._spawnTeaWisp(L.restX + this.bagOffsetX, bagY, L);
      }
      if (this.steepProgress >= 0.96) {
        this.steepProgress = 1;
        this.didSteepFlag = true;
        this.audio?.playTeaDip?.(1.1, 1);
        this.audio?.playCupLift?.(1318, .052);
        this._spawnSteamBurst(L);
      }
    } else if (this.wispTimer <= 0 && dist > 6) {
      this.wispTimer = 0.14;
      this._spawnTeaWisp(L.restX + this.bagOffsetX, bagY, L);
    }
  }

  _spawnTeaWisp(x, y, L) {
    const innerW = (L.innerRight - L.innerLeft) * 0.42;
    this.teaWisps.push({
      x: clamp(x + (Math.random() - 0.5) * 28 * L.s, L.innerLeft + 14 * L.s, L.innerRight - 14 * L.s),
      y: clamp(y + (Math.random() - 0.3) * 26 * L.s, L.teaSurfaceY + 12 * L.s, L.innerBottom - 12 * L.s),
      vx: clamp(-this.bagVelX * 0.18 + (Math.random() - 0.5) * 26 * L.s, -innerW, innerW),
      vy: -(10 + Math.random() * 18) * L.s,
      r: (14 + Math.random() * 16) * L.s,
      age: 0,
      life: 1.05 + Math.random() * 0.55,
    });
  }

  _spawnSteamBurst(L) {
    const surfY = this._getCurrentSurfaceY(L);
    for (let i = 0; i < 6; i++) {
      this.steamPuffs.push({
        x: L.cylCenterX + (Math.random() - 0.5) * (L.innerRight - L.innerLeft) * 0.55,
        y: surfY - 6 * L.s,
        vx: (Math.random() - 0.5) * 14 * L.s,
        vy: -(24 + Math.random() * 18) * L.s,
        r: (10 + Math.random() * 8) * L.s,
        age: 0,
        life: 1.4 + Math.random() * 0.6,
      });
    }
  }

  _spawnTeaBubbles(x, y, count = 4) {
    for (let i = 0; i < count; i++) {
      this.bubbles.push({
        x: x + (Math.random() - 0.5) * 46,
        y: y + (Math.random() - 0.3) * 34,
        r: 2 + Math.random() * 3.5,
        vy: -(24 + Math.random() * 36),
        life: 0.7 + Math.random() * 0.6,
        age: 0,
      });
    }
  }

  _spawnBigWaterSplash(cx, surfY, L, power = 1.0) {
    const cupW = L.innerRight - L.innerLeft;
    const s = L.s;

    this.splashCrown = {
      x: cx,
      y: surfY,
      w: cupW * (0.86 + 0.14 * power),
      maxH: (68 + 26 * power) * s,
      age: 0,
      life: 0.52,
      steep: this.steepProgress,
    };

    const plumeCount = 10;
    for (let i = 0; i < plumeCount; i++) {
      const ratio = ((i / (plumeCount - 1)) * 2 - 1) + (Math.random() - 0.5) * 0.22;
      const spreadX = ratio * cupW * (0.42 + Math.random() * 0.34);
      const height = (68 + (1 - Math.abs(ratio) * 0.38) * 76 + Math.random() * 44) * s * power;
      this.splashPlumes.push({
        originX: cx + clamp(ratio, -1, 1) * cupW * (0.18 + Math.random() * 0.1),
        originY: surfY + (2 + Math.random() * 4) * s,
        tipX: spreadX,
        tipY: -height,
        ctrlBias: ratio * (18 + Math.random() * 24) * s,
        baseWidth: (8 + (1 - Math.abs(ratio) * 0.35) * 11 + Math.random() * 4) * s * power,
        age: 0,
        life: 0.52 + Math.random() * 0.26,
        steep: this.steepProgress,
      });
    }

    for (let i = 0; i < 14; i++) {
      const ang = -Math.PI + Math.random() * Math.PI;
      const spd = (75 + Math.random() * 145) * s * power;
      this.splashMist.push({
        x: cx + (Math.random() - 0.5) * cupW * 0.58,
        y: surfY - 6 * s,
        vx: Math.cos(ang) * spd * 0.85,
        vy: Math.sin(ang) * spd * 0.9 - 35 * s,
        r: (16 + Math.random() * 22) * s * power,
        age: 0,
        life: 0.44 + Math.random() * 0.24,
        steep: this.steepProgress,
      });
    }

    const dropCount = Math.round(48 * (0.7 + 0.3 * power));
    for (let i = 0; i < dropCount; i++) {
      const side = (Math.random() - 0.5) * 2;
      const vx = side * (55 + Math.random() * 255) * s * power;
      const vy = -(185 + Math.random() * 395) * s * power;
      this.splashDrops.push({
        x: cx + side * cupW * 0.28 * Math.random(),
        y: surfY - Math.random() * 10 * s,
        vx,
        vy,
        r: (2.4 + Math.random() * 5.8) * s,
        age: 0,
        life: 0.65 + Math.random() * 0.55,
        steep: this.steepProgress,
        canRipple: Math.random() < 0.35,
      });
    }

    this.ripples.push({ x: cx, r: 10, alpha: 0.95 });
    this.ripples.push({ x: cx - 10 * s, r: 4, alpha: 0.8 });
    this.ripples.push({ x: cx + 10 * s, r: 4, alpha: 0.8 });
    this._spawnTeaBubbles(cx, surfY + 28 * s, 18);
  }

  _triggerDrinkEasterEgg() {
    if (this.isCupTilting() || this.bagState !== "in_cup") return;
    this.draggingBag = false;
    this.tapStart = null;
    this.swirl = null;
    this.lastSqueeze = -Infinity;
    this.guardUntil = 0;
    this.pulls = this.restTime = this.brace = 0;
    this.didDrinkEggFlag = true;
    this.eggSeq = { phase: "lift_tilt", t: 0 };
    this.audio?.playCupLift?.();
  }

  _eggPoseInfo(L) {
    // 1. 喝光整杯茶水序列（杯子朝屏幕下方前倾，茶水逐渐喝没，无手）
    if (this.drinkCupSeq) {
      const { phase, t } = this.drinkCupSeq;
      let liftY = 0;
      let pitch = 0;
      if (phase === "lift_drink") {
        const liftK = easeInOutQuad(t / 0.45);
        const pitchK = easeInOutQuad((t - 0.12) / 0.45);
        liftY = -66 * L.s * liftK;
        pitch = pitchK;
      } else {
        const k = easeInOutQuad(t / 0.55);
        liftY = -66 * L.s * (1 - k);
        pitch = 1 - k;
      }
      return {
        liftY,
        pitch,
        bagOut: true,
        bagPose: "idle",
        bagWorldX: L.restX,
        bagWorldY: L.restY,
        bagAngle: 0,
        shiverX: 0,
      };
    }

    // 2. 右杯柄假喝惊魂序列（奶茶包跳出）
    if (this.swirl) {
      return { liftY: 0, pitch: 0, bagOut: false, shiverX: 0, ...this.swirl.bag(L) };
    }
    const seq = this.eggSeq;
    if (!seq) {
      let pose = this.steepProgress < 1 ? "idle" : "relax";
      if (this.steepProgress === 1 && this.time < this.guardUntil) pose = "guard";
      if (this.steepProgress === 1 && (this.brace > 0 || this.draggingBag)) pose = "cling";
      return {
        liftY: 0,
        pitch: 0,
        bagOut: false,
        bagPose: this.tapStart?.squeeze || pose,
        bagWorldX: L.restX + this.bagOffsetX,
        bagWorldY: L.restY + this.bagOffsetY,
        bagAngle: this.bagTilt,
        shiverX: 0,
      };
    }

    const { phase, t } = seq;
    let liftY = 0;
    let pitch = 0;
    let bagOut = false;
    let bagPose = "idle";
    let bagWorldX = L.restX;
    let bagWorldY = L.restY;
    let bagAngle = 0;
    let shiverX = 0;

    if (phase === "lift_tilt") {
      const liftK = easeInOutQuad(t / 0.55);
      const pitchK = easeInOutQuad((t - 0.18) / 0.72);
      liftY = -66 * L.s * liftK;
      pitch = pitchK;
      bagPose = t > .36 ? "shock" : this.steepProgress === 1 ? "relax" : "idle";
      bagWorldY = mixNum(L.restY + this.bagOffsetY, L.teaSurfaceY + 18 * L.s, pitchK);
      if (t > .36) bagWorldX += Math.sin(t * 58) * 2.6 * L.s;
    } else if (phase === "panic_jump") {
      const k = clamp(t / 0.68, 0, 1);
      const easeOut = Math.max(0.28, 1 - k * 0.42);
      liftY = -66 * L.s * easeOut;
      pitch = easeOut;
      bagOut = true;
      bagPose = "shock";

      const startX = L.restX;
      // 接住前一帧杯内坐标的抬升和透视缩放，离杯后改用世界坐标。
      const pivot = L.cupBottom - L.cupH * .45;
      const startY = pivot + (L.teaSurfaceY + 18 * L.s - pivot) * 1.12 - 66 * L.s;
      const endX = L.sprawlX;
      const endY = L.sprawlY - L.teabagH * 0.24;
      bagWorldX = startX + (endX - startX) * k;
      bagWorldY = startY + (endY - startY) * k - Math.sin(k * Math.PI) * Math.min(140 * L.s, startY - L.teabagH * .45);
      bagAngle = Math.sin(k * Math.PI * 1.15) * 0.42;
    } else if (phase === "cup_return") {
      const k = easeInOutQuad(t / 0.55);
      liftY = -66 * L.s * 0.28 * (1 - k);
      pitch = 0.28 * (1 - k);
      bagOut = true;
      bagPose = "sprawl";
      shiverX = Math.sin(t * 30) * 2.4 * L.s * Math.max(0, 1 - t * 1.4);
      bagWorldX = L.sprawlX + shiverX;
      bagWorldY = L.sprawlY - L.teabagH * 0.24;
    }

    return {
      liftY,
      pitch,
      bagOut,
      bagPose,
      bagWorldX,
      bagWorldY,
      bagAngle,
      shiverX,
    };
  }

  update(dt, input, w = this.w, h = this.h) {
    this.w = w;
    this.h = h;
    this.time += dt;
    this.holdingTool = input?.tool === "secondary" && input.active && !input.isTouch;
    if (this.rubSoundCooldown > 0) this.rubSoundCooldown -= dt;
    if (this.wispTimer > 0) this.wispTimer -= dt;
    if (this.pourRippleTimer > 0) this.pourRippleTimer -= dt;

    const L = this.getCupLayout(w, h);

    if (this.peekTime !== null) this.peekTime += dt;
    this.brace = Math.max(0, this.brace - dt);
    if (this.swirl) {
      if (this.swirl.update(dt, this.audio)) this.swirl = null;
    } else if (this.tug) {
      const prev = this.tug.t;
      this.tug.t += dt;
      const t = this.tug.t;
      if (prev < 1.04 && t >= 1.04) this.audio?.playTeaTug?.();
      if (prev < tugTime.splash && t >= tugTime.splash) {
        this.didTugFlag = true;
        this._spawnBigWaterSplash(L.restX, L.teaSurfaceY, L, .65);
        this.audio?.playTeaSplash?.();
      }
      if (prev < tugTime.laugh && t >= tugTime.laugh) this.audio?.playNailongLaugh?.(.115);
      if (prev < tugTime.drip && t >= tugTime.drip) {
        this.audio?.playTeaBubble?.(402, .064);
        const { gripX, gripY } = tugPose(L, t);
        this.droplets.push({ x: gripX, y: gripY, vy: 30, r: 4 * L.s });
      }
      if (t >= tugTime.end) {
        this.tug = null;
        this.audio?.playTeaDip?.(1, this.steepProgress);
        this._spawnTeaBubbles(L.restX, L.teaSurfaceY, 8);
      }
    } else if (this.steepProgress === 1 && this.bagState === "in_cup" && !this.draggingBag && !this.eggSeq && !this.brace) {
      this.restTime += dt;
    }

    // 1. 杯子砸水回弹物理
    if (Math.abs(this.cupBumpY) > 0.05 || Math.abs(this.cupBumpVel) > 0.05) {
      this.cupBumpVel += -this.cupBumpY * 145 * dt;
      this.cupBumpVel *= Math.exp(-9.5 * dt);
      this.cupBumpY += this.cupBumpVel * dt;
    } else {
      this.cupBumpY = 0;
      this.cupBumpVel = 0;
    }

    // 2. 高空下落阶段（0 -> 1.43s 对齐 BOOM!）
    if (this.bagState === "dropping") {
      this.dropT += dt;
      if (this.dropT >= DROP_DURATION) {
        this.bagState = "in_cup";
        this.cupPhase = "occupied";
        this.didDropFlag = true;
        if (this.hasRefilledAfterDrink) {
          this.didComebackFlag = true;
        }
        this.bagOffsetX = 0;
        this.bagOffsetY = L.teaSurfaceY - L.restY + 14 * L.s;
        this.bagVelX = 0;
        this.bagVelY = 180;
        this.bagSquishX = 1.25;
        this.bagSquishY = 0.75;
        this.cupBumpY = 12 * L.s;
        this.cupBumpVel = 60 * L.s;
        this.wasSubmerged = true;
        this.audio?.playTeaSplash?.();
        this._spawnBigWaterSplash(L.cylCenterX, L.teaSurfaceY, L, 1.0);
      }
    }

    // 3. 3D 前倾吓跳彩蛋推进（无手）
    if (this.eggSeq) {
      this.eggSeq.t += dt;
      const { phase, t } = this.eggSeq;
      if (phase === "lift_tilt" && t >= 0.95) {
        this.eggSeq = { phase: "panic_jump", t: 0 };
        this.audio?.playTeabagJump?.();
        this.ripples.push({ x: L.restX, r: 10, alpha: 0.95 });
        this._spawnBigWaterSplash(L.restX, L.teaSurfaceY, L, 0.56);
      } else if (phase === "panic_jump" && t >= 0.68) {
        this.eggSeq = { phase: "cup_return", t: 0 };
        this.audio?.playTeaDip?.(0.5, this.steepProgress);
      } else if (phase === "cup_return" && t >= 0.55) {
        this.eggSeq = null;
        this.bagState = "sprawled";
        this.sprawlPos = { x: L.sprawlX, y: L.sprawlY - L.teabagH * 0.24 };
      }
    }

    // 4. 划飞出屏幕物理（飞走后不立刻清空茶水，等待玩家点杯子喝光！）
    if (this.bagState === "yeeted") {
      this.yeetT += dt;
      this.yeetPos.x += this.yeetVel.vx * dt;
      this.yeetPos.y += this.yeetVel.vy * dt;
      this.yeetVel.vy += 320 * dt;
      this.yeetVel.rot += this.yeetVel.vrot * dt;
      const offscreen =
        this.yeetPos.x < -L.teabagW ||
        this.yeetPos.x > w + L.teabagW ||
        this.yeetPos.y < -L.teabagH ||
        this.yeetPos.y > h + L.teabagH;
      if ((offscreen && this.yeetT >= 1.15) || this.yeetT >= 1.65) {
        this.bagState = "absent";
        this.cupPhase = "drink_ready";
        this.liquidLevel = 1;
        this.bagOffsetX = 0;
        this.bagOffsetY = 0;
        this.bagVelX = 0;
        this.bagVelY = 0;
        this.bagTilt = 0;
        this.teaWisps = [];
      }
    }

    // 5. 喝光整杯茶水序列
    if (this.drinkCupSeq) {
      this.drinkCupSeq.t += dt;
      const { phase, t } = this.drinkCupSeq;
      if (phase === "lift_drink") {
        if (t >= 0.35) {
          this.liquidLevel = clamp(1 - easeInOutQuad((t - 0.35) / 1.7), 0, 1);
        }
        if (t >= 2.1) {
          this.liquidLevel = 0;
          this.steepProgress = 0;
          this.peekTime = null;
          this.drinkCupSeq = { phase: "lower_empty", t: 0 };
        }
      } else if (phase === "lower_empty" && t >= 0.55) {
        this.drinkCupSeq = null;
        this.cupPhase = "empty";
        this.liquidLevel = 0;
        this.steepProgress = 0;
      }
    }

    // 6. 热水壶往空茶杯倒满清水（4.87s 与倒水音效精确同步）
    if (this.pourSeq) {
      this.pourSeq.t += dt;
      const t = this.pourSeq.t;
      if (t >= 0.25 && t <= 4.65) {
        this.liquidLevel = clamp((t - 0.25) / 4.4, 0, 1);
        const surfY = this._getCurrentSurfaceY(L);
        const impactX = L.cylCenterX - 4 * L.s;
        if (this.pourRippleTimer <= 0) {
          this.pourRippleTimer = 0.11;
          this.ripples.push({ x: impactX + (Math.random() - 0.5) * 6 * L.s, r: 4, alpha: 0.78 });
          // 下冲入水微气泡翻涌
          for (let i = 0; i < 3; i++) {
            this.bubbles.push({
              x: impactX + (Math.random() - 0.5) * 26 * L.s,
              y: Math.min(L.innerBottom - 6 * L.s, surfY + (6 + Math.random() * 28) * L.s),
              r: 1.8 + Math.random() * 2.6,
              vy: -(32 + Math.random() * 38),
              life: 0.45 + Math.random() * 0.4,
              age: 0,
            });
          }
          // 落点溅起细密剔透水珠
          for (let i = 0; i < 2; i++) {
            const dir = (Math.random() - 0.5) * 2;
            this.splashDrops.push({
              x: impactX + dir * 6 * L.s,
              y: surfY - 2 * L.s,
              vx: dir * (24 + Math.random() * 58) * L.s,
              vy: -(48 + Math.random() * 76) * L.s,
              r: (1.5 + Math.random() * 1.9) * L.s,
              age: 0,
              life: 0.28 + Math.random() * 0.22,
              steep: 0,
              canRipple: false,
            });
          }
          if (Math.random() < 0.55) {
            this.steamPuffs.push({
              x: impactX + (Math.random() - 0.5) * 26 * L.s,
              y: surfY - 6 * L.s,
              vx: (Math.random() - 0.5) * 14 * L.s,
              vy: -(28 + Math.random() * 20) * L.s,
              r: (8 + Math.random() * 8) * L.s,
              age: 0,
              life: 1.1 + Math.random() * 0.4,
            });
          }
        }
      }
      if (t >= POUR_DURATION) {
        this.pourSeq = null;
        this.cupPhase = "ready_for_bag";
        this.liquidLevel = 1;
        this.steepProgress = 0;
        this.hasRefilledAfterDrink = true;
      }
    }

    // 7. 杯内未拖拽时的温暖弹簧阻尼回正
    if (this.bagState === "in_cup" && !this.draggingBag && !this.eggSeq) {
      const springX = -this.bagOffsetX * 18;
      const targetY = this.steepProgress < 1 ? L.restY : this.brace ? L.rimY + .1 * L.teabagH : L.teaSurfaceY;
      const springY = (targetY - L.restY - this.bagOffsetY) * (this.brace ? 46 : 14);
      this.bagVelX = (this.bagVelX + springX * dt) * Math.exp(-6.5 * dt);
      this.bagVelY = (this.bagVelY + springY * dt) * Math.exp(-5.5 * dt);
      this.bagOffsetX += this.bagVelX * dt;
      this.bagOffsetY += this.bagVelY * dt;
      this.bagTilt = (this.bagTilt + Math.sin(this.time * 2.1) * 0.015 * dt) * Math.exp(-4.5 * dt);
    }

    // 长按只在泡好后生效，移动或点击纸签仍走原来的拖拽路径。
    const tap = this.tapStart;
    let squeeze = 0;
    if (this.draggingBag && tap && !tap.tag && this.steepProgress === 1 && this.time - tap.t >= .4) {
      if (!tap.squeeze) {
        tap.squeeze = this.time - this.lastSqueeze < 3 ? "guard" : "puff";
        this.audio?.playTeaSqueeze?.(tap.squeeze === "guard");
        this.dripTimer = 0;
      }
      const guarded = tap.squeeze === "guard";
      const lift = Math.min(L.teabagH * (guarded ? .34 : .77), L.teaSurfaceY - L.teabagH * .62);
      this.bagOffsetY += (L.teaSurfaceY - lift - L.restY - this.bagOffsetY) * (1 - Math.exp(-10 * dt));
      this.bagVelY = 0;
      squeeze = guarded ? .06 : .16 + .04 * Math.sin((this.time - tap.t) * 13);
    }
    this.bagSquishX += (1 - squeeze - this.bagSquishX) * Math.min(1, dt * 11);
    this.bagSquishY += (1 + squeeze * .35 - this.bagSquishY) * Math.min(1, dt * 11);

    // 8. 检测提水/落水涟漪与滴水
    if (this.bagState === "in_cup" && !this.eggSeq) {
      const bagY = L.restY + this.bagOffsetY;
      const surfY = this._getCurrentSurfaceY(L);
      const isSubmerged = bagY + L.teabagH * 0.1 > surfY;
      if (!isSubmerged && this.draggingBag && tap?.squeeze !== "guard") {
        this.dripTimer -= dt;
        if (this.dripTimer <= 0) {
          const x = L.restX + this.bagOffsetX;
          if (tap?.squeeze === "puff") {
            // 茶汁从两侧的滤纸褶皱挤出，落点留在杯口以内。
            this.dripTimer = .15;
            const side = tap.side = tap.side === 1 ? -1 : 1;
            const offset = Math.min(L.teabagW * this.bagSquishX * .41, L.cupW * .184);
            this.droplets.push({
              x: x + side * offset, y: bagY + L.teabagH * .15,
              vx: side * L.cupW * .16, vy: 25 * L.s, r: 5.5 * L.s,
            });
          } else {
            this.dripTimer = .16;
            this.droplets.push({
              x: x + (Math.random() - .5) * L.teabagW * .32,
              y: bagY + L.teabagH * .45, vy: 45, r: 3 * L.s,
            });
          }
        }
      }
      if (!this.wasSubmerged && isSubmerged) {
        this.ripples.push({ x: L.restX + this.bagOffsetX, r: 8, alpha: 0.88 });
        this.audio?.playTeaDip?.(0.9, this.steepProgress);
        this._spawnTeaBubbles(L.restX + this.bagOffsetX, L.restY + this.bagOffsetY, 6);
      }
      this.wasSubmerged = isSubmerged;
    }

    // 9. 纸标摆动物理
    const targetAng = clamp(-this.bagVelX * 0.008 + Math.sin(this.time * 1.8) * 0.04, -0.45, 0.45);
    this.tagAngVel += (targetAng - this.tagAngle) * 32 * dt;
    this.tagAngVel *= Math.exp(-5.5 * dt);
    this.tagAngle += this.tagAngVel * dt;

    // 10. 杯内自动微气泡
    this.bubbleTimer -= dt;
    if (this.bubbleTimer <= 0) {
      this.bubbleTimer = 0.72 + Math.random() * 0.9;
      if (this.bagState === "in_cup" && !this.eggSeq) {
        this._spawnTeaBubbles(L.restX + this.bagOffsetX, L.restY + this.bagOffsetY * 0.5, 1);
      }
    }

    // 11. 更新立体水花
    if (this.splashCrown) {
      this.splashCrown.age += dt;
      if (this.splashCrown.age >= this.splashCrown.life) {
        this.splashCrown = null;
      }
    }

    for (let i = this.splashPlumes.length - 1; i >= 0; i--) {
      const p = this.splashPlumes[i];
      p.age += dt;
      if (p.age >= p.life) this.splashPlumes.splice(i, 1);
    }

    for (let i = this.splashMist.length - 1; i >= 0; i--) {
      const m = this.splashMist[i];
      m.age += dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.vy += 120 * dt;
      m.r += 24 * L.s * dt;
      if (m.age >= m.life) this.splashMist.splice(i, 1);
    }

    for (let i = this.splashDrops.length - 1; i >= 0; i--) {
      const d = this.splashDrops[i];
      d.age += dt;
      d.vy += 980 * L.s * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (
        d.canRipple &&
        d.vy > 0 &&
        d.y >= this._getCurrentSurfaceY(L) &&
        d.x >= L.innerLeft &&
        d.x <= L.innerRight
      ) {
        d.canRipple = false;
        this.ripples.push({ x: d.x, r: 3, alpha: 0.55 });
      }
      if (d.age >= d.life || d.y > L.cupBottom + 20 * L.s) {
        this.splashDrops.splice(i, 1);
      }
    }

    // 12. 更新茶雾 / 气泡 / 滴水 / 涟漪 / 蒸汽
    const curSurf = this._getCurrentSurfaceY(L);
    for (let i = this.teaWisps.length - 1; i >= 0; i--) {
      const wisp = this.teaWisps[i];
      wisp.age += dt;
      wisp.x += wisp.vx * dt;
      wisp.y += wisp.vy * dt;
      wisp.r += 10 * L.s * dt;
      if (wisp.age >= wisp.life) this.teaWisps.splice(i, 1);
    }

    for (let i = this.steamPuffs.length - 1; i >= 0; i--) {
      const st = this.steamPuffs[i];
      st.age += dt;
      st.x += st.vx * dt + Math.sin(this.time * 3 + i) * 7 * L.s * dt;
      st.y += st.vy * dt;
      st.r += 11 * L.s * dt;
      if (st.age >= st.life) this.steamPuffs.splice(i, 1);
    }

    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.age += dt;
      b.y += b.vy * dt;
      b.x += Math.sin(this.time * 5 + i) * 8 * dt;
      if (b.age >= b.life || b.y <= curSurf + 2) {
        this.bubbles.splice(i, 1);
      }
    }

    for (let i = this.droplets.length - 1; i >= 0; i--) {
      const d = this.droplets[i];
      if (d.vx) d.x += d.vx * dt;
      d.vy += 580 * dt;
      d.y += d.vy * dt;
      if (d.y >= curSurf) {
        this.ripples.push({ x: d.x, r: 3, alpha: 0.55 });
        if (d.vx) this.audio?.playTeaBubble?.(d.vx > 0 ? 465 : 378, .054);
        this.droplets.splice(i, 1);
      }
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.r += 58 * dt;
      rp.alpha -= 1.35 * dt;
      if (rp.alpha <= 0) this.ripples.splice(i, 1);
    }

    void input;
  }

  drawHabitat(ctx, w = this.w, h = this.h) {
    const bgImg = this.sprites[this.night ? "bg-night" : "bg-day"]?.naturalWidth
      ? this.sprites[this.night ? "bg-night" : "bg-day"]
      : this.sprites["bg-day"];
    if (bgImg?.naturalWidth) {
      const r = coverRect(w, h, bgImg.naturalWidth, bgImg.naturalHeight);
      ctx.drawImage(bgImg, r.x, r.y, r.w, r.h);
      if (this.night && bgImg === this.sprites["bg-night"]) drawTeaRain(ctx, r, this.time);
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, this.night ? "#1b2434" : "#f3e2c4");
      g.addColorStop(0.48, this.night ? "#232a36" : "#ead3b0");
      g.addColorStop(1, this.night ? "#462f1d" : "#c89056");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
  }

  drawBackground(ctx, w, h) {
    this.drawHabitat(ctx, w, h);
  }

  _drawCottonStringAndTag(ctx, bagTopX, bagTopY, cupRimLeftX, cupRimY, L, bagOut = false) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const tagLen = (this.steepProgress === 1 ? 26 : 19) * L.s;
    const tagHangX = bagOut ? bagTopX - 38 * L.s : cupRimLeftX - 18 * L.s;
    const tagHangY = bagOut ? bagTopY + 34 * L.s : cupRimY + L.cupH * 0.27;
    const swingX = Math.sin(this.tagAngle) * 14 * L.s;

    const rimPassX = bagOut ? (bagTopX + tagHangX) * 0.5 : cupRimLeftX + 2 * L.s;
    const rimPassY = bagOut ? Math.min(bagTopY, tagHangY) - 18 * L.s : cupRimY - 6 * L.s;

    ctx.strokeStyle = this.night ? "#dfd3ba" : "#f4ead4";
    ctx.lineWidth = Math.max(1.8, 2.3 * L.s);
    ctx.beginPath();
    ctx.moveTo(bagTopX, bagTopY + 3 * L.s);
    ctx.quadraticCurveTo(
      (bagTopX + rimPassX) * 0.5,
      Math.min(bagTopY, rimPassY) - 24 * L.s,
      rimPassX,
      rimPassY
    );
    ctx.quadraticCurveTo(
      rimPassX - 14 * L.s,
      (rimPassY + tagHangY) * 0.5,
      tagHangX + swingX,
      tagHangY
    );
    ctx.stroke();

    ctx.translate(tagHangX + swingX, tagHangY);
    ctx.rotate(this.tagAngle * 0.8 + (bagOut ? -0.35 : -0.14));
    ctx.fillStyle = "#f4cb42";
    ctx.strokeStyle = "#d9a926";
    ctx.lineWidth = Math.max(1, 1.3 * L.s);
    ctx.beginPath();
    ctx.roundRect(-tagLen * 0.5, 0, tagLen, tagLen * 1.05, 3 * L.s);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#e7d8b5";
    ctx.beginPath();
    ctx.arc(0, 3.2 * L.s, 1.6 * L.s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawTeabagSprite(ctx, poseKey, cx, cy, drawW, drawH, tilt, squishX, squishY) {
    const img = this.sprites[poseKey]?.naturalWidth ? this.sprites[poseKey] : this.sprites.idle;
    if (!img?.naturalWidth) return;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);
    ctx.scale(squishX, squishY);
    const doze = poseKey === "relax" ? this.restTime - 4 : 0;
    if (doze > 0) {
      const sleep = Math.min(1, doze * 1.8);
      const breath = Math.sin(doze * 2.5) * sleep;
      ctx.rotate(-.2 * sleep + .045 * breath);
      ctx.scale(1 + .035 * breath, 1 - .045 * breath);
    }
    if ((poseKey === "puff" || poseKey === "guard") && this.sprites.squeeze?.naturalWidth) {
      const frame = poseKey === "guard" ? [561, 21, 452, 497] : [22, 21, 493, 497];
      ctx.drawImage(this.sprites.squeeze, ...frame, -drawW / 2, -drawH / 2, drawW, drawH);
    } else if (spinFrames[poseKey] && this.sprites.spin?.naturalWidth) {
      ctx.drawImage(this.sprites.spin, ...spinFrames[poseKey].map(v => v * this.sprites.spin.naturalWidth / 1254), -drawW / 2, -drawH / 2, drawW, drawH);
      if (poseKey === "dizzy") drawDizzyStars(ctx, drawW, drawH, this.swirl.glide);
    } else if (poses[poseKey] && this.sprites.poses?.naturalWidth) {
      ctx.drawImage(this.sprites.poses, ...poses[poseKey].map(v => v * this.sprites.poses.naturalWidth / 1254), -drawW / 2, -drawH / 2, drawW, drawH);
      if (doze > 0) drawDoze(ctx, drawW, drawH, doze);
    } else ctx.drawImage(img, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
    ctx.restore();
  }

  /** 绘制立体 3D 前倾杯身切片（64 段高光滑渲染） */
  _drawCupImageProjected(ctx, img, L, pitch, alpha = 1, yOffset = 0) {
    if (!img?.naturalWidth || alpha <= 0.002) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    if (pitch <= 0.005) {
      ctx.drawImage(img, L.cupX, L.cupTop + yOffset, L.cupW, L.cupH);
      ctx.restore();
      return;
    }

    const slices = 64;
    const srcW = img.naturalWidth;
    const srcH = img.naturalHeight;
    const anchorX = L.cylCenterX;
    const topY = L.cupTop + pitch * 24 * L.s + yOffset;
    const projH = L.cupH * (1 - 0.16 * pitch);
    const rimBlend = clamp(pitch * 2.5, 0, 1);
    const uStart = 0.068 * rimBlend;

    for (let i = 0; i < slices; i++) {
      const u0 = uStart + (i / slices) * (1 - uStart);
      const u1 = uStart + ((i + 1) / slices) * (1 - uStart);
      const um = (u0 + u1) * 0.5;

      const rowScaleX = 1 + (0.16 * (1 - um) - 0.14 * um) * pitch;
      const warp0 = u0 - 0.08 * pitch * u0 * (1 - u0);
      const warp1 = u1 - 0.08 * pitch * u1 * (1 - u1);

      const sy = u0 * srcH;
      const sh = (u1 - u0) * srcH + 1.2;
      const dy = topY + warp0 * projH;
      const dh = (warp1 - warp0) * projH + 1.8;
      const dx = anchorX + (L.cupX - anchorX) * rowScaleX;
      const dw = L.cupW * rowScaleX;

      ctx.drawImage(img, 0, sy, srcW, Math.min(sh, srcH - sy), dx, dy, dw, dh);
    }
    ctx.restore();
  }

  _3DRimMetrics(L, pitch) {
    const topY = L.cupTop + pitch * 24 * L.s;
    const projH = L.cupH * (1 - 0.16 * pitch);
    const rimBlend = clamp(pitch * 2.5, 0, 1);
    const uEdge = 0.068 * rimBlend;
    const rowScaleEdge = 1 + (0.16 * (1 - uEdge) - 0.14 * uEdge) * pitch;
    const warpEdge = uEdge - 0.08 * pitch * uEdge * (1 - uEdge);
    const mouthY = topY + warpEdge * projH;
    const outerRx = L.cupW * 0.312 * rowScaleEdge;
    const innerRx = outerRx * 0.91;
    const mouthRy = (12 + 34 * pitch) * L.s;
    return { mouthY, outerRx, innerRx, mouthRy, topY, projH };
  }

  _draw3DTiltCupInterior(ctx, L, pitch) {
    if (pitch <= 0.01) return;
    const M = this._3DRimMetrics(L, pitch);

    ctx.save();
    const backGrad = ctx.createRadialGradient(
      L.cylCenterX,
      M.mouthY - M.mouthRy * 0.15,
      M.innerRx * 0.15,
      L.cylCenterX,
      M.mouthY + M.mouthRy * 0.1,
      M.outerRx * 1.04
    );
    backGrad.addColorStop(0, "rgba(255, 255, 255, 0.24)");
    backGrad.addColorStop(1, "rgba(205, 218, 232, 0.38)");
    ctx.fillStyle = backGrad;
    ctx.beginPath();
    ctx.ellipse(L.cylCenterX, M.mouthY, M.outerRx, M.mouthRy, 0, 0, Math.PI * 2);
    ctx.fill();

    // 若杯中有水/茶，随 liquidLevel 动态消退变浅变少
    if (this.liquidLevel > 0.02) {
      const liqDrop = (1 - this.liquidLevel) * (L.cupH * 0.42);
      const liqY = M.mouthY + M.mouthRy * (0.38 + 0.28 * pitch) + L.cupH * 0.12 * (1 - pitch) + liqDrop;
      const scaleShrink = 1 - (1 - this.liquidLevel) * 0.12;
      const liqRx = M.innerRx * 0.98 * scaleShrink;
      const liqRy = M.mouthRy * 0.82 * scaleShrink;

      const rCol = Math.round(mixNum(212, 224, this.steepProgress));
      const gCol = Math.round(mixNum(236, 134, this.steepProgress));
      const bCol = Math.round(mixNum(250, 26, this.steepProgress));
      const liqAlpha = mixNum(0.32, 0.78, this.steepProgress) * Math.min(1, this.liquidLevel * 1.5);

      const liqGrad = ctx.createRadialGradient(
        L.cylCenterX,
        liqY + liqRy * 0.25,
        liqRx * 0.1,
        L.cylCenterX,
        liqY,
        liqRx
      );
      liqGrad.addColorStop(0, `rgba(${Math.min(255, rCol + 22)}, ${Math.min(255, gCol + 24)}, ${Math.min(255, bCol + 14)}, ${liqAlpha})`);
      liqGrad.addColorStop(1, `rgba(${rCol}, ${gCol}, ${bCol}, ${Math.min(0.9, liqAlpha + 0.12)})`);

      ctx.fillStyle = liqGrad;
      ctx.beginPath();
      ctx.ellipse(L.cylCenterX, liqY, liqRx, liqRy, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle =
        this.steepProgress < 0.35
          ? `rgba(255, 255, 255, ${0.78 * this.liquidLevel})`
          : `rgba(255, 232, 174, ${mixNum(0.55, 0.84, this.steepProgress) * this.liquidLevel})`;
      ctx.lineWidth = Math.max(1.5, 2.2 * L.s);
      ctx.beginPath();
      ctx.ellipse(L.cylCenterX, liqY, liqRx * 0.96, liqRy * 0.92, 0, 0.15, Math.PI - 0.15);
      ctx.stroke();
    }
    ctx.restore();
  }

  _draw3DFrontGlassRim(ctx, L, pitch) {
    if (pitch <= 0.01) return;
    const M = this._3DRimMetrics(L, pitch);

    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.68)";
    ctx.lineWidth = Math.max(1.8, 2.5 * L.s);
    ctx.beginPath();
    ctx.ellipse(L.cylCenterX, M.mouthY, M.outerRx, M.mouthRy, 0, Math.PI, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(235, 245, 255, 0.88)";
    ctx.lineWidth = Math.max(2.6, 4.2 * L.s);
    ctx.beginPath();
    ctx.ellipse(L.cylCenterX, M.mouthY, M.outerRx, M.mouthRy, 0, 0, Math.PI);
    ctx.stroke();

    ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
    ctx.lineWidth = Math.max(1.1, 1.5 * L.s);
    ctx.beginPath();
    ctx.ellipse(L.cylCenterX, M.mouthY - 1.2 * L.s, M.innerRx, M.mouthRy * 0.92, 0, 0.08, Math.PI - 0.08);
    ctx.stroke();
    ctx.restore();
  }

  _drawWaterSplash(ctx, L) {
    const steep = this.steepProgress;
    const tintR = Math.round(mixNum(232, 238, steep));
    const tintG = Math.round(mixNum(246, 178, steep));
    const tintB = Math.round(mixNum(255, 86, steep));

    for (const m of this.splashMist) {
      const p = m.age / m.life;
      const alpha = (1 - p) * (1 - p) * 0.42;
      const g = ctx.createRadialGradient(m.x, m.y, m.r * 0.1, m.x, m.y, m.r);
      g.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
      g.addColorStop(0.55, `rgba(${tintR}, ${tintG}, ${tintB}, ${alpha * 0.65})`);
      g.addColorStop(1, `rgba(${tintR}, ${tintG}, ${tintB}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    if (this.splashCrown) {
      const c = this.splashCrown;
      const p = clamp(c.age / c.life, 0, 1);
      const expand = Math.sin(Math.min(1, p * 1.4) * Math.PI * 0.5);
      const fall = p > 0.42 ? ((p - 0.42) / 0.58) ** 2 : 0;
      const curH = c.maxH * expand * (1 - fall * 0.72);
      const alpha = (1 - p * p) * 0.78;
      const halfW = c.w * (0.42 + expand * 0.16);
      const peaks = 7;

      ctx.save();
      const grad = ctx.createLinearGradient(0, c.y - curH, 0, c.y + 8 * L.s);
      grad.addColorStop(0, `rgba(255, 255, 255, ${alpha * 0.92})`);
      grad.addColorStop(0.42, `rgba(${tintR}, ${tintG}, ${tintB}, ${alpha * 0.62})`);
      grad.addColorStop(1, `rgba(${tintR}, ${tintG}, ${tintB}, ${alpha * 0.18})`);
      ctx.fillStyle = grad;

      ctx.beginPath();
      ctx.moveTo(c.x - halfW, c.y + 4 * L.s);
      for (let i = 0; i <= peaks; i++) {
        const u = i / peaks;
        const px = c.x - halfW + u * halfW * 2;
        const spike = (1 - Math.abs(u * 2 - 1) * 0.35) * (0.72 + (i % 2) * 0.32);
        const py = c.y - curH * spike;
        if (i === 0) {
          ctx.lineTo(px, py);
        } else {
          const prevU = (i - 0.5) / peaks;
          const midX = c.x - halfW + prevU * halfW * 2;
          const midY = c.y - curH * 0.48 * (1 - Math.abs(prevU * 2 - 1) * 0.25);
          ctx.quadraticCurveTo(midX, midY, px, py);
        }
      }
      ctx.lineTo(c.x + halfW, c.y + 4 * L.s);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.9})`;
      ctx.lineWidth = Math.max(1.4, 2.2 * L.s);
      ctx.stroke();
      ctx.restore();
    }

    for (const pl of this.splashPlumes) {
      const p = clamp(pl.age / pl.life, 0, 1);
      const rise = easeOutCubic(Math.min(1, p * 1.7));
      const sag = (p ** 2.1) * 85 * L.s;
      const alpha = (1 - p ** 1.8) * 0.84;

      const x0 = pl.originX;
      const y0 = pl.originY;
      const x2 = pl.originX + pl.tipX * rise * (1 + p * 0.28);
      const y2 = pl.originY + pl.tipY * rise + sag;
      const cx1 = (x0 + x2) * 0.5 + pl.ctrlBias * 0.5;
      const cy1 = Math.min(y0, y2) - 22 * L.s * (1 - p);
      const bw = pl.baseWidth * (1 - p * 0.55);

      ctx.save();
      const grad = ctx.createLinearGradient(x0, y0, x2, y2);
      grad.addColorStop(0, `rgba(${tintR}, ${tintG}, ${tintB}, ${alpha * 0.52})`);
      grad.addColorStop(0.65, `rgba(255, 255, 255, ${alpha * 0.86})`);
      grad.addColorStop(1, `rgba(255, 255, 255, ${alpha})`);
      ctx.fillStyle = grad;

      ctx.beginPath();
      ctx.moveTo(x0 - bw * 0.5, y0);
      ctx.quadraticCurveTo(cx1 - bw * 0.22, cy1, x2, y2);
      ctx.quadraticCurveTo(cx1 + bw * 0.22, cy1, x0 + bw * 0.5, y0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.95})`;
      ctx.beginPath();
      ctx.arc(x2, y2, Math.max(1.8, bw * 0.34), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const d of this.splashDrops) {
      const p = clamp(d.age / d.life, 0, 1);
      const alpha = (1 - p * p) * 0.9;
      const ang = Math.atan2(d.vy, d.vx);
      const spd = Math.hypot(d.vx, d.vy);
      const stretch = clamp(1 + spd / (240 * L.s), 1, 2.7);

      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(ang);
      ctx.fillStyle = `rgba(${tintR}, ${tintG}, ${tintB}, ${alpha * 0.72})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, d.r * stretch, d.r * 0.76, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.95})`;
      ctx.beginPath();
      ctx.ellipse(d.r * 0.22, -d.r * 0.16, d.r * 0.42, d.r * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  /** 绘制实拍质感手冲细嘴热水壶与多层折射水流动画（4.87s 与倒水音效精确同步） */
  _drawPouringKettle(ctx, L) {
    if (!this.pourSeq) return;
    const t = this.pourSeq.t;
    const s = L.s;
    const fadeIn = easeOutCubic(clamp(t / 0.28, 0, 1));
    const fadeOut = t > 4.55 ? 1 - easeInOutQuad((t - 4.55) / (POUR_DURATION - 4.55)) : 1;
    const alpha = fadeIn * fadeOut;
    if (alpha <= 0.01) return;

    const tilt =
      0.42 *
      easeInOutQuad(clamp((t - 0.12) / 0.24, 0, 1)) *
      (1 - easeInOutQuad(clamp((t - 4.52) / 0.3, 0, 1)));

    const kettleImg = this.sprites.kettle;
    const hasSprite = Boolean(kettleImg?.naturalWidth);
    const kettleW = L.cupW * 0.88;
    const kettleH = hasSprite
      ? kettleW * (kettleImg.naturalHeight / kettleImg.naturalWidth)
      : kettleW * 0.7;

    // 精确标定的实拍图嘴尖相对中心偏移（spoutNx = 0.0206, spoutNy = 0.2085）
    const spoutLocalX = hasSprite ? (0.0206 - 0.5) * kettleW : -56 * s;
    const spoutLocalY = hasSprite ? (0.2085 - 0.5) * kettleH : -14 * s;
    const cosT = Math.cos(-tilt);
    const sinT = Math.sin(-tilt);
    const rotatedSpoutOffX = spoutLocalX * cosT - spoutLocalY * sinT;
    const rotatedSpoutOffY = spoutLocalX * sinT + spoutLocalY * cosT;

    // 从壶嘴目标悬停位置反推壶身位置：确保壶嘴永远正对杯口内部，大水壶完整入镜不挡杯身
    const desiredSpoutX = L.cylCenterX + (L.innerRight - L.innerLeft) * 0.16;
    const desiredSpoutY = Math.max(24 * s, L.rimY - 38 * s);
    const kettleX = desiredSpoutX - rotatedSpoutOffX + (1 - fadeIn) * 85 * s;
    const kettleY = desiredSpoutY - rotatedSpoutOffY;

    const spoutWorldX = kettleX + rotatedSpoutOffX;
    const spoutWorldY = kettleY + rotatedSpoutOffY;

    // 1. 多层光学水柱（重力抛物线折射带 + 表面波纹 + 流动高光条 + 落点沸腾水冠）
    const pouringOn = t >= 0.25 && t <= 4.62;
    if (pouringOn) {
      const targetX = L.cylCenterX - 4 * s;
      const targetY = this._getCurrentSurfaceY(L) + 5 * s;
      const streamFade =
        clamp((t - 0.25) / 0.14, 0, 1) *
        (t > 4.46 ? clamp((4.62 - t) / 0.16, 0, 1) : 1);

      const segs = 24;
      const pts = [];
      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        const px =
          spoutWorldX +
          (targetX - spoutWorldX) * Math.pow(u, 0.72) +
          Math.sin(u * 10 - t * 22) * 1.1 * s * u;
        const py = spoutWorldY + (targetY - spoutWorldY) * Math.pow(u, 1.52);
        const neck = mixNum(8.2, 4.9, u);
        const wave = Math.sin(u * 15 - t * 28) * 0.85;
        const halfW = Math.max(1.8 * s, (neck + wave) * 0.5 * s * streamFade);

        // 计算局部垂直法线以构造连续流体包络
        const tx = (targetX - spoutWorldX) * 0.72 * Math.pow(Math.max(0.02, u), -0.28);
        const ty = (targetY - spoutWorldY) * 1.52 * Math.pow(Math.max(0.02, u), 0.52);
        const len = Math.max(1e-3, Math.hypot(tx, ty));
        const nx = -ty / len;
        const ny = tx / len;
        pts.push({ x: px, y: py, lx: px + nx * halfW, ly: py + ny * halfW, rx: px - nx * halfW, ry: py - ny * halfW, nx, ny });
      }

      ctx.save();
      // 1A. 闭合水柱折射透明体（带冷蓝-银灰边影，在亮帘与木桌前均清澈立现）
      ctx.beginPath();
      ctx.moveTo(pts[0].lx, pts[0].ly);
      for (let i = 1; i <= segs; i++) ctx.lineTo(pts[i].lx, pts[i].ly);
      for (let i = segs; i >= 0; i--) ctx.lineTo(pts[i].rx, pts[i].ry);
      ctx.closePath();

      const bodyGrad = ctx.createLinearGradient(spoutWorldX, spoutWorldY, targetX, targetY);
      bodyGrad.addColorStop(0, `rgba(218, 241, 252, ${0.68 * streamFade})`);
      bodyGrad.addColorStop(0.55, `rgba(198, 232, 248, ${0.56 * streamFade})`);
      bodyGrad.addColorStop(1, `rgba(224, 246, 255, ${0.64 * streamFade})`);
      ctx.fillStyle = bodyGrad;
      ctx.fill();

      // 两侧弱暗冷边缘轮廓（立体玻璃水柱折射）
      ctx.strokeStyle = `rgba(128, 178, 208, ${0.36 * streamFade})`;
      ctx.lineWidth = Math.max(1, 1.3 * s);
      ctx.stroke();

      // 1B. 向下高速奔流的分段高光丝缕
      ctx.lineCap = "round";
      for (let k = 0; k < 5; k++) {
        const uHead = ((k / 5 + t * 2.15) % 1);
        const uTail = Math.max(0, uHead - 0.14);
        const i0 = clamp(Math.floor(uTail * segs), 0, segs - 1);
        const i1 = clamp(Math.ceil(uHead * segs), i0 + 1, segs);
        const glintAlpha = Math.sin(uHead * Math.PI) * 0.85 * streamFade;
        if (glintAlpha <= 0.04) continue;
        ctx.strokeStyle = `rgba(255, 255, 255, ${glintAlpha})`;
        ctx.lineWidth = 1.9 * s;
        ctx.beginPath();
        for (let j = i0; j <= i1; j++) {
          const gx = pts[j].x + pts[j].nx * 1.1 * s;
          const gy = pts[j].y + pts[j].ny * 1.1 * s;
          if (j === i0) ctx.moveTo(gx, gy);
          else ctx.lineTo(gx, gy);
        }
        ctx.stroke();
      }

      // 1C. 落水撞击面沸腾白沫水冠（7 瓣跳动微水冠 + 发散白沫晕）
      const surfY = targetY - 5 * s;
      const foamGrad = ctx.createRadialGradient(targetX, surfY, 2 * s, targetX, surfY, 20 * s);
      foamGrad.addColorStop(0, `rgba(255, 255, 255, ${0.88 * streamFade})`);
      foamGrad.addColorStop(0.5, `rgba(220, 244, 255, ${0.5 * streamFade})`);
      foamGrad.addColorStop(1, "rgba(220, 244, 255, 0)");
      ctx.fillStyle = foamGrad;
      ctx.beginPath();
      ctx.ellipse(targetX, surfY, 20 * s, 7.5 * s, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(255, 255, 255, ${0.82 * streamFade})`;
      ctx.beginPath();
      const crownW = 14 * s;
      ctx.moveTo(targetX - crownW, surfY + 1 * s);
      for (let i = 0; i <= 6; i++) {
        const u = i / 6;
        const cx = targetX - crownW + u * crownW * 2;
        const hSp = (5 + Math.abs(Math.sin(t * 28 + i * 1.9)) * 9) * s * (1 - Math.abs(u * 2 - 1) * 0.3);
        ctx.lineTo(cx, surfY - hSp);
      }
      ctx.lineTo(targetX + crownW, surfY + 1 * s);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 2. 与实拍茶杯等比例的大号哑光奶白细嘴手冲壶
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(kettleX, kettleY);
    ctx.rotate(-tilt);
    if (hasSprite) {
      ctx.drawImage(kettleImg, -kettleW * 0.5, -kettleH * 0.5, kettleW, kettleH);
    } else {
      this._drawKettleVector(ctx, s);
    }
    ctx.restore();
  }

  _drawKettleVector(ctx, s) {
    // 弯曲细长鹅颈壶嘴（朝左下方伸出）
    ctx.save();
    ctx.strokeStyle = "#b8a890";
    ctx.lineWidth = 7.5 * s;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-24 * s, 12 * s);
    ctx.bezierCurveTo(-44 * s, 10 * s, -48 * s, -12 * s, -56 * s, -14 * s);
    ctx.stroke();

    ctx.strokeStyle = "#f7eedb";
    ctx.lineWidth = 4.6 * s;
    ctx.stroke();

    // 右侧弧形把手
    ctx.strokeStyle = "#5c422c";
    ctx.lineWidth = 5.5 * s;
    ctx.beginPath();
    ctx.moveTo(22 * s, -14 * s);
    ctx.bezierCurveTo(44 * s, -14 * s, 46 * s, 20 * s, 24 * s, 22 * s);
    ctx.stroke();

    // 暖奶白搪瓷壶身
    const bodyGrad = ctx.createLinearGradient(-28 * s, -22 * s, 28 * s, 28 * s);
    bodyGrad.addColorStop(0, "#fffdf6");
    bodyGrad.addColorStop(0.55, "#f2e5cb");
    bodyGrad.addColorStop(1, "#cfb790");
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = "#8a6d49";
    ctx.lineWidth = Math.max(1.4, 1.8 * s);
    ctx.beginPath();
    ctx.moveTo(-22 * s, -20 * s);
    ctx.lineTo(22 * s, -20 * s);
    ctx.quadraticCurveTo(30 * s, 8 * s, 26 * s, 24 * s);
    ctx.quadraticCurveTo(0, 29 * s, -26 * s, 24 * s);
    ctx.quadraticCurveTo(-30 * s, 8 * s, -22 * s, -20 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 壶身小奶标高光
    ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
    ctx.beginPath();
    ctx.ellipse(-9 * s, 2 * s, 5 * s, 14 * s, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // 壶盖与木纹小揪
    ctx.fillStyle = "#e8d7b6";
    ctx.beginPath();
    ctx.ellipse(0, -21 * s, 20 * s, 5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#6c4829";
    ctx.beginPath();
    ctx.arc(0, -28 * s, 4.8 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawEntity(ctx) {
    const L = this.getCupLayout();
    const P = this._eggPoseInfo(L);
    const pitch = P.pitch || 0;
    const zoom = 1 + 0.12 * pitch;
    const curSurfY = this._getCurrentSurfaceY(L);

    // 1. 桌面茶杯接地阴影
    ctx.save();
    const liftRatio = Math.abs(P.liftY) / (75 * L.s);
    const shadowAlpha = (this.night ? 0.36 : 0.21) * Math.max(0.45, 1 - liftRatio * 0.48);
    ctx.fillStyle = `rgba(68, 42, 18, ${shadowAlpha})`;
    ctx.beginPath();
    ctx.ellipse(
      L.cylCenterX,
      L.cupBottom - 3 * L.s + this.cupBumpY * 0.25,
      L.cupW * 0.34 * (1 + liftRatio * 0.16),
      14 * L.s * (1 + liftRatio * 0.22),
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();

    // 2. 茶杯与杯内内容变换组
    ctx.save();
    ctx.translate(0, P.liftY + this.cupBumpY);
    if (zoom !== 1) {
      ctx.translate(L.cylCenterX, L.cupBottom - L.cupH * 0.45);
      ctx.scale(zoom, zoom);
      ctx.translate(-L.cylCenterX, -(L.cupBottom - L.cupH * 0.45));
    }

    // 2A. 透明空玻璃杯打底
    this._drawCupImageProjected(ctx, this.sprites["cup-empty"], L, pitch, 1);

    // 2B. 杯中液位渲染（随 liquidLevel 0..1 与 steepProgress 0..1 平滑变化）
    if (this.liquidLevel > 0.005) {
      if (pitch <= 0.01) {
        const dyShift = curSurfY - L.teaSurfaceY;
        ctx.save();
        ctx.beginPath();
        ctx.rect(
          L.innerLeft - 4 * L.s,
          curSurfY - 5 * L.s,
          L.innerRight - L.innerLeft + 8 * L.s,
          L.innerBottom - curSurfY + 9 * L.s
        );
        ctx.clip();
        this._drawCupImageProjected(ctx, this.sprites["cup-clear"], L, 0, 1, dyShift);
        if (this.steepProgress > 0.005) {
          this._drawCupImageProjected(ctx, this.sprites.cup, L, 0, this.steepProgress, dyShift);
        }
        ctx.restore();
      } else {
        const liqVis = clamp(this.liquidLevel * 1.15, 0, 1);
        this._drawCupImageProjected(ctx, this.sprites["cup-clear"], L, pitch, liqVis);
        if (this.steepProgress > 0.005) {
          this._drawCupImageProjected(ctx, this.sprites.cup, L, pitch, this.steepProgress * liqVis);
        }
      }
    }

    this._draw3DTiltCupInterior(ctx, L, pitch);
    const tug = this.tug && tugPose(L, this.tug.t);
    if (this.swirl) drawSwirl(ctx, L, this.swirl, false);
    if (this.spoonReady) drawSpoon(ctx, this.sprites.spoon, L, this.swirl, this.time);
    // 2D. T 形裁切保护（杯沿以上开阔空气区域完全不裁切！仅杯身以内保持防穿模边界）
    const rimSplitY = L.rimY + pitch * 24 * L.s;
    const clipExpand = pitch * 26 * L.s;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(this.w, 0);
    ctx.lineTo(this.w, rimSplitY);
    ctx.lineTo(L.innerRight + clipExpand, rimSplitY);
    ctx.lineTo(L.innerRight + clipExpand, L.innerBottom + 12 * L.s);
    ctx.lineTo(L.innerLeft - clipExpand, L.innerBottom + 12 * L.s);
    ctx.lineTo(L.innerLeft - clipExpand, rimSplitY);
    ctx.lineTo(0, rimSplitY);
    ctx.closePath();
    ctx.clip();

    if (this.bagState === "in_cup" && !P.bagOut && !tug) {
      const floatY = Math.sin(this.time * 2.2) * 3.5 * L.s;
      const bagX = P.bagWorldX;
      const bagY = P.bagWorldY + floatY;

      this._drawTeabagSprite(
        ctx,
        P.bagPose,
        bagX,
        bagY,
        L.teabagW,
        L.teabagH,
        P.bagAngle,
        P.sx ?? this.bagSquishX,
        P.sy ?? this.bagSquishY
      );
    }
    ctx.restore();
    if (tug) {
      // 先画水花，再画手和抱住指尖的茶包，最后盖上水面与前壁高光。
      this._drawWaterSplash(ctx, L);
      drawReach(ctx, this.sprites.reach, L, tug);
      this._drawTeabagSprite(ctx, tug.pose, tug.x, tug.y, tug.w || L.teabagW, tug.h || L.teabagH, tug.tilt, 1, 1);
    }

    // 2E. 杯液内部泡茶茶雾、前景薄釉、水面高光线与上升小气泡
    if (this.liquidLevel > 0.01) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(
        L.innerLeft - clipExpand,
        curSurfY - 4 * L.s,
        L.innerRight - L.innerLeft + clipExpand * 2,
        L.innerBottom - curSurfY + 12 * L.s
      );
      ctx.clip();

      for (const wisp of this.teaWisps) {
        const p = wisp.age / wisp.life;
        const alpha = Math.sin(p * Math.PI) * 0.34;
        const g = ctx.createRadialGradient(wisp.x, wisp.y, wisp.r * 0.1, wisp.x, wisp.y, wisp.r);
        g.addColorStop(0, `rgba(196, 98, 16, ${alpha})`);
        g.addColorStop(1, "rgba(196, 98, 16, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(wisp.x, wisp.y, wisp.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (pitch < 0.25) {
        const teaGrad = ctx.createLinearGradient(0, curSurfY, 0, L.innerBottom);
        const glazeAlphaTop = mixNum(0.06, 0.22, this.steepProgress);
        const glazeAlphaBot = mixNum(0.08, 0.3, this.steepProgress);
        const rCol = Math.round(mixNum(220, 218, this.steepProgress));
        const gCol = Math.round(mixNum(240, 130, this.steepProgress));
        const bCol = Math.round(mixNum(255, 26, this.steepProgress));
        teaGrad.addColorStop(0, `rgba(${rCol}, ${gCol}, ${bCol}, ${glazeAlphaTop})`);
        teaGrad.addColorStop(
          1,
          `rgba(${Math.round(mixNum(198, 182, this.steepProgress))}, ${Math.round(
            mixNum(226, 88, this.steepProgress)
          )}, ${Math.round(mixNum(248, 12, this.steepProgress))}, ${glazeAlphaBot})`
        );
        ctx.fillStyle = teaGrad;
        ctx.fillRect(L.innerLeft, curSurfY, L.innerRight - L.innerLeft, L.innerBottom - curSurfY);

        ctx.strokeStyle =
          this.steepProgress < 0.35
            ? "rgba(255, 255, 255, 0.62)"
            : `rgba(255, 224, 156, ${mixNum(0.32, 0.5, this.steepProgress)})`;
        ctx.lineWidth = Math.max(1.2, 1.5 * L.s);
        ctx.beginPath();
        ctx.ellipse(
          L.cylCenterX,
          curSurfY + 1 * L.s,
          (L.innerRight - L.innerLeft) * 0.49,
          6 * L.s,
          0,
          0,
          Math.PI * 2
        );
        ctx.stroke();
      }

      for (const b of this.bubbles) {
        const alpha = (1 - b.age / b.life) * 0.72;
        ctx.fillStyle = `rgba(255, 248, 230, ${alpha})`;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r * L.s, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (this.swirl) drawSwirl(ctx, L, this.swirl, true);

    // 2F. 液面高光椭圆波纹
    for (const rp of this.ripples) {
      ctx.save();
      ctx.strokeStyle =
        this.steepProgress < 0.35
          ? `rgba(255, 255, 255, ${rp.alpha * 0.85})`
          : `rgba(255, 238, 194, ${rp.alpha * 0.85})`;
      ctx.lineWidth = Math.max(1.2, 1.8 * L.s);
      ctx.beginPath();
      ctx.ellipse(rp.x, curSurfY + 2 * L.s, rp.r * L.s, rp.r * 0.3 * L.s, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 2G. 滴落的茶水滴
    for (const d of this.droplets) {
      ctx.fillStyle =
        this.steepProgress < 0.35
          ? "rgba(225, 244, 255, 0.82)"
          : `rgba(210, 118, 22, ${mixNum(0.4, 0.88, this.steepProgress)})`;
      ctx.beginPath();
      ctx.ellipse(d.x, d.y, d.r, d.r * (d.vx ? 1.52 : 1), 0, 0, Math.PI * 2);
      ctx.fill();
      if (d.vx) {
        ctx.fillStyle = "#fff0ba";
        ctx.beginPath();
        ctx.arc(d.x - d.r * .3, d.y - d.r * .52, d.r * .34, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2H. 玻璃前景竖向高光反射条
    ctx.save();
    const specGrad = ctx.createLinearGradient(L.innerLeft, 0, L.innerLeft + 26 * L.s, 0);
    specGrad.addColorStop(0, "rgba(255,255,255,0)");
    specGrad.addColorStop(0.45, "rgba(255,255,255,0.24)");
    specGrad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = specGrad;
    ctx.fillRect(L.innerLeft + 6 * L.s, L.rimY + 14 * L.s, 26 * L.s, L.innerBottom - L.rimY - 18 * L.s);
    ctx.restore();

    // 2I. 3D 倾斜时的前景立体玻璃唇
    this._draw3DFrontGlassRim(ctx, L, pitch);

    // 2J. 茶包在杯中时：物理棉绳跨过左侧杯沿
    if (this.bagState === "in_cup" && !P.bagOut && !tug) {
      const floatY = Math.sin(this.time * 2.2) * 3.5 * L.s;
      this._drawCottonStringAndTag(
        ctx,
        P.bagWorldX,
        P.bagWorldY + floatY - L.teabagH * .45 * (P.sy ?? this.bagSquishY),
        L.innerLeft - 4 * L.s,
        L.rimY + pitch * 24 * L.s,
        L,
        false
      );
    }

    ctx.restore();

    const waitingY = L.tinY - L.teabagH * .13;
    if ((this.cupPhase === "ready_for_bag" && !this.holdingTool) || (this.tableJump && this.bagState === "dropping")) {
      ctx.save();
      if (this.bagState === "dropping") ctx.globalAlpha = clamp((DROP_DURATION - this.dropT) / .45, 0, 1);
      this._drawTin(ctx, L, waitingY);
      ctx.restore();
    }

    // 3. 高空俯冲砸水中的奶茶包 + 速度线
    if (this.bagState === "dropping") {
      const u = clamp(this.dropT / DROP_DURATION, 0, 1);
      let curX = L.cylCenterX;
      let curY;
      let sx = 1;
      let sy = 1;
      let tilt = 0;
      if (this.tableJump) {
        const jump = clamp((u-.12)/.88,0,1);
        const arc = 4*jump*(1-jump);
        curX = mixNum(L.sideX, L.cylCenterX, easeInOutQuad(jump*1.2));
        curY = mixNum(waitingY, L.teaSurfaceY, jump) - arc * (waitingY*.5 + L.teaSurfaceY*.5 - L.teabagH*.62);
        tilt = -Math.sin(jump*Math.PI)*.48;
        sy = 1 - .25*Math.sin(clamp(u/.12,0,1)*Math.PI);
        sx = 1/sy;
        curY += (1-sy)*L.teabagH*.5;
      } else if (u < 0.22) {
        const k = u / 0.22;
        curY = mixNum(-L.teabagH*.95, L.teabagH * 0.38, easeOutCubic(k));
        tilt = Math.sin(k * Math.PI * 2) * 0.08;
      } else {
        const k = Math.pow((u - 0.22) / 0.78, 2.35);
        curY = mixNum(L.teabagH * 0.38, L.teaSurfaceY + 12 * L.s, k);
        sx = mixNum(1.0, 0.87, k);
        sy = mixNum(1.0, 1.18, k);
        tilt = 0.04 * Math.sin(u * 14);

        ctx.save();
        ctx.strokeStyle = `rgba(255, 250, 232, ${0.42 * k})`;
        ctx.lineWidth = 2 * L.s;
        ctx.lineCap = "round";
        for (let i = -1; i <= 1; i++) {
          const lx = curX + i * L.teabagW * 0.36;
          ctx.beginPath();
          ctx.moveTo(lx, curY - L.teabagH * 0.65);
          ctx.lineTo(lx, curY - L.teabagH * (0.95 + 0.5 * k));
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.save();
      if (this.tableJump && u < .42) {
        ctx.beginPath();
        ctx.rect(0, 0, this.w, L.tinY + L.tinW * .06);
        ctx.clip();
      }
      this._drawTeabagSprite(ctx, this.tableJump ? "resist" : "idle", curX, curY, L.teabagW, L.teabagH, tilt, sx, sy);
      ctx.restore();
    }

    // 4. 立体多层水花
    if (!tug) this._drawWaterSplash(ctx, L);

    // 5. 热水壶向空杯倒水动画（在杯前上方绘制确保水柱直观）
    this._drawPouringKettle(ctx, L);

    // 6. 柔暖蒸汽
    for (const st of this.steamPuffs) {
      const p = st.age / st.life;
      const alpha = Math.sin(p * Math.PI) * (this.steepProgress === 1 ? .08 : .28);
      ctx.fillStyle = `rgba(255, 246, 226, ${alpha})`;
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 7. 彩蛋跳出飞跃阶段 / 摔趴在桌面（可拖拽捡回或划飞）
    if (P.bagOut && this.eggSeq) {
      this._drawSprawlBagEntity(ctx, P.bagWorldX, P.bagWorldY, P.bagPose, P.bagAngle, L);
    } else if (this.bagState === "sprawled") {
      const pose = this.draggingSprawl ? "shock" : "sprawl";
      const ang = this.draggingSprawl ? this.bagTilt : 0;
      this._drawSprawlBagEntity(ctx, this.sprawlPos.x, this.sprawlPos.y, pose, ang, L);
    }

    // 8. 划飞出屏幕中的奶茶包（旋转 + 惨叫）
    if (this.bagState === "yeeted") {
      this._drawCottonStringAndTag(
        ctx,
        this.yeetPos.x,
        this.yeetPos.y - L.teabagH * 0.4,
        this.yeetPos.x - 24 * L.s,
        this.yeetPos.y,
        L,
        true
      );
      this._drawTeabagSprite(
        ctx,
        "shock",
        this.yeetPos.x,
        this.yeetPos.y,
        L.teabagW,
        L.teabagH,
        this.yeetVel.rot,
        1.04,
        0.96
      );
    }
  }

  _drawTin(ctx, L, waitingY) {
    const { sideX: x, tinY: y, tinW: w, teabagW, teabagH } = L;
    const tin = this.sprites.tin;
    ctx.fillStyle = "rgba(73,32,8,.22)";
    ctx.beginPath();
    ctx.ellipse(x, L.cupBottom - w * .04, w * .48, w * .085, 0, 0, 2 * Math.PI);
    ctx.fill();
    if (tin?.naturalWidth) {
      const k = tin.naturalWidth / 720;
      ctx.drawImage(tin, 16*k, 49*k, 688*k, 395*k, x - w / 2, y, w, w * .57);
    }
    if (this.bagState !== "dropping") {
      const drag = this.tinPress?.pos;
      const hide = this.peekTime === null ? 0 : Math.min(1, this.peekTime / .85);
      const sway = Math.sin(this.time * 2);
      if (!drag && tin?.naturalWidth) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(this.w, 0);
        ctx.lineTo(x + w / 2, y + .02 * w);
        ctx.quadraticCurveTo(x, y + .1 * w, x - w / 2, y + .02 * w);
        ctx.closePath();
        ctx.clip();
      }
      const cx = drag?.x ?? x + teabagW * (.16 * hide + sway * .025);
      const cy = drag?.y ?? waitingY + teabagH * (.67 * Math.sin(hide * Math.PI) + .025 * sway);
      this._drawTeabagSprite(ctx, "resist", cx, cy, teabagW, teabagH, drag ? -.18 : .18 * hide + sway * .05, 1, 1);
    }
  }

  _drawSprawlBagEntity(ctx, worldX, worldY, pose, ang, L) {
    const isSprawl = pose === "sprawl";
    const drawW = isSprawl ? L.teabagW * 1.18 : L.teabagW;
    const drawH = isSprawl ? drawW * (445 / 760) : L.teabagH;

    const heightAbove = Math.max(0, L.sprawlY - drawH * 0.35 - worldY);
    const shadowAlpha = Math.max(0.08, 0.26 - heightAbove / 420);
    ctx.save();
    ctx.fillStyle = `rgba(68, 42, 18, ${shadowAlpha})`;
    ctx.beginPath();
    ctx.ellipse(worldX, L.sprawlY - 2 * L.s, drawW * 0.45, 11 * L.s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    this._drawCottonStringAndTag(
      ctx,
      worldX - (isSprawl ? drawW * 0.2 : 0),
      worldY - drawH * 0.42,
      worldX - 28 * L.s,
      worldY,
      L,
      true
    );
    this._drawTeabagSprite(ctx, pose, worldX, worldY, drawW, drawH, ang, 1, 1);
  }

  drawForeground() {}

  drawSecondaryCursor(ctx, input, w = this.w) {
    const s = viewport.getEntityScale(w);
    if (this.getSecondaryToolMode() === "kettle") {
      const kImg = this.sprites.kettle;
      ctx.save();
      ctx.translate(input.x, input.y);
      if (kImg?.naturalWidth) {
        const kw = 76 * s;
        const kh = kw * (kImg.naturalHeight / kImg.naturalWidth);
        ctx.fillStyle = "rgba(86, 54, 28, 0.22)";
        ctx.beginPath();
        ctx.ellipse(2 * s, kh * 0.46, kw * 0.34, 6 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.rotate(-0.16);
        ctx.drawImage(kImg, -kw * 0.5, -kh * 0.5, kw, kh);
      } else {
        ctx.scale(0.82, 0.82);
        ctx.fillStyle = "rgba(86, 54, 28, 0.22)";
        ctx.beginPath();
        ctx.ellipse(2 * s, 30 * s, 26 * s, 6 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        this._drawKettleVector(ctx, s);
      }
      ctx.restore();
      return;
    }

    const img = this.sprites.idle;
    const h = 42 * s;
    const wImg = h * (708 / 760);

    ctx.save();
    ctx.translate(input.x, input.y);

    ctx.fillStyle = "rgba(86, 54, 28, 0.22)";
    ctx.beginPath();
    ctx.ellipse(2 * s, h * 0.42, wImg * 0.42, 5 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#f4ead4";
    ctx.lineWidth = Math.max(1.5, 1.8 * s);
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.45);
    ctx.quadraticCurveTo(10 * s, -h * 0.72, 18 * s, -h * 0.34);
    ctx.stroke();

    ctx.fillStyle = "#f4cb42";
    ctx.strokeStyle = "#d9a926";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(14 * s, -h * 0.34, 8 * s, 9 * s, 1.5 * s);
    ctx.fill();
    ctx.stroke();

    if (img?.naturalWidth) {
      ctx.drawImage(img, -wImg * 0.5, -h * 0.5, wImg, h);
    } else {
      ctx.fillStyle = "#ebc259";
      ctx.beginPath();
      ctx.roundRect(-12 * s, -16 * s, 24 * s, 32 * s, 6 * s);
      ctx.fill();
    }
    ctx.restore();
  }
}
