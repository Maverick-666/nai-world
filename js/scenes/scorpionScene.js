import { loadImageWithRetry } from "../imgLoader.js";

/**
 * 奶蝎金色大漠生态场景（Scorpio nailongus · NO. 05）：
 * - 高清写实撒哈拉落日大漠实拍背景 (desert-day.webp) + 暖金风沙微尘 ↔ 蓝调沙漠星空与流星
 * - 左下角半埋金沙的赤红沙漠水晶簇（隐藏彩蛋双击热区）
 * - 6 态真实 3D 奶蝎手办级贴图驱动：
 *   待机 (idle) / 疾走爬行 (walk) / 眯眼晒太阳 (happy) / 皱眉举钳甩尾防御 (sting) / 大钳夹烤面包虫吃 (eat) / 赛博青绿生物荧光 (glow)
 * - 豪华双专属道具：
 *   1. UV 紫外线手电筒 (secondary)：紫光光束扫过瞬间激活全身青绿生物荧光（夜晚超震撼！），持续照眼逗弄触发奶龙大笑
 *   2. 爬宠长镊子夹烤面包虫 (tertiary)：点击投喂切入大钳夹虫咔嚓啃食，按住悬空晃动逗蝎扑虫触发奶龙大笑
 */

function createSeededRandom(seed = 5050) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

class DesertHabitat {
  constructor() {
    this.bgImage = new Image();
    this.bgLoaded = false;
    loadImageWithRetry(this.bgImage, "assets/images/desert-day.webp", {
      priority: "high",
      onLoad: () => {
        this.bgLoaded = true;
      },
    });

    this.rockImage = new Image();
    this.rockLoaded = false;
    loadImageWithRetry(this.rockImage, "assets/images/desert-rock-hide.webp", {
      priority: "auto",
      onLoad: () => {
        this.rockLoaded = true;
      },
    });
    this.rockShake = 0;

    this.drawRect = { x: 0, y: 0, w: 1, h: 1 };
    this.time = 0;
    this.breezePhase = 0.5;
    this.targetNight = 0;
    this.nightMix = 0;

    this.crystalHover = false;
    this.crystalGlow = 0;

    // 沙漠双排蝎足印、细沙拖痕、扬沙颗粒、荧光粒子
    this.footprints = [];
    this.sandTrails = [];
    this.particles = [];

    // 白昼随风飘过的金色细沙微尘
    const rand = createSeededRandom(8842);
    this.windMotes = Array.from({ length: 24 }, () => ({
      u: rand(),
      v: 0.25 + rand() * 0.65,
      len: 10 + rand() * 18,
      spd: 0.045 + rand() * 0.05,
      phase: rand() * Math.PI * 2,
    }));

    // 沙漠蓝调星夜繁星与偶发流星
    this.stars = Array.from({ length: 58 }, () => ({
      u: rand(),
      v: rand() * 0.38,
      r: 0.9 + rand() * 1.5,
      phase: rand() * Math.PI * 2,
      spd: 1.3 + rand() * 2.4,
    }));
    this.shootingStar = null;
    this.nextShootingStar = 3.2;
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

  /** 左下角赤红沙漠水晶簇隐藏彩蛋双击热区（精准对齐 desert-day.webp） */
  getCrystalHitCircle() {
    const p = this.uvToCanvas(0.236, 0.77);
    return { x: p.x, y: p.y, r: Math.min(this.drawRect.w, this.drawRect.h) * 0.062 };
  }

  /** 大漠凹槽处的天然藏身大石块与石穴开口指标（精准坐落于 desert-day.webp 中央沙凹槽） */
  getBoulderMetrics() {
    const center = this.uvToCanvas(0.56, 0.53);
    const w = this.drawRect.w * 0.255;
    const h = w * (542 / 933);
    const mouth = this.uvToCanvas(0.585, 0.568);
    return {
      cx: center.x,
      cy: center.y,
      w,
      h,
      baseY: center.y + h * 0.27,
      mouthX: mouth.x,
      mouthY: mouth.y,
      hideTriggerRadius: Math.max(195, w * 1.15),
      lureRadius: Math.max(125, w * 0.68),
    };
  }

  /** 将奶蝎活动限制在开阔金色沙漠平地与砂岩台面（绕开左下角红水晶，允许贴近大石穴洞口） */
  clampToDesert(x, y, canvasW, canvasH, margin = 82) {
    const uv = this.canvasToUV(x, y);
    let u = Math.max(0.16, Math.min(0.84, uv.u));
    let v = Math.max(0.50, Math.min(0.86, uv.v));
    if (Math.hypot(u - 0.236, v - 0.77) < 0.095) {
      u = u >= 0.236 ? 0.33 : 0.16;
    }
    const p = this.uvToCanvas(u, v);
    return {
      x: Math.max(margin, Math.min(canvasW - margin, p.x)),
      y: Math.max(canvasH * 0.48, Math.min(canvasH - 36, p.y)),
    };
  }

  addFootprint(x, y, r = 3.8) {
    this.footprints.push({ x, y, r, age: 0, life: 11 });
    if (this.footprints.length > 130) this.footprints.shift();
  }

  addTailTrail(x1, y1, x2, y2) {
    this.sandTrails.push({ x1, y1, x2, y2, age: 0, life: 9.5 });
    if (this.sandTrails.length > 90) this.sandTrails.shift();
  }

  spawnSandBurst(x, y, count = 12, colorMode = "sand") {
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * 0.1 - Math.random() * Math.PI * 0.8;
      const spd = 42 + Math.random() * 105;
      let color = Math.random() > 0.4 ? "#E8C37B" : "#C99652";
      if (colorMode === "uv") {
        color = Math.random() > 0.35 ? "#3CFCE0" : "#9E7BFF";
      } else if (colorMode === "crumb") {
        color = Math.random() > 0.3 ? "#F2B642" : "#D68224";
      }
      this.particles.push({
        x: x + (Math.random() - 0.5) * 32,
        y: y + (Math.random() - 0.5) * 14,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 16,
        r: (colorMode === "uv" ? 2.4 : 2.2) + Math.random() * 2.8,
        age: 0,
        life: 0.55 + Math.random() * 0.4,
        color,
        glow: colorMode === "uv",
      });
    }
  }

  update(dt, pointerX, pointerY) {
    this.time += dt;
    this.breezePhase = 0.5 + 0.5 * Math.sin(this.time * 0.58);
    this.nightMix += (this.targetNight - this.nightMix) * Math.min(1, dt * 4.5);
    if (this.rockShake > 0) this.rockShake = Math.max(0, this.rockShake - dt * 4.2);

    const cry = this.getCrystalHitCircle();
    this.crystalHover = Math.hypot(pointerX - cry.x, pointerY - cry.y) <= cry.r;
    this.crystalGlow += ((this.crystalHover ? 1 : 0) - this.crystalGlow) * Math.min(1, dt * 8);

    for (const m of this.windMotes) {
      m.u += m.spd * dt;
      if (m.u > 1.08) m.u = -0.08;
    }

    if (this.nightMix > 0.48) {
      if (this.shootingStar) {
        this.shootingStar.age += dt;
        if (this.shootingStar.age >= this.shootingStar.life) this.shootingStar = null;
      } else {
        this.nextShootingStar -= dt;
        if (this.nextShootingStar <= 0) {
          this.nextShootingStar = 4.2 + Math.random() * 6.0;
          this.shootingStar = {
            u0: 0.16 + Math.random() * 0.56,
            v0: 0.04 + Math.random() * 0.14,
            du: 0.18 + Math.random() * 0.12,
            dv: 0.08 + Math.random() * 0.05,
            age: 0,
            life: 0.68,
          };
        }
      }
    }

    for (let i = this.footprints.length - 1; i >= 0; i--) {
      this.footprints[i].age += dt;
      if (this.footprints[i].age >= this.footprints[i].life) this.footprints.splice(i, 1);
    }

    for (let i = this.sandTrails.length - 1; i >= 0; i--) {
      this.sandTrails[i].age += dt;
      if (this.sandTrails[i].age >= this.sandTrails[i].life) this.sandTrails.splice(i, 1);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.glow ? -45 : 300) * dt;
      if (p.age >= p.life) this.particles.splice(i, 1);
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

  drawBackground(ctx, w, h, uvBeam) {
    this._computeCoverRect(w, h);
    if (this.bgLoaded) {
      ctx.drawImage(this.bgImage, this.drawRect.x, this.drawRect.y, this.drawRect.w, this.drawRect.h);
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#e9be80");
      g.addColorStop(1, "#c8924d");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }

    // 沙漠双排蝎足印与尾尖拖沙细痕
    if (this.sandTrails.length > 0) {
      ctx.save();
      ctx.lineCap = "round";
      for (const tr of this.sandTrails) {
        const a = Math.max(0, 1 - tr.age / tr.life);
        ctx.strokeStyle = `rgba(116, 76, 36, ${a * a * 0.22})`;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(tr.x1, tr.y1);
        ctx.lineTo(tr.x2, tr.y2);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (this.footprints.length > 0) {
      ctx.save();
      for (const fp of this.footprints) {
        const a = Math.max(0, 1 - fp.age / fp.life);
        ctx.fillStyle = `rgba(104, 66, 30, ${a * a * 0.34})`;
        ctx.beginPath();
        ctx.ellipse(fp.x, fp.y, fp.r * 1.2, fp.r * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // UV 紫外线手电筒打在沙面上的迷幻紫光光斑（照射到红水晶还会激发红宝石荧光！）
    if (uvBeam && uvBeam.active) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const r = uvBeam.radius;
      const strength = this.nightMix > 0.3 ? 0.56 : 0.36;
      const g = ctx.createRadialGradient(uvBeam.x, uvBeam.y, r * 0.08, uvBeam.x, uvBeam.y, r);
      g.addColorStop(0, `rgba(162, 108, 255, ${strength})`);
      g.addColorStop(0.55, `rgba(114, 58, 238, ${strength * 0.52})`);
      g.addColorStop(1, "rgba(88, 32, 200, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(uvBeam.x, uvBeam.y, r, r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 赤红沙漠水晶悬停或被 UV 照射时的红宝石微光
    const cry = this.getCrystalHitCircle();
    const uvOnCry = uvBeam && uvBeam.active && Math.hypot(uvBeam.x - cry.x, uvBeam.y - cry.y) < uvBeam.radius * 0.9;
    const glowAmt = Math.max(this.crystalGlow, uvOnCry ? 0.95 : 0);
    if (glowAmt > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const rg = ctx.createRadialGradient(cry.x, cry.y - 6, 4, cry.x, cry.y - 6, cry.r * 1.65);
      rg.addColorStop(0, uvOnCry ? `rgba(255, 92, 148, ${0.58 * glowAmt})` : `rgba(255, 224, 178, ${0.46 * glowAmt})`);
      rg.addColorStop(1, "rgba(255, 92, 148, 0)");
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(cry.x, cry.y - 6, cry.r * 1.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  /** 绘制大漠沙凹槽里的写实遮蔽大石块（带自然接触影、洞口暗影与沙面微融） */
  drawBoulder(ctx) {
    if (!this.rockLoaded || !this.rockImage.naturalWidth) return;
    const bm = this.getBoulderMetrics();
    const shakeX = this.rockShake > 0 ? Math.sin(this.time * 52) * 3.5 * this.rockShake : 0;

    ctx.save();
    ctx.translate(bm.cx + shakeX, bm.cy);

    // 1. 贴合沙漠斜阳方向的真实落地接触阴影
    ctx.save();
    ctx.translate(10, bm.h * 0.26);
    const sg = ctx.createRadialGradient(0, 0, bm.w * 0.14, 0, 0, bm.w * 0.56);
    sg.addColorStop(0, "rgba(74, 42, 16, 0.52)");
    sg.addColorStop(0.65, "rgba(74, 42, 16, 0.2)");
    sg.addColorStop(1, "rgba(74, 42, 16, 0)");
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(0, 0, bm.w * 0.56, bm.h * 0.22, 0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. 写实撒哈拉砂岩大石块本体
    ctx.drawImage(this.rockImage, -bm.w * 0.5, -bm.h * 0.68, bm.w, bm.h);

    // 3. 底部轻微风沙过渡柔光，让石脚自然埋进沙凹槽里
    const sandBlend = ctx.createLinearGradient(0, bm.h * 0.14, 0, bm.h * 0.34);
    sandBlend.addColorStop(0, "rgba(214, 166, 98, 0)");
    sandBlend.addColorStop(1, "rgba(196, 146, 82, 0.26)");
    ctx.fillStyle = sandBlend;
    ctx.beginPath();
    ctx.ellipse(0, bm.h * 0.27, bm.w * 0.44, bm.h * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawForegroundLighting(ctx, w, h, uvBeam) {
    // 扬起的沙粒 / 烤面包虫碎屑 / 赛博荧光微粒
    if (this.particles.length > 0) {
      ctx.save();
      for (const p of this.particles) {
        const a = Math.max(0, 1 - p.age / p.life);
        ctx.globalAlpha = a * (p.glow ? 0.95 : 0.82);
        if (p.glow) {
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 10;
        } else {
          ctx.shadowBlur = 0;
        }
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 白昼暖金大漠微风流沙丝带
    const dayAlpha = Math.max(0, 1 - this.nightMix * 1.2);
    if (dayAlpha > 0.02) {
      ctx.save();
      for (const m of this.windMotes) {
        const x = m.u * w;
        const y = (m.v + Math.sin(this.time * 1.6 + m.phase) * 0.014) * h;
        const a = (0.16 + 0.12 * Math.sin(this.time * 2.2 + m.phase)) * dayAlpha;
        ctx.strokeStyle = `rgba(255, 238, 194, ${a})`;
        ctx.lineWidth = 1.2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + m.len, y - 1.5);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 沙漠蓝调深邃星夜滤镜 + 璀璨繁星 + 偶发流星
    if (this.nightMix > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = `rgba(28, 42, 92, ${this.nightMix * 0.82})`;
      ctx.fillRect(0, 0, w, h);

      ctx.globalCompositeOperation = "source-over";
      const skyDark = ctx.createLinearGradient(0, 0, 0, h * 0.48);
      skyDark.addColorStop(0, `rgba(8, 12, 34, ${this.nightMix * 0.72})`);
      skyDark.addColorStop(1, "rgba(10, 16, 42, 0)");
      ctx.fillStyle = skyDark;
      ctx.fillRect(0, 0, w, h * 0.48);

      for (const st of this.stars) {
        const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(this.time * st.spd + st.phase));
        ctx.fillStyle = `rgba(232, 244, 255, ${tw * this.nightMix * 0.92})`;
        ctx.beginPath();
        ctx.arc(st.u * w, st.v * h, st.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (this.shootingStar) {
        const ss = this.shootingStar;
        const t = ss.age / ss.life;
        const hx = (ss.u0 + ss.du * t) * w;
        const hy = (ss.v0 + ss.dv * t) * h;
        const tx = (ss.u0 + ss.du * Math.max(0, t - 0.32)) * w;
        const ty = (ss.v0 + ss.dv * Math.max(0, t - 0.32)) * h;
        const a = Math.sin(t * Math.PI) * this.nightMix;
        const grad = ctx.createLinearGradient(tx, ty, hx, hy);
        grad.addColorStop(0, "rgba(255, 252, 232, 0)");
        grad.addColorStop(1, `rgba(255, 252, 232, ${a * 0.95})`);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.1;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(hx, hy);
        ctx.stroke();
      }
      ctx.restore();
    }

    // UV 手电筒顶层紫罗兰柔光晕（夜晚模式下营造绝美探照光锥！）
    if (uvBeam && uvBeam.active) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const r = uvBeam.radius * 0.88;
      const alpha = this.nightMix > 0.3 ? 0.32 : 0.16;
      const g = ctx.createRadialGradient(uvBeam.x, uvBeam.y, 6, uvBeam.x, uvBeam.y, r);
      g.addColorStop(0, `rgba(176, 128, 255, ${alpha})`);
      g.addColorStop(0.65, `rgba(116, 62, 240, ${alpha * 0.35})`);
      g.addColorStop(1, "rgba(92, 36, 210, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(uvBeam.x, uvBeam.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

/**
 * 真实 3D 6 态驱动奶蝎实体（Scorpio nailongus）
 */
class NaiScorpion {
  constructor(habitat, audio) {
    this.habitat = habitat;
    this.audio = audio;

    this.sprites = {};
    for (const name of ["idle", "walk", "happy", "sting", "eat", "glow"]) {
      const img = new Image();
      img.src = `assets/images/scorpion-${name}.webp`;
      this.sprites[name] = img;
    }

    this.x = 520;
    this.y = 420;
    this.targetX = null;
    this.targetY = null;

    this.sizeLevel = 5;
    this.plumpLevel = 5;

    // 6 张原图均为 3/4 朝右 (+1)，支持丝滑水平转身朝左 (-1)
    this.facing = 1;
    this.facingScale = 1;

    // 状态机: idle | walking | petted | stinging | eating | teasing
    this.state = "idle";
    this.stateTimer = 0;
    this.idleNextAction = 3.4;

    this.time = 0;
    this.walkPhase = 0;
    this.stepAccum = 0;
    this.crunchTimer = 0;

    // UV 荧光激活度 0..1（紫光一照平滑点亮赛博青绿生物荧光！）
    this.uvGlow = 0;
    this.wasUvLit = false;
    this.uvSparkTimer = 0;

    // 软胶果冻弹性弹簧
    this.squishX = 1;
    this.squishY = 1;
    this.squishVx = 0;
    this.squishVy = 0;
    this.tilt = 0;

    this.recentPokes = [];
    this.soundCd = 0;
  }

  setPosition(x, y) {
    this.x = x;
    this.y = y;
  }

  getScale(canvasW) {
    const base = Math.min(1.12, Math.max(0.64, canvasW / 920));
    return base * (0.68 + (this.sizeLevel / 10) * 0.68);
  }

  getPlumpFactor() {
    return 0.84 + (this.plumpLevel / 10) * 0.34;
  }

  getCurrentPoseKey() {
    if (this.state === "eating") return "eat";
    if (this.state === "stinging" || this.state === "teasing") return "sting";
    if (this.state === "petted") return "happy";
    if (this.state === "walking") {
      return Math.sin(this.walkPhase) > -0.15 ? "walk" : "idle";
    }
    return "idle";
  }

  getBodyCenter(s) {
    return { x: this.x, y: this.y - 84 * s };
  }

  /** 分区命中检测：tail（头顶弯弧大尾针）| body（头部与钳身） */
  hitTestPart(px, py, canvasW) {
    const s = this.getScale(canvasW);
    const c = this.getBodyCenter(s);
    const lx = (px - c.x) * this.facingScale; // >0 为前脸与钳子, <0 为后背与毒尾
    const ly = py - c.y;

    // 头顶偏后方弯曲的高翘大毒尾热区
    if (lx > -96 * s && lx < 16 * s && ly > -128 * s && ly < -26 * s) {
      return "tail";
    }
    const dx = lx / (108 * s);
    const dy = (ly - 8 * s) / (86 * s);
    if (dx * dx + dy * dy <= 1.05) {
      return "body";
    }
    return null;
  }

  onPoke(px, py, canvasW) {
    const part = this.hitTestPart(px, py, canvasW);
    if (!part) return 0;

    const now = performance.now();
    this.recentPokes.push(now);
    this.recentPokes = this.recentPokes.filter((t) => now - t < 1700);

    this.squishVx += 2.5;
    this.squishVy -= 2.8;

    // 缺德戳尾针，或者连戳 3 下 -> 立刻高举双钳 + 怒眉甩尾「虚晃一蛰」！
    if (part === "tail" || this.recentPokes.length >= 3) {
      this.startStingDefense();
      return part === "tail" ? 20 : 24;
    }

    if (this.soundCd <= 0) {
      this.audio.playSquish(0.7);
      this.soundCd = 0.42;
    }
    return 5;
  }

  startStingDefense() {
    this.state = "stinging";
    this.stateTimer = 0;
    this.targetX = null;
    this.targetY = null;
    this.squishVx -= 2.4;
    this.squishVy += 2.6;
    if (this.audio.playScorpionSting) {
      this.audio.playScorpionSting();
    } else {
      this.audio.playClack();
    }
    this.habitat.spawnSandBurst(this.x, this.y, 10, "sand");
  }

  /** 爬虫空镊子触碰奶蝎：离大石头很近时咻地钻进石头底下消失；在空旷处则立刻举钳反抗！ */
  pokeWithTweezers(px, py, canvasW) {
    if (this.state === "hiddenUnderRock" || this.state === "enteringRock" || this.state === "emergingRock") {
      return 0;
    }
    const bm = this.habitat.getBoulderMetrics();
    const distToRock = Math.hypot(this.x - bm.mouthX, this.y - bm.mouthY);
    if (distToRock <= bm.hideTriggerRadius) {
      this.state = "enteringRock";
      this.stateTimer = 0;
      this.hideProgress = 0;
      this.hideStartX = this.x;
      this.hideStartY = this.y;
      this.facing = bm.mouthX >= this.x ? 1 : -1;
      this.targetX = null;
      this.targetY = null;
      this.habitat.spawnSandBurst(this.x, this.y, 12, "sand");
      if (this.audio.playScorpionStep) this.audio.playScorpionStep();
      return 6;
    }
    // 空旷区域被镊子碰：怒眉高举双钳甩尾反抗！
    this.facing = px >= this.x ? 1 : -1;
    this.startStingDefense();
    return 14;
  }

  startEatMealworm() {
    this.state = "eating";
    this.stateTimer = 0;
    this.crunchTimer = 0.12;
    this.targetX = null;
    this.targetY = null;
    this.squishVx += 1.9;
    this.squishVy -= 2.1;
    if (this.audio.playMealwormCrunch) {
      this.audio.playMealwormCrunch();
    } else {
      this.audio.playCarrotCrunch();
    }
  }

  scuttleTo(px, py, canvasW, canvasH, isUserGuided = false) {
    if (
      this.state === "eating" ||
      this.state === "stinging" ||
      this.state === "enteringRock" ||
      this.state === "hiddenUnderRock" ||
      this.state === "emergingRock"
    ) {
      return;
    }
    const cl = this.habitat.clampToDesert(px, py, canvasW, canvasH);
    if (Math.hypot(cl.x - this.x, cl.y - this.y) > 26) {
      this.targetX = cl.x;
      this.targetY = cl.y;
      if (Math.abs(cl.x - this.x) > 10) {
        this.facing = cl.x >= this.x ? 1 : -1;
      }
      this.state = "walking";
      this.stateTimer = 0;
      if (isUserGuided && this.soundCd <= 0) {
        if (this.audio.playScorpionStep) this.audio.playScorpionStep();
        this.soundCd = 0.25;
      }
    }
  }

  update(dt, input, mealworms, canvasW, canvasH, isNight) {
    let provGain = 0;
    const s = this.getScale(canvasW);
    this.time += dt;
    this.stateTimer += dt;
    this.soundCd = Math.max(0, this.soundCd - dt);

    // 丝滑水平转身
    this.facingScale += (this.facing - this.facingScale) * Math.min(1, dt * 10);

    // 软胶果冻弹性弹簧
    const k = 148;
    const damp = 12.2;
    this.squishVx += ((1 - this.squishX) * k - this.squishVx * damp) * dt;
    this.squishVy += ((1 - this.squishY) * k - this.squishVy * damp) * dt;
    this.squishX += this.squishVx * dt;
    this.squishY += this.squishVy * dt;

    const bodyC = this.getBodyCenter(s);

    // === 状态：惊慌钻进大石块底下的洞口！===
    if (this.state === "enteringRock") {
      const bm = this.habitat.getBoulderMetrics();
      this.hideProgress = Math.min(1, (this.hideProgress || 0) + dt * 2.5);
      const t = this.hideProgress;
      const ease = t * t * (3 - 2 * t);
      this.x = this.hideStartX + (bm.mouthX - this.hideStartX) * ease;
      this.y = this.hideStartY + (bm.mouthY - this.hideStartY) * ease;
      this.walkPhase += dt * 36;
      if (Math.random() < dt * 16) {
        this.habitat.spawnSandBurst(this.x, this.y, 2, "sand");
      }
      if (this.hideProgress >= 1) {
        this.state = "hiddenUnderRock";
        this.stateTimer = 0;
        this.habitat.rockShake = 0.65;
        this.habitat.spawnSandBurst(bm.mouthX, bm.mouthY + 6, 10, "sand");
      }
      return provGain;
    }

    // === 状态：完全藏匿在大石块底下（彻底消失！只有洞口放超过 2 只面包虫才会跑出来吃！）===
    if (this.state === "hiddenUnderRock") {
      const bm = this.habitat.getBoulderMetrics();
      const baitAtMouth = mealworms.filter(
        (mw) => Math.hypot(mw.x - bm.mouthX, mw.y - bm.mouthY) <= bm.lureRadius
      );
      if (baitAtMouth.length >= 3) {
        this.state = "emergingRock";
        this.stateTimer = 0;
        this.hideProgress = 1;
        this.emergeTargetX = baitAtMouth[0].x;
        this.emergeTargetY = baitAtMouth[0].y;
        this.facing = this.emergeTargetX >= bm.mouthX ? 1 : -1;
        this.lureOutReady = true;
        this.habitat.rockShake = 0.7;
        this.habitat.spawnSandBurst(bm.mouthX, bm.mouthY + 8, 12, "sand");
        if (this.audio.playScorpionStep) this.audio.playScorpionStep();
      }
      return provGain;
    }

    // === 状态：被 3+ 只面包虫诱惑，从大石洞口钻出来狂炫！===
    if (this.state === "emergingRock") {
      const bm = this.habitat.getBoulderMetrics();
      this.hideProgress = Math.max(0, (this.hideProgress || 1) - dt * 2.2);
      const t = 1 - this.hideProgress;
      const destX = this.emergeTargetX ?? bm.mouthX;
      const destY = this.emergeTargetY ?? bm.mouthY + 64;
      this.x = bm.mouthX + (destX - bm.mouthX) * t;
      this.y = bm.mouthY + (destY - bm.mouthY) * t;
      this.walkPhase += dt * 30;
      if (this.hideProgress <= 0) {
        this.state = "walking";
        this.stateTimer = 0;
        this.targetX = destX;
        this.targetY = destY;
      }
      return provGain;
    }

    // === 道具 2：UV 紫外线手电筒实时生物荧光检测！===
    const uvActive = input.tool === "secondary" && input.active;
    const uvDist = uvActive ? Math.hypot(input.x - bodyC.x, input.y - bodyC.y) : Infinity;
    const uvHit = uvActive && uvDist < 185 * s;
    const targetGlow = uvHit ? 1 : isNight ? 0.14 : 0;
    this.uvGlow += (targetGlow - this.uvGlow) * Math.min(1, dt * (uvHit ? 9.5 : 4.5));

    if (uvHit) {
      if (!this.wasUvLit) {
        this.wasUvLit = true;
        if (this.audio.playUvZap) this.audio.playUvZap();
        this.squishVx -= 1.4;
        this.squishVy += 1.6;
        this.habitat.spawnSandBurst(bodyC.x, bodyC.y, 10, "uv");
      }
      this.uvSparkTimer -= dt;
      if (this.uvSparkTimer <= 0) {
        this.uvSparkTimer = 0.28;
        this.habitat.spawnSandBurst(bodyC.x, bodyC.y, 2, "uv");
      }
      if (Math.abs(input.x - this.x) > 28 * s) {
        this.facing = input.x >= this.x ? 1 : -1;
      }
      // 按住 UV 手电一直直照它的眼睛或快速晃动 -> 紫光遛蝎急眼攒破功值！
      if (input.down || input.speed > 260) {
        provGain += dt * (input.down ? 34 : 18);
        if (input.down && this.state !== "eating" && this.state !== "stinging" && Math.random() < dt * 1.4) {
          this.squishVx += 1.4;
          this.squishVy -= 1.2;
        }
      }
    } else {
      this.wasUvLit = false;
    }

    // === 状态：大钳夹着烤面包虫大快朵颐（“咔嚓咔嚓”掉酥脆渣！）===
    if (this.state === "eating") {
      this.crunchTimer -= dt;
      this.tilt = Math.sin(this.time * 13) * 0.032;
      if (this.crunchTimer <= 0) {
        this.crunchTimer = 0.36 + Math.random() * 0.14;
        if (this.audio.playMealwormCrunch) this.audio.playMealwormCrunch();
        this.squishVx += 1.2;
        this.squishVy -= 1.3;
        this.habitat.spawnSandBurst(this.x + this.facing * 24 * s, this.y - 102 * s, 4, "crumb");
      }
      if (this.stateTimer > 2.35) {
        this.state = "idle";
        this.stateTimer = 0;
      }
      return provGain;
    }

    // === 状态：怒眉高举双钳 + 虚晃一蛰警告 ===
    if (this.state === "stinging") {
      this.tilt = Math.sin(this.time * 24) * 0.055;
      if (this.stateTimer > 1.05) {
        this.state = "idle";
        this.stateTimer = 0;
      }
      return provGain;
    }

    // === 道具 3：按住长镊子夹烤面包虫在头顶晃（疯狂逗蝎扑虫！）===
    const isTeasing =
      input.tool === "tertiary" &&
      input.down &&
      input.active &&
      input.y < this.y - 72 * s &&
      Math.hypot(input.x - this.x, input.y - bodyC.y) < 250 * s;

    if (isTeasing) {
      this.state = "teasing";
      this.facing = input.x >= this.x ? 1 : -1;
      this.tilt = Math.sin(this.time * 16) * 0.07;
      if (this.soundCd <= 0) {
        if (this.audio.playScorpionStep) this.audio.playScorpionStep();
        this.soundCd = 0.28;
      }
      const next = this.habitat.clampToDesert(
        this.x + (input.x - this.x) * Math.min(1, dt * 2.4),
        this.y,
        canvasW,
        canvasH
      );
      this.x = next.x;
      provGain += dt * 36;
      return provGain;
    } else if (this.state === "teasing") {
      this.state = "idle";
    }

    // === 道具 1：写实人手按住轻抚 -> 切入「眯眼晒太阳软趴趴态」===
    const hitPart = input.active ? this.hitTestPart(input.x, input.y, canvasW) : null;
    if (input.tool === "primary" && input.down && hitPart === "body") {
      if (this.state !== "petted") {
        this.state = "petted";
        this.stateTimer = 0;
        this.squishVx += 2.1;
        this.squishVy -= 2.3;
        if (this.soundCd <= 0) {
          this.audio.playSquish(0.65);
          this.soundCd = 0.65;
        }
      }
      this.targetX = null;
      this.squishX += (1.08 - this.squishX) * Math.min(1, dt * 10);
      this.squishY += (0.88 - this.squishY) * Math.min(1, dt * 10);
      this.tilt = Math.sin(this.time * 4.5) * 0.02;

      if (input.speed > 560) {
        provGain += dt * 38;
      }
      return provGain;
    } else if (this.state === "petted") {
      this.state = "idle";
      this.stateTimer = 0;
      this.squishVy += 1.5;
    }

    // === 追逐沙地上投放的烤面包虫 ===
    if (mealworms.length > 0) {
      const targetM = mealworms[0];
      const dx = targetM.x - this.x;
      if (Math.abs(dx) > 10) this.facing = dx >= 0 ? 1 : -1;
      const dist = Math.hypot(targetM.x - this.x, targetM.y - this.y);
      if (dist > 46 * s) {
        this.targetX = targetM.x;
        this.targetY = targetM.y;
        this.state = "walking";
      } else {
        mealworms.shift();
        this.startEatMealworm();
        return provGain;
      }
    }

    // === 8 条节肢高频疾走（留双排蝎足印 + 尾尖细沙拖痕！）===
    if (this.state === "walking" && this.targetX !== null && this.targetY !== null) {
      const dx = this.targetX - this.x;
      const dy = this.targetY - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 10) {
        this.targetX = null;
        this.targetY = null;
        this.state = "idle";
        this.stateTimer = 0;
        this.squishVx += 1.6;
        this.squishVy -= 1.8;
      } else {
        const speed = (isNight ? 105 : 152) * s;
        const step = Math.min(dist, speed * dt);
        const prevX = this.x;
        const prevY = this.y;
        const cl = this.habitat.clampToDesert(
          this.x + (dx / dist) * step,
          this.y + (dy / dist) * step,
          canvasW,
          canvasH
        );
        this.x = cl.x;
        this.y = cl.y;
        this.walkPhase += step * 0.14;
        this.stepAccum += step;
        this.tilt = Math.sin(this.walkPhase) * 0.045;

        if (this.stepAccum > 14 * s) {
          this.stepAccum = 0;
          const alt = Math.sin(this.walkPhase) > 0 ? 1 : -1;
          this.habitat.addFootprint(this.x + alt * 46 * s, this.y - 4 * s, 3.6 * s);
          this.habitat.addFootprint(this.x - alt * 44 * s, this.y + 4 * s, 3.4 * s);
          this.habitat.addTailTrail(
            prevX - this.facingScale * 34 * s,
            prevY + 2 * s,
            this.x - this.facingScale * 34 * s,
            this.y + 2 * s
          );
          if (this.soundCd <= 0 && this.audio.playScorpionStep) {
            this.audio.playScorpionStep();
            this.soundCd = 0.16;
          }
        }
      }
      return provGain;
    }

    // === 闲暇呼吸 & 自主在沙漠巡逻 ===
    this.state = "idle";
    this.tilt += (0 - this.tilt) * Math.min(1, dt * 8);
    this.idleNextAction -= dt;
    if (this.idleNextAction <= 0) {
      this.idleNextAction = isNight ? 5.0 + Math.random() * 4.5 : 3.4 + Math.random() * 4.5;
      const nx = this.x + (Math.random() > 0.5 ? 1 : -1) * (80 + Math.random() * 140) * s;
      const ny = this.y + (Math.random() - 0.5) * 46 * s;
      this.scuttleTo(nx, ny, canvasW, canvasH, false);
    }

    return provGain;
  }

  /** 绘制真实 3D 6 态奶蝎 + 赛博青绿生物荧光叠融层 */
  draw(ctx, canvasW) {
    if (this.state === "hiddenUnderRock") return;
    const caveScale =
      this.state === "enteringRock" || this.state === "emergingRock"
        ? Math.max(0.35, 1 - (this.hideProgress || 0) * 0.65)
        : 1;
    const caveAlpha =
      this.state === "enteringRock" || this.state === "emergingRock"
        ? Math.max(0, 1 - Math.max(0, ((this.hideProgress || 0) - 0.55) / 0.45))
        : 1;
    const s = this.getScale(canvasW) * caveScale;
    const plump = this.getPlumpFactor();
    const poseKey = this.getCurrentPoseKey();
    const img = this.sprites[poseKey];
    const glowImg = this.sprites.glow;
    const breath = Math.sin(this.time * 2.5) * 0.016;
    const walkBob =
      this.state === "walking" || this.state === "enteringRock" || this.state === "emergingRock"
        ? Math.abs(Math.sin(this.walkPhase)) * -4.2 * s
        : 0;

    ctx.save();
    ctx.globalAlpha = caveAlpha;
    ctx.translate(this.x, this.y);

    // 1. 金沙落地柔和接触影（UV 荧光强亮时带一点青绿反光！）
    ctx.save();
    ctx.translate(8 * s, 4 * s);
    const shRx = (poseKey === "happy" ? 104 : 96) * s * plump;
    const sg = ctx.createRadialGradient(0, 0, 14 * s, 0, 0, shRx);
    if (this.uvGlow > 0.35) {
      sg.addColorStop(0, `rgba(26, 172, 148, ${0.32 * this.uvGlow})`);
      sg.addColorStop(0.6, `rgba(42, 34, 62, 0.28)`);
      sg.addColorStop(1, "rgba(42, 34, 62, 0)");
    } else {
      sg.addColorStop(0, "rgba(86, 52, 22, 0.44)");
      sg.addColorStop(0.65, "rgba(86, 52, 22, 0.17)");
      sg.addColorStop(1, "rgba(86, 52, 22, 0)");
    }
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(0, 0, shRx, 26 * s, 0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. 赛博生物荧光外发光晕（UV 手电照亮时爆发霓虹青绿柔光！）
    if (this.uvGlow > 0.06) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const auraR = 136 * s * (0.92 + 0.08 * Math.sin(this.time * 7));
      const ag = ctx.createRadialGradient(0, -88 * s, 14 * s, 0, -88 * s, auraR);
      ag.addColorStop(0, `rgba(46, 255, 228, ${0.44 * this.uvGlow})`);
      ag.addColorStop(0.55, `rgba(20, 218, 200, ${0.18 * this.uvGlow})`);
      ag.addColorStop(1, "rgba(20, 218, 200, 0)");
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.arc(0, -88 * s, auraR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. 真实 3D 奶蝎主体（6 张原图均朝右，按 facingScale 翻转）
    ctx.save();
    ctx.translate(0, walkBob);
    ctx.rotate(this.tilt);
    const plumpX = 1 + (plump - 1) * 0.34;
    const plumpY = 1 + (plump - 1) * 0.26;
    ctx.scale(
      this.facingScale * this.squishX * plumpX * (1 + breath),
      this.squishY * plumpY * (1 - breath)
    );

    const drawSprite = (spriteImg, targetW, yRatio = 0.96) => {
      if (!spriteImg || !spriteImg.complete || spriteImg.naturalWidth <= 0) return;
      const aspect = spriteImg.naturalWidth / spriteImg.naturalHeight;
      const drawW = targetW;
      const drawH = drawW / aspect;
      ctx.drawImage(spriteImg, -drawW * 0.5, -drawH * yRatio, drawW, drawH);
    };

    const targetW =
      poseKey === "happy"
        ? 234 * s
        : poseKey === "sting"
        ? 232 * s
        : poseKey === "walk"
        ? 234 * s
        : 224 * s;

    // 当处于非进食/非防御状态且 UV 荧光拉满时，无缝切换至真实 3D 赛博青绿荧光奶蝎！
    const useFullGlowSwap =
      this.uvGlow > 0.2 && (poseKey === "idle" || poseKey === "walk") && glowImg && glowImg.complete;

    if (useFullGlowSwap) {
      // 先画本体再按 uvGlow 渐变叠融荧光体，实现电影级“紫光扫过瞬间变身荧光绿”效果！
      ctx.save();
      ctx.globalAlpha = Math.max(0.08, 1 - this.uvGlow * 0.92);
      drawSprite(img, targetW, 0.96);
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = this.uvGlow;
      ctx.shadowColor = "rgba(42, 255, 224, 0.85)";
      ctx.shadowBlur = 18 * s * this.uvGlow;
      drawSprite(glowImg, 224 * s, 0.96);
      ctx.restore();
    } else {
      ctx.save();
      if (this.uvGlow > 0.25) {
        // 即使正在吃虫或举钳防御，被 UV 照到也会发出炫酷青绿光边！
        ctx.shadowColor = `rgba(42, 255, 224, ${0.8 * this.uvGlow})`;
        ctx.shadowBlur = 20 * s * this.uvGlow;
      }
      drawSprite(img, targetW, 0.96);
      ctx.restore();
    }

    ctx.restore();
    ctx.restore();
  }
}

/**
 * 奶蝎金色大漠完整场景（豪华双专属工具：UV 紫光手电筒 + 长镊子喂烤面包虫）
 */
export class ScorpionScene {
  constructor(audio) {
    this.id = "scorpion";
    this.audio = audio;
    this.habitat = new DesertHabitat();
    this.scorpion = new NaiScorpion(this.habitat, audio);
    this.mealworms = [];
    this.lastCrystalTap = 0;

    this.meta = {
      tag: "NAI FIELD GUIDE · NO. 05",
      name: "奶蝎",
      latin: "Scorpio nailongus",
      desc: "栖息于撒哈拉暖金日落大漠。慈眉善目的圆滚奶黄脑袋搭配高翘大毒尾，紫外线照射下全身会发出赛博青绿生物荧光。",
      tips: [
        { label: "摸头 / 戳尾针：", text: "按住轻抚脑袋会乖乖眯眼晒太阳；缺德戳头顶高翘大尾针会立刻怒眉举钳“虚晃一蛰”！" },
        { label: "UV 荧光手电：", text: "切到紫光手电工具扫过奶蝎，全身瞬间点亮赛博青绿生物荧光（切月夜星海照更震撼！）。" },
        { label: "投喂烤面包虫：", text: "切到面包虫工具点击沙地或石洞口投放，奶蝎会疾走过来用大钳夹起咔嚓狂炫！" },
        { label: "爬虫空镊子 × 大石穴：", text: "切到不锈钢空镊子去碰它，空旷处会怒举双钳反抗；离中央大石块很近时碰它会直接钻进石穴消失，唯有在洞口放超过 2 只面包虫才能把它诱出来！" },
      ],
      warn: "互动奇遇：带它靠近大石穴用空镊子惊走藏入石底，再往洞口放 3 只以上面包虫解锁「石穴诱蝎」！",
      sizeTitle: "奶蝎体格",
      scaleLabel: "体长",
      plumpLabel: "饱满",
      secondaryToolLabel: "UV 紫外线手电筒照荧光模式",
      secondaryToolTitle: "UV 紫光手电（照荧光）",
      tertiaryToolLabel: "金黄烤面包虫投喂模式",
      tertiaryToolTitle: "投喂烤面包虫（可放石洞口诱捕）",
      quaternaryToolLabel: "爬宠不锈钢空镊子逗蝎模式",
      quaternaryToolTitle: "爬虫长镊子（空旷反抗 / 石边藏穴）",
      photoCaption: "奶蝎 Scorpio nailongus · 撒哈拉大漠荧光生态",
      photoLaughCaption: "奶蝎 · 罕见第四面墙破功实录",
      dayTag: "SAHARA SUNSET",
      nightTag: "UV DESERT NIGHT",
    };
  }

  init(w, h) {
    this.scorpion.setPosition(w * 0.54, h * 0.72);
  }

  onResize(prevW, prevH, w, h) {
    if (prevW > 0 && prevH > 0) {
      this.scorpion.setPosition((this.scorpion.x / prevW) * w, (this.scorpion.y / prevH) * h);
      for (const m of this.mealworms) {
        m.x = (m.x / prevW) * w;
        m.y = (m.y / prevH) * h;
      }
    }
  }

  setNightMode(isNight) {
    this.habitat.setNightMode(isNight);
  }

  setSizeParams(scaleLevel, plumpLevel) {
    this.scorpion.sizeLevel = scaleLevel;
    this.scorpion.plumpLevel = plumpLevel;
  }

  getSizeParams() {
    return { scale: this.scorpion.sizeLevel, plump: this.scorpion.plumpLevel };
  }

  onToolChange() {}

  getEntityPosition() {
    return { x: this.scorpion.x, y: this.scorpion.y - 24 };
  }

  isHoveringEasterHotspot() {
    return false;
  }

  getAmbienceMetric() {
    return this.habitat.breezePhase;
  }

  spawnEasterBurst(x, y, isStart) {
    this.habitat.spawnSandBurst(x, y, isStart ? 22 : 14, isStart ? "uv" : "sand");
    if (!isStart && this.audio.playScorpionSting) {
      this.audio.playScorpionSting();
    }
  }

  onPointerDown(p, input, canvasW, canvasH, easterEgg) {
    if (easterEgg.active) return;

    if (input.tool === "primary") {
      if (this.scorpion.state === "hiddenUnderRock") {
        const bm = this.habitat.getBoulderMetrics();
        if (Math.hypot(p.x - bm.cx, p.y - bm.cy) < bm.w * 0.55) {
          this.habitat.rockShake = 0.7;
          this.habitat.spawnSandBurst(bm.mouthX, bm.mouthY, 6, "sand");
          this.audio.playSandShuffle(0.18);
        }
        return;
      }
      if (this.scorpion.hitTestPart(p.x, p.y, canvasW)) {
        const gain = this.scorpion.onPoke(p.x, p.y, canvasW);
        easterEgg.addProvocation(gain, this.scorpion.x, this.scorpion.y - 20, (bx, by, start) =>
          this.spawnEasterBurst(bx, by, start)
        );
      } else {
        this.scorpion.scuttleTo(p.x, p.y, canvasW, canvasH, true);
      }
    } else if (input.tool === "secondary") {
      if (this.scorpion.state === "hiddenUnderRock") return;
      // UV 紫光手电按下脉冲：如果正好照到奶蝎身上，爆一圈荧光火花并攒挑衅值！
      const s = this.scorpion.getScale(canvasW);
      const c = this.scorpion.getBodyCenter(s);
      if (Math.hypot(p.x - c.x, p.y - c.y) < 185 * s) {
        if (this.audio.playUvZap) this.audio.playUvZap();
        this.habitat.spawnSandBurst(c.x, c.y, 12, "uv");
        easterEgg.addProvocation(10, this.scorpion.x, this.scorpion.y - 20, (bx, by, start) =>
          this.spawnEasterBurst(bx, by, start)
        );
      }
    } else if (input.tool === "tertiary") {
      // 投喂烤面包虫：点在奶蝎身上直接投喂进大钳；点在沙地或石穴洞口丢下（最多留 6 只，方便在洞口摆 ≥3 只诱蝎！）
      const s = this.scorpion.getScale(canvasW);
      if (this.scorpion.state !== "hiddenUnderRock" && this.scorpion.hitTestPart(p.x, p.y, canvasW)) {
        this.scorpion.startEatMealworm();
      } else {
        const drop = this.habitat.clampToDesert(p.x, Math.max(canvasH * 0.5, p.y), canvasW, canvasH, 54);
        this.mealworms.push({ x: drop.x, y: drop.y, rot: (Math.random() - 0.5) * 0.8, phase: Math.random() * 6 });
        if (this.mealworms.length > 6) this.mealworms.shift();
        this.audio.playSeedDrop();
      }
    } else if (input.tool === "quaternary") {
      // 爬虫不锈钢空镊子：碰奶蝎 -> 空旷处反抗举钳，靠近大石头直接钻进石底消失！
      if (this.scorpion.state === "hiddenUnderRock") {
        const bm = this.habitat.getBoulderMetrics();
        if (Math.hypot(p.x - bm.cx, p.y - bm.cy) < bm.w * 0.6) {
          this.habitat.rockShake = 0.85;
          this.habitat.spawnSandBurst(bm.mouthX, bm.mouthY, 7, "sand");
          this.audio.playClack();
        }
        return;
      }
      const hit = this.scorpion.hitTestPart(p.x, p.y, canvasW);
      const near = Math.hypot(p.x - this.scorpion.x, p.y - (this.scorpion.y - 60)) < 125 * this.scorpion.getScale(canvasW);
      if (hit || near) {
        const gain = this.scorpion.pokeWithTweezers(p.x, p.y, canvasW);
        if (gain > 0) {
          easterEgg.addProvocation(gain, this.scorpion.x, this.scorpion.y - 20, (bx, by, start) =>
            this.spawnEasterBurst(bx, by, start)
          );
        }
      } else {
        this.audio.playClack();
        this.habitat.spawnSandBurst(p.x, p.y, 4, "sand");
      }
    }
  }

  onPointerMove() {}

  onKeyAction(canvasW, easterEgg) {
    if (!easterEgg.active) {
      const gain = this.scorpion.onPoke(this.scorpion.x, this.scorpion.y - 120, canvasW);
      easterEgg.addProvocation(gain, this.scorpion.x, this.scorpion.y - 20, (bx, by, start) =>
        this.spawnEasterBurst(bx, by, start)
      );
    }
  }

  update(dt, input, canvasW, canvasH, isNight, easterEgg, propShow) {
    this._lastInput = input;
    this._lastCanvasW = canvasW;
    this.habitat.update(dt, input.x, input.y);

    if (!easterEgg.active) {
      const provGain = this.scorpion.update(dt, input, this.mealworms, canvasW, canvasH, isNight);
      if (this.scorpion.lureOutReady) {
        this.scorpion.lureOutReady = false;
        const bm = this.habitat.getBoulderMetrics();
        propShow?.trigger("scorpion", bm.mouthX, bm.mouthY, canvasW, canvasH, { force: true });
      }
      if (provGain > 0) {
        easterEgg.addProvocation(provGain, this.scorpion.x, this.scorpion.y - 20, (bx, by, start) =>
          this.spawnEasterBurst(bx, by, start)
        );
      }
    }
  }

  _getUvBeam() {
    const inp = this._lastInput;
    if (!inp || inp.tool !== "secondary" || !inp.active) return null;
    const s = this.scorpion.getScale(this._lastCanvasW || 960);
    return {
      active: true,
      x: inp.x,
      y: inp.y,
      radius: (inp.down ? 175 : 148) * s,
    };
  }

  drawBackground(ctx, w, h) {
    this.habitat.drawBackground(ctx, w, h, this._getUvBeam());

    // 绘制掉落在金沙上微微蠕动的金黄烤面包虫
    for (const mw of this.mealworms) {
      const wiggle = Math.sin(this.habitat.time * 7 + mw.phase) * 0.14;
      this._drawMealwormGraphic(ctx, mw.x, mw.y, 0.85, mw.rot + wiggle, true);
    }
  }

  drawEntity(ctx, w) {
    const bm = this.habitat.getBoulderMetrics();
    const scBehindRock =
      this.scorpion.state === "enteringRock" ||
      this.scorpion.state === "emergingRock" ||
      this.scorpion.state === "hiddenUnderRock" ||
      this.scorpion.y < bm.baseY + 8;

    if (scBehindRock) {
      this.scorpion.draw(ctx, w);
      this.habitat.drawBoulder(ctx);
    } else {
      this.habitat.drawBoulder(ctx);
      this.scorpion.draw(ctx, w);
    }
  }

  /** 绘制 UV 紫外线科考手电筒光标（带紫光发射灯头与柔和光锥） */
  drawSecondaryCursor(ctx, input) {
    const x = input.x;
    const y = input.y;
    ctx.save();
    ctx.translate(x, y);

    // 准星中心微弱紫光环，方便精准对准奶蝎
    ctx.strokeStyle = input.down ? "rgba(182, 132, 255, 0.88)" : "rgba(164, 118, 255, 0.56)";
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, input.down ? 24 : 20, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // 偏右下角握持的一支精致暗钛黑 UV 紫外线金属手电筒，朝左上准星射出光束
    ctx.translate(32, 32);
    ctx.rotate(-Math.PI * 0.75);

    // 淡紫色手电光锥
    const cone = ctx.createLinearGradient(12, 0, 56, 0);
    cone.addColorStop(0, "rgba(166, 108, 255, 0.55)");
    cone.addColorStop(1, "rgba(130, 68, 255, 0)");
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(10, -7);
    ctx.lineTo(54, -24);
    ctx.lineTo(54, 24);
    ctx.lineTo(10, 7);
    ctx.closePath();
    ctx.fill();

    // 金属筒身
    const bodyG = ctx.createLinearGradient(0, -8, 0, 8);
    bodyG.addColorStop(0, "#4A4F62");
    bodyG.addColorStop(0.5, "#252936");
    bodyG.addColorStop(1, "#161922");
    ctx.fillStyle = bodyG;
    ctx.beginPath();
    ctx.roundRect(-36, -6.5, 44, 13, 3.5);
    ctx.fill();

    // 紫光灯头金属环
    ctx.fillStyle = "#7D4BFF";
    ctx.fillRect(6, -7.8, 5.5, 15.6);

    // 发光 UV LED 透镜
    ctx.fillStyle = "#C69CFF";
    ctx.beginPath();
    ctx.ellipse(12, 0, 2.5, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /** 绘制金黄烤面包虫投喂光标（吃虫中自动隐藏避免画面重复） */
  drawTertiaryCursor(ctx, input) {
    if (this.scorpion.state === "eating") return;
    const tilt = input.down ? -0.24 : 0.08;
    this._drawMealwormGraphic(ctx, input.x, input.y, 1.15, tilt, false);
  }

  /** 绘制专用于夹/触碰奶蝎的不锈钢爬宠长镊子光标（按下时夹嘴闭合！） */
  drawQuaternaryCursor(ctx, input) {
    const x = input.x;
    const y = input.y;
    const pinch = input.down ? 0.5 : 5.2;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(input.down ? -0.14 : -0.04);

    // 投影
    ctx.strokeStyle = "rgba(32, 22, 12, 0.25)";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(6, 12);
    ctx.lineTo(86, 56);
    ctx.stroke();

    // 不锈钢双臂长镊子（尖端朝左上，手柄斜向右下）
    const metalG = ctx.createLinearGradient(0, 0, 82, 48);
    metalG.addColorStop(0, "#F0F4F8");
    metalG.addColorStop(0.5, "#B8C2CC");
    metalG.addColorStop(1, "#727D89");
    ctx.strokeStyle = metalG;
    ctx.lineWidth = 3.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-2, -pinch);
    ctx.lineTo(82, 44);
    ctx.moveTo(-1, pinch);
    ctx.lineTo(82, 44);
    ctx.stroke();

    // 细密防滑锯齿纹路 + 金属高光
    ctx.strokeStyle = "rgba(255, 255, 255, 0.78)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(4, -pinch * 0.7);
    ctx.lineTo(68, 36);
    ctx.stroke();

    ctx.restore();
  }

  _drawMealwormGraphic(ctx, x, y, scale, rot, onGround) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(scale, scale);

    // 贴地阴影
    ctx.fillStyle = onGround ? "rgba(72, 44, 16, 0.34)" : "rgba(52, 34, 16, 0.22)";
    ctx.beginPath();
    ctx.ellipse(2, onGround ? 5 : 10, 18, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 分节肥嘟嘟金黄酥脆烤面包虫
    const segs = [
      { cx: -12, cy: 2, rx: 5.5, ry: 4.8 },
      { cx: -6, cy: -0.5, rx: 6.2, ry: 5.5 },
      { cx: 1, cy: -1.5, rx: 6.4, ry: 5.6 },
      { cx: 8, cy: 0, rx: 5.8, ry: 5.2 },
      { cx: 14, cy: 2.5, rx: 4.5, ry: 4.0 },
    ];
    for (let i = segs.length - 1; i >= 0; i--) {
      const sg = segs[i];
      const g = ctx.createRadialGradient(sg.cx - 1.5, sg.cy - 2, 1, sg.cx, sg.cy, sg.rx * 1.3);
      g.addColorStop(0, "#FFE48A");
      g.addColorStop(0.58, "#E8A236");
      g.addColorStop(1, "#B06616");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(sg.cx, sg.cy, sg.rx, sg.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(136, 74, 14, 0.32)";
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }

    // 虫头小小豆眼
    ctx.fillStyle = "#3A1F0A";
    ctx.beginPath();
    ctx.arc(-14.5, 1.2, 1.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawForeground(ctx, w, h) {
    this.habitat.drawForegroundLighting(ctx, w, h, this._getUvBeam());
  }
}
