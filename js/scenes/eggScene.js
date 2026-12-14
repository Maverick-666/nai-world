import { sizeMultiplier } from "../size.js";
import { loadImageWithRetry } from "../imgLoader.js";
import { viewport } from "../viewport.js?v=2.7.0";

/**
 * NO. 13「🥚 奶蛋」阳光干草鸡窝 · 治愈系 QQ 弹弹生态场景（Ovum nailongus · v2.8.0）
 *
 * 温馨、可爱、零吵闹爆笑的治愈系桌宠担当，完美融合 5 套原画素材：
 * 1. ✋ 捏捏手掌（真·弹簧质点 QQ 弹弹果冻物理）：
 *    - 按住下压 / 左右拉扯 / 轻推 → 硅胶捏捏乐般的体积守恒形变、果冻剪切与 duing~duing~ 余震（「果冻捏捏」squish）
 *    - 白天连戳欺负它 → 先倔强举 ❌ 抗议，继续连戳直接委屈掉晶莹泪珠（「委屈哭哭」cry）
 *    - ✨ 温馨彩蛋 1「哄好小哭包」（egg_comfort）：哭泣时温柔轻抚它的圆脑袋，泪珠停下冒爱心，开心举 ✅！
 *    - ✨ 温馨彩蛋 2「晚安小夜灯」（egg_nightlight，替代吵闹大笑）：切到 🌙 月光夜色，轻拍奶蛋头顶 3 下（微亮→暖亮→满格夜光奶蛋💡），暖金光晕温柔照亮整座鸡窝并奏响八音盒摇篮曲！
 * 2. 🔮 问问奶蛋（玩家主动输入问题 → 奶蛋随机举 ✅ / ❌ 答案之书）：
 *    - 玩家在底部奶油风提问条输入想问的问题（也可点 🎲 随机一问），问题浮在奶蛋头顶气泡中，奶蛋 QQ 弹弹歪头思考 1 秒后随机举起 ✅ 或 ❌！（可直接 📷 拍立得定格提问+举牌名场面！）
 */

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function createSeededRandom(seed = 202613) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

class NestHabitat {
  constructor() {
    this.bgImage = new Image();
    this.bgLoaded = false;
    loadImageWithRetry(this.bgImage, "assets/images/bg-egg-day.webp", {
      priority: "high",
      onLoad: () => {
        this.bgLoaded = true;
      },
    });

    this.nightImage = new Image();
    this.nightLoaded = false;
    loadImageWithRetry(this.nightImage, "assets/images/bg-egg-night.webp", {
      priority: "auto",
      onLoad: () => {
        this.nightLoaded = true;
      },
    });

    this.drawRect = { x: 0, y: 0, w: 1, h: 1 };
    this.time = 0;
    this.targetNight = 0;
    this.nightMix = 0;
    this.particles = [];
    this.floatTexts = [];

    const rand = createSeededRandom(1313);
    // 白天丁达尔阳光飘浮微尘
    this.dustMotes = Array.from({ length: 24 }, () => ({
      u: 0.34 + rand() * 0.58,
      v: 0.08 + rand() * 0.62,
      r: 1.2 + rand() * 2.0,
      phase: rand() * Math.PI * 2,
      spd: 0.55 + rand() * 0.9,
      driftX: (rand() - 0.5) * 0.04,
      driftY: (rand() - 0.5) * 0.03,
    }));

    // 夜晚月光星尘与温柔萤火虫
    this.fireflies = Array.from({ length: 16 }, () => ({
      u: 0.14 + rand() * 0.78,
      v: 0.12 + rand() * 0.68,
      r: 1.6 + rand() * 2.2,
      phase: rand() * Math.PI * 2,
      spd: 1.1 + rand() * 1.5,
      driftU: (rand() - 0.5) * 0.03,
      driftV: (rand() - 0.5) * 0.025,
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

  getNestAnchor() {
    // 严格对齐 bg-egg-day / bg-egg-night 正中偏下金黄干草窝凹槽正心
    return this.uvToCanvas(0.495, 0.755);
  }

  spawnParticles(x, y, count = 8, mode = "spark") {
    for (let i = 0; i < count; i++) {
      let vx = (Math.random() - 0.5) * 140;
      let vy = -55 - Math.random() * 115;
      let gravity = 180;
      let size = 3.5 + Math.random() * 3.5;
      let life = 0.65 + Math.random() * 0.45;
      let color = "#ffe58a";
      let text = null;

      if (mode === "heart") {
        vx = (Math.random() - 0.5) * 78;
        vy = -52 - Math.random() * 62;
        gravity = -18;
        size = 15 + Math.random() * 5;
        life = 1.0 + Math.random() * 0.45;
        text = Math.random() > 0.3 ? "♥" : "✨";
        color = Math.random() > 0.4 ? "#ff85a2" : "#ffd866";
      } else if (mode === "yes") {
        vx = (Math.random() - 0.5) * 190;
        vy = -85 - Math.random() * 130;
        gravity = 190;
        color = i % 2 === 0 ? "#5ad66f" : "#ffe66d";
        size = 4 + Math.random() * 4;
      } else if (mode === "no") {
        vx = (Math.random() - 0.5) * 160;
        vy = -65 - Math.random() * 100;
        gravity = 210;
        color = i % 2 === 0 ? "#ff7a6b" : "#ffd1a6";
        size = 3.6 + Math.random() * 3.6;
      } else if (mode === "tear") {
        vx = (Math.random() - 0.5) * 28;
        vy = 20 + Math.random() * 45;
        gravity = 320;
        color = "#bfefff";
        size = 3.2 + Math.random() * 2.2;
        life = 0.62 + Math.random() * 0.28;
      } else if (mode === "star") {
        vx = (Math.random() - 0.5) * 90;
        vy = -38 - Math.random() * 68;
        gravity = -22;
        size = 13 + Math.random() * 6;
        life = 1.3 + Math.random() * 0.7;
        text = Math.random() > 0.35 ? "✦" : "★";
        color = Math.random() > 0.4 ? "#fff2a8" : "#ffd25c";
      } else if (mode === "straw") {
        vx = (Math.random() - 0.5) * 145;
        vy = -50 - Math.random() * 85;
        gravity = 280;
        color = i % 2 === 0 ? "#e8bd5a" : "#c79336";
        size = 3.2 + Math.random() * 2.6;
      }

      this.particles.push({ x, y, vx, vy, gravity, size, age: 0, life, color, text });
    }
    if (this.particles.length > 220) {
      this.particles.splice(0, this.particles.length - 220);
    }
  }

  spawnFloatText(x, y, text, color = "#fff6cf", life = 1.25) {
    // 同一时刻仅保留最新一条提示，避免连戳时文字互相叠字
    this.floatTexts.length = 0;
    this.floatTexts.push({ x, y, text, color, age: 0, life });
  }

  update(dt, w, h) {
    this.time += dt;
    this.nightMix += (this.targetNight - this.nightMix) * Math.min(1, dt * 3.2);
    this.computeDrawRect(w, h);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    for (let i = this.floatTexts.length - 1; i >= 0; i--) {
      const ft = this.floatTexts[i];
      ft.age += dt;
      if (ft.age >= ft.life) this.floatTexts.splice(i, 1);
    }
  }

  drawBackground(ctx, w, h, glowMix = 0) {
    this.computeDrawRect(w, h);
    const { x, y, w: dw, h: dh } = this.drawRect;

    if (this.bgLoaded) {
      ctx.drawImage(this.bgImage, x, y, dw, dh);
    } else {
      ctx.fillStyle = "#5c4228";
      ctx.fillRect(0, 0, w, h);
    }

    if (this.nightMix > 0.01 && this.nightLoaded) {
      ctx.save();
      ctx.globalAlpha = this.nightMix;
      ctx.drawImage(this.nightImage, x, y, dw, dh);
      ctx.restore();
    }

    // 夜晚点亮「💡 夜光奶蛋」时，一团温柔奶油金光漫射照亮整个干草窝与旧木棚！
    if (glowMix > 0.02) {
      const anchor = this.getNestAnchor();
      const pulse = 0.94 + Math.sin(this.time * 2.4) * 0.06;
      const rad = Math.max(w, h) * (0.48 + glowMix * 0.24) * pulse;
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const g = ctx.createRadialGradient(anchor.x, anchor.y - dh * 0.1, 8, anchor.x, anchor.y - dh * 0.06, rad);
      g.addColorStop(0, `rgba(255, 236, 152, ${(0.58 * glowMix).toFixed(3)})`);
      g.addColorStop(0.32, `rgba(255, 206, 98, ${(0.34 * glowMix).toFixed(3)})`);
      g.addColorStop(0.68, `rgba(255, 168, 66, ${(0.14 * glowMix).toFixed(3)})`);
      g.addColorStop(1, "rgba(255, 168, 66, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    // 白天温暖丁达尔光束飘浮微尘
    if (this.nightMix < 0.85) {
      const dayAlpha = 1 - this.nightMix;
      ctx.save();
      for (const m of this.dustMotes) {
        const mu = m.u + Math.sin(this.time * m.spd + m.phase) * m.driftX;
        const mv = m.v + Math.cos(this.time * m.spd * 0.7 + m.phase) * m.driftY;
        const pt = this.uvToCanvas(mu, mv);
        const tw = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(this.time * 2.1 + m.phase));
        ctx.fillStyle = `rgba(255, 245, 204, ${(dayAlpha * tw * 0.55).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 夜晚柔光萤火虫（点亮夜光奶蛋后更温暖灵动）
    if (this.nightMix > 0.15) {
      ctx.save();
      for (const ff of this.fireflies) {
        const fu = ff.u + Math.sin(this.time * ff.spd + ff.phase) * 0.02 + ff.driftU * Math.sin(this.time * 0.55);
        const fv = ff.v + Math.cos(this.time * ff.spd * 0.8 + ff.phase) * 0.018;
        const p = this.uvToCanvas(fu, fv);
        const glow = 0.32 + 0.68 * Math.abs(Math.sin(this.time * ff.spd * 1.3 + ff.phase));
        ctx.globalAlpha = this.nightMix * glow * (0.65 + glowMix * 0.35);
        const g = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, ff.r * (3.6 + glowMix * 1.4));
        g.addColorStop(0, "#fff8be");
        g.addColorStop(0.45, "rgba(255, 224, 108, 0.52)");
        g.addColorStop(1, "rgba(255, 224, 108, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, ff.r * (3.6 + glowMix * 1.4), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  /** 绘制前景干草窝前缘遮罩，让奶蛋底部自然窝在蓬松干草里（同步叠合夜晚小夜灯暖光，零暗块穿帮！） */
  drawNestFrontRim(ctx, w, h, glowMix = 0) {
    const { x, y, w: dw, h: dh } = this.drawRect;
    if (!this.bgLoaded && !this.nightLoaded) return;

    ctx.save();
    // 仅在奶蛋底部两侧窄弧区域轻轻兜住前缘草穗，边缘呈自然稻草波浪，避免生硬切块
    ctx.beginPath();
    const pL = this.uvToCanvas(0.32, 0.742);
    const pC1 = this.uvToCanvas(0.41, 0.768);
    const pC = this.uvToCanvas(0.495, 0.774);
    const pC2 = this.uvToCanvas(0.58, 0.768);
    const pR = this.uvToCanvas(0.67, 0.742);
    const pBR = this.uvToCanvas(0.71, 0.87);
    const pBL = this.uvToCanvas(0.28, 0.87);
    ctx.moveTo(pL.x, pL.y);
    ctx.quadraticCurveTo(pC1.x, pC1.y, pC.x, pC.y);
    ctx.quadraticCurveTo(pC2.x, pC2.y, pR.x, pR.y);
    ctx.lineTo(pBR.x, pBR.y);
    ctx.lineTo(pBL.x, pBL.y);
    ctx.closePath();
    ctx.clip();

    if (this.bgLoaded) {
      ctx.drawImage(this.bgImage, x, y, dw, dh);
    }
    if (this.nightMix > 0.01 && this.nightLoaded) {
      ctx.globalAlpha = this.nightMix;
      ctx.drawImage(this.nightImage, x, y, dw, dh);
    }

    // 关键修复：若点亮了夜晚小夜灯，在前缘干草遮罩内叠加完全一致的暖金 screen 光晕，彻底消除暗块色差！
    if (glowMix > 0.02) {
      const anchor = this.getNestAnchor();
      const pulse = 0.94 + Math.sin(this.time * 2.4) * 0.06;
      const rad = Math.max(w, h) * (0.48 + glowMix * 0.24) * pulse;
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "screen";
      const g = ctx.createRadialGradient(anchor.x, anchor.y - dh * 0.1, 8, anchor.x, anchor.y - dh * 0.06, rad);
      g.addColorStop(0, `rgba(255, 236, 152, ${(0.58 * glowMix).toFixed(3)})`);
      g.addColorStop(0.32, `rgba(255, 206, 98, ${(0.34 * glowMix).toFixed(3)})`);
      g.addColorStop(0.68, `rgba(255, 168, 66, ${(0.14 * glowMix).toFixed(3)})`);
      g.addColorStop(1, "rgba(255, 168, 66, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();

    // 在蛋底与草窝交界处轻撒几根柔和的写实金草丝，让衔接边缘自然蓬松！
    const s = viewport.getEntityScale(w, 0.56, 1.16);
    const anchor = this.getNestAnchor();
    const isDark = this.nightMix > 0.5 && glowMix < 0.35;
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = isDark
      ? "rgba(148, 134, 108, 0.52)"
      : glowMix > 0.35
        ? "rgba(255, 224, 132, 0.72)"
        : "rgba(224, 174, 72, 0.72)";
    ctx.lineWidth = 2.0 * s;
    const wisps = [
      [-64, 4, -22, 12],
      [-40, 12, 10, 15],
      [-12, 14, 38, 10],
      [22, 11, 66, 2],
    ];
    for (const [x1, y1, x2, y2] of wisps) {
      ctx.beginPath();
      ctx.moveTo(anchor.x + x1 * s, anchor.y + y1 * s);
      ctx.quadraticCurveTo(anchor.x + ((x1 + x2) * 0.5) * s, anchor.y + (Math.max(y1, y2) + 5) * s, anchor.x + x2 * s, anchor.y + y2 * s);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawForeground(ctx, w) {
    for (const p of this.particles) {
      const alpha = Math.max(0, 1 - p.age / p.life);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.text) {
        ctx.font = `700 ${Math.round(p.size)}px "PingFang SC", sans-serif`;
        ctx.fillStyle = p.color;
        ctx.textAlign = "center";
        ctx.fillText(p.text, p.x, p.y);
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    const s = viewport.getEntityScale(w, 0.60, 1.12);
    for (const ft of this.floatTexts) {
      const k = ft.age / ft.life;
      const alpha = k > 0.72 ? Math.max(0, (1 - k) / 0.28) : 1;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `800 ${Math.round(16 * s)}px "PingFang SC", sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = 4 * s;
      ctx.lineJoin = "round";
      ctx.strokeStyle = "rgba(44, 28, 12, 0.78)";
      ctx.strokeText(ft.text, ft.x, ft.y - k * 28 * s);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y - k * 28 * s);
      ctx.restore();
    }
  }
}

export class EggScene {
  constructor(audio) {
    this.audio = audio;
    this.habitat = new NestHabitat();
    this.meta = {
      id: "egg",
      tag: "NAI FIELD GUIDE · NO. 13 · 暖阳干草鸡窝",
      name: "奶蛋",
      latin: "Ovum nailongus",
      desc: "窝在乡间暖阳干草堆里的治愈系小奶蛋！全身软糯得像一颗 QQ 弹弹的硅胶奶冻，不爱吵闹，最喜欢被温柔揉捏，还兼职全馆最一本正经的决策小判官。",
      tips: [
        { label: "✋ 捏捏手掌：", text: "按住往下压或左右轻轻拉扯，感受真·QQ 弹弹果冻回弹；下手太重连戳会把它欺负哭哭，温柔抚摸就能哄好它！" },
        { label: "🔮 问问奶蛋：", text: "切到提问模式输入你纠结的小问题，奶蛋歪头思考一秒后会一本正经举起 ✅ 或 ❌ 帮你做决定（还能顺手拍立得留念）！" },
      ],
      warn: "🌙 小提示：听说它很怕黑，但又是一颗特别温暖的小蛋… 关灯后不妨轻轻拍拍它试试？",
      secondaryToolLabel: "问问奶蛋（输入问题随机举牌）",
      secondaryToolTitle: "问问奶蛋：输入你的小问题，让奶蛋举 ✅ / ❌ 帮你拿主意",
      sizeTitle: "奶蛋体型调节",
      scaleLabel: "蛋体大小",
      plumpLabel: "圆润胖瘦",
      photoCaption: "暖阳干草窝里 QQ 弹弹的小奶蛋",
      photoLaughCaption: "暖阳干草窝里的治愈小奶蛋",
      dayTag: "SUNLIT STRAW NEST",
      nightTag: "MOONLIT COOP NIGHT",
    };

    this.sprites = {
      idle: new Image(),
      yes: new Image(),
      no: new Image(),
      cry: new Image(),
      glow: new Image(),
    };
    this.loaded = {};
    const manifest = {
      idle: "assets/images/egg-idle.webp",
      yes: "assets/images/egg-yes.webp",
      no: "assets/images/egg-no.webp",
      cry: "assets/images/egg-cry.webp",
      glow: "assets/images/egg-glow.webp",
    };
    for (const [k, src] of Object.entries(manifest)) {
      loadImageWithRetry(this.sprites[k], src, {
        priority: k === "idle" ? "high" : "auto",
        onLoad: () => {
          this.loaded[k] = true;
        },
      });
    }

    this.sizeScale = 1.0;
    this.plumpScale = 1.0;
    this.lastIsNight = false;
    this._lastCanvasW = 960;
    this._lastCanvasH = 600;

    // 奶蛋核心软体弹簧物理与情绪状态
    this.egg = {
      x: 480,
      y: 440,
      state: "idle", // idle | protest | cry | happy_yes | thinking | oracle_yes | oracle_no
      stateTimer: 0,
      // QQ 弹弹弹簧系统
      squashY: 1.0,
      squashVel: 0,
      shearX: 0,
      shearVel: 0,
      tilt: 0,
      tiltVel: 0,
      liftY: 0,
      liftVel: 0,
      // 互动计数
      pokeCount: 0,
      pokeDecay: 0,
      comfortAccum: 0,
      rubHeartCooldown: 0,
      tearCooldown: 0,
      // 夜晚拍拍小夜灯（0 熄灭 | 1 微亮 | 2 暖亮 | 3 满格夜光奶蛋💡）
      nightLightLevel: 0,
      glowMix: 0,
      blushAlpha: 0,
    };

    this.pointerDrag = {
      active: false,
      startX: 0,
      startY: 0,
      lastX: 0,
      lastY: 0,
      holdTime: 0,
      movedDist: 0,
      playedSquish: false,
    };

    // 🔮 问问奶蛋（决策小判官）状态
    this.oracle = {
      question: "",
      answer: null, // "yes" | "no" | null
      bubbleAlpha: 0,
      verdictText: "",
    };

    // 图鉴状态标记（全部走温馨治愈向，不触发大笑！）
    this.didSquishFlag = false;
    this.didOracleFlag = false;
    this.didCryFlag = false;
    this.didComfortEggFlag = false;
    this.didNightlightEggFlag = false;
  }

  _getSceneScale(w = this._lastCanvasW) {
    return viewport.getEntityScale(w, 0.56, 1.16);
  }

  _getBaseHeight(w = this._lastCanvasW) {
    return 198 * this._getSceneScale(w) * this.sizeScale;
  }

  init(w, h) {
    this._lastCanvasW = w;
    this._lastCanvasH = h;
    this.habitat.computeDrawRect(w, h);
    const a = this.habitat.getNestAnchor();
    this.egg.x = a.x;
    this.egg.y = a.y;
  }

  onResize(prevW, prevH, w, h) {
    this._lastCanvasW = w;
    this._lastCanvasH = h;
    this.habitat.computeDrawRect(w, h);
    const a = this.habitat.getNestAnchor();
    this.egg.x = a.x;
    this.egg.y = a.y;
  }

  setNightMode(isNight) {
    const next = Boolean(isNight);
    if (!next && this.lastIsNight) {
      // 切回白天时柔和熄灭拍拍小夜灯
      this.egg.nightLightLevel = 0;
    }
    this.lastIsNight = next;
    this.habitat.setNightMode(next);
  }

  setSizeParams(scale, plump) {
    this.sizeLevels = { scale, plump };
    this.sizeScale = sizeMultiplier(scale, 0.72, 1.35);
    this.plumpScale = sizeMultiplier(plump, 0.78, 1.32);
  }

  getSizeParams() {
    return this.sizeLevels ?? { scale: 5, plump: 5 };
  }

  getEntityPosition() {
    return { x: this.egg.x, y: this.egg.y };
  }

  getAmbienceMetric() {
    return clamp(0.35 + Math.sin(this.habitat.time * 0.45) * 0.12, 0, 1);
  }

  onToolChange() {
    this.pointerDrag.active = false;
  }

  isHoveringEasterHotspot() {
    return false;
  }

  /** 给奶蛋施加一次超 Q 弹的弹簧冲量！ */
  _impulseJelly(squashDelta = -0.26, tiltDelta = 0, liftDelta = 0) {
    this.egg.squashVel += squashDelta * 18;
    this.egg.tiltVel += tiltDelta * 8;
    this.egg.liftVel += liftDelta;
  }

  onKeyAction() {
    // 键盘空格：温柔拍拍弹一弹（夜晚等同拍拍小夜灯！）
    this._handleGentleTap(this._lastCanvasW);
  }

  _hitTestEgg(x, y, extraMult = 1.0) {
    const e = this.egg;
    const baseH = this._getBaseHeight(this._lastCanvasW);
    const mult = viewport.hitMult() * extraMult;
    const cy = e.y - baseH * 0.46;
    const rx = baseH * 0.50 * this.plumpScale * mult;
    const ry = baseH * 0.56 * mult;
    const dx = (x - e.x) / (rx || 1);
    const dy = (y - cy) / (ry || 1);
    return dx * dx + dy * dy <= 1.15;
  }

  /** 🔮 外部提问条提交问题：奶蛋 QQ 弹弹歪头思考 1 秒后随机举 ✅ 或 ❌！ */
  askOracle(rawQuestion) {
    const clean = String(rawQuestion || "").trim().slice(0, 26);
    const q = clean || "今天会有好事发生吗？";
    const e = this.egg;
    const s = this._getSceneScale(this._lastCanvasW);

    this.oracle.question = q;
    this.oracle.answer = null;
    this.oracle.verdictText = "";
    this.oracle.bubbleAlpha = 1;

    e.state = "thinking";
    e.stateTimer = 1.05;
    e.pokeCount = 0;
    this._impulseJelly(-0.18, (Math.random() > 0.5 ? 1 : -1) * 0.42, -95 * s);
    this.audio.playJellySquish(0.6, true);
    this.habitat.spawnParticles(e.x, e.y - this._getBaseHeight(this._lastCanvasW) * 0.92, 6, "star");
    return { ok: true, question: q };
  }

  _handleGentleTap(w) {
    const e = this.egg;
    const s = this._getSceneScale(w);
    const baseH = this._getBaseHeight(w);
    this.didSquishFlag = true;

    // 🌙 夜晚轻拍：真实硅胶拍拍小夜灯 3 档逐级点亮（微亮 -> 暖亮 -> 满格夜光奶蛋 💡！）
    if (this.lastIsNight && e.state !== "cry" && e.state !== "thinking") {
      e.nightLightLevel = (e.nightLightLevel + 1) % 4;
      this._impulseJelly(-0.26, (Math.random() - 0.5) * 0.25, -80 * s);
      this.audio.playEggTap(e.nightLightLevel === 0 ? 4 : e.nightLightLevel);

      if (e.nightLightLevel === 1) {
        this.habitat.spawnFloatText(e.x, e.y - baseH * 1.04, "✨ 微光亮起…", "#fff2b2", 1.15);
        this.habitat.spawnParticles(e.x, e.y - baseH * 0.55, 6, "star");
      } else if (e.nightLightLevel === 2) {
        this.habitat.spawnFloatText(e.x, e.y - baseH * 1.04, "🌟 再轻拍一下…", "#ffe680", 1.15);
        this.habitat.spawnParticles(e.x, e.y - baseH * 0.55, 10, "star");
      } else if (e.nightLightLevel === 3) {
        this.didNightlightEggFlag = true;
        e.state = "idle";
        e.blushAlpha = 1;
        this.audio.playLullabyChime();
        this.habitat.spawnParticles(e.x, e.y - baseH * 0.58, 22, "star");
        this.habitat.spawnFloatText(e.x, e.y - baseH * 1.08, "💡 晚安小夜灯已点亮～", "#fff5b8", 1.85);
      } else {
        this.habitat.spawnFloatText(e.x, e.y - baseH * 1.04, "🌙 熄灯啦", "#cfe3ff", 1.0);
      }
      return;
    }

    // ☀️ 白天快戳：QQ 弹弹回弹；连续狂戳欺负它 -> 先举 ❌ 抗议 -> 再戳直接委屈哭哭！
    if (e.state === "thinking") return;
    e.pokeCount += 1;
    e.pokeDecay = 0;
    const dir = Math.random() > 0.5 ? 1 : -1;
    this._impulseJelly(-0.30, dir * 0.45, -105 * s);
    this.audio.playJellySquish(0.85, true);
    this.habitat.spawnParticles(e.x, e.y - 12 * s, 5, "straw");

    if (e.state === "cry") {
      this.audio.playEggCry();
      this.habitat.spawnFloatText(e.x, e.y - baseH * 1.04, "呜呜别戳了，快摸摸哄我…", "#d4f4ff", 1.3);
      return;
    }

    if (e.pokeCount === 2 || e.pokeCount === 3) {
      e.state = "protest";
      e.stateTimer = 1.6;
      this.audio.playOracleResult(false);
      this.habitat.spawnParticles(e.x + 42 * s, e.y - baseH * 0.52, 6, "no");
      this.habitat.spawnFloatText(
        e.x,
        e.y - baseH * 1.06,
        e.pokeCount === 2 ? "❌ 轻点戳嘛～" : "❌ 再戳要哭啦！",
        "#ffd0c2",
        1.15
      );
    } else if (e.pokeCount >= 4) {
      e.state = "cry";
      e.stateTimer = 14.0;
      e.comfortAccum = 0;
      e.pokeCount = 0;
      this.didCryFlag = true;
      this.audio.playEggCry();
      this.habitat.spawnParticles(e.x - 24 * s, e.y - baseH * 0.62, 6, "tear");
      this.habitat.spawnParticles(e.x + 24 * s, e.y - baseH * 0.62, 6, "tear");
      this.habitat.spawnFloatText(e.x, e.y - baseH * 1.08, "呜呜委屈哭了…（轻抚哄好它）", "#ccf2ff", 1.85);
    }
  }

  onPointerDown(pt, input, w = this._lastCanvasW, h = this._lastCanvasH) {
    this._lastCanvasW = w || this._lastCanvasW;
    this._lastCanvasH = h || this._lastCanvasH;
    const x = pt?.x ?? 0;
    const y = pt?.y ?? 0;
    const tool = input?.tool || "primary";

    if (!this._hitTestEgg(x, y, 1.18)) return;

    if (tool === "secondary") {
      // 🔮 问问奶蛋模式下直接点奶蛋，也可以顺手用当前输入或默认问题快速占卜一次！
      this.askOracle(this.oracle.question || "今天会有好事发生吗？");
      return;
    }

    // ✋ 捏捏手掌按住：瞬间产生柔软下压手感！
    this.pointerDrag.active = true;
    this.pointerDrag.startX = x;
    this.pointerDrag.startY = y;
    this.pointerDrag.lastX = x;
    this.pointerDrag.lastY = y;
    this.pointerDrag.holdTime = 0;
    this.pointerDrag.movedDist = 0;
    this.pointerDrag.playedSquish = false;

    this.egg.squashVel -= 3.8;
    this.audio.playJellySquish(0.45, false);
  }

  onPointerMove(pt, input, w = this._lastCanvasW, h = this._lastCanvasH, dist = 0) {
    this._lastCanvasW = w || this._lastCanvasW;
    this._lastCanvasH = h || this._lastCanvasH;
    if (!pt || input?.tool !== "primary" || !input.down || !this.pointerDrag.active) return;

    const e = this.egg;
    const s = this._getSceneScale(w);
    const baseH = this._getBaseHeight(w);
    this.pointerDrag.movedDist += dist;

    // 实时跟随手指产生超解压的硅胶果冻拉扯与按压形变！
    const dx = pt.x - this.pointerDrag.startX;
    const dy = pt.y - this.pointerDrag.startY;
    const targetSquash = clamp(1.0 - dy / (baseH * 1.35), 0.66, 1.24);
    const targetShear = clamp(dx / (baseH * 1.45), -0.34, 0.34);
    const targetTilt = clamp(dx / (baseH * 2.1), -0.22, 0.22);

    e.squashY += (targetSquash - e.squashY) * 0.36;
    e.shearX += (targetShear - e.shearX) * 0.34;
    e.tilt += (targetTilt - e.tilt) * 0.32;
    this.didSquishFlag = true;

    if (!this.pointerDrag.playedSquish && this.pointerDrag.movedDist > 20 * s) {
      this.pointerDrag.playedSquish = true;
      this.audio.playJellySquish(0.7, false);
    }

    // 温柔左右揉摸：平时冒爱心，哭哭态可直接温柔哄好触发「哄好小哭包」隐藏彩蛋！
    if (dist > 0.6 && dist < 44 * s) {
      e.blushAlpha = Math.min(1, e.blushAlpha + 0.08);
      if (e.state === "cry") {
        e.comfortAccum += dist * 0.0085;
        if (e.rubHeartCooldown <= 0) {
          this.habitat.spawnParticles(e.x, e.y - baseH * 0.92, 2, "heart");
          e.rubHeartCooldown = 0.32;
        }
        if (e.comfortAccum >= 1.0) {
          e.state = "happy_yes";
          e.stateTimer = 3.2;
          e.comfortAccum = 0;
          e.pokeCount = 0;
          this.didComfortEggFlag = true;
          this._impulseJelly(-0.24, 0.12, -130 * s);
          this.audio.playOracleResult(true);
          this.habitat.spawnParticles(e.x, e.y - baseH * 0.85, 16, "heart");
          this.habitat.spawnParticles(e.x, e.y - baseH * 0.65, 10, "yes");
          this.habitat.spawnFloatText(e.x, e.y - baseH * 1.08, "✅ 呜呜被哄好啦 ♥", "#fff4b8", 1.75);
        }
      } else if (e.rubHeartCooldown <= 0 && this.pointerDrag.holdTime > 0.25) {
        this.habitat.spawnParticles(e.x, e.y - baseH * 0.95, 2, "heart");
        e.rubHeartCooldown = 0.52;
      }
    }

    this.pointerDrag.lastX = pt.x;
    this.pointerDrag.lastY = pt.y;
  }

  _finishPointerDrag() {
    const d = this.pointerDrag;
    const e = this.egg;
    const s = this._getSceneScale(this._lastCanvasW);
    const wasQuickTap = d.holdTime < 0.24 && d.movedDist < 22 * s;
    d.active = false;

    if (wasQuickTap) {
      this._handleGentleTap(this._lastCanvasW);
    } else {
      // 捏完松手：超 Q 弹「duing~」果冻弹跳回弹！
      const deform = Math.abs(1 - e.squashY) + Math.abs(e.shearX);
      if (deform > 0.06) {
        this.didSquishFlag = true;
        e.squashVel += (1 - e.squashY) * 16 + 2.4;
        e.liftVel -= Math.min(180 * s, (75 + deform * 260) * s);
        this.audio.playJellySquish(clamp(deform * 2.1, 0.4, 1.0), true);
        this.habitat.spawnParticles(e.x, e.y - 10 * s, 5, "straw");
      }
    }
  }

  update(dt, input, w, h, isNight) {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    this._lastCanvasW = w;
    this._lastCanvasH = h;
    if (Boolean(isNight) !== this.lastIsNight) {
      this.setNightMode(Boolean(isNight));
    }
    this.habitat.update(safeDt, w, h);

    const e = this.egg;
    const s = this._getSceneScale(w);
    const baseH = this._getBaseHeight(w);
    const anchor = this.habitat.getNestAnchor();
    e.x = anchor.x;
    e.y = anchor.y;

    if (e.rubHeartCooldown > 0) e.rubHeartCooldown = Math.max(0, e.rubHeartCooldown - safeDt);
    if (e.tearCooldown > 0) e.tearCooldown = Math.max(0, e.tearCooldown - safeDt);
    e.blushAlpha = Math.max(0, e.blushAlpha - safeDt * 0.45);

    if (e.pokeCount > 0) {
      e.pokeDecay += safeDt;
      if (e.pokeDecay > 3.2) {
        e.pokeCount = 0;
        e.pokeDecay = 0;
      }
    }

    // 夜晚小夜灯亮度平滑插值（0 -> 0.30 -> 0.62 -> 1.0）
    const glowTargets = [0, 0.28, 0.60, 1.0];
    const targetGlow = this.lastIsNight ? glowTargets[e.nightLightLevel] || 0 : 0;
    e.glowMix += (targetGlow - e.glowMix) * Math.min(1, safeDt * 5.2);

    // 夜晚满格小夜灯持续飘出微弱治愈星光微粒
    if (this.lastIsNight && e.nightLightLevel === 3 && Math.random() < safeDt * 2.2) {
      this.habitat.spawnParticles(
        e.x + (Math.random() - 0.5) * 90 * s,
        e.y - baseH * (0.3 + Math.random() * 0.65),
        1,
        "star"
      );
    }

    // 手掌长按捏捏推进（静止长按也会慢慢被压扁得软糯可爱！）
    if (input.tool === "primary" && input.down && this.pointerDrag.active) {
      this.pointerDrag.holdTime += safeDt;
      if (this.pointerDrag.holdTime > 0.16 && this.pointerDrag.movedDist < 20 * s) {
        const pressTarget = clamp(1 - (this.pointerDrag.holdTime - 0.16) * 0.55, 0.72, 1.0);
        e.squashY += (pressTarget - e.squashY) * Math.min(1, safeDt * 12);
        this.didSquishFlag = true;
      }
      // 哭哭时轻按不动也能慢慢安抚
      if (e.state === "cry" && this.pointerDrag.holdTime > 0.25) {
        e.comfortAccum += safeDt * 0.55;
        if (e.comfortAccum >= 1.0) {
          e.state = "happy_yes";
          e.stateTimer = 3.2;
          e.comfortAccum = 0;
          this.didComfortEggFlag = true;
          this._impulseJelly(-0.22, 0.1, -120 * s);
          this.audio.playOracleResult(true);
          this.habitat.spawnParticles(e.x, e.y - baseH * 0.85, 16, "heart");
          this.habitat.spawnFloatText(e.x, e.y - baseH * 1.08, "✅ 呜呜被哄好啦 ♥", "#fff4b8", 1.75);
        }
      }
    } else if (this.pointerDrag.active && (!input.down || input.tool !== "primary")) {
      this._finishPointerDrag();
    }

    // === QQ 弹弹阻尼弹簧物理更新（核心软体质感！） ===
    if (!this.pointerDrag.active) {
      // 1. 垂直压缩弹簧（松手后产生清晰可感的 3~4 次果冻震颤！）
      const kSq = 215;
      const cSq = 8.2;
      e.squashVel += ((1.0 - e.squashY) * kSq - e.squashVel * cSq) * safeDt;
      e.squashY = clamp(e.squashY + e.squashVel * safeDt, 0.58, 1.38);

      // 2. 水平果冻剪切回弹
      const kSh = 170;
      const cSh = 7.4;
      e.shearVel += ((0 - e.shearX) * kSh - e.shearVel * cSh) * safeDt;
      e.shearX = clamp(e.shearX + e.shearVel * safeDt, -0.42, 0.42);

      // 3. 不倒翁左右摇晃回正
      const kTl = 145;
      const cTl = 6.2;
      e.tiltVel += ((0 - e.tilt) * kTl - e.tiltVel * cTl) * safeDt;
      e.tilt = clamp(e.tilt + e.tiltVel * safeDt, -0.35, 0.35);
    }

    // 4. 弹跳浮空重力与落窝软冲击
    if (e.liftY < 0 || e.liftVel < 0) {
      e.liftVel += 920 * s * safeDt;
      e.liftY += e.liftVel * safeDt;
      if (e.liftY >= 0) {
        const impact = Math.min(0.22, Math.abs(e.liftVel) / (780 * s));
        e.liftY = 0;
        e.liftVel = 0;
        if (impact > 0.05) {
          e.squashVel -= impact * 22;
        }
      }
    }

    // === 奶蛋状态机 ===
    switch (e.state) {
      case "thinking": {
        e.stateTimer -= safeDt;
        // 思考时萌萌地左右歪头 QQ 晃悠！
        e.tilt = Math.sin(this.habitat.time * 13) * 0.13;
        e.squashY = 1 + Math.sin(this.habitat.time * 18) * 0.045;
        if (e.stateTimer <= 0) {
          const isYes = Math.random() >= 0.5;
          this.oracle.answer = isYes ? "yes" : "no";
          this.oracle.verdictText = isYes ? "✅ 可以鸭！冲！" : "❌ 达咩哦！再想想～";
          e.state = isYes ? "oracle_yes" : "oracle_no";
          e.stateTimer = 7.2;
          this.didOracleFlag = true;
          this._impulseJelly(-0.28, isYes ? 0.18 : -0.18, -135 * s);
          this.audio.playOracleResult(isYes);
          this.habitat.spawnParticles(
            e.x + 48 * s,
            e.y - baseH * 0.55,
            14,
            isYes ? "yes" : "no"
          );
        }
        break;
      }

      case "oracle_yes":
      case "oracle_no": {
        e.stateTimer -= safeDt;
        if (e.stateTimer <= 0) {
          e.state = "idle";
          this.oracle.answer = null;
          this.oracle.verdictText = "";
        }
        break;
      }

      case "protest":
      case "happy_yes": {
        e.stateTimer -= safeDt;
        if (e.stateTimer <= 0) {
          e.state = "idle";
        }
        break;
      }

      case "cry": {
        e.stateTimer -= safeDt;
        // 委屈啜泣微抖 + 晶莹泪珠不断啪嗒滴落！
        if (e.tearCooldown <= 0) {
          e.tearCooldown = 0.24;
          const eyeOffX = 32 * s * this.sizeScale;
          const eyeY = e.y - baseH * 0.55;
          this.habitat.spawnParticles(e.x - eyeOffX, eyeY, 1, "tear");
          this.habitat.spawnParticles(e.x + eyeOffX, eyeY, 1, "tear");
        }
        if (e.stateTimer <= 0) {
          e.state = "idle";
          e.comfortAccum = 0;
        }
        break;
      }

      default:
        break;
    }

    // 问答气泡淡入淡出
    const showBubble = e.state === "thinking" || e.state === "oracle_yes" || e.state === "oracle_no";
    const targetBA = showBubble ? 1 : 0;
    this.oracle.bubbleAlpha += (targetBA - this.oracle.bubbleAlpha) * Math.min(1, safeDt * 7);
  }

  drawBackground(ctx, w, h) {
    this.habitat.drawBackground(ctx, w, h, this.egg.glowMix);
  }

  drawEntity(ctx, w, h) {
    const e = this.egg;
    const s = this._getSceneScale(w);
    const baseH = this._getBaseHeight(w);

    // 根据情绪与夜晚拍拍小夜灯状态选择原画贴图
    let key = "idle";
    if (e.state === "oracle_yes" || e.state === "happy_yes") key = "yes";
    else if (e.state === "oracle_no" || e.state === "protest") key = "no";
    else if (e.state === "cry") key = "cry";
    else if (this.lastIsNight && e.nightLightLevel === 3 && this.loaded.glow) key = "glow";

    const img = this.loaded[key] ? this.sprites[key] : this.sprites.idle;
    if (!img || !img.naturalWidth || !img.naturalHeight) return;

    const now = this.habitat.time;
    const breathY = 1 + Math.sin(now * 2.5) * 0.022;
    const cryShakeX = e.state === "cry" ? Math.sin(now * 26) * 2.2 * s : 0;

    // 体积守恒 QQ 弹弹缩放（压扁时横向自动鼓出，拉高时横向自然收窄！）
    const sy = e.squashY * breathY;
    const sx = (1 / Math.sqrt(clamp(sy, 0.55, 1.45))) * this.plumpScale;

    const aspect = img.naturalWidth / img.naturalHeight;
    // yes/no 举牌图稍微放大一点，让蛋体高度与 idle 完美一致！
    const heightMult = key === "yes" || key === "no" ? 1.06 : 1.0;
    const drawH = baseH * heightMult;
    const drawW = drawH * aspect;
    // yes/no 因为右侧伸出牌子，绘制中心略向右微偏以保持蛋体稳居草窝正中！
    const centerShiftX = key === "yes" || key === "no" ? drawW * 0.08 : 0;

    // 1. 草窝内柔和接地阴影（随弹跳高度柔和淡化）
    const liftRatio = clamp(-e.liftY / (140 * s), 0, 1);
    ctx.save();
    ctx.fillStyle = this.lastIsNight
      ? `rgba(8, 10, 22, ${(0.45 * (1 - liftRatio * 0.5) * (1 - e.glowMix * 0.6)).toFixed(3)})`
      : `rgba(68, 42, 12, ${(0.32 * (1 - liftRatio * 0.5)).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(
      e.x,
      e.y + 4 * s,
      drawW * 0.40 * sx * (1 - liftRatio * 0.25),
      15 * s * this.sizeScale,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();

    // 2. 夜晚小夜灯环绕蛋体的暖奶油光环（1~2 档微亮暖亮、3 档满格发光！）
    if (e.glowMix > 0.04) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const gx = e.x + cryShakeX;
      const gy = e.y + e.liftY - drawH * 0.46;
      const pulse = 0.95 + Math.sin(now * 3.1) * 0.05;
      const haloR = drawH * (0.85 + e.glowMix * 0.52) * pulse;
      const grad = ctx.createRadialGradient(gx, gy, drawH * 0.14, gx, gy, haloR);
      grad.addColorStop(0, `rgba(255, 246, 188, ${(0.68 * e.glowMix).toFixed(3)})`);
      grad.addColorStop(0.45, `rgba(255, 214, 104, ${(0.38 * e.glowMix).toFixed(3)})`);
      grad.addColorStop(1, "rgba(255, 180, 66, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(gx, gy, haloR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. 绘制 QQ 弹弹主角奶蛋（含弹簧缩放 + 弹性剪切 + 不倒翁摇摆！）
    ctx.save();
    ctx.translate(e.x + cryShakeX, e.y + e.liftY + 12 * s);
    ctx.rotate(e.tilt);
    ctx.transform(1, 0, e.shearX, 1, 0, 0);
    ctx.scale(sx, sy);

    if (e.glowMix > 0.08 && key !== "glow") {
      ctx.shadowColor = `rgba(255, 230, 128, ${(0.85 * e.glowMix).toFixed(3)})`;
      ctx.shadowBlur = (12 + 22 * e.glowMix) * s;
    }

    ctx.drawImage(img, -drawW * 0.5 + centerShiftX, -drawH, drawW, drawH);

    // 温柔轻抚时在圆脸蛋两侧浮现淡粉小腮红
    if (e.blushAlpha > 0.04 && key !== "cry") {
      ctx.fillStyle = `rgba(255, 134, 142, ${(e.blushAlpha * 0.34).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(-drawW * 0.24, -drawH * 0.66, drawW * 0.075, drawH * 0.042, 0, 0, Math.PI * 2);
      ctx.ellipse(drawW * 0.24, -drawH * 0.66, drawW * 0.075, drawH * 0.042, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 4. 叠加干草窝前缘草穗（同步叠合夜光暖晕），让奶蛋底部严丝合缝窝在蓬松干草里！
    this.habitat.drawNestFrontRim(ctx, w, h || this._lastCanvasH, e.glowMix);

    // 5. 🔮 问问奶蛋：头顶治愈奶油风提问 & 举牌结果气泡（可直接 📷 拍立得一起截进画面！）
    if (this.oracle.bubbleAlpha > 0.04 && this.oracle.question) {
      this._drawOracleBubble(ctx, w, s, baseH);
    }
  }

  _drawOracleBubble(ctx, w, s, baseH) {
    const e = this.egg;
    const alpha = clamp(this.oracle.bubbleAlpha, 0, 1);
    const isThinking = e.state === "thinking";
    const isYes = this.oracle.answer === "yes";
    const qText = `「${this.oracle.question}」`;
    const subText = isThinking ? "🤔 嗯… 让奶蛋想想…" : this.oracle.verdictText;

    ctx.save();
    ctx.globalAlpha = alpha;
    const fontScale = Math.max(0.84, s);
    ctx.font = `800 ${Math.round(14.5 * fontScale)}px "PingFang SC", sans-serif`;
    const qw = ctx.measureText(qText).width;
    ctx.font = `700 ${Math.round(13 * fontScale)}px "PingFang SC", sans-serif`;
    const sw = ctx.measureText(subText).width;

    const boxW = Math.min(w - 32, Math.max(qw, sw) + 36);
    const boxH = 56;
    const cx = clamp(e.x, boxW * 0.5 + 14, w - boxW * 0.5 - 14);
    const bob = Math.sin(this.habitat.time * 4.2) * 3 * s;
    const topY = Math.max(58, e.y - baseH * 1.18 - boxH + bob);

    // 气泡外框
    ctx.fillStyle = this.lastIsNight ? "rgba(24, 32, 52, 0.90)" : "rgba(255, 252, 244, 0.94)";
    ctx.strokeStyle = isThinking
      ? "rgba(234, 184, 62, 0.85)"
      : isYes
        ? "rgba(68, 196, 98, 0.92)"
        : "rgba(238, 96, 85, 0.92)";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(cx - boxW * 0.5, topY, boxW, boxH, 16);
    ctx.fill();
    ctx.stroke();

    // 底部小三角尖角指向奶蛋
    ctx.beginPath();
    ctx.moveTo(cx - 8, topY + boxH - 1);
    ctx.lineTo(cx, topY + boxH + 8);
    ctx.lineTo(cx + 8, topY + boxH - 1);
    ctx.closePath();
    ctx.fill();

    // 问题文字
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `800 ${Math.round(14.5 * fontScale)}px "PingFang SC", sans-serif`;
    ctx.fillStyle = this.lastIsNight ? "#fff5d6" : "#3a2a14";
    ctx.fillText(qText, cx, topY + 20);

    // 思考 / 举牌结论文字
    ctx.font = `700 ${Math.round(12.8 * fontScale)}px "PingFang SC", sans-serif`;
    ctx.fillStyle = isThinking
      ? this.lastIsNight ? "#ffd97d" : "#9c6d1c"
      : isYes
        ? this.lastIsNight ? "#7ff298" : "#248c3e"
        : this.lastIsNight ? "#ff9b8e" : "#cc3a2b";
    ctx.fillText(subText, cx, topY + 41);
    ctx.restore();
  }

  drawForeground(ctx, w) {
    this.habitat.drawForeground(ctx, w);
  }

  /** 🔮 问问奶蛋副工具光标：柔和悬浮的温暖小问号光珠 */
  drawSecondaryCursor(ctx, input) {
    const s = this._getSceneScale(this._lastCanvasW);
    const pulse = 1 + Math.sin(this.habitat.time * 5.2) * 0.08;
    ctx.save();
    ctx.translate(input.x, input.y);
    ctx.scale(pulse, pulse);
    const r = 18 * s;
    const g = ctx.createRadialGradient(-3 * s, -4 * s, 2, 0, 0, r);
    g.addColorStop(0, "#fff8d6");
    g.addColorStop(0.65, "#f7c443");
    g.addColorStop(1, "#df961a");
    ctx.fillStyle = g;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.4 * s;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#4a2c06";
    ctx.font = `900 ${Math.round(20 * s)}px "PingFang SC", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("?", 0, 1);
    ctx.restore();
  }
}
