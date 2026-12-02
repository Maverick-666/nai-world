import { loadImageWithRetry } from "../imgLoader.js";

/**
 * 奶虾阳光水草造景缸生态场景（Caridea nailongus · NO. 07）：
 * - 观察箱首张全水域 360° 悬浮游动场景 + 史上首次「一大一小双奶虾同缸」互动！
 * - 高清 ADA 自然风阳光水草虾缸实拍背景 (tank-day.webp) + 动态水波光斑 + 水草氧气泡 + 蓝眼泪深海夜灯模式
 * - 左下角白沙上的鲜红迷你小海星（隐藏彩蛋双击热区）
 * - 6 态真实 3D 奶虾手办级贴图驱动：
 *   待机悬浮 (idle) / 流线划水 (swim) / 揉背蜷成黄金虾仁球 (curl) / 紧抱绿藻片狂啃 (eat) / 竖须惊恐瞪眼 (scared) / 弹尾向后瞬移倒飞 (dash)
 * - 豪华双专属水下道具：
 *   1. 🟢 沉底绿藻片 (secondary)：撒入水中缓缓飘落，触发「双虾竞速抢藻片」，抢到的立刻抱片狂啃，按住悬空晃动逗虾转圈触发奶龙大笑
 *   2. 🕸️ 迷你绿纱小捞网 (tertiary)：靠近即刻触发双虾竖须惊恐并朝反方向「弹尾倒飞」满缸炸水泡，抄网围堵逗急眼触发奶龙大笑！
 */

function createSeededRandom(seed = 7070) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

class AquariumHabitat {
  constructor() {
    this.bgImage = new Image();
    this.bgLoaded = false;
    loadImageWithRetry(this.bgImage, "assets/images/tank-day.webp", {
      priority: "high",
      onLoad: () => {
        this.bgLoaded = true;
      },
    });

    this.drawRect = { x: 0, y: 0, w: 1, h: 1 };
    this.time = 0;
    this.waterPulse = 0.5;
    this.targetNight = 0;
    this.nightMix = 0;

    this.starfishHover = false;
    this.starfishGlow = 0;

    // 实时上升气泡、绿色藻屑、水下点击波纹
    this.bubbles = [];
    this.crumbs = [];
    this.ripples = [];
    this.ambientBubbleTimer = 0.4;

    // 水下微尘（白昼）与梦幻蓝眼泪夜光浮游点（月夜）
    const rand = createSeededRandom(7731);
    this.plankton = Array.from({ length: 28 }, () => ({
      u: rand(),
      v: 0.1 + rand() * 0.78,
      r: 1.3 + rand() * 1.9,
      spd: 0.008 + rand() * 0.012,
      phase: rand() * Math.PI * 2,
    }));
  }

  setNightMode(isNight) {
    this.targetNight = isNight ? 1 : 0;
  }

  uvToCanvas(u, v) {
    return {
      x: this.drawRect.x + u * this.drawRect.w,
      y: this.drawRect.y + v * this.drawRect.h,
    };
  }

  canvasToUV(x, y) {
    return {
      u: (x - this.drawRect.x) / (this.drawRect.w || 1),
      v: (y - this.drawRect.y) / (this.drawRect.h || 1),
    };
  }

  /** 左下角白沙上的鲜红迷你小海星双击彩蛋热区（精准对齐 tank-day.webp） */
  getStarfishHitCircle() {
    const p = this.uvToCanvas(0.178, 0.864);
    return { x: p.x, y: p.y, r: Math.min(this.drawRect.w, this.drawRect.h) * 0.056 };
  }

  /** 全水域 360° 自由游动范围（从清澈水面下方到洁白河沙底床上方） */
  clampToTank(x, y, canvasW, canvasH, margin = 68) {
    const uv = this.canvasToUV(x, y);
    const u = Math.max(0.10, Math.min(0.90, uv.u));
    const v = Math.max(0.18, Math.min(0.81, uv.v));
    const p = this.uvToCanvas(u, v);
    return {
      x: Math.max(margin, Math.min(canvasW - margin, p.x)),
      y: Math.max(canvasH * 0.17, Math.min(canvasH * 0.83, p.y)),
    };
  }

  /** 获取水缸底床沙面高度（用于沉底绿藻片落点） */
  getSandFloorY(canvasH) {
    return Math.min(canvasH - 28, this.uvToCanvas(0.5, 0.84).y);
  }

  spawnBubbleBurst(x, y, count = 6, spread = 24, fast = false) {
    for (let i = 0; i < count; i++) {
      this.bubbles.push({
        x: x + (Math.random() - 0.5) * spread,
        y: y + (Math.random() - 0.5) * spread * 0.7,
        vx: (Math.random() - 0.5) * (fast ? 95 : 26),
        vy: -(fast ? 52 : 34) - Math.random() * (fast ? 68 : 42),
        r: (fast ? 2.6 : 2.0) + Math.random() * 4.2,
        wobble: Math.random() * Math.PI * 2,
        age: 0,
        life: 1.5 + Math.random() * 1.4,
      });
    }
    if (this.bubbles.length > 110) {
      this.bubbles.splice(0, this.bubbles.length - 110);
    }
  }

  spawnAlgaeCrumbs(x, y, count = 5) {
    for (let i = 0; i < count; i++) {
      this.crumbs.push({
        x: x + (Math.random() - 0.5) * 16,
        y: y + (Math.random() - 0.5) * 12,
        vx: (Math.random() - 0.5) * 44,
        vy: -14 + Math.random() * 34,
        r: 1.8 + Math.random() * 2.2,
        age: 0,
        life: 0.75 + Math.random() * 0.5,
        color: Math.random() > 0.35 ? "#4C8C2B" : "#78B844",
      });
    }
  }

  spawnRipple(x, y, maxR = 54) {
    this.ripples.push({ x, y, r: 6, maxR, age: 0, life: 0.65 });
    if (this.ripples.length > 12) this.ripples.shift();
  }

  update(dt, pointerX, pointerY) {
    this.time += dt;
    this.waterPulse = 0.5 + 0.5 * Math.sin(this.time * 0.65);
    this.nightMix += (this.targetNight - this.nightMix) * Math.min(1, dt * 4.5);

    const sf = this.getStarfishHitCircle();
    this.starfishHover = Math.hypot(pointerX - sf.x, pointerY - sf.y) <= sf.r;
    this.starfishGlow += ((this.starfishHover ? 1 : 0) - this.starfishGlow) * Math.min(1, dt * 8);

    // 水草与沉木自然冒出的微氧气泡
    this.ambientBubbleTimer -= dt;
    if (this.ambientBubbleTimer <= 0) {
      this.ambientBubbleTimer = 0.45 + Math.random() * 0.75;
      const fromRight = Math.random() > 0.42;
      const pt = fromRight
        ? this.uvToCanvas(0.76 + (Math.random() - 0.5) * 0.14, 0.74)
        : this.uvToCanvas(0.12 + (Math.random() - 0.5) * 0.08, 0.72);
      this.spawnBubbleBurst(pt.x, pt.y, 1 + (Math.random() > 0.6 ? 1 : 0), 10, false);
    }

    for (const p of this.plankton) {
      p.u += p.spd * dt;
      if (p.u > 1.06) p.u = -0.06;
    }

    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.age += dt;
      b.vx *= Math.pow(0.25, dt);
      b.x += (b.vx + Math.sin(this.time * 4.2 + b.wobble) * 14) * dt;
      b.y += b.vy * dt;
      if (b.age >= b.life || b.y < 14) this.bubbles.splice(i, 1);
    }

    for (let i = this.crumbs.length - 1; i >= 0; i--) {
      const c = this.crumbs[i];
      c.age += dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vx *= 0.94;
      c.vy = Math.min(32, c.vy + 28 * dt);
      if (c.age >= c.life) this.crumbs.splice(i, 1);
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.age += dt;
      rp.r = 6 + (rp.age / rp.life) * rp.maxR;
      if (rp.age >= rp.life) this.ripples.splice(i, 1);
    }
  }

  _computeCoverRect(w, h) {
    const imgW = this.bgLoaded ? this.bgImage.naturalWidth : 1366;
    const imgH = this.bgLoaded ? this.bgImage.naturalHeight : 768;
    const scale = Math.max(w / imgW, h / imgH);
    const dw = imgW * scale;
    const dh = imgH * scale;
    this.drawRect = { x: (w - dw) * 0.5, y: (h - dh) * 0.5, w: dw, h: dh };
  }

  drawBackground(ctx, w, h) {
    this._computeCoverRect(w, h);
    if (this.bgLoaded) {
      ctx.drawImage(this.bgImage, this.drawRect.x, this.drawRect.y, this.drawRect.w, this.drawRect.h);
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#66c2c8");
      g.addColorStop(1, "#2f7a7c");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }

    // 迷你红海星悬停微光提示
    if (this.starfishGlow > 0.02) {
      const sf = this.getStarfishHitCircle();
      ctx.save();
      const rg = ctx.createRadialGradient(sf.x, sf.y, 4, sf.x, sf.y, sf.r * 1.55);
      rg.addColorStop(0, `rgba(255, 240, 198, ${0.5 * this.starfishGlow})`);
      rg.addColorStop(1, "rgba(255, 240, 198, 0)");
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(sf.x, sf.y, sf.r * 1.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 水下涟漪波纹
    if (this.ripples.length > 0) {
      ctx.save();
      for (const rp of this.ripples) {
        const a = Math.max(0, 1 - rp.age / rp.life);
        ctx.strokeStyle = `rgba(224, 252, 255, ${a * 0.52})`;
        ctx.lineWidth = 2.0 * a;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawForegroundLighting(ctx, w, h) {
    // 飘散绿色藻屑
    if (this.crumbs.length > 0) {
      ctx.save();
      for (const c of this.crumbs) {
        ctx.globalAlpha = Math.max(0, 1 - c.age / c.life) * 0.9;
        ctx.fillStyle = c.color;
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 晶莹上升的水下气泡群
    if (this.bubbles.length > 0) {
      ctx.save();
      for (const b of this.bubbles) {
        const t = b.age / b.life;
        const a = t < 0.12 ? t / 0.12 : Math.max(0, 1 - (t - 0.12) / 0.88);
        ctx.globalAlpha = a * 0.82;
        const g = ctx.createRadialGradient(b.x - b.r * 0.32, b.y - b.r * 0.32, 0.4, b.x, b.y, b.r);
        g.addColorStop(0, "rgba(255, 255, 255, 0.94)");
        g.addColorStop(0.55, "rgba(202, 246, 255, 0.28)");
        g.addColorStop(1, "rgba(170, 236, 252, 0.65)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.68)";
        ctx.lineWidth = 0.85;
        ctx.stroke();
      }
      ctx.restore();
    }

    // 白昼摇曳的水下阳光丁达尔光柱
    const dayAlpha = Math.max(0, 1 - this.nightMix * 1.25);
    if (dayAlpha > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const rays = [
        { x0: w * 0.14, x1: w * 0.42, width: w * 0.12, ph: 0 },
        { x0: w * 0.32, x1: w * 0.64, width: w * 0.14, ph: 1.7 },
        { x0: w * 0.56, x1: w * 0.82, width: w * 0.10, ph: 3.1 },
      ];
      for (const r of rays) {
        const sway = Math.sin(this.time * 0.85 + r.ph) * 26;
        const pulse = (0.055 + 0.028 * Math.sin(this.time * 1.15 + r.ph)) * dayAlpha;
        const grad = ctx.createLinearGradient(r.x0, 0, r.x1 + sway, h * 0.9);
        grad.addColorStop(0, `rgba(232, 255, 246, ${pulse})`);
        grad.addColorStop(0.65, `rgba(182, 246, 242, ${pulse * 0.42})`);
        grad.addColorStop(1, "rgba(182, 246, 242, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(r.x0 - r.width * 0.45, 0);
        ctx.lineTo(r.x0 + r.width * 0.45, 0);
        ctx.lineTo(r.x1 + sway + r.width * 0.78, h * 0.92);
        ctx.lineTo(r.x1 + sway - r.width * 0.65, h * 0.92);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 月夜深海蓝紫水族夜灯 + 漂浮呼吸蓝眼泪浮游微光点！
    if (this.nightMix > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = `rgba(22, 54, 96, ${this.nightMix * 0.76})`;
      ctx.fillRect(0, 0, w, h);

      ctx.globalCompositeOperation = "source-over";
      const vig = ctx.createRadialGradient(w * 0.5, h * 0.48, w * 0.2, w * 0.5, h * 0.48, w * 0.74);
      vig.addColorStop(0, "rgba(6, 18, 36, 0)");
      vig.addColorStop(1, `rgba(4, 12, 28, ${this.nightMix * 0.5})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);

      // 梦幻蓝眼泪夜光微粒
      ctx.globalCompositeOperation = "screen";
      for (const p of this.plankton) {
        const px = p.u * w;
        const py = (p.v + Math.sin(this.time * 0.95 + p.phase) * 0.03) * h;
        const glow = (0.3 + 0.7 * Math.pow(0.5 + 0.5 * Math.sin(this.time * 1.9 + p.phase), 2)) * this.nightMix;
        const rg = ctx.createRadialGradient(px, py, 0.4, px, py, p.r * 4.5);
        rg.addColorStop(0, `rgba(142, 248, 255, ${glow * 0.9})`);
        rg.addColorStop(0.45, `rgba(64, 198, 255, ${glow * 0.4})`);
        rg.addColorStop(1, "rgba(42, 148, 255, 0)");
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(px, py, p.r * 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

/**
 * 真实 3D 6 态全水域自由游动奶虾实体（支持双虾同缸实例化：大奶虾 + 小奶虾！）
 */
class NaiShrimp {
  constructor(habitat, audio, sprites, config = {}) {
    this.habitat = habitat;
    this.audio = audio;
    this.sprites = sprites;

    this.id = config.id || "big";
    this.sizeMult = config.sizeMult || 1.0; // 大奶虾 1.0，小奶虾 0.76
    this.pitchMult = config.pitchMult || 1.0;

    this.x = config.x || 440;
    this.y = config.y || 310;
    this.vx = 0;
    this.vy = 0;
    this.targetX = null;
    this.targetY = null;

    this.sizeLevel = 5;
    this.plumpLevel = 5;

    // 6 张原图均朝左 (-1)，支持丝滑水平翻转朝右 (+1)
    this.facing = config.facing || -1;
    this.facingScale = this.facing;

    // 状态机: idle | swimming | curled | eating | teasing | scared | dashing
    this.state = "idle";
    this.stateTimer = 0;
    this.idleNextSwim = 2.0 + Math.random() * 2.4;

    this.time = Math.random() * 8;
    this.swimPitch = 0;
    this.nibbleTimer = 0;
    this.dashCooldown = 0;
    this.bubbleTimer = 0.6;

    // 软胶果冻弹性弹簧
    this.squishX = 1;
    this.squishY = 1;
    this.squishVx = 0;
    this.squishVy = 0;

    this.recentPokes = [];
    this.soundCd = 0;
  }

  setPosition(x, y) {
    this.x = x;
    this.y = y;
  }

  getScale(canvasW) {
    const base = Math.min(1.08, Math.max(0.62, canvasW / 940));
    return base * (0.68 + (this.sizeLevel / 10) * 0.68) * this.sizeMult;
  }

  getPlumpFactor() {
    return 0.84 + (this.plumpLevel / 10) * 0.34;
  }

  getCurrentPoseKey() {
    if (this.state === "dashing") return "dash";
    if (this.state === "scared") return "scared";
    if (this.state === "eating") return "eat";
    if (this.state === "curled") return "curl";
    if (this.state === "swimming" || this.state === "teasing") return "swim";
    return "idle";
  }

  hitTestBody(px, py, canvasW) {
    const s = this.getScale(canvasW);
    const rx = (this.state === "swimming" ? 96 : 82) * s;
    const ry = (this.state === "swimming" ? 56 : 82) * s;
    const dx = (px - this.x) / rx;
    const dy = (py - this.y) / ry;
    return dx * dx + dy * dy <= 1.05;
  }

  /** 经典虾类「弹尾倒飞（Caridoid Escape）」：朝远离威胁的反方向高速弹射并喷出漩涡气泡！ */
  triggerTailDash(threatX, threatY, canvasW, canvasH) {
    const s = this.getScale(canvasW);
    let dx = this.x - threatX;
    let dy = this.y - threatY;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) {
      dx = Math.random() > 0.5 ? 1 : -1;
      dy = -0.35;
    } else {
      dx /= dist;
      dy /= dist;
    }
    // 如果太靠近边界，则朝画布中心弹飞避免撞墙卡死
    if (this.x < canvasW * 0.22 && dx < 0) dx = Math.abs(dx) + 0.5;
    if (this.x > canvasW * 0.78 && dx > 0) dx = -Math.abs(dx) - 0.5;
    if (this.y < canvasH * 0.24 && dy < 0) dy = Math.abs(dy) + 0.4;
    if (this.y > canvasH * 0.74 && dy > 0) dy = -Math.abs(dy) - 0.4;

    const norm = Math.hypot(dx, dy) || 1;
    dx /= norm;
    dy /= norm;

    // 真实弹尾倒飞：头部朝向威胁方向，身体向反方向极速倒飞！
    this.facing = dx >= 0 ? -1 : 1;
    this.vx = dx * 520 * s;
    this.vy = dy * 420 * s;
    this.state = "dashing";
    this.stateTimer = 0;
    this.targetX = null;
    this.targetY = null;
    this.dashCooldown = 0.55;
    this.squishVx -= 2.8;
    this.squishVy += 2.6;

    this.habitat.spawnBubbleBurst(this.x, this.y, 12, 34, true);
    this.habitat.spawnRipple(this.x, this.y, 68 * s);
    if (this.audio.playShrimpDash) {
      this.audio.playShrimpDash(this.pitchMult);
    } else {
      this.audio.playBubble();
    }
  }

  onPoke(px, py, canvasW, canvasH) {
    const now = performance.now();
    this.recentPokes.push(now);
    this.recentPokes = this.recentPokes.filter((t) => now - t < 1600);

    this.squishVx += 2.4;
    this.squishVy -= 2.6;
    this.habitat.spawnBubbleBurst(this.x, this.y, 4, 18, false);

    // 戳尾巴或连戳 2 次 -> 直接触发爆笑「弹尾倒飞 "咻——！"」
    if (this.recentPokes.length >= 2) {
      this.triggerTailDash(px, py, canvasW, canvasH);
      return 18;
    }

    if (this.soundCd <= 0) {
      this.audio.playBubble();
      this.soundCd = 0.35;
    }
    return 6;
  }

  startEatWafer() {
    this.state = "eating";
    this.stateTimer = 0;
    this.nibbleTimer = 0.1;
    this.targetX = null;
    this.targetY = null;
    this.vx *= 0.25;
    this.vy *= 0.25;
    this.squishVx += 1.9;
    this.squishVy -= 2.0;
    if (this.audio.playAlgaeNibble) this.audio.playAlgaeNibble(this.pitchMult);
  }

  swimTo(px, py, canvasW, canvasH) {
    if (this.state === "eating" || this.state === "dashing" || this.state === "scared") return;
    const cl = this.habitat.clampToTank(px, py, canvasW, canvasH);
    this.targetX = cl.x;
    this.targetY = cl.y;
    if (Math.abs(cl.x - this.x) > 10) {
      this.facing = cl.x >= this.x ? 1 : -1;
    }
    this.state = "swimming";
    this.stateTimer = 0;
  }

  update(dt, input, wafers, buddy, canvasW, canvasH, isNight) {
    let provGain = 0;
    const s = this.getScale(canvasW);
    this.time += dt;
    this.stateTimer += dt;
    this.soundCd = Math.max(0, this.soundCd - dt);
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.bubbleTimer -= dt;

    // 丝滑转身
    this.facingScale += (this.facing - this.facingScale) * Math.min(1, dt * 10);

    // 软胶弹簧回弹
    const k = 148;
    const damp = 12;
    this.squishVx += ((1 - this.squishX) * k - this.squishVx * damp) * dt;
    this.squishVy += ((1 - this.squishY) * k - this.squishVy * damp) * dt;
    this.squishX += this.squishVx * dt;
    this.squishY += this.squishVy * dt;

    // 柔和的双虾个体防重叠推力（让一大一小两只奶虾自然保持优雅距离）
    if (buddy && this.state !== "eating" && this.state !== "curled") {
      const bdx = this.x - buddy.x;
      const bdy = this.y - buddy.y;
      const bDist = Math.hypot(bdx, bdy);
      const minGap = 115 * s;
      if (bDist > 1 && bDist < minGap) {
        const push = ((minGap - bDist) / minGap) * 140 * dt;
        this.x += (bdx / bDist) * push;
        this.y += (bdy / bDist) * push;
      }
    }

    // === 道具 3：迷你绿色水族小捞网惊吓追逃逻辑！===
    if (input.tool === "tertiary" && input.active && this.state !== "dashing") {
      const netDist = Math.hypot(input.x - this.x, input.y - this.y);
      if (netDist < 155 * s && this.dashCooldown <= 0) {
        if (this.state !== "scared") {
          this.state = "scared";
          this.stateTimer = 0;
          this.facing = input.x >= this.x ? 1 : -1;
          this.habitat.spawnBubbleBurst(this.x, this.y, 5, 22, false);
          if (this.soundCd <= 0) {
            this.audio.playBubble();
            this.soundCd = 0.28;
          }
        }
        // 被捞网直接贴脸扣住或吓满 0.24 秒 -> 立刻弹尾倒飞逃窜！
        if (netDist < 72 * s || this.stateTimer > 0.24) {
          this.triggerTailDash(input.x, input.y, canvasW, canvasH);
          provGain += input.down || netDist < 76 * s ? 20 : 11;
        }
        return provGain;
      }
    }

    // === 状态：弹尾向后高速倒飞！（带流体减速与尾流气泡）===
    if (this.state === "dashing") {
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.vx *= Math.pow(0.055, dt);
      this.vy *= Math.pow(0.055, dt);
      const cl = this.habitat.clampToTank(this.x, this.y, canvasW, canvasH);
      this.x = cl.x;
      this.y = cl.y;
      if (this.bubbleTimer <= 0) {
        this.habitat.spawnBubbleBurst(this.x - this.facing * 26 * s, this.y, 2, 16, true);
        this.bubbleTimer = 0.06;
      }
      if (this.stateTimer > 0.56) {
        this.state = "idle";
        this.stateTimer = 0;
      }
      return provGain;
    }

    // === 状态：竖须惊恐短暂定格 ===
    if (this.state === "scared") {
      if (this.stateTimer > 0.42) {
        this.state = "idle";
        this.stateTimer = 0;
      }
      return provGain;
    }

    // === 状态：双爪紧抱绿藻片满足狂啃 ===
    if (this.state === "eating") {
      this.nibbleTimer -= dt;
      this.y += Math.sin(this.time * 4.5) * 8 * dt;
      if (this.nibbleTimer <= 0) {
        this.nibbleTimer = 0.34 + Math.random() * 0.14;
        if (this.audio.playAlgaeNibble) this.audio.playAlgaeNibble(this.pitchMult);
        this.squishVx += 1.15;
        this.squishVy -= 1.25;
        this.habitat.spawnAlgaeCrumbs(this.x + this.facing * 32 * s, this.y + 8 * s, 4);
        if (Math.random() < 0.55) {
          this.habitat.spawnBubbleBurst(this.x + this.facing * 24 * s, this.y - 12 * s, 1, 10, false);
        }
      }
      if (this.stateTimer > 2.65) {
        this.state = "idle";
        this.stateTimer = 0;
      }
      return provGain;
    }

    // === 道具 2：按住绿藻片在水中晃动不撒手（双虾同时绕圈抢食！）===
    const isTeasing =
      input.tool === "secondary" &&
      input.down &&
      input.active &&
      Math.hypot(input.x - this.x, input.y - this.y) < 280 * s;

    if (isTeasing) {
      this.state = "teasing";
      const dx = input.x - this.x;
      const dy = input.y - this.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (Math.abs(dx) > 12) this.facing = dx >= 0 ? 1 : -1;
      if (dist > 54 * s) {
        const spd = 210 * s;
        this.vx = (dx / dist) * spd;
        this.vy = (dy / dist) * spd;
        const cl = this.habitat.clampToTank(this.x + this.vx * dt, this.y + this.vy * dt, canvasW, canvasH);
        this.x = cl.x;
        this.y = cl.y;
      }
      this.swimPitch += (Math.max(-0.32, Math.min(0.32, (dy / dist) * 0.32)) - this.swimPitch) * Math.min(1, dt * 8);
      if (this.bubbleTimer <= 0) {
        this.habitat.spawnBubbleBurst(this.x, this.y, 1, 14, false);
        this.bubbleTimer = 0.25;
      }
      provGain += dt * 22;
      return provGain;
    } else if (this.state === "teasing") {
      this.state = "idle";
    }

    // === 道具 1：写实人手按住揉虾背 -> 舒服蜷成「黄金虾仁球」飘在水中吐泡泡！===
    const onBody = input.active && this.hitTestBody(input.x, input.y, canvasW);
    if (input.tool === "primary" && input.down && onBody) {
      if (this.state !== "curled") {
        this.state = "curled";
        this.stateTimer = 0;
        this.squishVx += 2.0;
        this.squishVy -= 2.2;
        this.habitat.spawnBubbleBurst(this.x, this.y - 16 * s, 3, 20, false);
        if (this.soundCd <= 0) {
          this.audio.playBubble();
          this.soundCd = 0.6;
        }
      }
      this.targetX = null;
      this.squishX += (1.07 - this.squishX) * Math.min(1, dt * 10);
      this.squishY += (0.91 - this.squishY) * Math.min(1, dt * 10);
      if (input.speed > 560) {
        provGain += dt * 36;
      } else if (this.bubbleTimer <= 0) {
        this.habitat.spawnBubbleBurst(this.x, this.y - 18 * s, 1, 14, false);
        this.bubbleTimer = 0.55;
      }
      return provGain;
    } else if (this.state === "curled") {
      this.state = "idle";
      this.stateTimer = 0;
      this.squishVy += 1.4;
    }

    // === 追逐水中下沉或落底的绿藻片（双虾竞速抢食！）===
    if (wafers.length > 0) {
      let nearest = wafers[0];
      let bestD = Infinity;
      for (const wf of wafers) {
        const d = Math.hypot(wf.x - this.x, wf.y - this.y);
        if (d < bestD) {
          bestD = d;
          nearest = wf;
        }
      }
      if (bestD < 52 * s) {
        const idx = wafers.indexOf(nearest);
        if (idx >= 0) wafers.splice(idx, 1);
        this.startEatWafer();
        return provGain;
      } else {
        this.targetX = nearest.x;
        this.targetY = nearest.y;
        this.state = "swimming";
      }
    }

    // === 360° 全水域丝滑划水游动 ===
    if (this.state === "swimming" && this.targetX !== null && this.targetY !== null) {
      const dx = this.targetX - this.x;
      const dy = this.targetY - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 14) {
        this.targetX = null;
        this.targetY = null;
        this.state = "idle";
        this.stateTimer = 0;
      } else {
        const speed = (isNight ? 105 : 168) * (this.id === "small" ? 1.12 : 1.0) * s;
        const step = Math.min(dist, speed * dt);
        this.vx = (dx / dist) * speed;
        this.vy = (dy / dist) * speed;
        if (Math.abs(dx) > 10) this.facing = dx >= 0 ? 1 : -1;
        const cl = this.habitat.clampToTank(
          this.x + (dx / dist) * step,
          this.y + (dy / dist) * step,
          canvasW,
          canvasH
        );
        this.x = cl.x;
        this.y = cl.y;
        const desiredPitch = Math.max(-0.34, Math.min(0.34, (dy / dist) * 0.36));
        this.swimPitch += (desiredPitch - this.swimPitch) * Math.min(1, dt * 8);
        if (this.bubbleTimer <= 0) {
          this.habitat.spawnBubbleBurst(this.x - this.facing * 36 * s, this.y, 1, 12, false);
          this.bubbleTimer = 0.36 + Math.random() * 0.25;
        }
      }
      return provGain;
    }

    // === 闲暇水中轻盈悬浮呼吸 & 自主换水层巡游 ===
    this.state = "idle";
    this.swimPitch += (0 - this.swimPitch) * Math.min(1, dt * 5);
    this.idleNextSwim -= dt;
    if (this.idleNextSwim <= 0) {
      this.idleNextSwim = isNight ? 4.5 + Math.random() * 4.5 : 2.6 + Math.random() * 3.8;
      const nx = canvasW * (0.18 + Math.random() * 0.64);
      const ny = canvasH * (0.24 + Math.random() * 0.48);
      this.swimTo(nx, ny, canvasW, canvasH);
    }

    return provGain;
  }

  /** 绘制真实 3D 6 态悬浮奶虾（含水下轻盈浮力起伏、随游向俯仰倾角与底床远影） */
  draw(ctx, canvasW, canvasH) {
    const s = this.getScale(canvasW);
    const plump = this.getPlumpFactor();
    const poseKey = this.getCurrentPoseKey();
    const img = this.sprites[poseKey];
    const floatBob = Math.sin(this.time * (this.id === "small" ? 2.8 : 2.1)) * 6.5 * s;
    const breath = Math.sin(this.time * 2.5) * 0.016;

    // 1. 投射在下方白沙底床上的柔和浮影（离沙越近越清晰，越靠近水面越淡！）
    const floorY = this.habitat.getSandFloorY(canvasH);
    const heightAboveSand = Math.max(0, floorY - this.y);
    const heightRatio = Math.max(0.18, 1 - heightAboveSand / (canvasH * 0.72));
    ctx.save();
    ctx.translate(this.x + 8 * s, floorY);
    const shRx = 62 * s * (0.85 + (1 - heightRatio) * 0.45);
    const sg = ctx.createRadialGradient(0, 0, 6 * s, 0, 0, shRx);
    sg.addColorStop(0, `rgba(24, 62, 66, ${0.28 * heightRatio})`);
    sg.addColorStop(0.65, `rgba(24, 62, 66, ${0.1 * heightRatio})`);
    sg.addColorStop(1, "rgba(24, 62, 66, 0)");
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(0, 0, shRx, 15 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. 真实 3D 奶虾主体（原图朝左 -1，故用 -facingScale 水平翻转）
    ctx.save();
    ctx.translate(this.x, this.y + floatBob);
    const extraRot =
      poseKey === "curl"
        ? Math.sin(this.time * 3.2) * 0.12
        : poseKey === "scared"
        ? Math.sin(this.time * 34) * 0.08
        : poseKey === "eat"
        ? Math.sin(this.time * 10) * 0.04
        : this.swimPitch * (this.facingScale >= 0 ? 1 : -1);
    ctx.rotate(extraRot);
    const plumpX = 1 + (plump - 1) * 0.3;
    const plumpY = 1 + (plump - 1) * 0.25;
    ctx.scale(
      -this.facingScale * this.squishX * plumpX * (1 + breath),
      this.squishY * plumpY * (1 - breath)
    );

    if (img && img.complete && img.naturalWidth > 0) {
      const aspect = img.naturalWidth / img.naturalHeight;
      let targetW = 190 * s;
      if (poseKey === "swim") {
        targetW = 224 * s;
      } else if (poseKey === "curl") {
        targetW = 166 * s;
      } else if (poseKey === "dash") {
        targetW = 208 * s;
      } else if (poseKey === "scared") {
        targetW = 168 * s;
      }
      const drawW = targetW;
      const drawH = drawW / aspect;
      ctx.drawImage(img, -drawW * 0.5, -drawH * 0.52, drawW, drawH);
    }

    ctx.restore();
  }
}

/**
 * 奶虾阳光水草缸双虾完整场景（一大一小双奶虾 + 🟢绿藻片 + 🕸️迷你小捞网）
 */
export class ShrimpScene {
  constructor(audio) {
    this.id = "shrimp";
    this.audio = audio;
    this.habitat = new AquariumHabitat();

    // 共享 6 张真实 3D 奶虾姿态贴图（零重复下载！）
    this.sprites = {};
    for (const name of ["idle", "swim", "curl", "eat", "scared", "dash"]) {
      const img = new Image();
      img.src = `assets/images/shrimp-${name}.webp`;
      this.sprites[name] = img;
    }

    // 史上首次双虾同缸：大奶虾 + 小奶虾！
    this.shrimps = [
      new NaiShrimp(this.habitat, audio, this.sprites, { id: "big", sizeMult: 1.0, pitchMult: 1.0, facing: -1 }),
      new NaiShrimp(this.habitat, audio, this.sprites, { id: "small", sizeMult: 0.76, pitchMult: 1.24, facing: 1 }),
    ];

    this.wafers = [];
    this.lastStarfishTap = 0;

    this.meta = {
      tag: "NAI FIELD GUIDE · NO. 07",
      name: "奶虾（双虾缸）",
      latin: "Caridea nailongus",
      desc: "栖息于阳光通透的 ADA 水草造景虾缸。首次实现一大一小两只奶虾同缸 360° 悬浮畅游，长须飘逸、扇尾弹射如飞。",
      tips: [
        { label: "360° 游动 / 揉虾球：", text: "点击水里任意高度，大小奶虾会结伴吐着气泡游过去；按住揉背会舒服得蜷成脸红「黄金虾仁球」；快戳两下触发弹尾倒飞！" },
        { label: "沉底绿藻片：", text: "切到绿藻片工具撒进水里，看大小奶虾竞速俯冲抢藻片抱食狂啃！按住悬在水中晃动可同时逗两只虾转圈。" },
        { label: "迷你小捞网：", text: "切到绿纱小捞网靠近它们，立刻吓得大长须直竖、双虾齐发「弹尾倒飞」满缸炸水泡！疯狂围堵可直接破功大笑。" },
        { label: "深海蓝眼泪夜灯：", text: "点右上角月亮切夜晚，开启梦幻深海蓝紫水族夜灯，水中漂浮星星点点蓝眼泪微光。" },
      ],
      warn: "景观奇遇：点击左下角白沙鲜红小海星会吐出彩虹气泡柱让双虾冲浪；捞网围堵或晃藻片可触发双虾爆笑。",
      sizeTitle: "双虾体格",
      scaleLabel: "体格",
      plumpLabel: "饱满",
      secondaryToolLabel: "沉底螺旋藻片投喂与逗虾模式",
      secondaryToolTitle: "撒绿藻片（双虾抢食）",
      tertiaryToolLabel: "迷你绿纱水族小捞网抓虾模式",
      tertiaryToolTitle: "迷你小捞网（抓虾大作战）",
      photoCaption: "奶虾 Caridea nailongus · 阳光水草双虾缸",
      photoLaughCaption: "奶虾 · 罕见第四面墙破功实录",
      dayTag: "SUNLIT AQUASCAPE",
      nightTag: "BIOLUME TANK",
    };
  }

  init(w, h) {
    this.shrimps[0].setPosition(w * 0.44, h * 0.48);
    this.shrimps[1].setPosition(w * 0.64, h * 0.36);
  }

  onResize(prevW, prevH, w, h) {
    if (prevW > 0 && prevH > 0) {
      for (const sh of this.shrimps) {
        sh.setPosition((sh.x / prevW) * w, (sh.y / prevH) * h);
      }
      for (const wf of this.wafers) {
        wf.x = (wf.x / prevW) * w;
        wf.y = (wf.y / prevH) * h;
      }
    }
  }

  setNightMode(isNight) {
    this.habitat.setNightMode(isNight);
  }

  setSizeParams(scaleLevel, plumpLevel) {
    for (const sh of this.shrimps) {
      sh.sizeLevel = scaleLevel;
      sh.plumpLevel = plumpLevel;
    }
  }

  getSizeParams() {
    return { scale: this.shrimps[0].sizeLevel, plump: this.shrimps[0].plumpLevel };
  }

  onToolChange() {}

  getEntityPosition() {
    return { x: this.shrimps[0].x, y: this.shrimps[0].y };
  }

  isHoveringEasterHotspot() {
    return this.habitat.starfishHover;
  }

  getAmbienceMetric() {
    return this.habitat.waterPulse;
  }

  spawnEasterBurst(x, y, isStart) {
    this.habitat.spawnBubbleBurst(x, y, isStart ? 24 : 16, 48, true);
    if (!isStart && this.audio.playShrimpDash) {
      this.audio.playShrimpDash(1.0);
    }
  }

  onPointerDown(p, input, canvasW, canvasH, easterEgg, propShow) {
    // 左下角白沙鲜红小海星：吐出彩虹气泡柱，双奶虾顺着气泡流冲浪翻跟头！
    const sf = this.habitat.getStarfishHitCircle();
    if (Math.hypot(p.x - sf.x, p.y - sf.y) <= sf.r * 1.25) {
      if (easterEgg.active) return;
      const res = propShow?.trigger("shrimp", sf.x, sf.y, canvasW, canvasH, {
        x: this.shrimps[0].x,
        y: this.shrimps[0].y,
      });
      this.audio.playBubble();
      this.habitat.spawnBubbleBurst(sf.x, sf.y - 8, 12, 26, true);
      if (res) {
        for (let i = 0; i < this.shrimps.length; i++) {
          this.shrimps[i].swimTo(res.focusX + (i === 0 ? -18 : 26), res.focusY + i * 24, canvasW, canvasH);
        }
      }
      return;
    }

    if (easterEgg.active) return;

    if (input.tool === "primary") {
      // 检查是否点中任意一只奶虾（优先靠前的那只）
      let hitShrimp = null;
      for (const sh of this.shrimps) {
        if (sh.hitTestBody(p.x, p.y, canvasW)) {
          hitShrimp = sh;
          break;
        }
      }
      if (hitShrimp) {
        const gain = hitShrimp.onPoke(p.x, p.y, canvasW, canvasH);
        easterEgg.addProvocation(gain, hitShrimp.x, hitShrimp.y, (bx, by, start) =>
          this.spawnEasterBurst(bx, by, start)
        );
      } else {
        // 点水里任意高度 -> 激发温柔水波纹，召唤一大一小两只奶虾结伴游来！
        this.habitat.spawnRipple(p.x, p.y, 44);
        this.habitat.spawnBubbleBurst(p.x, p.y, 3, 12, false);
        this.audio.playBubble();
        this.shrimps[0].swimTo(p.x - 32, p.y + 8, canvasW, canvasH);
        this.shrimps[1].swimTo(p.x + 42, p.y - 18, canvasW, canvasH);
      }
    } else if (input.tool === "secondary") {
      // 绿藻片工具：直接点中奶虾就立刻塞进它怀里啃；点水中则撒下一颗摇曳沉底的绿藻片触发双虾抢食！
      let fedDirectly = false;
      for (const sh of this.shrimps) {
        if (sh.state !== "eating" && sh.hitTestBody(p.x, p.y, canvasW)) {
          sh.startEatWafer();
          fedDirectly = true;
          break;
        }
      }
      if (!fedDirectly) {
        this.wafers.push({
          x: p.x,
          y: p.y,
          phase: Math.random() * Math.PI * 2,
          landed: false,
          rot: (Math.random() - 0.5) * 0.5,
        });
        if (this.wafers.length > 5) this.wafers.shift();
        this.habitat.spawnRipple(p.x, p.y, 36);
        this.audio.playBubble();
      }
    } else if (input.tool === "tertiary") {
      // 小捞网点击猛捞：如果附近有奶虾直接吓到弹尾倒飞！
      this.habitat.spawnRipple(p.x, p.y, 62);
      this.habitat.spawnBubbleBurst(p.x, p.y, 6, 28, true);
      if (this.audio.playWaterSwish) this.audio.playWaterSwish();
      for (const sh of this.shrimps) {
        if (Math.hypot(p.x - sh.x, p.y - sh.y) < 195 * sh.getScale(canvasW)) {
          sh.triggerTailDash(p.x, p.y, canvasW, canvasH);
          easterEgg.addProvocation(18, sh.x, sh.y, (bx, by, start) => this.spawnEasterBurst(bx, by, start));
        }
      }
    }
  }

  onPointerMove() {}

  onKeyAction(canvasW, easterEgg) {
    if (!easterEgg.active) {
      const sh = this.shrimps[0];
      sh.triggerTailDash(sh.x - 40, sh.y, canvasW, 600);
      easterEgg.addProvocation(16, sh.x, sh.y, (bx, by, start) => this.spawnEasterBurst(bx, by, start));
    }
  }

  update(dt, input, canvasW, canvasH, isNight, easterEgg) {
    this.habitat.update(dt, input.x, input.y);

    // 更新水中缓慢飘落的绿藻片物理
    const floorY = this.habitat.getSandFloorY(canvasH);
    for (const wf of this.wafers) {
      if (!wf.landed) {
        wf.y += 58 * dt;
        wf.x += Math.sin(this.habitat.time * 3.4 + wf.phase) * 26 * dt;
        wf.rot = Math.sin(this.habitat.time * 3.4 + wf.phase) * 0.25;
        if (wf.y >= floorY - 6) {
          wf.y = floorY - 6;
          wf.landed = true;
          wf.rot = 0;
        }
      }
    }

    if (!easterEgg.active) {
      let totalGain = 0;
      for (let i = 0; i < this.shrimps.length; i++) {
        const sh = this.shrimps[i];
        const buddy = this.shrimps[1 - i];
        totalGain += sh.update(dt, input, this.wafers, buddy, canvasW, canvasH, isNight);
      }
      if (totalGain > 0) {
        easterEgg.addProvocation(totalGain, this.shrimps[0].x, this.shrimps[0].y, (bx, by, start) =>
          this.spawnEasterBurst(bx, by, start)
        );
      }
    }
  }

  drawBackground(ctx, w, h) {
    this.habitat.drawBackground(ctx, w, h);

    // 绘制水中下沉或落在白沙上的墨绿色螺旋藻片
    for (const wf of this.wafers) {
      this._drawWaferGraphic(ctx, wf.x, wf.y, 0.92, wf.rot, wf.landed);
    }
  }

  drawEntity(ctx, w, h) {
    // 按深度（小奶虾靠后、大奶虾靠前）自然分层绘制双虾！
    const ordered = [...this.shrimps].sort((a, b) => a.y - b.y);
    for (const sh of ordered) {
      sh.draw(ctx, w, h || w * 0.625);
    }
  }

  /** 绘制圆润厚实的墨绿螺旋藻片光标 */
  drawSecondaryCursor(ctx, input) {
    const tilt = input.down ? -0.2 : 0.08;
    this._drawWaferGraphic(ctx, input.x, input.y, 1.05, tilt, false);
  }

  /** 绘制水族店经典绿色细纱迷你小捞网光标 */
  drawTertiaryCursor(ctx, input) {
    const x = input.x;
    const y = input.y;
    const tilt = input.down ? -0.34 : -0.14;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);

    // 细长金属白绿握柄（向右下延伸）
    ctx.strokeStyle = "rgba(18, 52, 56, 0.25)";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(22, 16);
    ctx.lineTo(86, 62);
    ctx.stroke();

    const handleG = ctx.createLinearGradient(18, 12, 82, 58);
    handleG.addColorStop(0, "#38985C");
    handleG.addColorStop(0.55, "#257042");
    handleG.addColorStop(1, "#184C2C");
    ctx.strokeStyle = handleG;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(18, 13);
    ctx.lineTo(82, 58);
    ctx.stroke();

    // 绿色细纱兜网（微透明网格质感）
    ctx.fillStyle = "rgba(92, 206, 128, 0.28)";
    ctx.beginPath();
    ctx.roundRect(-24, -18, 46, 36, 9);
    ctx.fill();

    // 精致网格纹理
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-24, -18, 46, 36, 9);
    ctx.clip();
    ctx.strokeStyle = "rgba(42, 136, 74, 0.42)";
    ctx.lineWidth = 0.9;
    for (let gx = -20; gx <= 20; gx += 6) {
      ctx.beginPath();
      ctx.moveTo(gx, -18);
      ctx.lineTo(gx, 18);
      ctx.stroke();
    }
    for (let gy = -14; gy <= 14; gy += 6) {
      ctx.beginPath();
      ctx.moveTo(-24, gy);
      ctx.lineTo(22, gy);
      ctx.stroke();
    }
    ctx.restore();

    // 捞网绿色外框
    ctx.strokeStyle = "#2D8A4E";
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.roundRect(-24, -18, 46, 36, 9);
    ctx.stroke();

    ctx.restore();
  }

  _drawWaferGraphic(ctx, x, y, scale, rot, onSand) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(scale, scale);

    ctx.fillStyle = onSand ? "rgba(26, 62, 58, 0.34)" : "rgba(20, 56, 58, 0.2)";
    ctx.beginPath();
    ctx.ellipse(2, onSand ? 5 : 9, 13, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 藻片侧面厚度
    ctx.fillStyle = "#224614";
    ctx.beginPath();
    ctx.ellipse(0, 2.5, 12, 7.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // 藻片顶面墨绿颗粒感
    const g = ctx.createRadialGradient(-3, -2, 1, 0, 0, 13);
    g.addColorStop(0, "#5C9834");
    g.addColorStop(0.65, "#36691E");
    g.addColorStop(1, "#214612");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // 细微藻片颗粒高光点
    ctx.fillStyle = "rgba(176, 224, 122, 0.45)";
    ctx.beginPath();
    ctx.arc(-4, -1.5, 1.4, 0, Math.PI * 2);
    ctx.arc(3.5, 1.2, 1.2, 0, Math.PI * 2);
    ctx.arc(1, -2.5, 1.0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawForeground(ctx, w, h) {
    this.habitat.drawForegroundLighting(ctx, w, h);
  }
}
