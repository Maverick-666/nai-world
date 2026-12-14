import { sizeMultiplier } from "../size.js";
import { loadImageWithRetry } from "../imgLoader.js";
import { viewport } from "../viewport.js?v=4.0.0-p0";

/**
 * NO. 15「🦫 奶水豚」日式露天柚子温泉生态场景（Hydrochoerus nailongus · v3.1.0）
 *
 * 1. ✋ 互动手掌：
 *    - 轻抚宽平大脑门 → 「淡定摸头」（capybara-bliss）呼出温柔水汽
 *    - 按住下压 → 缓缓沉入温泉水下露头（capybara-submerge），松手后如大软木塞般「咕嘟」浮回水面（「潜汤浮起」）
 *    - 连续快戳 / 长期按死水底 → 推进屏幕底部超长「禅定防线」
 * 2. 🍊 温泉小橘子（2A 五层金字塔 5→4→3→2→1 横移叠塔）：
 *    - 点击或按空格下落整排橘子，底层放歪可微晃稳住，高层累加重心偏移将整塔塌落溅水
 *    - 稳稳叠满第 5 层顶冠 → 全馆既有「🐤 奶鸟」飞落顶冠橘子同泡（「橘塔仙境」）
 * 3. 🪵 温泉木水瓢：
 *    - 温柔浇水冲澡（「木瓢浇汤」）；高频狂泼猛砸同样推进「禅定防线」
 * 4. 😈 超长底栏「禅定防线」：
 *    - 平时隐藏；持续恶意惹它 ~55-65 次 / 15-20 秒蓄满 100%，经历淡定→冒汗→憋气冒烟后，原地爆笑反差破防！
 */

const TIER_COUNTS = [5, 4, 3, 2, 1];
export const TIER_SPEEDS = [1.0, 1.38, 1.48, 1.68, 1.86];
const LADLE_POUR_TILT = -0.62;
const LADLE_TIP_TIME = 0.16;

const HEAD_CONTOUR_LANES = {
  leftSnout: [
    [-0.14, -0.92],
    [-0.30, -0.82],
    [-0.43, -0.64],
    [-0.41, -0.47],
    [-0.32, -0.37],
  ],
  leftCheek: [
    [-0.07, -0.93],
    [-0.19, -0.78],
    [-0.25, -0.58],
    [-0.26, -0.36],
    [-0.28, -0.12],
  ],
  frontBrow: [
    [-0.02, -0.94],
    [-0.12, -0.77],
    [-0.22, -0.62],
    [-0.25, -0.48],
    [-0.22, -0.36],
  ],
  rightCheek: [
    [0.06, -0.93],
    [0.16, -0.77],
    [0.22, -0.56],
    [0.21, -0.34],
    [0.18, -0.12],
  ],
  rightBack: [
    [0.13, -0.91],
    [0.26, -0.76],
    [0.38, -0.56],
    [0.44, -0.34],
    [0.46, -0.12],
  ],
};
const HEAD_LANE_NAMES = Object.keys(HEAD_CONTOUR_LANES);

function distToSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const lenSq = vx * vx + vy * vy;
  if (lenSq <= 1e-6) return Math.hypot(px - ax, py - ay);
  const t = clamp(((px - ax) * vx + (py - ay) * vy) / lenSq, 0, 1);
  return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
}

function sampleCatmullRom(pts, t) {
  const n = pts.length;
  const scaled = clamp(t, 0, 1) * (n - 1);
  const i = Math.min(n - 2, Math.floor(scaled));
  const f = scaled - i;
  const p0 = pts[Math.max(0, i - 1)];
  const p1 = pts[i];
  const p2 = pts[i + 1];
  const p3 = pts[Math.min(n - 1, i + 2)];
  const f2 = f * f;
  const f3 = f2 * f;
  const x = 0.5 * (
    (2 * p1[0]) +
    (-p0[0] + p2[0]) * f +
    (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * f2 +
    (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * f3
  );
  const y = 0.5 * (
    (2 * p1[1]) +
    (-p0[1] + p2[1]) * f +
    (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * f2 +
    (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * f3
  );
  return { x, y };
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function createSeededRandom(seed = 202615) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

class OnsenHabitat {
  constructor() {
    this.bgImage = new Image();
    this.bgLoaded = false;
    loadImageWithRetry(this.bgImage, "assets/images/bg-capybara-day.webp", {
      priority: "high",
      onLoad: () => {
        this.bgLoaded = true;
      },
    });

    this.nightImage = new Image();
    this.nightLoaded = false;
    loadImageWithRetry(this.nightImage, "assets/images/bg-capybara-night.webp", {
      priority: "auto",
      onLoad: () => {
        this.nightLoaded = true;
      },
    });

    this.drawRect = { x: 0, y: 0, w: 1, h: 1 };
    this.time = 0;
    this.targetNight = 0;
    this.nightMix = 0;
    this.ripples = [];
    this.particles = [];
    this.spoutCooldown = 0.6;

    const rand = createSeededRandom(1515);
    this.steamWisps = Array.from({ length: 14 }, () => ({
      u: 0.14 + rand() * 0.74,
      v: 0.56 + rand() * 0.28,
      r: 22 + rand() * 28,
      phase: rand() * Math.PI * 2,
      speed: 0.28 + rand() * 0.25,
      drift: (rand() - 0.5) * 0.025,
    }));

    this.fireflies = Array.from({ length: 14 }, () => ({
      u: 0.12 + rand() * 0.78,
      v: 0.14 + rand() * 0.52,
      r: 1.5 + rand() * 2.0,
      phase: rand() * Math.PI * 2,
      spd: 1.0 + rand() * 1.3,
      du: (rand() - 0.5) * 0.025,
      dv: (rand() - 0.5) * 0.02,
    }));
  }

  setNightMode(isNight) {
    this.targetNight = isNight ? 1 : 0;
  }

  computeDrawRect(w, h) {
    const refImg = this.bgLoaded ? this.bgImage : this.nightLoaded ? this.nightImage : null;
    if (!refImg || !refImg.naturalWidth || !refImg.naturalHeight) {
      this.drawRect = { x: 0, y: 0, w, h };
      return this.drawRect;
    }
    const iw = refImg.naturalWidth;
    const ih = refImg.naturalHeight;
    const scale = Math.max(w / iw, h / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    this.drawRect = {
      x: (w - dw) * 0.5,
      y: (h - dh) * 0.5,
      w: dw,
      h: dh,
    };
    return this.drawRect;
  }

  uvToCanvas(u, v) {
    return {
      x: this.drawRect.x + u * this.drawRect.w,
      y: this.drawRect.y + v * this.drawRect.h,
    };
  }

  spawnRipple(x, y, maxR = 64, life = 1.15, alpha = 0.52) {
    if (this.ripples.length > 48) this.ripples.shift();
    this.ripples.push({
      x,
      y,
      r: 6,
      maxR,
      t: 0,
      life,
      alpha,
    });
  }

  spawnParticle(x, y, mode = "steam", count = 1) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 140) this.particles.shift();
      let vx = (Math.random() - 0.5) * 44;
      let vy = -38 - Math.random() * 44;
      let gravity = -12;
      let size = 6 + Math.random() * 6;
      let life = 0.8 + Math.random() * 0.45;
      let color = "rgba(255, 252, 245, 0.72)";
      let kind = mode;

      if (mode === "splash") {
        const ang = -Math.PI * (0.15 + Math.random() * 0.7);
        const spd = 85 + Math.random() * 130;
        vx = Math.cos(ang) * spd;
        vy = Math.sin(ang) * spd;
        gravity = 420;
        size = 2.8 + Math.random() * 3.8;
        life = 0.45 + Math.random() * 0.35;
        color = this.nightMix > 0.5 ? "#bfe8f0" : "#e8faf6";
      } else if (mode === "waterDrop") {
        vx = (Math.random() - 0.5) * 40;
        vy = 130 + Math.random() * 90;
        gravity = 380;
        size = 2.5 + Math.random() * 2.5;
        life = 0.48 + Math.random() * 0.25;
        color = this.nightMix > 0.5 ? "rgba(182, 232, 246, 0.86)" : "rgba(232, 250, 248, 0.9)";
      } else if (mode === "sweat") {
        vx = 18 + Math.random() * 14;
        vy = -12 - Math.random() * 10;
        gravity = 160;
        size = 4.5 + Math.random() * 2.0;
        life = 0.65;
        color = "#8fd8ff";
      } else if (mode === "nostril") {
        vx = -28 - Math.random() * 36;
        vy = -18 - Math.random() * 22;
        gravity = -18;
        size = 5 + Math.random() * 5;
        life = 0.62;
        color = "rgba(255, 250, 244, 0.88)";
      } else if (mode === "sparkle") {
        vx = (Math.random() - 0.5) * 90;
        vy = -45 - Math.random() * 75;
        gravity = 45;
        size = 4 + Math.random() * 4;
        life = 0.85 + Math.random() * 0.45;
        color = i % 2 === 0 ? "#ffe37a" : "#ffba52";
      }

      this.particles.push({
        x,
        y,
        vx,
        vy,
        gravity,
        size,
        life,
        maxLife: life,
        color,
        kind,
      });
    }
  }

  update(dt, w, h) {
    this.time += dt;
    this.nightMix += (this.targetNight - this.nightMix) * Math.min(1, dt * 3.5);
    this.computeDrawRect(w, h);

    this.spoutCooldown -= dt;
    if (this.spoutCooldown <= 0) {
      this.spoutCooldown = 0.85 + Math.random() * 0.5;
      const sp = this.uvToCanvas(0.118, 0.555);
      this.spawnRipple(sp.x, sp.y, 34 * (w / 920), 1.0, 0.44);
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.t += dt;
      if (rp.t >= rp.life) {
        this.ripples.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  drawBackground(ctx, w, h) {
    const rect = this.computeDrawRect(w, h);
    ctx.fillStyle = this.nightMix > 0.5 ? "#13232c" : "#6c8c6f";
    ctx.fillRect(0, 0, w, h);

    if (this.bgLoaded && this.bgImage.naturalWidth) {
      ctx.drawImage(this.bgImage, rect.x, rect.y, rect.w, rect.h);
    }
    if (this.nightMix > 0.01 && this.nightLoaded && this.nightImage.naturalWidth) {
      ctx.save();
      ctx.globalAlpha = clamp(this.nightMix, 0, 1);
      ctx.drawImage(this.nightImage, rect.x, rect.y, rect.w, rect.h);
      ctx.restore();
    }

    // 夜晚和风石灯笼在水面的温柔琥珀倒影脉动
    if (this.nightMix > 0.08) {
      const lp = this.uvToCanvas(0.825, 0.74);
      const pulse = 0.88 + Math.sin(this.time * 2.6) * 0.12;
      const rx = rect.w * 0.065;
      const ry = rect.h * 0.16;
      const grad = ctx.createRadialGradient(lp.x, lp.y, 4, lp.x, lp.y, ry);
      grad.addColorStop(0, `rgba(255, 194, 92, ${(0.24 * this.nightMix * pulse).toFixed(3)})`);
      grad.addColorStop(0.5, `rgba(255, 160, 62, ${(0.10 * this.nightMix * pulse).toFixed(3)})`);
      grad.addColorStop(1, "rgba(255, 160, 62, 0)");
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(lp.x, lp.y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 池面轻柔扩开的同心椭圆水波纹
    for (const rp of this.ripples) {
      const p = rp.t / rp.life;
      const rad = rp.r + (rp.maxR - rp.r) * (1 - (1 - p) * (1 - p));
      const a = rp.alpha * (1 - p);
      ctx.save();
      ctx.strokeStyle = this.nightMix > 0.5
        ? `rgba(176, 230, 236, ${a.toFixed(3)})`
        : `rgba(246, 255, 250, ${a.toFixed(3)})`;
      ctx.lineWidth = Math.max(1, (1 - p) * 2.0);
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y, rad, rad * 0.34, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawForeground(ctx, w, h) {
    // 淡淡飘散的露天温泉水雾
    for (const sw of this.steamWisps) {
      const cycle = ((this.time * sw.speed + sw.phase) % (Math.PI * 2)) / (Math.PI * 2);
      const lift = cycle * h * 0.08;
      const pt = this.uvToCanvas(
        sw.u + Math.sin(this.time * 0.7 + sw.phase) * sw.drift,
        sw.v
      );
      const alpha = Math.sin(cycle * Math.PI) * (0.095 + 0.04 * this.nightMix);
      const r = sw.r * (w / 920) * (0.85 + cycle * 0.35);
      const g = ctx.createRadialGradient(pt.x, pt.y - lift, 2, pt.x, pt.y - lift, r);
      g.addColorStop(0, `rgba(248, 253, 252, ${alpha.toFixed(3)})`);
      g.addColorStop(1, "rgba(248, 253, 252, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y - lift, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 夜晚竹林间的微弱萤火虫光点
    if (this.nightMix > 0.12) {
      for (const ff of this.fireflies) {
        const pt = this.uvToCanvas(
          ff.u + Math.sin(this.time * ff.spd + ff.phase) * ff.du,
          ff.v + Math.cos(this.time * ff.spd * 0.8 + ff.phase) * ff.dv
        );
        const blink = 0.4 + 0.6 * Math.abs(Math.sin(this.time * ff.spd * 1.4 + ff.phase));
        const a = clamp(this.nightMix * blink * 0.72, 0, 1);
        const r = ff.r * (w / 920);
        ctx.fillStyle = `rgba(255, 224, 130, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 交互水花、蒸汽与胜利金光粒子
    for (const p of this.particles) {
      const a = clamp(p.life / p.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      if (p.kind === "sparkle") {
        ctx.translate(p.x, p.y);
        ctx.rotate(this.time * 4 + p.size);
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.lineTo(p.size * 0.35, -p.size * 0.35);
        ctx.lineTo(p.size, 0);
        ctx.lineTo(p.size * 0.35, p.size * 0.35);
        ctx.lineTo(0, p.size);
        ctx.lineTo(-p.size * 0.35, p.size * 0.35);
        ctx.lineTo(-p.size, 0);
        ctx.lineTo(-p.size * 0.35, -p.size * 0.35);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === "steam" || p.kind === "nostril") {
        const rr = p.size * (1.25 - a * 0.4);
        ctx.beginPath();
        ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === "splash" || p.kind === "waterDrop") {
        const spd = Math.hypot(p.vx, p.vy);
        const ang = spd > 8 ? Math.atan2(p.vy, p.vx) : Math.PI * 0.5;
        const rx = p.size * clamp(1.1 + spd * 0.004, 1.1, 2.6);
        const ry = p.size * 0.52;
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
        ctx.beginPath();
        ctx.ellipse(-rx * 0.18, -ry * 0.25, rx * 0.42, ry * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

export class CapybaraScene {
  constructor(audio) {
    this.audio = audio;
    this.habitat = new OnsenHabitat();

    this.meta = {
      id: "capybara",
      tag: "NAI FIELD GUIDE · NO. 15",
      name: "奶水豚",
      latin: "Hydrochoerus nailongus",
      desc: "日式露天柚子温泉常驻客。情绪稳定如老僧入定，头顶天生宽阔平整，无论往脑门上叠橘子还是被按进池水，大多时候都波澜不惊。",
      tips: [
        { label: "✋ 摸头潜汤", text: "轻抚平头顶会淡定眯眼；按住往下压可沉进温泉水里，松手像软木塞般咕嘟浮起" },
        { label: "🍊 温泉橘子", text: "切到橘子后点画面或按空格落下一排橘子，试试在它宽平脑门上叠起五层金字塔" },
        { label: "🪵 木水瓢", text: "用木瓢拖入池水舀满（或直接点池水），再提到奶水豚头顶停顿或松手即可浇汤" },
        { label: "🌙 夜灯温泉", text: "点右上角切换星夜模式，看和风石灯笼亮起暖光与水面波纹" },
      ],
      warn: "",
      secondaryToolLabel: "温泉小橘子叠塔",
      secondaryToolTitle: "温泉小橘子（叠橘子金字塔）",
      tertiaryToolLabel: "温泉桧木水瓢",
      tertiaryToolTitle: "温泉木水瓢（浇水冲澡）",
      sizeTitle: "奶水豚体格",
      scaleLabel: "体型",
      plumpLabel: "圆润",
      dayTag: "SUNLIT ONSEN",
      nightTag: "LANTERN ONSEN",
      photoCaption: "露天柚子温泉的淡定奶水豚",
      photoLaughCaption: "禅定防线彻底告破的奶水豚",
    };

    this.sprites = {};
    this.loaded = {};
    const imgPaths = {
      idle: "assets/images/capybara-idle.webp",
      bliss: "assets/images/capybara-bliss.webp",
      tense: "assets/images/capybara-tense.webp",
      submerge: "assets/images/capybara-submerge.webp",
      tangerine: "assets/images/prop-tangerine.webp",
      ladle: "assets/images/prop-ladle.webp",
      birdIdle: "assets/images/bird-idle.webp",
      birdLie: "assets/images/bird-lie.webp",
    };
    for (const [k, src] of Object.entries(imgPaths)) {
      const im = new Image();
      this.sprites[k] = im;
      loadImageWithRetry(im, src, {
        priority: k === "idle" ? "high" : "low",
        onLoad: () => {
          this.loaded[k] = true;
        },
      });
    }

    this._lastCanvasW = 960;
    this._lastCanvasH = 600;
    this.sizeScale = 1;
    this.plumpScale = 1;
    this.lastIsNight = false;
    this.activeTool = "primary";

    // 主角物理状态
    this.capy = {
      x: 480,
      y: 520,
      submergeDepth: 0, // 0 = 正常坐在水面，1 = 沉底露头
      submergeVel: 0,
      holdDownTime: 0,
      wasDeepSubmerged: false,
      squashY: 1,
      squashVel: 0,
      blissTimer: 0,
      steamCooldown: 0,
      tapTimestamps: [],
      nostrilTimer: 0,
      sweatTimer: 0,
      exhaleAlpha: 0,
    };

    // 超长底栏「禅定防线」破防进度条（0..100）
    this.zenMeter = 0;
    this.timeSinceProvoke = 99;
    this.zenTriggeredLock = false;

    // 🪵 温泉大木水瓢（先舀水再倾泻）
    this.ladle = {
      x: 720,
      y: 420,
      waterLevel: 0,
      tilt: 0,
      drag: null,
      pour: null,
      autoPourGlide: null,
      hoverPourTimer: 0,
      dip: 0,
      scooping: false,
      slosh: 0,
    };

    // 💧 头面湿润水光膜 + 顺脸滑落立体水珠与有机水幕
    this.headWater = {
      wetness: 0,
      impactX: 480,
      impactY: 360,
      impactPulse: 0,
      steamCooldown: 0,
      sheetCooldown: 0,
      beadCooldown: 0,
      beads: [],
      sheets: [],
      fallDrops: [],
    };

    // 🍊 2A 五层金字塔叠橘子状态
    this.tower = {
      mode: "idle", // "idle" | "swinging" | "dropping" | "waitNext" | "collapsed" | "victory"
      tierIdx: 0,
      stacked: [], // { idx, count, relX, bounce }
      swingPhase: 0,
      activeX: 480,
      activeY: 100,
      activeVy: 0,
      waitTimer: 0,
      leanAngle: 0,
      leanTarget: 0,
      leanVel: 0,
      collapseBodies: [], // { x, y, vx, vy, rot, vrot, size, splashed }
      collapseTimer: 0,
      victoryTimer: 0,
      birdFlightProgress: 0, // 0..1 飞向塔顶 -> >=1 落定
      birdSparkTimer: 0,
    };

    // 图鉴 5 态解锁标记（橘子彩蛋严格要求叠满 5 层）
    this.didPetFlag = false;
    this.didSubmergeFlag = false;
    this.didLadleFlag = false;
    this.didTowerEggFlag = false;
  }

  _getSceneScale(w = this._lastCanvasW) {
    return viewport.getEntityScale(w, 0.48, 1.14);
  }

  _getDrawMetrics(w = this._lastCanvasW, h = this._lastCanvasH) {
    const s = this._getSceneScale(w);
    const isShort = h < 340;
    const baseDrawH = isShort
      ? Math.min(90, h * 0.36)
      : clamp(h * 0.37, 102, 265);
    const drawH = baseDrawH * (0.72 + 0.28 * this.sizeScale);
    const img = this.sprites.idle;
    const aspect = img && img.naturalWidth && img.naturalHeight
      ? img.naturalWidth / img.naturalHeight
      : 640 / 611;
    const drawW = drawH * aspect;
    const cx = w * 0.5;
    const waterlineY = h * (isShort ? 0.878 : 0.855);
    const baseY = h * (isShort ? 0.915 : 0.892);
    const submergeOffsetY = this.capy.submergeDepth * drawH * 0.42;
    const curY = baseY + submergeOffsetY;
    // 测量验证：capybara-idle 平坦脑门中心在 (-0.015 * drawW, 顶缘下 0.055 * drawH)
    const sy = clamp(this.capy.squashY, 0.72, 1.32);
    const sx = (1 / Math.sqrt(sy)) * this.plumpScale;
    const effDrawW = drawW * sx;
    const effDrawH = drawH * sy;
    const foreheadX = cx - effDrawW * 0.015;
    const foreheadTopY = curY - effDrawH * (1 - 0.055);
    const tangSize = clamp(Math.min(h * 0.068, w * 0.052), isShort ? 17 : 20, 44) * (0.85 + 0.15 * this.sizeScale);
    return {
      s,
      cx,
      waterlineY,
      baseY,
      curY,
      drawW,
      drawH,
      effDrawW,
      effDrawH,
      sx,
      sy,
      foreheadX,
      foreheadTopY,
      tangSize,
      dxStep: tangSize * 0.86,
      dyStep: tangSize * 0.66,
    };
  }

  init(w, h) {
    this._lastCanvasW = w;
    this._lastCanvasH = h;
    this.habitat.computeDrawRect(w, h);
    this.capy.x = w * 0.5;
    this.capy.y = h * 0.855;
  }

  onResize(prevW, prevH, w, h) {
    this._lastCanvasW = w;
    this._lastCanvasH = h;
    this.habitat.computeDrawRect(w, h);
    this.capy.x = w * 0.5;
    this.capy.y = h * 0.855;
    this.ladle.x *= w / (prevW || w);
    this.ladle.y *= h / (prevH || h);
    this.ladle.drag = null;
    this.ladle.pour = null;
    this.ladle.autoPourGlide = null;
    this.ladle.hoverPourTimer = 0;
  }

  setNightMode(isNight) {
    this.lastIsNight = Boolean(isNight);
    this.habitat.setNightMode(this.lastIsNight);
  }

  setSizeParams(scale, plump) {
    this.sizeLevels = { scale, plump };
    this.sizeScale = sizeMultiplier(scale, 0.7, 1.38);
    this.plumpScale = sizeMultiplier(plump, 0.78, 1.34);
  }

  getSizeParams() {
    return this.sizeLevels ?? { scale: 5, plump: 5 };
  }

  getEntityPosition() {
    return { x: this.capy.x, y: this.capy.y };
  }

  getAmbienceMetric() {
    return clamp(0.45 + Math.sin(this.habitat.time * 0.4) * 0.12, 0, 1);
  }

  getExtraCameraShake() {
    if (this.zenMeter >= 78 && !this.zenTriggeredLock) {
      const mag = ((this.zenMeter - 78) / 22) * 1.6 * this._getSceneScale();
      return {
        x: (Math.random() - 0.5) * 2 * mag,
        y: (Math.random() - 0.5) * 2 * mag,
      };
    }
    return { x: 0, y: 0 };
  }

  isHoveringEasterHotspot() {
    return false;
  }

  onToolChange(tool) {
    this.activeTool = tool;
    this.ladle.drag = null;
    this.ladle.pour = null;
    this.ladle.autoPourGlide = null;
    this.ladle.hoverPourTimer = 0;
    this.capy.holdDownTime = 0;
    if (tool === "secondary") {
      if (this.tower.mode === "idle" || this.tower.mode === "collapsed") {
        this._startFreshTower();
      }
    } else {
      this._resetTower();
    }
    if (tool === "tertiary") {
      this.ladle.waterLevel = 0;
      this.ladle.tilt = 0;
      this.ladle.x = this._lastCanvasW * 0.90;
      this.ladle.y = this._lastCanvasH * 0.72;
      this.ladle.dip = 0;
      this.ladle.scooping = false;
      this.ladle.slosh = 0;
      this.ladle.autoPourGlide = null;
      this.ladle.hoverPourTimer = 0;
    }
  }

  _startPour(stream, quick = false) {
    const l = this.ladle;
    const m = this._getDrawMetrics();
    const liftNeeded = Math.max(0, stream.liftNeeded || 0);
    const startY = stream.lipY - liftNeeded;
    l.pour = {
      stream: {
        ...stream,
        y: startY,
      },
      targetLadleY: l.y - liftNeeded,
      elapsed: 0,
      volume: l.waterLevel,
      duration: 0.24 + 0.68 * l.waterLevel,
      splashAt: stream.flightTime,
      hit: false,
      quick,
    };
    l.hoverPourTimer = 0;
    l.autoPourGlide = null;
    l.drag = null;
    this.headWater.impactX = stream.impactX;
    this.headWater.impactY = stream.impactY;
    void m;
  }

  onPointerUp(cancelled = false, pt) {
    const l = this.ladle;
    if (l.drag) {
      if (!cancelled && pt && !l.drag.glide) this._moveLadle(pt);
      const stream = !cancelled && l.waterLevel >= 0.2 ? this._getLadleAim() : null;
      if (stream) {
        this._startPour(stream, l.drag.speed > 650 * this._getSceneScale());
      } else {
        l.drag = null;
      }
      l.hoverPourTimer = 0;
    }
    this.capy.holdDownTime = 0;
    if (this.capy.wasDeepSubmerged) {
      this.capy.wasDeepSubmerged = false;
      this.didSubmergeFlag = true;
      this.audio.playOnsenSubmerge(true);
      const m = this._getDrawMetrics();
      this.habitat.spawnRipple(m.cx, m.waterlineY, m.effDrawW * 0.56, 1.15, 0.58);
      this.habitat.spawnParticle(m.cx, m.waterlineY - 6, "splash", 6);
    }
  }

  _getLadleMetrics(w = this._lastCanvasW, h = this._lastCanvasH) {
    const img = this.sprites.ladle;
    const minSize = clamp(w * 0.29, 78, 106);
    const sz = clamp(Math.min(w * 0.22, h * 0.32), minSize, 168);
    const aspect = img && img.naturalWidth && img.naturalHeight
      ? img.naturalWidth / img.naturalHeight
      : 360 / 337;
    const dw = sz * aspect;
    const dh = sz;
    const pivotX = dw * 0.79;
    const pivotY = dh * 0.79;
    return {
      sz,
      dw,
      dh,
      pivotX,
      pivotY,
      bowlLocalX: dw * 0.185 - pivotX,
      bowlLocalY: dh * 0.145 - pivotY,
      lipLocalX: dw * 0.032 - pivotX,
      lipLocalY: dh * 0.188 - pivotY,
    };
  }

  canGrabLadle(x, y) {
    const l = this.ladle;
    if (l.pour) return false;
    const lm = this._getLadleMetrics();
    const dx = x - l.x;
    const dy = y - l.y;
    const c = Math.cos(-l.tilt);
    const s = Math.sin(-l.tilt);
    const lx = dx * c - dy * s;
    const ly = dx * s + dy * c;
    const hitMult = viewport.hitMult();
    const inBowl = Math.hypot(lx - lm.bowlLocalX, ly - lm.bowlLocalY) <= lm.sz * 0.28 * hitMult;
    const tailX = lm.dw - lm.pivotX - lm.dw * 0.04;
    const tailY = lm.dh - lm.pivotY - lm.dh * 0.04;
    const handleDist = distToSegment(lx, ly, lm.bowlLocalX, lm.bowlLocalY, tailX, tailY);
    const inHandle = handleDist <= Math.max(28, lm.sz * 0.20) * hitMult;
    return inBowl || inHandle;
  }

  _clampLadlePos(tx, ty) {
    const lm = this._getLadleMetrics();
    const minY = Math.min(64, this._lastCanvasH * 0.30);
    const maxY = this._lastCanvasH + lm.dh * 0.28;
    return {
      x: clamp(tx, 0, this._lastCanvasW),
      y: clamp(ty, minY, maxY),
    };
  }

  _moveLadle(pt) {
    const l = this.ladle;
    const clamped = this._clampLadlePos(pt.x + l.drag.offsetX, pt.y + l.drag.offsetY);
    if (l.drag.glide) {
      l.drag.targetX = clamped.x;
      l.drag.targetY = clamped.y;
    } else {
      l.x = clamped.x;
      l.y = clamped.y;
    }
  }

  _ladleLocalToWorld(lx, ly, px, py, tilt) {
    const c = Math.cos(tilt);
    const s = Math.sin(tilt);
    return {
      x: px + lx * c - ly * s,
      y: py + lx * s + ly * c,
    };
  }

  _isBowlInPool(bowlX, bowlY, m) {
    const rect = this.habitat.drawRect;
    const u = (bowlX - rect.x) / rect.w;
    const v = (bowlY - rect.y) / rect.h;
    const poolEdge = 0.50 + 0.045 * Math.abs(2 * u - 1);
    if (u < 0.02 || u > 0.98 || v < poolEdge || v > 1.08) return false;
    const onCapyHead =
      Math.abs(bowlX - m.cx) < m.effDrawW * 0.30 &&
      bowlY < m.waterlineY - m.effDrawH * 0.24;
    return !onCapyHead;
  }

  _hitTestCapybara(x, y, extraMult = 1.0) {
    const m = this._getDrawMetrics();
    const mult = viewport.hitMult() * extraMult;
    const rx = m.effDrawW * 0.48 * mult;
    const ry = m.effDrawH * 0.46 * mult;
    const cy = m.curY - m.effDrawH * 0.44;
    const dx = (x - m.cx) / (rx || 1);
    const dy = (y - cy) / (ry || 1);
    return dx * dx + dy * dy <= 1.08;
  }

  _bumpZen(amount, x, y, easterEgg) {
    if (this.zenTriggeredLock || easterEgg?.active || amount <= 0) return;
    this.timeSinceProvoke = 0;
    const prev = this.zenMeter;
    this.zenMeter = clamp(this.zenMeter + amount, 0, 100);
    if (this.zenMeter >= 100 && prev < 100 && easterEgg) {
      this._triggerZenBreak(x, y, easterEgg);
    }
  }

  _triggerZenBreak(x, y, easterEgg) {
    this.zenTriggeredLock = true;
    this.capy.submergeDepth = 0;
    this.capy.submergeVel = 0;
    this.capy.wasDeepSubmerged = false;
    this.capy.holdDownTime = 0;
    this.ladle.drag = null;
    this.ladle.pour = null;
    this.ladle.autoPourGlide = null;
    this.ladle.hoverPourTimer = 0;
    if (this.tower.mode === "dropping") {
      this.tower.mode = "idle";
    }
    const m = this._getDrawMetrics();
    const cx = Number.isFinite(x) ? m.cx : m.cx;
    const cy = Number.isFinite(y) ? m.curY - m.effDrawH * 0.16 : m.curY - m.effDrawH * 0.16;
    easterEgg.trigger(cx, cy, (_bx, _by, starting) => {
      if (!starting) {
        this._onLaughFinished();
      }
    });
  }

  _onLaughFinished() {
    this.zenMeter = 0;
    this.timeSinceProvoke = 99;
    this.zenTriggeredLock = false;
    this.capy.squashY = 1.06;
    this.capy.exhaleAlpha = 1.0;
    this.audio.playZenSteam();
    const m = this._getDrawMetrics();
    this.habitat.spawnParticle(m.foreheadX - m.effDrawW * 0.12, m.foreheadTopY + m.effDrawH * 0.25, "nostril", 6);
  }

  // === 2A 五层金字塔叠橘子控制 ===
  _resetTower() {
    this.tower.mode = "idle";
    this.tower.tierIdx = 0;
    this.tower.stacked = [];
    this.tower.swingPhase = 0;
    this.tower.activeVy = 0;
    this.tower.waitTimer = 0;
    this.tower.leanAngle = 0;
    this.tower.leanTarget = 0;
    this.tower.leanVel = 0;
    this.tower.collapseBodies = [];
    this.tower.collapseTimer = 0;
    this.tower.victoryTimer = 0;
    this.tower.birdFlightProgress = 0;
    this.tower.birdSparkTimer = 0;
  }

  _startFreshTower() {
    const m = this._getDrawMetrics();
    this.tower.mode = "swinging";
    this.tower.tierIdx = 0;
    this.tower.stacked = [];
    this.tower.swingPhase = 0;
    this.tower.activeX = m.foreheadX;
    this.tower.activeY = this._getSwingLaneY(m);
    this.tower.activeVy = 0;
    this.tower.leanAngle = 0;
    this.tower.leanTarget = 0;
    this.tower.leanVel = 0;
    this.tower.collapseBodies = [];
    this.tower.collapseTimer = 0;
    this.tower.victoryTimer = 0;
    this.tower.birdFlightProgress = 0;
  }

  _getSwingLaneY(m) {
    const nextLandY = this._getTierLandY(m, this.tower.tierIdx);
    const isCompact = this._lastCanvasW <= 640 || this._lastCanvasH < 340;
    const minClearY = isCompact
      ? 42 + m.tangSize * 0.65
      : 76 + m.tangSize * 0.62;
    const idealY = nextLandY - m.tangSize * 1.85;
    return Math.min(nextLandY - m.tangSize * 0.85, Math.max(minClearY, idealY));
  }

  _getTierLandY(m, tierIdx) {
    // 返回该层橘子中心点的 Y（层 0 落在水豚脑门上）
    return m.foreheadTopY - m.tangSize * 0.36 - tierIdx * m.dyStep;
  }

  _dropActiveRow() {
    if (this.tower.mode === "collapsed") {
      this._startFreshTower();
      return;
    }
    if (this.tower.mode === "victory") {
      if (this.tower.victoryTimer >= 1.2) {
        this._startFreshTower();
      }
      return;
    }
    if (this.tower.mode !== "swinging") return;
    this.tower.mode = "dropping";
    this.tower.activeVy = 140;
  }

  _evaluateLanding(m, easterEgg) {
    const t = this.tower;
    const tierIdx = t.tierIdx;
    const count = TIER_COUNTS[tierIdx];
    const relX = t.activeX - m.foreheadX;

    let supportCenter = 0;
    let prevCount = 5;
    if (t.stacked.length > 0) {
      const prev = t.stacked[t.stacked.length - 1];
      supportCenter = prev.relX;
      prevCount = prev.count;
    }

    const offsetFromSupport = relX - supportCenter;
    const prevHalfSpan = ((prevCount - 1) * 0.5) * m.dxStep + m.tangSize * 0.44;
    const tierLocalLimit = tierIdx === 0
      ? m.tangSize * 1.48
      : prevHalfSpan * 0.56 + m.tangSize * 0.24;

    // 计算包括新层在内的累积加权重心力矩
    let weightedSum = 0;
    let totalWeight = 0;
    for (const st of t.stacked) {
      const wgt = st.count * (1 + st.idx * 0.35);
      weightedSum += st.relX * wgt;
      totalWeight += wgt;
    }
    const newWgt = count * (1 + tierIdx * 0.35);
    const cumMoment = (weightedSum + relX * newWgt) / (totalWeight + newWgt);
    const maxCumLimit = tierIdx === 0
      ? m.tangSize * 1.48
      : m.tangSize * (0.98 - tierIdx * 0.1);

    const stable =
      Math.abs(offsetFromSupport) <= tierLocalLimit &&
      Math.abs(cumMoment) <= maxCumLimit;

    if (!stable) {
      this._triggerCollapse(m, relX, easterEgg);
      return;
    }

    // 稳稳落地！
    t.stacked.push({
      idx: tierIdx,
      count,
      relX,
      bounce: 1.0,
    });
    this.audio.playTangerineDrop(tierIdx);
    this.capy.squashY = 0.91 - tierIdx * 0.01;
    this.capy.blissTimer = Math.max(this.capy.blissTimer, 0.7);

    // 根据累积力矩产生真实的倾斜目标与晃动弹簧脉冲
    t.leanTarget = clamp((cumMoment / m.tangSize) * (0.045 + tierIdx * 0.018), -0.14, 0.14);
    const impulseDir = offsetFromSupport >= 0 ? 1 : -1;
    t.leanVel += impulseDir * (0.12 + Math.abs(offsetFromSupport) / (m.tangSize || 1) * 0.22 + tierIdx * 0.04);

    if (t.stacked.length === TIER_COUNTS.length && tierIdx >= TIER_COUNTS.length - 1) {
      // 必须稳稳叠满第 5 层顶冠橘子！迎候小友 🐤 奶鸟！
      t.mode = "victory";
      t.victoryTimer = 0;
      t.birdFlightProgress = 0;
      this.didTowerEggFlag = true;
      this.audio.playSparkleChime(true);
      this.habitat.spawnParticle(m.foreheadX + relX, this._getTierLandY(m, 4) - m.tangSize, "sparkle", 14);
    } else {
      t.mode = "waitNext";
      t.waitTimer = 0.24;
    }
  }

  _triggerCollapse(m, dropRelX, easterEgg) {
    const t = this.tower;
    const bodies = [];
    const tiltDir = dropRelX >= 0 ? 1 : -1;

    // 将已叠放的每颗橘子转化为物理坠落体
    for (const st of t.stacked) {
      const y = this._getTierLandY(m, st.idx);
      const startX = m.foreheadX + st.relX - ((st.count - 1) * 0.5) * m.dxStep;
      for (let i = 0; i < st.count; i++) {
        const bx = startX + i * m.dxStep;
        bodies.push({
          x: bx,
          y,
          vx: tiltDir * (45 + st.idx * 28) + (Math.random() - 0.5) * 110,
          vy: -40 - Math.random() * 80 - st.idx * 18,
          rot: 0,
          vrot: (Math.random() - 0.5) * 9,
          size: m.tangSize,
          splashed: false,
        });
      }
    }

    // 加上刚掉偏的这一整排
    const curCount = TIER_COUNTS[t.tierIdx];
    const curStartX = t.activeX - ((curCount - 1) * 0.5) * m.dxStep;
    for (let i = 0; i < curCount; i++) {
      bodies.push({
        x: curStartX + i * m.dxStep,
        y: t.activeY,
        vx: tiltDir * 60 + (Math.random() - 0.5) * 120,
        vy: 30 + Math.random() * 50,
        rot: 0,
        vrot: (Math.random() - 0.5) * 10,
        size: m.tangSize,
        splashed: false,
      });
    }

    t.stacked = [];
    t.collapseBodies = bodies;
    t.collapseTimer = 0;
    t.mode = "collapsed";
    this.audio.playTangerineCollapse();

    // 若落偏的橘子砸到脑门/脸区域，惹它一下推进禅定进度条
    if (Math.abs(dropRelX) < m.effDrawW * 0.65) {
      this._bumpZen(4.5, m.cx, m.curY - m.effDrawH * 0.4, easterEgg);
    }
  }

  onKeyAction(_w, easterEgg) {
    if (this.activeTool === "secondary") {
      this._dropActiveRow();
      return;
    }
    const m = this._getDrawMetrics();
    this.capy.blissTimer = 1.6;
    this.capy.squashY = 0.90;
    this.didPetFlag = true;
    this.audio.playSquish(0.45);
    this.habitat.spawnParticle(m.foreheadX, m.foreheadTopY - 6, "steam", 3);
    if (easterEgg && this.zenMeter >= 99) {
      this._triggerZenBreak(m.cx, m.curY, easterEgg);
    }
  }

  onPointerDown(pt, input, w = this._lastCanvasW, h = this._lastCanvasH, easterEgg) {
    this._lastCanvasW = w || this._lastCanvasW;
    this._lastCanvasH = h || this._lastCanvasH;
    const x = pt?.x ?? 0;
    const y = pt?.y ?? 0;
    const tool = input?.tool || this.activeTool;

    if (tool === "secondary") {
      this._dropActiveRow();
      return;
    }

    if (tool === "tertiary") {
      const l = this.ladle;
      if (!easterEgg?.active && !l.pour) {
        l.autoPourGlide = null;
        if (this.canGrabLadle(x, y)) {
          l.drag = { offsetX: l.x - x, offsetY: l.y - y, speed: 0 };
          l.hoverPourTimer = 0;
        } else {
          const m = this._getDrawMetrics(this._lastCanvasW, this._lastCanvasH);
          const lm = this._getLadleMetrics(this._lastCanvasW, this._lastCanvasH);
          if (l.waterLevel < 0.95 && this._isBowlInPool(x, y, m)) {
            const clamped = this._clampLadlePos(x - lm.bowlLocalX, y - lm.bowlLocalY);
            l.drag = {
              offsetX: -lm.bowlLocalX,
              offsetY: -lm.bowlLocalY,
              speed: 0,
              glide: true,
              targetX: clamped.x,
              targetY: clamped.y,
            };
            l.hoverPourTimer = 0;
          } else if (
            l.waterLevel >= 0.2 &&
            Math.abs(x - m.foreheadX) <= m.effDrawW * 0.72 &&
            y <= m.foreheadTopY + m.effDrawH * 0.28
          ) {
            const impactX = clamp(x, m.foreheadX - m.effDrawW * 0.22, m.foreheadX + m.effDrawW * 0.22);
            const lipOff = this._ladleLocalToWorld(lm.lipLocalX, lm.lipLocalY, 0, 0, LADLE_POUR_TILT);
            const desiredLipX = impactX + 18 * m.s;
            const desiredLipY = m.foreheadTopY - Math.max(46, m.effDrawH * 0.28);
            const targetPos = this._clampLadlePos(desiredLipX - lipOff.x, desiredLipY - lipOff.y);
            l.autoPourGlide = { targetX: targetPos.x, targetY: targetPos.y, t: 0 };
            l.hoverPourTimer = 0;
          }
        }
      }
      return;
    }

    // 工具 1：✋ 互动手掌
    if (this._hitTestCapybara(x, y, 1.08)) {
      const now = this.habitat.time;
      this.capy.tapTimestamps = this.capy.tapTimestamps.filter((t) => now - t < 0.52);
      this.capy.tapTimestamps.push(now);
      this.capy.holdDownTime = 0.01;
      this.capy.squashY = 0.89;
      this.audio.playSquish(0.5);

      if (this.capy.tapTimestamps.length >= 2) {
        // 连续快戳 → 推进超长禅定防线
        this._bumpZen(1.85, x, y, easterEgg);
      } else {
        this.capy.blissTimer = Math.max(this.capy.blissTimer, 1.0);
        this.didPetFlag = true;
      }
    }
  }

  onPointerMove(pt, input, w = this._lastCanvasW, h = this._lastCanvasH, dist = 0, easterEgg) {
    this._lastCanvasW = w || this._lastCanvasW;
    this._lastCanvasH = h || this._lastCanvasH;
    if (!input?.down) return;
    const x = pt?.x ?? 0;
    const y = pt?.y ?? 0;
    const tool = input?.tool || this.activeTool;

    if (tool === "tertiary") {
      const l = this.ladle;
      if (l.drag) {
        l.slosh = clamp(l.slosh - (x + l.drag.offsetX - l.x) * 0.012, -0.28, 0.28);
        l.drag.speed = input.speed || 0;
        this._moveLadle(pt);
      }
      return;
    }

    if (tool === "primary" && this._hitTestCapybara(x, y, 1.12)) {
      if (dist > 3 && (input.speed || 0) < 420 && this.capy.holdDownTime < 0.34) {
        this.capy.blissTimer = Math.max(this.capy.blissTimer, 1.2);
        this.didPetFlag = true;
        if (this.capy.steamCooldown <= 0) {
          this.capy.steamCooldown = 0.45;
          const m = this._getDrawMetrics();
          this.habitat.spawnParticle(m.foreheadX, m.foreheadTopY - 4, "steam", 2);
        }
      } else if ((input.speed || 0) > 650) {
        this._bumpZen(0.22, x, y, easterEgg);
      }
    }
  }

  update(dt, input, w, h, isNight, easterEgg) {
    const safeDt = Math.min(0.05, Math.max(0, dt));
    this._lastCanvasW = w;
    this._lastCanvasH = h;
    this.lastIsNight = Boolean(isNight);
    this.habitat.setNightMode(this.lastIsNight);
    this.habitat.update(safeDt, w, h);

    if (easterEgg?.active) {
      return;
    }

    const m = this._getDrawMetrics(w, h);
    const c = this.capy;

    // 弹簧果冻回弹（体型压扁恢复）
    const sqForce = (1 - c.squashY) * 145;
    c.squashVel = (c.squashVel + sqForce * safeDt) * Math.exp(-11 * safeDt);
    c.squashY = clamp(c.squashY + c.squashVel * safeDt, 0.72, 1.32);

    if (c.blissTimer > 0) c.blissTimer = Math.max(0, c.blissTimer - safeDt);
    if (c.steamCooldown > 0) c.steamCooldown = Math.max(0, c.steamCooldown - safeDt);
    if (c.exhaleAlpha > 0) c.exhaleAlpha = Math.max(0, c.exhaleAlpha - safeDt * 1.4);

    // ✋ 手掌长按 → 缓缓沉进温泉，松手 → 软木塞浮起
    const pressingCapy =
      this.activeTool === "primary" &&
      Boolean(input?.down) &&
      this._hitTestCapybara(input.x, input.y, 1.25);

    if (pressingCapy) {
      c.holdDownTime += safeDt;
    } else {
      c.holdDownTime = 0;
    }

    const shouldSubmerge = pressingCapy && (c.holdDownTime > 0.28 || (input.y > m.curY - m.effDrawH * 0.28 && c.holdDownTime > 0.14));
    if (shouldSubmerge) {
      if (!c.wasDeepSubmerged && c.submergeDepth > 0.48) {
        c.wasDeepSubmerged = true;
        this.audio.playOnsenSubmerge(false);
        this.habitat.spawnRipple(m.cx, m.waterlineY, m.effDrawW * 0.52, 1.0, 0.48);
      }
      c.submergeVel += (1 - c.submergeDepth) * 18 * safeDt;
      c.submergeVel *= Math.exp(-7 * safeDt);
      c.submergeDepth = clamp(c.submergeDepth + c.submergeVel * safeDt, 0, 1);

      if (c.submergeDepth > 0.85 && c.holdDownTime > 1.2) {
        // 一直按死在水下不放也会招惹禅定防线
        this._bumpZen(6.4 * safeDt, m.cx, m.waterlineY, easterEgg);
      }
    } else {
      // 软木塞浮力弹簧回弹
      const target = 0;
      const spring = (target - c.submergeDepth) * 44;
      c.submergeVel = (c.submergeVel + spring * safeDt) * Math.exp(-6.5 * safeDt);
      c.submergeDepth = clamp(c.submergeDepth + c.submergeVel * safeDt, 0, 1);
    }

    // 🪵 大木水瓢舀水与连续倾泻物理
    this._updateLadle(safeDt, m, easterEgg);
    // 💧 头面湿润水光膜与顺脸滑落水珠物理（即使切走木瓢仍自然淡出）
    this._updateHeadWater(safeDt, m);

    // 禅定防线超慢回血（停手超过 4 秒后极其缓慢回稳）
    this.timeSinceProvoke += safeDt;
    if (this.zenMeter > 0 && this.timeSinceProvoke > 4.0) {
      this.zenMeter = Math.max(0, this.zenMeter - 4.2 * safeDt);
    }

    // 45%–75% 冒小汗滴；75%–99% 鼻孔喷白气
    if (this.zenMeter >= 45 && this.zenMeter < 75) {
      c.sweatTimer -= safeDt;
      if (c.sweatTimer <= 0) {
        c.sweatTimer = 1.15;
        this.habitat.spawnParticle(m.foreheadX + m.effDrawW * 0.14, m.foreheadTopY + m.effDrawH * 0.14, "sweat", 1);
      }
    } else if (this.zenMeter >= 75 && this.zenMeter < 100) {
      c.nostrilTimer -= safeDt;
      if (c.nostrilTimer <= 0) {
        c.nostrilTimer = 0.55;
        this.habitat.spawnParticle(m.foreheadX - m.effDrawW * 0.14, m.foreheadTopY + m.effDrawH * 0.25, "nostril", 2);
      }
    }

    // 🍊 2A 五层橘子塔物理更新
    this._updateTower(safeDt, m, w, h, easterEgg);
  }

  _getLadleAim(m = this._getDrawMetrics()) {
    const l = this.ladle;
    const lm = this._getLadleMetrics();
    const uprightBowlX = l.x + lm.bowlLocalX;
    const uprightBowlY = l.y + lm.bowlLocalY;
    if (this._isBowlInPool(uprightBowlX, uprightBowlY, m)) return null;
    const lip = this._ladleLocalToWorld(lm.lipLocalX, lm.lipLocalY, l.x, l.y, LADLE_POUR_TILT);
    const bowl = this._ladleLocalToWorld(lm.bowlLocalX, lm.bowlLocalY, l.x, l.y, LADLE_POUR_TILT);
    const inHoriz =
      Math.abs(lip.x - m.foreheadX) <= m.effDrawW * 0.72 ||
      Math.abs(bowl.x - m.foreheadX) <= m.effDrawW * 0.72 ||
      Math.abs(uprightBowlX - m.foreheadX) <= m.effDrawW * 0.62;
    const inVert =
      lip.y <= m.foreheadTopY + m.effDrawH * 0.28 ||
      uprightBowlY <= m.foreheadTopY + m.effDrawH * 0.18;
    if (!inHoriz || !inVert) return null;

    const targetY = m.foreheadTopY + m.effDrawH * 0.045;
    const impactX = clamp(
      lip.x - 16 * m.s,
      m.foreheadX - m.effDrawW * 0.26,
      m.foreheadX + m.effDrawW * 0.24
    );
    const minClearDrop = Math.max(24, m.effDrawH * 0.16);
    const effectiveLipY = Math.min(lip.y, targetY - minClearDrop);
    const liftNeeded = Math.max(0, lip.y - effectiveLipY);
    const drop = Math.max(minClearDrop, targetY - effectiveLipY);

    const vy = 45 * m.s;
    const g = 1050 * m.s;
    const flightTime = (Math.sqrt(vy * vy + 2 * g * drop) - vy) / g;
    const vx = (impactX - lip.x) / Math.max(0.04, flightTime);
    return {
      x: lip.x,
      y: effectiveLipY,
      lipY: lip.y,
      liftNeeded,
      vx,
      vy,
      g,
      flightTime,
      impactX,
      impactY: targetY,
    };
  }

  _updateLadle(dt, m, easterEgg) {
    if (this.activeTool !== "tertiary") return;
    const l = this.ladle;
    const lm = this._getLadleMetrics();

    if (l.drag?.glide) {
      const lerpF = 1 - Math.exp(-26 * dt);
      l.x += (l.drag.targetX - l.x) * lerpF;
      l.y += (l.drag.targetY - l.y) * lerpF;
      if (Math.hypot(l.drag.targetX - l.x, l.drag.targetY - l.y) <= 4) {
        l.x = l.drag.targetX;
        l.y = l.drag.targetY;
        l.drag.glide = false;
      }
    }

    if (l.autoPourGlide && !l.pour && !l.drag) {
      l.autoPourGlide.t += dt;
      const lerpF = 1 - Math.exp(-20 * dt);
      l.x += (l.autoPourGlide.targetX - l.x) * lerpF;
      l.y += (l.autoPourGlide.targetY - l.y) * lerpF;
      const dist = Math.hypot(l.autoPourGlide.targetX - l.x, l.autoPourGlide.targetY - l.y);
      if (dist <= 8 || l.autoPourGlide.t >= 0.24) {
        l.x = l.autoPourGlide.targetX;
        l.y = l.autoPourGlide.targetY;
        const stream = l.waterLevel >= 0.2 ? this._getLadleAim(m) : null;
        if (stream) {
          this._startPour(stream, false);
        } else {
          l.autoPourGlide = null;
        }
      }
    }

    const bowl = this._ladleLocalToWorld(lm.bowlLocalX, lm.bowlLocalY, l.x, l.y, l.tilt);
    const dipping = Boolean(l.drag) && this._isBowlInPool(
      l.x + lm.bowlLocalX,
      l.y + lm.bowlLocalY + lm.dh * 0.07,
      m
    );
    const wasDipping = l.scooping;
    l.dip += ((dipping ? 1 : 0) - l.dip) * Math.min(1, dt * 12);
    l.scooping = dipping;
    l.slosh *= Math.exp(-dt * 7);
    if (l.drag) l.drag.speed *= Math.exp(-dt * 7);

    if (dipping) {
      if (!wasDipping && l.waterLevel < 1) {
        l.waterLevel = Math.min(1, Math.max(l.waterLevel + 0.26, 0.26));
        this.audio.playOnsenScoop();
        this.habitat.spawnRipple(bowl.x, bowl.y + lm.dh * 0.11, lm.dw * 0.38, 0.8, 0.48);
      } else {
        l.waterLevel = Math.min(1, l.waterLevel + dt * 3.0);
      }
    } else if (wasDipping && l.waterLevel > 0.1) {
      const lip = this._ladleLocalToWorld(lm.lipLocalX, lm.lipLocalY, l.x, l.y, l.tilt);
      this.habitat.spawnParticle(lip.x, lip.y, "waterDrop", 2);
    }

    // 停顿自动倒水（带入瞄准区停顿 >= 0.26s 即自动开倒）
    if (l.drag && !l.drag.glide && !l.pour && l.waterLevel >= 0.2) {
      const aim = this._getLadleAim(m);
      if (aim && (l.drag.speed || 0) < 260 * m.s) {
        l.hoverPourTimer += dt;
        if (l.hoverPourTimer >= 0.26) {
          this._startPour(aim, false);
        }
      } else {
        l.hoverPourTimer = Math.max(0, l.hoverPourTimer - dt * 2.2);
      }
    } else {
      l.hoverPourTimer = 0;
    }

    const p = l.pour;
    let tilt = dipping ? 0.11 : (l.autoPourGlide ? LADLE_POUR_TILT * 0.65 : 0);
    if (p) {
      p.elapsed += dt;
      if (Number.isFinite(p.targetLadleY)) {
        l.y += (p.targetLadleY - l.y) * Math.min(1, dt * 22);
      }
      const age = p.elapsed - LADLE_TIP_TIME;
      const { stream, duration } = p;
      tilt = LADLE_POUR_TILT;
      l.waterLevel = p.volume * (1 - clamp(age / duration, 0, 1));
      if (age >= stream.flightTime && !p.hit) {
        p.hit = true;
        this.didLadleFlag = true;
        this.capy.blissTimer = Math.max(this.capy.blissTimer, duration + 0.36);
        this.audio.playOnsenPour();
        this.headWater.impactX = stream.impactX;
        this.headWater.impactY = stream.impactY;
        if (p.quick) this._bumpZen(2.2, stream.impactX, stream.impactY, easterEgg);
      }
      if (age >= stream.flightTime && age < duration + stream.flightTime && l.pour) {
        const hw = this.headWater;
        hw.impactX = stream.impactX;
        hw.impactY = stream.impactY;
        hw.wetness = Math.min(1, hw.wetness + dt * 5.2);
        hw.impactPulse += dt * 16;
      }
      if (age >= p.splashAt && age < duration + stream.flightTime && l.pour) {
        p.splashAt = age + 0.085;
        this.habitat.spawnParticle(stream.impactX, stream.impactY, "splash", p.quick ? 3 : 2);
        this.habitat.spawnRipple(stream.impactX, m.waterlineY, 32 * m.s, 0.8, 0.34);
      }
      if (age > duration + stream.flightTime + 0.28) {
        l.pour = null;
        tilt = 0;
      }
    }
    l.tilt += (tilt - l.tilt) * Math.min(1, dt * 18);
    if (p && p.elapsed >= LADLE_TIP_TIME && tilt === LADLE_POUR_TILT) l.tilt = tilt;
  }

  _sampleHeadContour(m, lane, progress, wobble = 0) {
    const pts = HEAD_CONTOUR_LANES[lane] || HEAD_CONTOUR_LANES.leftCheek;
    const sPt = sampleCatmullRom(pts, progress);
    const env = Math.sin(clamp(progress, 0, 1) * Math.PI);
    return {
      x: m.cx + (sPt.x + wobble * env) * m.effDrawW,
      y: m.curY + sPt.y * m.effDrawH,
    };
  }

  _spawnHeadSheet(lane) {
    const hw = this.headWater;
    if (hw.sheets.length >= 7) hw.sheets.shift();
    hw.sheets.push({
      lane,
      progress: 0.04,
      span: 0.22 + Math.random() * 0.16,
      speed: 0.72 + Math.random() * 0.36,
      width: 5.5 + Math.random() * 4.5,
      wavePhase: Math.random() * Math.PI * 2,
      life: 0,
      maxLife: 1.05 + Math.random() * 0.45,
    });
  }

  _spawnHeadBead(lane, m) {
    const hw = this.headWater;
    if (hw.beads.length >= 28) hw.beads.shift();
    const p0 = this._sampleHeadContour(m, lane, 0.03, 0);
    hw.beads.push({
      lane,
      progress: 0.03 + Math.random() * 0.08,
      speed: 0.56 + Math.random() * 0.44,
      size: 2.6 + Math.random() * 2.4,
      wobblePhase: Math.random() * Math.PI * 2,
      wobbleAmp: 0.008 + Math.random() * 0.012,
      x: p0.x,
      y: p0.y,
      prevX: p0.x,
      prevY: p0.y,
      trail: [],
    });
  }

  _updateHeadWater(dt, m) {
    const hw = this.headWater;
    const p = this.activeTool === "tertiary" ? this.ladle.pour : null;
    const age = p ? p.elapsed - LADLE_TIP_TIME : -1;
    const hitting = Boolean(p && age >= p.stream.flightTime && age < p.duration + p.stream.flightTime);

    if (hitting) {
      hw.sheetCooldown -= dt;
      hw.beadCooldown -= dt;
      hw.steamCooldown -= dt;
      if (hw.sheetCooldown <= 0) {
        hw.sheetCooldown = 0.14;
        const lane = HEAD_LANE_NAMES[Math.floor(Math.random() * HEAD_LANE_NAMES.length)];
        this._spawnHeadSheet(lane);
      }
      if (hw.beadCooldown <= 0) {
        hw.beadCooldown = 0.048;
        const lane = HEAD_LANE_NAMES[Math.floor(Math.random() * HEAD_LANE_NAMES.length)];
        this._spawnHeadBead(lane, m);
      }
      if (hw.steamCooldown <= 0) {
        hw.steamCooldown = 0.22;
        this.habitat.spawnParticle(hw.impactX + (Math.random() - 0.5) * 14 * m.s, hw.impactY - 4 * m.s, "steam", 1);
      }
    } else {
      hw.wetness = Math.max(0, hw.wetness - dt * (this.activeTool === "tertiary" ? 0.68 : 1.1));
    }

    for (let i = hw.sheets.length - 1; i >= 0; i--) {
      const sh = hw.sheets[i];
      sh.life += dt;
      sh.progress = Math.min(1.18, sh.progress + sh.speed * dt);
      if (sh.life >= sh.maxLife) {
        hw.sheets.splice(i, 1);
      }
    }

    for (let i = hw.beads.length - 1; i >= 0; i--) {
      const b = hw.beads[i];
      b.prevX = b.x;
      b.prevY = b.y;
      b.progress += b.speed * dt;
      if (b.progress >= 1.0) {
        const dropPt = this._sampleHeadContour(m, b.lane, 1.0, 0);
        if (hw.fallDrops.length < 30 && dropPt.y < m.waterlineY - 4) {
          hw.fallDrops.push({
            x: dropPt.x,
            y: dropPt.y,
            vx: (b.x - b.prevX) * 18,
            vy: 45 * m.s,
            size: b.size * 0.92,
            alpha: 0.92,
          });
        }
        hw.beads.splice(i, 1);
        continue;
      }
      const wob = Math.sin(this.habitat.time * 7.5 + b.wobblePhase) * b.wobbleAmp;
      const pt = this._sampleHeadContour(m, b.lane, b.progress, wob);
      b.x = pt.x;
      b.y = pt.y;
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 6) b.trail.shift();
    }

    for (let i = hw.fallDrops.length - 1; i >= 0; i--) {
      const d = hw.fallDrops[i];
      d.vy += 520 * m.s * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.y >= m.waterlineY) {
        this.habitat.spawnRipple(d.x, m.waterlineY, 15 * m.s, 0.62, 0.30);
        hw.fallDrops.splice(i, 1);
      } else if (d.y > this._lastCanvasH + 20) {
        hw.fallDrops.splice(i, 1);
      }
    }
  }

  _updateTower(dt, m, w, h, easterEgg) {
    if (this.activeTool !== "secondary") return;
    const t = this.tower;

    // 塔身弹跳与摇摆弹簧
    for (const st of t.stacked) {
      if (st.bounce > 0) st.bounce = Math.max(0, st.bounce - dt * 4.5);
    }
    const leanForce = (t.leanTarget - t.leanAngle) * 38;
    t.leanVel = (t.leanVel + leanForce * dt) * Math.exp(-4.6 * dt);
    t.leanAngle = clamp(t.leanAngle + t.leanVel * dt, -0.35, 0.35);

    if (t.mode === "swinging") {
      const spd = TIER_SPEEDS[t.tierIdx] || 1.0;
      t.swingPhase += dt * spd * 1.95;
      const amp = clamp(w * 0.27, 90, 250);
      t.activeX = m.foreheadX + Math.sin(t.swingPhase) * amp;
      t.activeY = this._getSwingLaneY(m);
    } else if (t.mode === "dropping") {
      t.activeVy += 1650 * dt;
      t.activeY += t.activeVy * dt;
      const targetY = this._getTierLandY(m, t.tierIdx);
      if (t.activeY >= targetY) {
        t.activeY = targetY;
        this._evaluateLanding(m, easterEgg);
      }
    } else if (t.mode === "waitNext") {
      t.waitTimer -= dt;
      if (t.waitTimer <= 0) {
        t.tierIdx += 1;
        t.mode = "swinging";
        t.swingPhase = (Math.random() > 0.5 ? 0.4 : Math.PI - 0.4);
        t.activeY = this._getSwingLaneY(m);
        const amp = clamp(w * 0.27, 90, 250);
        t.activeX = m.foreheadX + Math.sin(t.swingPhase) * amp;
      }
    } else if (t.mode === "collapsed") {
      t.collapseTimer += dt;
      for (const b of t.collapseBodies) {
        b.vy += 1280 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.rot += b.vrot * dt;
        if (!b.splashed && b.y >= m.waterlineY - 6) {
          b.splashed = true;
          this.habitat.spawnRipple(b.x, m.waterlineY, b.size * 1.4, 0.95, 0.5);
          this.habitat.spawnParticle(b.x, m.waterlineY - 4, "splash", 4);
        }
      }
      t.collapseBodies = t.collapseBodies.filter((b) => b.y < h + 80);
    } else if (t.mode === "victory") {
      t.victoryTimer += dt;
      if (t.birdFlightProgress < 1) {
        t.birdFlightProgress = Math.min(1, t.birdFlightProgress + dt / 1.15);
      } else {
        t.birdSparkTimer -= dt;
        if (t.birdSparkTimer <= 0) {
          t.birdSparkTimer = 0.38;
          const topSt = t.stacked[t.stacked.length - 1];
          if (topSt) {
            const topPt = this._getStackedCenter(m, topSt);
            this.habitat.spawnParticle(topPt.x + (Math.random() - 0.5) * 40, topPt.y - m.tangSize * 1.1, "sparkle", 2);
          }
        }
      }
    }
  }

  _getStackedCenter(m, st) {
    const dy = (m.foreheadTopY - m.tangSize * 0.36) - st.idx * m.dyStep;
    const heightAboveBase = m.foreheadTopY - dy;
    const leanDx = Math.sin(this.tower.leanAngle) * heightAboveBase;
    const bounceLift = st.bounce ? Math.sin(st.bounce * Math.PI) * 5 * m.s : 0;
    return {
      x: m.foreheadX + st.relX + leanDx,
      y: dy + bounceLift,
    };
  }

  drawBackground(ctx, w, h) {
    this.habitat.drawBackground(ctx, w, h);
  }

  drawEntity(ctx, w, h) {
    const m = this._getDrawMetrics(w, h);
    const c = this.capy;

    // 1. 温泉水下柔和阴影
    ctx.save();
    ctx.fillStyle = this.lastIsNight ? "rgba(6, 16, 24, 0.42)" : "rgba(24, 58, 46, 0.28)";
    ctx.beginPath();
    ctx.ellipse(m.cx, m.waterlineY + 8 * m.s, m.effDrawW * 0.46, 18 * m.s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. 选择角色原画
    const isSubmergedPose = c.submergeDepth > 0.55 && this.loaded.submerge;
    if (isSubmergedPose) {
      const subImg = this.sprites.submerge;
      if (subImg && subImg.naturalWidth) {
        const aspect = subImg.naturalWidth / subImg.naturalHeight;
        const subW = m.effDrawW * 0.90;
        const subH = subW / aspect;
        const sinkY = m.waterlineY + (1 - c.submergeDepth) * subH * 0.25 + 6 * m.s;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, w, m.waterlineY + 6 * m.s);
        ctx.clip();
        ctx.drawImage(subImg, m.cx - subW * 0.5, sinkY - subH, subW, subH);
        ctx.restore();
      }
    } else {
      let key = "idle";
      if (this.zenMeter >= 75 && this.loaded.tense) key = "tense";
      else if (c.blissTimer > 0 && this.loaded.bliss) key = "bliss";
      const img = this.loaded[key] ? this.sprites[key] : this.sprites.idle;
      if (img && img.naturalWidth) {
        const breath = 1 + Math.sin(this.habitat.time * 1.9) * 0.015;
        const drawH = m.effDrawH * breath;
        const drawW = m.effDrawW;
        const tenseJitter = this.zenMeter >= 75 ? Math.sin(this.habitat.time * 38) * 1.2 * m.s : 0;

        ctx.save();
        // 水面裁剪：水豚下半身浸在温泉中
        ctx.beginPath();
        ctx.rect(0, 0, w, m.waterlineY + 12 * m.s);
        ctx.clip();

        ctx.translate(m.cx + tenseJitter, m.curY);
        ctx.drawImage(img, -drawW * 0.5, -drawH, drawW, drawH);
        ctx.restore();
      }
    }

    // 2.5 💧 头面湿润水光膜、有机水幕与立体滑落水珠
    this._drawHeadWater(ctx, w, m);

    // 3. 贴合水面波光环（遮掩下缘让水豚真正泡在泉水中）
    ctx.save();
    ctx.strokeStyle = this.lastIsNight
      ? "rgba(182, 232, 238, 0.45)"
      : "rgba(246, 255, 250, 0.62)";
    ctx.lineWidth = Math.max(1.4, 2.2 * m.s);
    const waveW = (isSubmergedPose ? m.effDrawW * 0.42 : m.effDrawW * 0.44) + Math.sin(this.habitat.time * 2.4) * 3 * m.s;
    ctx.beginPath();
    ctx.ellipse(m.cx, m.waterlineY + 4 * m.s, waveW, 11 * m.s, 0, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
    ctx.restore();

    // 4. 2A 叠橘子塔与飞来同泡的小鸟
    this._drawTower(ctx, m, w, h);
  }

  _drawTangerineSprite(ctx, x, y, size, rot = 0, squash = 1) {
    const img = this.sprites.tangerine;
    if (this.loaded.tangerine && img && img.naturalWidth) {
      const aspect = img.naturalWidth / img.naturalHeight;
      const dw = size * aspect * (1 / Math.sqrt(squash));
      const dh = size * squash;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.drawImage(img, -dw * 0.5, -dh * 0.5, dw, dh);
      ctx.restore();
    } else {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle = "#f2841c";
      ctx.beginPath();
      ctx.ellipse(0, 0, size * 0.48, size * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawHeadWater(ctx, w, m) {
    const hw = this.headWater;
    const hasActiveWater =
      hw.wetness > 0.015 ||
      hw.sheets.length > 0 ||
      hw.beads.length > 0 ||
      hw.fallDrops.length > 0;
    if (!hasActiveWater) return;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, m.waterlineY + 8 * m.s);
    ctx.clip();

    // (a) 额头与腮颊温水湿润水光膜（让手办皮肤呈现刚淋湿的透亮光泽）
    if (hw.wetness > 0.02) {
      const alpha = clamp(hw.wetness, 0, 1);
      const crownGrad = ctx.createRadialGradient(
        m.foreheadX - m.effDrawW * 0.02,
        m.foreheadTopY + m.effDrawH * 0.08,
        2,
        m.foreheadX,
        m.foreheadTopY + m.effDrawH * 0.14,
        m.effDrawW * 0.34
      );
      crownGrad.addColorStop(0, `rgba(236, 255, 252, ${(0.36 * alpha).toFixed(3)})`);
      crownGrad.addColorStop(0.55, `rgba(198, 244, 238, ${(0.18 * alpha).toFixed(3)})`);
      crownGrad.addColorStop(1, "rgba(198, 244, 238, 0)");
      ctx.fillStyle = crownGrad;
      ctx.beginPath();
      ctx.ellipse(
        m.foreheadX,
        m.foreheadTopY + m.effDrawH * 0.10,
        m.effDrawW * 0.32,
        m.effDrawH * 0.11,
        -0.04,
        0,
        Math.PI * 2
      );
      ctx.fill();

      for (const patch of [
        { ox: -0.25, oy: -0.64, rx: 0.14, ry: 0.12, rot: 0.35 },
        { ox: 0.18, oy: -0.60, rx: 0.12, ry: 0.16, rot: -0.2 },
      ]) {
        const px = m.cx + patch.ox * m.effDrawW;
        const py = m.curY + patch.oy * m.effDrawH;
        const pg = ctx.createRadialGradient(px, py, 2, px, py, m.effDrawW * patch.rx);
        pg.addColorStop(0, `rgba(232, 254, 250, ${(0.24 * alpha).toFixed(3)})`);
        pg.addColorStop(1, "rgba(232, 254, 250, 0)");
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.ellipse(px, py, m.effDrawW * patch.rx, m.effDrawH * patch.ry, patch.rot, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // (b) 贴合面部轮廓的有机渐变水幕带（填充头宽尾细水膜，绝无僵硬细线）
    for (const sh of hw.sheets) {
      const lifeRatio = clamp(sh.life / sh.maxLife, 0, 1);
      const fade = Math.sin(Math.min(1, lifeRatio * 1.15) * Math.PI) * clamp(1 - (lifeRatio - 0.5) * 1.5, 0.25, 1);
      if (fade <= 0.02) continue;
      const p1 = clamp(sh.progress, 0.05, 1.0);
      const p0 = clamp(sh.progress - sh.span, 0, p1 - 0.04);
      if (p1 - p0 < 0.04) continue;

      const steps = 10;
      const centerPts = [];
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const p = p0 + (p1 - p0) * u;
        const wob = Math.sin(u * 6.5 - this.habitat.time * 11 + sh.wavePhase) * 0.008;
        centerPts.push(this._sampleHeadContour(m, sh.lane, p, wob));
      }

      const leftPts = [];
      const rightPts = [];
      const hiliteLeft = [];
      const hiliteRight = [];
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const prev = centerPts[Math.max(0, i - 1)];
        const next = centerPts[Math.min(steps, i + 1)];
        const tx = next.x - prev.x;
        const ty = next.y - prev.y;
        const tlen = Math.hypot(tx, ty) || 1;
        const nx = -ty / tlen;
        const ny = tx / tlen;
        // 头部饱满水珠状，尾部柔和收细
        const profile = Math.pow(Math.sin(u * Math.PI * 0.92), 0.72) * (0.45 + 0.65 * u);
        const halfW = sh.width * m.s * profile;
        leftPts.push({ x: centerPts[i].x - nx * halfW, y: centerPts[i].y - ny * halfW });
        rightPts.unshift({ x: centerPts[i].x + nx * halfW, y: centerPts[i].y + ny * halfW });

        const hHalfW = halfW * 0.38;
        const hShift = halfW * 0.22;
        hiliteLeft.push({
          x: centerPts[i].x - nx * (hShift + hHalfW),
          y: centerPts[i].y - ny * (hShift + hHalfW),
        });
        hiliteRight.unshift({
          x: centerPts[i].x - nx * (hShift - hHalfW),
          y: centerPts[i].y - ny * (hShift - hHalfW),
        });
      }

      // 微妙折射阴影衬底，让浅色水膜在亮黄皮肤上立体分明
      ctx.fillStyle = this.lastIsNight
        ? `rgba(26, 68, 72, ${(0.20 * fade).toFixed(3)})`
        : `rgba(88, 140, 128, ${(0.18 * fade).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(leftPts[0].x + 0.8 * m.s, leftPts[0].y + 1.4 * m.s);
      for (const pt of leftPts.slice(1).concat(rightPts)) {
        ctx.lineTo(pt.x + 0.8 * m.s, pt.y + 1.4 * m.s);
      }
      ctx.closePath();
      ctx.fill();

      // 半透明有机水膜主体
      ctx.fillStyle = this.lastIsNight
        ? `rgba(176, 232, 236, ${(0.28 * fade).toFixed(3)})`
        : `rgba(218, 249, 242, ${(0.34 * fade).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(leftPts[0].x, leftPts[0].y);
      for (const pt of leftPts.slice(1).concat(rightPts)) ctx.lineTo(pt.x, pt.y);
      ctx.closePath();
      ctx.fill();

      // 偏移内侧晶莹高光弧
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.38 * fade).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(hiliteLeft[0].x, hiliteLeft[0].y);
      for (const pt of hiliteLeft.slice(1).concat(hiliteRight)) ctx.lineTo(pt.x, pt.y);
      ctx.closePath();
      ctx.fill();
    }

    // (c) 立体晶莹水珠（带微暗底缘折射影 + 饱满水体 + 左上角亮高光 + 短暂湿痕尾迹）
    for (const b of hw.beads) {
      const edgeAlpha = clamp(Math.min(b.progress * 7, (1 - b.progress) * 5.5), 0.15, 1);
      if (b.trail.length >= 2) {
        for (let k = 0; k < b.trail.length - 1; k++) {
          const tp = b.trail[k];
          const trFrac = (k + 1) / b.trail.length;
          ctx.fillStyle = `rgba(232, 253, 249, ${(0.22 * trFrac * edgeAlpha).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(tp.x, tp.y, b.size * 0.42 * trFrac * m.s, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const vx = b.x - b.prevX;
      const vy = b.y - b.prevY;
      const ang = Math.hypot(vx, vy) > 0.2 ? Math.atan2(vy, vx) : Math.PI * 0.5;
      const rx = b.size * 1.42 * m.s;
      const ry = b.size * 0.92 * m.s;

      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(ang);
      // 底缘折射影
      ctx.fillStyle = `rgba(80, 132, 120, ${(0.30 * edgeAlpha).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(0.9 * m.s, 1.1 * m.s, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      // 水珠主体
      ctx.fillStyle = this.lastIsNight
        ? `rgba(186, 238, 244, ${(0.70 * edgeAlpha).toFixed(3)})`
        : `rgba(232, 254, 250, ${(0.76 * edgeAlpha).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      // 亮白小高光点
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.92 * edgeAlpha).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(-rx * 0.24, -ry * 0.26, rx * 0.34, ry * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 脱离脸颊/下巴/背脊落进温泉的水滴
    for (const d of hw.fallDrops) {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.fillStyle = `rgba(88, 140, 128, ${(0.24 * d.alpha).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(0.6 * m.s, 0.9 * m.s, d.size * 0.85 * m.s, d.size * 1.35 * m.s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(236, 254, 250, ${(0.82 * d.alpha).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, d.size * 0.82 * m.s, d.size * 1.3 * m.s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.9 * d.alpha).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(-d.size * 0.22 * m.s, -d.size * 0.32 * m.s, d.size * 0.28 * m.s, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  _drawTowerAlignmentGuide(ctx, m) {
    const t = this.tower;
    if (!t || (t.mode !== "swinging" && t.mode !== "dropping")) return;
    const targetY = this._getTierLandY(m, t.tierIdx);
    const yStart = t.activeY + m.tangSize * 0.44;
    const yEnd = targetY - m.tangSize * 0.08;
    if (yEnd <= yStart + 4) return;

    const topSt = t.stacked.length > 0 ? t.stacked[t.stacked.length - 1] : null;
    const refX = topSt ? this._getStackedCenter(m, topSt).x : m.foreheadX;
    const aligned = Math.abs(t.activeX - refX) <= m.tangSize * 0.45;
    const alphaScale = t.mode === "dropping" ? 0.45 : 1.0;

    ctx.save();
    ctx.strokeStyle = aligned
      ? `rgba(255, 241, 178, ${(0.78 * alphaScale).toFixed(3)})`
      : `rgba(255, 250, 236, ${(0.44 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = Math.max(1.3, 1.8 * m.s);
    ctx.lineCap = "round";
    ctx.setLineDash([5 * m.s, 5 * m.s]);
    ctx.beginPath();
    ctx.moveTo(t.activeX, yStart);
    ctx.lineTo(t.activeX, yEnd);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.fillStyle = aligned
      ? `rgba(255, 232, 138, ${(0.62 * alphaScale).toFixed(3)})`
      : `rgba(255, 248, 224, ${(0.34 * alphaScale).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(t.activeX, targetY, 7.5 * m.s, 2.6 * m.s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawTower(ctx, m, w, h) {
    if (this.activeTool !== "secondary") return;
    const t = this.tower;

    // 已稳固叠上的各层（带整体重心微晃）
    for (const st of t.stacked) {
      const center = this._getStackedCenter(m, st);
      const startX = center.x - ((st.count - 1) * 0.5) * m.dxStep;
      const sq = st.bounce ? 1 - Math.sin(st.bounce * Math.PI) * 0.14 : 1;
      for (let i = 0; i < st.count; i++) {
        this._drawTangerineSprite(ctx, startX + i * m.dxStep, center.y, m.tangSize, t.leanAngle * 0.7, sq);
      }
    }

    // 正在左右横移或垂直下落的当层橘子排（P2：先画对齐参照虚线与落点光点，再画橘子）
    if (t.mode === "swinging" || t.mode === "dropping") {
      this._drawTowerAlignmentGuide(ctx, m);
      const count = TIER_COUNTS[t.tierIdx];
      const startX = t.activeX - ((count - 1) * 0.5) * m.dxStep;
      for (let i = 0; i < count; i++) {
        this._drawTangerineSprite(ctx, startX + i * m.dxStep, t.activeY, m.tangSize, 0, 1);
      }
    }

    // 失衡坍塌飞溅中的橘子
    if (t.mode === "collapsed") {
      for (const b of t.collapseBodies) {
        this._drawTangerineSprite(ctx, b.x, b.y, b.size, b.rot, 1);
      }
    }

    // 5 层通关奇遇：全站既有「🐤 奶鸟」轻盈飞落到顶冠橘子上一起泡汤！
    if (t.mode === "victory" && t.stacked.length >= 5) {
      const topSt = t.stacked[t.stacked.length - 1];
      const topPt = this._getStackedCenter(m, topSt);
      const perchX = topPt.x;
      const perchY = topPt.y - m.tangSize * 0.42;

      const birdH = clamp(m.tangSize * 1.75, 36, 76);
      const p = clamp(t.birdFlightProgress, 0, 1);
      if (p < 1) {
        const u = 1 - Math.pow(1 - p, 2.2);
        const startX = -32;
        const startY = h * 0.16;
        const arcLift = Math.sin(p * Math.PI) * h * 0.14;
        const bx = startX + (perchX - startX) * u;
        const by = startY + (perchY - startY) * u - arcLift;
        const bImg = this.loaded.birdIdle ? this.sprites.birdIdle : null;
        if (bImg && bImg.naturalWidth) {
          const bw = birdH * (bImg.naturalWidth / bImg.naturalHeight);
          ctx.save();
          ctx.translate(bx, by);
          ctx.rotate(-0.14 * (1 - p));
          ctx.drawImage(bImg, -bw * 0.5, -birdH, bw, birdH);
          ctx.restore();
        }
      } else {
        const lieImg = this.loaded.birdLie ? this.sprites.birdLie : this.sprites.birdIdle;
        if (lieImg && lieImg.naturalWidth) {
          const bob = Math.sin(this.habitat.time * 2.3) * 1.8 * m.s;
          const bw = birdH * (lieImg.naturalWidth / lieImg.naturalHeight);
          ctx.save();
          ctx.translate(perchX, perchY + bob + 4 * m.s);
          ctx.rotate(t.leanAngle * 0.5);
          ctx.drawImage(lieImg, -bw * 0.5, -birdH * 0.9, bw, birdH);
          ctx.restore();
        }
      }
    }
  }

  drawPropsDuringEasterEgg(ctx, w, h) {
    if (this.activeTool !== "secondary") return;
    // 爆笑期间保持稳稳站在上面的橘子塔不突兀消失
    const m = this._getDrawMetrics(w, h);
    this._drawTower(ctx, m, w, h);
  }

  _drawLadleSystem(ctx, m) {
    const l = this.ladle;
    const lm = this._getLadleMetrics();
    const img = this.sprites.ladle;
    if (!this.loaded.ladle || !img?.naturalWidth) return;

    const bowl = this._ladleLocalToWorld(lm.bowlLocalX, lm.bowlLocalY, l.x, l.y, l.tilt);
    const waterY = bowl.y + lm.dh * (0.25 - l.dip * 0.14);
    const drawLadle = () => {
      ctx.save();
      ctx.translate(l.x, l.y);
      ctx.rotate(l.tilt);
      ctx.drawImage(img, -lm.pivotX, -lm.pivotY, lm.dw, lm.dh);

      if (l.waterLevel > 0.015) {
        const x = lm.bowlLocalX;
        const y = lm.bowlLocalY;
        const rx = lm.dw * 0.151;
        const ry = lm.dh * 0.124;
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
        ctx.clip();
        const fillY = y + (1 - l.waterLevel) * ry * 1.3;
        ctx.translate(x, fillY);
        ctx.rotate(clamp(-l.tilt + l.slosh, -0.5, 0.5));
        ctx.fillStyle = this.lastIsNight ? "rgba(143, 181, 187, 0.53)" : "rgba(173, 201, 177, 0.55)";
        ctx.fillRect(-rx * 2, 0, rx * 4, ry * 4);
        ctx.fillStyle = "rgba(250, 255, 246, 0.56)";
        ctx.fillRect(-rx * 2, 0, rx * 4, Math.max(1, m.s));
      }
      ctx.restore();
    };

    const aim = l.drag && l.waterLevel >= 0.2 ? this._getLadleAim(m) : null;
    if (aim) {
      const pulse = 0.85 + 0.15 * Math.sin(this.habitat.time * 8);
      ctx.save();
      const g = ctx.createRadialGradient(aim.impactX, aim.impactY, 1, aim.impactX, aim.impactY, 20 * m.s);
      g.addColorStop(0, `rgba(246, 255, 240, ${(0.42 * pulse).toFixed(3)})`);
      g.addColorStop(1, "rgba(246, 255, 240, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(aim.impactX, aim.impactY, 18 * m.s, 6.5 * m.s, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(255, 253, 224, ${(0.78 * pulse).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.2, 1.5 * m.s);
      ctx.beginPath();
      ctx.ellipse(aim.impactX, aim.impactY, 13 * m.s * pulse, 4.6 * m.s * pulse, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (l.dip > 0.01) {
      // Keep the submerged wood visible through the pool, then draw the exposed portion.
      ctx.save();
      ctx.globalAlpha = 1 - l.dip * 0.49;
      drawLadle();
      ctx.restore();
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, this._lastCanvasW, waterY);
      const handleStart = bowl.x + lm.dw * 0.21;
      ctx.rect(handleStart, waterY, this._lastCanvasW - handleStart, this._lastCanvasH - waterY);
      ctx.clip();
      drawLadle();
      ctx.restore();

      ctx.save();
      ctx.strokeStyle = `rgba(240, 252, 240, ${0.43 * l.dip})`;
      ctx.lineWidth = Math.max(1, 1.4 * m.s);
      ctx.beginPath();
      ctx.ellipse(bowl.x, waterY, lm.dw * 0.23, lm.dh * 0.055, 0, 0.05, Math.PI - 0.05);
      ctx.stroke();
      ctx.restore();
    } else {
      drawLadle();
    }

    if (l.pour) this._drawLadleStream(ctx, l.pour, m);
  }

  _drawLadleStream(ctx, pour, m) {
    const { stream, duration } = pour;
    const age = pour.elapsed - LADLE_TIP_TIME;
    const first = Math.max(0, age - duration);
    const last = Math.min(age, stream.flightTime);
    const point = (t) => ({
      x: stream.x + stream.vx * t,
      y: stream.y + stream.vy * t + 0.5 * stream.g * t * t,
    });

    ctx.save();
    // 1. 瓢口溢出弯月水舌 + 多层次动态主水柱
    if (last > first) {
      const tongueAlpha = clamp(Math.min(age / 0.08, (duration - Math.max(0, age - stream.flightTime)) / 0.14), 0, 1);
      if (tongueAlpha > 0.05 && first < 0.06) {
        ctx.fillStyle = `rgba(232, 253, 247, ${(0.62 * tongueAlpha).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(stream.x + 2 * m.s, stream.y - 1 * m.s, 6.2 * m.s, 3.6 * m.s, -0.35, 0, Math.PI * 2);
        ctx.fill();
      }

      const start = point(first);
      const end = point(last);
      const water = ctx.createLinearGradient(start.x, start.y, end.x, end.y);
      water.addColorStop(0, "rgba(210, 240, 232, 0.68)");
      water.addColorStop(0.5, "rgba(222, 249, 241, 0.58)");
      water.addColorStop(1, "rgba(244, 255, 252, 0.78)");
      const left = [];
      const right = [];
      const coreLeft = [];
      const coreRight = [];
      const segs = 16;
      for (let i = 0; i <= segs; i++) {
        const t = first + (last - first) * (i / segs);
        const pos = point(t);
        const emittedAt = age - t;
        const flow = clamp(Math.min(emittedAt / 0.09, (duration - emittedAt) / 0.16), 0.16, 1);
        const width = (1.35 + flow * 4.1) * m.s * (1 - 0.34 * (t / stream.flightTime));
        const wob = Math.sin(t * 48 - age * 32) * 0.16;
        left.push({ x: pos.x - (1 + wob) * width, y: pos.y });
        right.unshift({ x: pos.x + (1 - wob * 0.6) * width, y: pos.y });

        const cw = width * 0.45;
        coreLeft.push({ x: pos.x - cw * 1.15, y: pos.y });
        coreRight.unshift({ x: pos.x + cw * 0.75, y: pos.y });
      }
      // 外层半透明水柱
      ctx.fillStyle = water;
      ctx.beginPath();
      ctx.moveTo(left[0].x, left[0].y);
      for (const pos of left.slice(1).concat(right)) ctx.lineTo(pos.x, pos.y);
      ctx.closePath();
      ctx.fill();

      // 内层清透芯部
      ctx.fillStyle = "rgba(245, 255, 253, 0.58)";
      ctx.beginPath();
      ctx.moveTo(coreLeft[0].x, coreLeft[0].y);
      for (const pos of coreLeft.slice(1).concat(coreRight)) ctx.lineTo(pos.x, pos.y);
      ctx.closePath();
      ctx.fill();

      // 3 条随水流下坠的动态断裂高光水筋（非静止画线，呈现高速流动感）
      for (let k = 0; k < 3; k++) {
        const headFrac = ((age * 3.8 + k * 0.33) % 1);
        const tailFrac = Math.max(0, headFrac - 0.24);
        const tA = first + (last - first) * tailFrac;
        const tB = first + (last - first) * headFrac;
        if (tB - tA > 0.01) {
          const pA = point(tA);
          const pB = point(tB);
          const sg = ctx.createLinearGradient(pA.x, pA.y, pB.x, pB.y);
          sg.addColorStop(0, "rgba(255, 255, 255, 0)");
          sg.addColorStop(0.55, "rgba(255, 255, 255, 0.78)");
          sg.addColorStop(1, "rgba(255, 255, 255, 0.1)");
          ctx.strokeStyle = sg;
          ctx.lineWidth = Math.max(1, 1.5 * m.s);
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(pA.x + (k - 1) * 1.1 * m.s, pA.y);
          ctx.lineTo(pB.x + (k - 1) * 0.8 * m.s, pB.y);
          ctx.stroke();
        }
      }
    }

    // 2. 脑门冲击水冠（Splash Crown）与积水小洼
    const wetAge = age - stream.flightTime;
    const crownAlpha = clamp(Math.min(wetAge / 0.08, (duration + 0.16 - wetAge) / 0.22), 0, 1);
    if (wetAge >= 0 && crownAlpha > 0.02) {
      const ix = stream.impactX;
      const iy = stream.impactY;
      const pulse = 0.88 + 0.16 * Math.sin(age * 28);

      // 脑门脉动小水洼
      ctx.fillStyle = `rgba(225, 251, 246, ${(0.48 * crownAlpha).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(ix, iy + 1.5 * m.s, 14 * m.s * pulse, 4.6 * m.s * pulse, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 255, 255, ${(0.65 * crownAlpha).toFixed(3)})`;
      ctx.lineWidth = Math.max(1, 1.2 * m.s);
      ctx.stroke();

      // 4 瓣细巧跳动的水冠弧瓣（自然贴合脑门小水洼）
      for (let k = 0; k < 4; k++) {
        const side = (k - 1.5) / 1.5; // -1, -0.33, +0.33, +1
        const phase = age * 18 + k * 1.7;
        const hop = 0.45 + 0.55 * Math.abs(Math.sin(phase));
        const baseX = ix + side * 5.2 * m.s;
        const tipX = ix + side * (9.5 + 2.4 * hop) * m.s;
        const tipY = iy - (4.5 + 5.2 * hop) * m.s;
        ctx.fillStyle = `rgba(236, 254, 249, ${(0.52 * crownAlpha).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(baseX - 1.6 * m.s, iy + 0.8 * m.s);
        ctx.quadraticCurveTo(
          (baseX + tipX) * 0.5,
          tipY - 1.4 * m.s,
          tipX,
          tipY
        );
        ctx.quadraticCurveTo(
          (baseX + tipX) * 0.5 + 1.5 * m.s,
          tipY + 2.2 * m.s,
          baseX + 1.8 * m.s,
          iy + 0.8 * m.s
        );
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }

  drawForeground(ctx, w, h) {
    this.habitat.drawForeground(ctx, w, h);

    const m = this._getDrawMetrics(w, h);
    if (this.activeTool === "tertiary") {
      this._drawLadleSystem(ctx, m);
    }

    // 🍊 叠橘子 & 🪵 木水瓢 引导条（窄/短屏橘子模式移到底边，腾出顶部空间绝不遮挡第 5 层）
    const isCompact = w <= 640 || h < 340;
    let label = "";
    if (this.activeTool === "secondary") {
      if (this.tower.mode === "swinging" || this.tower.mode === "dropping" || this.tower.mode === "waitNext") {
        const curTier = Math.min(5, this.tower.tierIdx + 1);
        const cnt = TIER_COUNTS[this.tower.tierIdx] || 1;
        label = isCompact
          ? `🍊 第 ${curTier}/5 层（${cnt} 颗）· 点画面落橘`
          : `🍊 第 ${curTier}/5 层（${cnt} 颗）· 点击画面或按空格落橘`;
      } else if (this.tower.mode === "collapsed" && this.tower.collapseTimer > 0.65) {
        label = "💦 橘塔塌进温泉啦 · 点击画面再来一局";
      } else if (this.tower.mode === "victory" && this.tower.birdFlightProgress >= 1) {
        label = "🐤 橘塔仙境达成！小友落顶同泡 · 点击再叠一局";
      }
    } else if (this.activeTool === "tertiary") {
      if (this.ladle.pour) {
        label = "♨️ 温泉水缓缓淋下";
      } else if (this.ladle.scooping && this.ladle.waterLevel < 1) {
        label = "💧 正在舀水…";
      } else if (this.ladle.waterLevel >= 0.2) {
        label = this.ladle.drag && this._getLadleAim(m)
          ? "💧 松手或停顿即可倒水"
          : "🪵 拖到头顶或点击脑门即可倒水";
      } else {
        label = "🪵 拖进池水或轻点水面即可舀水";
      }
    }
    if (label) {
      ctx.save();
      const fs = Math.round(clamp(w * 0.015, 11.5, 14));
      ctx.font = `700 ${fs}px "PingFang SC", sans-serif`;
      const tw = ctx.measureText(label).width;
      const pw = Math.min(w - 28, tw + 26);
      const ph = w <= 640 ? 24 : 26;
      const px = (w - pw) * 0.5;
      const bottomMode = this.activeTool === "secondary" && isCompact;
      const py = bottomMode
        ? (this.zenMeter > 0.5 && !this.zenTriggeredLock ? h - ph - 28 : h - ph - 8)
        : (w <= 640 ? 44 : 50);
      ctx.fillStyle = this.lastIsNight ? "rgba(18, 30, 42, 0.84)" : "rgba(255, 251, 241, 0.90)";
      ctx.strokeStyle = this.lastIsNight ? "rgba(170, 218, 214, 0.32)" : "rgba(96, 134, 102, 0.34)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(px, py, pw, ph, 999);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = this.lastIsNight ? "#eef8f6" : "#2f3d31";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, w * 0.5, py + ph * 0.5 + 0.5, pw - 14);
      ctx.restore();
    }

    // 😈 超长底栏「禅定防线」进度条（平时完全隐藏，蓄力时贴画布最底边横贯显示）
    if (this.zenMeter > 0.5 && !this.zenTriggeredLock) {
      const ratio = clamp(this.zenMeter / 100, 0, 1);
      const marginX = Math.max(18, w * 0.03);
      const barW = Math.max(120, w - marginX * 2);
      const barH = 8;
      const barX = marginX;
      const barY = h - 16;
      const jx = ratio >= 0.75 ? Math.sin(this.habitat.time * 42) * 1.2 : 0;

      ctx.save();
      ctx.translate(jx, 0);
      // 半透明护眼底衬
      ctx.fillStyle = this.lastIsNight ? "rgba(10, 18, 26, 0.72)" : "rgba(38, 46, 38, 0.62)";
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW, barH, 999);
      ctx.fill();

      const fillGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      if (ratio < 0.45) {
        fillGrad.addColorStop(0, "#8cc9a0");
        fillGrad.addColorStop(1, "#62b586");
      } else if (ratio < 0.75) {
        fillGrad.addColorStop(0, "#75bf8f");
        fillGrad.addColorStop(1, "#f2b844");
      } else {
        fillGrad.addColorStop(0, "#f2b844");
        fillGrad.addColorStop(1, "#ef4c43");
      }
      ctx.fillStyle = fillGrad;
      ctx.beginPath();
      ctx.roundRect(barX, barY, Math.max(8, barW * ratio), barH, 999);
      ctx.fill();

      ctx.font = `700 11px "PingFang SC", sans-serif`;
      ctx.fillStyle = "rgba(255, 252, 245, 0.94)";
      ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
      ctx.shadowBlur = 4;
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      ctx.fillText(
        ratio >= 0.75 ? "💢 禅定防线快绷不住了" : ratio >= 0.45 ? "💧 禅定防线（微抖）" : "🧘 禅定防线",
        barX + 2,
        barY - 3
      );
      ctx.textAlign = "right";
      ctx.fillText(`${Math.floor(this.zenMeter)}%`, barX + barW - 2, barY - 3);
      ctx.restore();
    }
  }

  drawSecondaryCursor(ctx, input, w = this._lastCanvasW) {
    // 叠橘子小游戏时，当层橘子已在顶部横移，光标只在旁边画极轻巧的指示橘子小徽标
    const s = viewport.getPropScale(w, 0.52, 1.08);
    this._drawTangerineSprite(ctx, input.x, input.y, 26 * s, Math.sin(this.habitat.time * 4) * 0.08, 1);
  }

  drawTertiaryCursor() {
    // 大木水瓢及其水面、倾泻水柱已统一在 drawForeground._drawLadleSystem 中按层次绘制（桌面/移动端同显）
  }
}
