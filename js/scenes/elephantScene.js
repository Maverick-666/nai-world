import { loadImageWithRetry } from "../imgLoader.js";
import { viewport } from "../viewport.js?v=3.2.0";

/**
 * 奶象稀树草原水洼生态场景（Elephas nailongus · NO. 03 · V3.2 全面重做）：
 * - 日夜双实景：savanna-day.webp ↔ savanna-night.webp 同机位无缝转换
 * - 4 槽全写实 3D 道具：
 *   1. ✋ 草原亚麻卷袖手：揉耳扇风呜噜、戳屁股小号象鸣、点右侧浅水洼吸水朝屏幕喷出「全屏持久玻璃水滴」
 *   2. 🍌 3D 写实金黄小香蕉：长鼻追随、投喂卷吃、悬空晃动逗象破防爆笑
 *   3. 🟤 草原红泥巴团：甩泥巴裹成呆萌「泥巴奶象」（elephant-muddy.webp），去水洼冲澡洗白白
 *   4. 🍉 冰镇大西瓜：长鼻连续颠球小游戏（失手砸裂红瓤吃瓜；连颠 5 次触发 🦖 奶翼龙俯冲抢瓜奇遇）
 */

function createSeededRandom(seed = 2026) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

class SavannaHabitat {
  constructor() {
    this.offscreen = this._buildSavannaBackdrop(1280, 800);
    this.photoLoaded = false;
    this.photoBg = new Image();
    loadImageWithRetry(this.photoBg, "assets/images/savanna-day.webp", {
      priority: "high",
      onLoad: () => {
        this.photoLoaded = true;
      },
    });
    this.nightLoaded = false;
    this.nightBg = new Image();
    loadImageWithRetry(this.nightBg, "assets/images/savanna-night.webp", {
      priority: "low",
      onLoad: () => {
        this.nightLoaded = true;
      },
    });
    this.drawRect = { x: 0, y: 0, w: 1, h: 1 };

    this.time = 0;
    this.breezePhase = 0.5;
    this.targetNight = 0;
    this.nightMix = 0;

    // 脚印、红土/泥浆飞溅粒子、水洼涟漪、空中水花粒子
    this.footprints = [];
    this.dust = [];
    this.ripples = [];
    this.sprayDrops = [];

    // 星空与流星（月夜）
    const rand = createSeededRandom(9981);
    this.stars = Array.from({ length: 48 }, () => ({
      u: rand(),
      v: rand() * 0.4,
      r: 0.8 + rand() * 1.4,
      phase: rand() * Math.PI * 2,
      spd: 1.2 + rand() * 2.4,
    }));
    this.shootingStar = null;
    this.nextShootingStar = 2.8;

    this.grassTufts = [
      { u: 0.05, v: 0.78, scale: 1.05, blades: 7 },
      { u: 0.11, v: 0.86, scale: 0.9, blades: 6 },
      { u: 0.24, v: 0.58, scale: 0.68, blades: 5 },
      { u: 0.56, v: 0.56, scale: 0.62, blades: 5 },
      { u: 0.93, v: 0.84, scale: 1.0, blades: 7 },
    ];
  }

  _buildSavannaBackdrop(W, H) {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d");
    const rand = createSeededRandom(334455);

    const skyGrad = g.createLinearGradient(0, 0, 0, H * 0.56);
    skyGrad.addColorStop(0, "#7ea3b8");
    skyGrad.addColorStop(0.38, "#c9b99c");
    skyGrad.addColorStop(0.76, "#efc688");
    skyGrad.addColorStop(1, "#f7d99e");
    g.fillStyle = skyGrad;
    g.fillRect(0, 0, W, H * 0.6);

    const sunGrad = g.createRadialGradient(W * 0.74, H * 0.34, 16, W * 0.74, H * 0.34, W * 0.32);
    sunGrad.addColorStop(0, "rgba(255, 250, 224, 0.92)");
    sunGrad.addColorStop(0.22, "rgba(255, 226, 152, 0.55)");
    sunGrad.addColorStop(0.65, "rgba(248, 192, 112, 0.18)");
    sunGrad.addColorStop(1, "rgba(248, 192, 112, 0)");
    g.fillStyle = sunGrad;
    g.fillRect(0, 0, W, H * 0.62);

    g.fillStyle = "rgba(176, 134, 92, 0.42)";
    g.beginPath();
    g.moveTo(0, H * 0.49);
    g.quadraticCurveTo(W * 0.22, H * 0.42, W * 0.44, H * 0.47);
    g.quadraticCurveTo(W * 0.72, H * 0.41, W, H * 0.48);
    g.lineTo(W, H * 0.62);
    g.lineTo(0, H * 0.62);
    g.closePath();
    g.fill();

    const gridN = 64;
    const grid = new Float32Array(gridN * gridN);
    for (let i = 0; i < grid.length; i++) grid[i] = rand();
    const sampleNoise = (x, y) => {
      const xi = ((Math.floor(x) % gridN) + gridN) % gridN;
      const yi = ((Math.floor(y) % gridN) + gridN) % gridN;
      const xf = x - Math.floor(x);
      const yf = y - Math.floor(y);
      const u = xf * xf * (3 - 2 * xf);
      const v = yf * yf * (3 - 2 * yf);
      const x1 = (xi + 1) % gridN;
      const y1 = (yi + 1) % gridN;
      return (
        (grid[yi * gridN + xi] * (1 - u) + grid[yi * gridN + x1] * u) * (1 - v) +
        (grid[y1 * gridN + xi] * (1 - u) + grid[y1 * gridN + x1] * u) * v
      );
    };
    const fbm = (x, y) =>
      sampleNoise(x, y) * 0.52 +
      sampleNoise(x * 2.1, y * 2.1) * 0.27 +
      sampleNoise(x * 4.3, y * 4.3) * 0.14 +
      sampleNoise(x * 8.7, y * 8.7) * 0.07;

    const horizonY = Math.floor(H * 0.49);
    const imgData = g.getImageData(0, horizonY, W, H - horizonY);
    const px = imgData.data;
    for (let y = horizonY; y < H; y++) {
      const v = y / H;
      for (let x = 0; x < W; x++) {
        const u = x / W;
        if (v < 0.495 + Math.sin(u * 5.2) * 0.008) continue;
        const h0 = fbm(u * 14, v * 16);
        const wu = (u - 0.84) / 0.24;
        const wv = (v - 0.74) / 0.155;
        const wDist = Math.hypot(wu, wv) + (h0 - 0.5) * 0.22;
        let r = 196 + h0 * 20;
        let gr = 152 + h0 * 16;
        let b = 100 + h0 * 12;
        if (wDist < 0.96) {
          const shoreBlend = Math.min(1, (0.96 - wDist) * 9);
          r = r * (1 - shoreBlend) + 118 * shoreBlend;
          gr = gr * (1 - shoreBlend) + 150 * shoreBlend;
          b = b * (1 - shoreBlend) + 158 * shoreBlend;
        }
        const idx = ((y - horizonY) * W + x) * 4;
        px[idx] = Math.max(0, Math.min(255, r));
        px[idx + 1] = Math.max(0, Math.min(255, gr));
        px[idx + 2] = Math.max(0, Math.min(255, b));
        px[idx + 3] = 255;
      }
    }
    g.putImageData(imgData, 0, horizonY);
    return c;
  }

  setNightMode(isNight, instant = false) {
    this.targetNight = isNight ? 1 : 0;
    if (instant) this.nightMix = this.targetNight;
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

  getWaterDrinkSpot() {
    return this.photoLoaded ? this.uvToCanvas(0.49, 0.71) : this.uvToCanvas(0.65, 0.74);
  }

  getWaterShoreSpot() {
    return this.photoLoaded ? this.uvToCanvas(0.49, 0.72) : this.uvToCanvas(0.64, 0.74);
  }

  getWaterBathSpot() {
    return this.photoLoaded ? this.uvToCanvas(0.71, 0.72) : this.uvToCanvas(0.77, 0.74);
  }

  getWaterSurfacePoint() {
    return this.photoLoaded ? this.uvToCanvas(0.71, 0.7) : this.uvToCanvas(0.76, 0.74);
  }

  isWaterholePoint(x, y) {
    const uv = this.canvasToUV(x, y);
    const waterThreshold = this.photoLoaded ? 0.52 : 0.62;
    return uv.u > waterThreshold && uv.v > 0.55;
  }

  isNearWaterhole(x, y) {
    const uv = this.canvasToUV(x, y);
    if (this.photoLoaded) {
      return uv.u > 0.43 && uv.v > 0.56 && uv.v < 0.86;
    }
    return uv.u > 0.56 && uv.v > 0.62 && uv.v < 0.86;
  }

  clampToDryWander(x, y, canvasW, canvasH, margin = 76) {
    const uv = this.canvasToUV(x, y);
    const u = this.photoLoaded ? Math.max(0.2, Math.min(0.42, uv.u)) : Math.max(0.24, Math.min(0.52, uv.u));
    const v = Math.max(0.56, Math.min(0.86, uv.v));
    const p = this.uvToCanvas(u, v);
    const m = margin * viewport.getEntityScale(canvasW, 0.48, 1.12);
    return {
      x: Math.max(m, Math.min(canvasW - m, p.x)),
      y: Math.max(canvasH * 0.54, Math.min(canvasH - 28, p.y)),
    };
  }

  clampToSavanna(x, y, canvasW, canvasH, margin = 76) {
    const uv = this.canvasToUV(x, y);
    const u = this.photoLoaded ? Math.max(0.2, Math.min(0.56, uv.u)) : Math.max(0.24, Math.min(0.68, uv.u));
    const v = Math.max(0.56, Math.min(0.86, uv.v));
    const p = this.uvToCanvas(u, v);
    const m = margin * viewport.getEntityScale(canvasW, 0.48, 1.12);
    return {
      x: Math.max(m, Math.min(canvasW - m, p.x)),
      y: Math.max(canvasH * 0.54, Math.min(canvasH - 28, p.y)),
    };
  }

  addElephantFootprint(x, y, scale = 1) {
    this.footprints.push({ x, y, r: 13 * scale, age: 0, life: 14 });
    if (this.footprints.length > 75) this.footprints.shift();
  }

  spawnDustBurst(x, y, count = 10, scale = 1, tint = null) {
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * 0.1 - Math.random() * Math.PI * 0.8;
      const spd = (36 + Math.random() * 88) * scale;
      this.dust.push({
        x: x + (Math.random() - 0.5) * 44 * scale,
        y: y + (Math.random() - 0.5) * 14 * scale,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 16,
        r: (4 + Math.random() * 7) * scale,
        age: 0,
        life: 0.55 + Math.random() * 0.45,
        tint,
      });
    }
  }

  spawnWaterRipple(x, y) {
    this.ripples.push({ x, y, r: 8, maxR: 58 + Math.random() * 26, age: 0, life: 1.4 });
    if (this.ripples.length > 16) this.ripples.shift();
  }

  spawnAirSprayDrops(fromX, fromY, canvasW, count = 26, tint = null) {
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * 0.25 - Math.random() * Math.PI * 0.5;
      const spd = 160 + Math.random() * 260;
      this.sprayDrops.push({
        x: fromX + (Math.random() - 0.5) * 18,
        y: fromY + (Math.random() - 0.5) * 12,
        vx: Math.cos(ang) * spd + (canvasW * 0.5 - fromX) * 0.55,
        vy: Math.sin(ang) * spd - 60,
        r: 2.8 + Math.random() * 4.4,
        age: 0,
        life: 0.45 + Math.random() * 0.35,
        tint,
      });
    }
  }

  update(dt) {
    this.time += dt;
    this.breezePhase = 0.5 + 0.5 * Math.sin(this.time * 0.62);
    this.nightMix += (this.targetNight - this.nightMix) * Math.min(1, dt * 4.5);

    if (this.nightMix > 0.5) {
      if (this.shootingStar) {
        this.shootingStar.age += dt;
        if (this.shootingStar.age >= this.shootingStar.life) this.shootingStar = null;
      } else {
        this.nextShootingStar -= dt;
        if (this.nextShootingStar <= 0) {
          this.nextShootingStar = 4.5 + Math.random() * 6.5;
          this.shootingStar = {
            u0: 0.18 + Math.random() * 0.55,
            v0: 0.05 + Math.random() * 0.16,
            du: 0.18 + Math.random() * 0.12,
            dv: 0.09 + Math.random() * 0.06,
            age: 0,
            life: 0.72,
          };
        }
      }
    }

    for (let i = this.footprints.length - 1; i >= 0; i--) {
      this.footprints[i].age += dt;
      if (this.footprints[i].age >= this.footprints[i].life) this.footprints.splice(i, 1);
    }

    for (let i = this.dust.length - 1; i >= 0; i--) {
      const d = this.dust[i];
      d.age += dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= 0.94;
      d.vy *= 0.94;
      if (d.age >= d.life) this.dust.splice(i, 1);
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.age += dt;
      rp.r = 8 + (rp.age / rp.life) * rp.maxR;
      if (rp.age >= rp.life) this.ripples.splice(i, 1);
    }

    for (let i = this.sprayDrops.length - 1; i >= 0; i--) {
      const sp = this.sprayDrops[i];
      sp.age += dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += 420 * dt;
      if (sp.age >= sp.life) this.sprayDrops.splice(i, 1);
    }
  }

  _computeCoverRect(w, h) {
    const srcW = this.photoLoaded ? this.photoBg.naturalWidth : this.offscreen.width;
    const srcH = this.photoLoaded ? this.photoBg.naturalHeight : this.offscreen.height;
    const scale = Math.max(w / srcW, h / srcH);
    const dw = srcW * scale;
    const dh = srcH * scale;
    this.drawRect = { x: (w - dw) * 0.5, y: (h - dh) * 0.5, w: dw, h: dh };
  }

  drawBackground(ctx, w, h) {
    this._computeCoverRect(w, h);
    const src = this.photoLoaded ? this.photoBg : this.offscreen;
    ctx.drawImage(src, this.drawRect.x, this.drawRect.y, this.drawRect.w, this.drawRect.h);

    // 真·东非草原星夜实拍底图平滑交叉混合
    if (this.nightMix > 0.01 && this.nightLoaded && this.nightBg.naturalWidth > 0) {
      ctx.save();
      ctx.globalAlpha = this.nightMix;
      ctx.drawImage(this.nightBg, this.drawRect.x, this.drawRect.y, this.drawRect.w, this.drawRect.h);
      ctx.restore();
    }

    // 右侧水洼动态微光波纹 + 吸水涟漪
    ctx.save();
    const wp = this.getWaterSurfacePoint();
    const shimmer = 0.22 + 0.14 * Math.sin(this.time * 2.1);
    ctx.strokeStyle =
      this.nightMix > 0.45
        ? `rgba(192, 224, 255, ${shimmer * 0.8})`
        : `rgba(255, 248, 212, ${shimmer})`;
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      const rx = wp.x + (i - 1) * 34 + Math.sin(this.time * 1.4 + i) * 6;
      const ry = wp.y + (i - 1) * 14;
      ctx.beginPath();
      ctx.moveTo(rx - 18, ry);
      ctx.quadraticCurveTo(rx, ry - 2, rx + 18, ry);
      ctx.stroke();
    }

    for (const rp of this.ripples) {
      const a = Math.max(0, 1 - rp.age / rp.life);
      ctx.strokeStyle = `rgba(255, 252, 236, ${a * 0.65})`;
      ctx.lineWidth = 2.0 * a;
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.36, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // 圆润扎实的大象红土脚印
    if (this.footprints.length > 0) {
      ctx.save();
      for (const fp of this.footprints) {
        const remain = 1 - fp.age / fp.life;
        const fade = (remain > 0.4 ? 1 : remain / 0.4) ** 2;
        ctx.fillStyle = `rgba(104, 68, 36, ${fade * 0.34})`;
        ctx.beginPath();
        ctx.ellipse(fp.x, fp.y, fp.r * 1.12, fp.r * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(248, 224, 182, ${fade * 0.32})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(fp.x + 1.5, fp.y + 1.5, fp.r * 1.05, fp.r * 0.52, 0, 0.2, Math.PI - 0.2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawForegroundLighting(ctx, w, h) {
    if (this.dust.length > 0) {
      ctx.save();
      for (const d of this.dust) {
        const a = Math.max(0, 1 - d.age / d.life);
        ctx.fillStyle = d.tint ? d.tint(a) : `rgba(222, 186, 134, ${a * 0.36})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r * (1 + (1 - a) * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (this.sprayDrops.length > 0) {
      ctx.save();
      for (const sp of this.sprayDrops) {
        const a = Math.max(0, 1 - sp.age / sp.life);
        ctx.fillStyle = sp.tint ? sp.tint(a) : `rgba(226, 248, 255, ${a * 0.88})`;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 夜景尚未加载时兜底滤镜；实拍星夜加载后仅叠加轻盈繁星与流星
    if (this.nightMix > 0.01) {
      ctx.save();
      if (!this.nightLoaded) {
        ctx.globalCompositeOperation = "multiply";
        ctx.fillStyle = `rgba(54, 58, 114, ${this.nightMix * 0.78})`;
        ctx.fillRect(0, 0, w, h);
        ctx.globalCompositeOperation = "source-over";
      }

      for (const st of this.stars) {
        const tw = 0.32 + 0.68 * (0.5 + 0.5 * Math.sin(this.time * st.spd + st.phase));
        ctx.fillStyle = `rgba(240, 246, 255, ${tw * this.nightMix * (this.nightLoaded ? 0.62 : 0.9)})`;
        ctx.beginPath();
        ctx.arc(st.u * w, st.v * h, st.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (this.shootingStar) {
        const ss = this.shootingStar;
        const t = ss.age / ss.life;
        const headX = (ss.u0 + ss.du * t) * w;
        const headY = (ss.v0 + ss.dv * t) * h;
        const tailX = (ss.u0 + ss.du * Math.max(0, t - 0.32)) * w;
        const tailY = (ss.v0 + ss.dv * Math.max(0, t - 0.32)) * h;
        const alpha = Math.sin(t * Math.PI) * this.nightMix;
        const grad = ctx.createLinearGradient(tailX, tailY, headX, headY);
        grad.addColorStop(0, "rgba(255, 252, 232, 0)");
        grad.addColorStop(1, `rgba(255, 252, 232, ${alpha * 0.95})`);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(headX, headY);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}

/**
 * 奶象实体（Elephas nailongus — 6 态真实 3D 驱动，含泥巴奶象态）
 */
class NaiElephant {
  constructor(habitat, audio, onSprayScreen) {
    this.habitat = habitat;
    this.audio = audio;
    this.onSprayScreen = onSprayScreen;

    this.x = 450;
    this.y = 430;
    this.targetX = null;
    this.targetY = null;

    this.sizeLevel = 5;
    this.plumpLevel = 5;

    this.facing = -1;
    this.facingScale = -1;

    // 状态机: idle | walking | petted | trumpeting | drinking | spraying | eating | teasing | mudJoy | wadingIn | soaking | wadingOut | melonBounce | melonEat | shocked
    this.state = "idle";
    this.stateTimer = 0;
    this.idleNextAction = 3.6;

    this.time = 0;
    this.walkPhase = 0;
    this.stepAccum = 0;
    this.stepShake = 0;

    this.earFlap = 0;
    this.earFlapVel = 0;
    this.trunkRaise = 0;
    this.trunkReachX = 0;
    this.trunkReachY = 0;
    this.tailWag = 0;

    this.squishX = 1;
    this.squishY = 1;
    this.squishVx = 0;
    this.squishVy = 0;
    this.pokeOffsetX = 0;
    this.pokeOffsetY = 0;
    this.pokeDepth = 0;

    this.lookX = 0;
    this.lookY = 0;
    this.happySquint = 0;
    this.suspicion = 0;
    this.sleepiness = 0;

    this.recentPokes = [];
    this.soundCd = 0;
    this.userRequestedSpray = false;
    this.mudHits = 0; // 0: 干净, 1..2: 半泥斑, >=3: 浑身红泥奶象
    this.bathDepth = 0; // 0: 陆地站立, 1: 深入水坑只露脑袋
    this.mudWashAlpha = 0;
    this.bathExitTarget = null;
    this.bathRippleTimer = 0;
    this.shockedQuestionAlpha = 0;

    this.sprites = {};
    this.spritesLoaded = {};
    const spriteFiles = {
      idle: "elephant-idle.webp",
      walk: "elephant-walk.webp",
      happy: "elephant-happy.webp",
      spray: "elephant-spray.webp",
      drink: "elephant-drink.webp",
      muddy: "elephant-muddy.webp",
      eatMelon: "elephant-eat-melon.webp",
      soak: "elephant-soak.webp",
    };
    for (const [name, filename] of Object.entries(spriteFiles)) {
      const img = new Image();
      this.sprites[name] = img;
      loadImageWithRetry(img, `assets/images/${filename}`, {
        priority: name === "idle" ? "high" : "low",
        onLoad: () => {
          this.spritesLoaded[name] = true;
        },
      });
    }
  }

  isMuddy() {
    return this.mudHits >= 3;
  }

  isInWater() {
    return this.state === "wadingIn" || this.state === "soaking" || this.state === "wadingOut";
  }

  getCurrentPoseKey() {
    if (this.state === "eating") return "happy";
    if (this.state === "melonEat") return this.spritesLoaded.eatMelon ? "eatMelon" : "idle";
    if (this.state === "drinking") return "drink";
    if (this.state === "spraying" || this.state === "trumpeting" || this.state === "melonBounce") return "spray";
    if (this.state === "walking" || this.state === "wadingIn" || this.state === "wadingOut") {
      if (this.isMuddy() && (this.state !== "wadingIn" || this.mudWashAlpha > 0.2)) return "muddy";
      return Math.sin(this.walkPhase) > -0.15 ? "walk" : "idle";
    }
    if (this.isMuddy() && this.state !== "soaking") return "muddy";
    return "idle";
  }

  setPosition(x, y) {
    this.x = x;
    this.y = y;
  }

  getScale(canvasW) {
    const base = viewport.getEntityScale(canvasW, 0.48, 1.12);
    return base * (0.68 + (this.sizeLevel / 10) * 0.68);
  }

  getPlumpFactor() {
    return 0.82 + (this.plumpLevel / 10) * 0.4;
  }

  getBodyCenter(s) {
    return { x: this.x, y: this.y - 84 * s };
  }

  getTrunkTipWorld(canvasW) {
    const s = this.getScale(canvasW);
    if (this.state === "spraying" || this.state === "trumpeting" || this.state === "melonBounce") {
      return { x: this.x + 68 * s * this.facingScale, y: this.y - 188 * s };
    }
    if (this.state === "drinking") {
      return { x: this.x + 98 * s * this.facingScale, y: this.y - 24 * s };
    }
    return { x: this.x + 88 * s * this.facingScale, y: this.y - 60 * s };
  }

  hitTestPart(px, py, canvasW) {
    const s = this.getScale(canvasW);
    const m = viewport.hitMult();
    const plump = this.getPlumpFactor();
    if (this.bathDepth > 0.55) {
      const headCx = this.x;
      const headCy = this.y - 46 * s;
      const dx = (px - headCx) / (86 * s * m);
      const dy = (py - headCy) / (64 * s * m);
      return dx * dx + dy * dy <= 1.15 ? "ear" : null;
    }
    const c = this.getBodyCenter(s);
    const lx = (px - c.x) * this.facingScale;
    const ly = py - c.y;

    const dx = lx / (104 * s * m);
    const dy = ly / (84 * s * plump * m);
    if (dx * dx + dy * dy > 1.1) return null;
    if (lx < -32 * s) return "butt";
    if (lx > -18 * s && lx < 42 * s && ly < 22 * s) return "ear";
    return "body";
  }

  onPoke(px, py, canvasW) {
    const part = this.hitTestPart(px, py, canvasW);
    if (!part) return 0;

    const now = performance.now();
    this.recentPokes.push(now);
    this.recentPokes = this.recentPokes.filter((t) => now - t < 1700);

    const s = this.getScale(canvasW);
    const c = this.getBodyCenter(s);
    this.pokeOffsetX = Math.max(-1, Math.min(1, (px - c.x) / (80 * s)));
    this.pokeOffsetY = Math.max(-1, Math.min(1, (py - c.y) / (56 * s)));
    this.squishVx += 2.2;
    this.squishVy -= 2.5;
    this.pokeDepth = 1;

    if (part === "butt" || this.recentPokes.length >= 3) {
      this.startTrumpet(part === "butt");
      return part === "butt" ? 18 : 24;
    }

    this.earFlapVel += 5.5;
    if (this.soundCd <= 0) {
      this.audio.playElephantRumble();
      this.soundCd = 0.65;
    }
    return 4;
  }

  startTrumpet(hopForward = true) {
    this.state = "trumpeting";
    this.stateTimer = 0;
    this.targetX = null;
    this.targetY = null;
    this.earFlapVel += 9.5;
    this.audio.playElephantTrumpet();
    this.habitat.spawnDustBurst(this.x, this.y, 10, 1.0);
    if (hopForward) {
      this.x += this.facing * 24;
    }
  }

  startDrinkAndSpray() {
    this.state = "drinking";
    this.stateTimer = 0;
    this.facing = 1;
    this.audio.playWaterSlurp();
    const wp = this.habitat.getWaterSurfacePoint();
    this.habitat.spawnWaterRipple(wp.x - 24, wp.y);
  }

  startEatBanana() {
    this.state = "eating";
    this.stateTimer = 0;
    this.earFlapVel += 7.5;
    this.audio.playMunch();
  }

  applyMudHit(canvasW) {
    const s = this.getScale(canvasW);
    const wasClean = !this.isMuddy();
    this.mudHits = Math.min(5, this.mudHits + 1);
    this.state = "mudJoy";
    this.stateTimer = 0;
    this.targetX = null;
    this.targetY = null;
    this.squishVx += 2.6;
    this.squishVy -= 3.2;
    this.earFlapVel += 8.5;
    this.audio.playMudSplat?.();
    this.habitat.spawnDustBurst(this.x, this.y - 54 * s, 14, s, (a) => `rgba(182, 72, 35, ${a * 0.85})`);
    if (wasClean && this.isMuddy()) {
      this.audio.playElephantRumble();
    }
    return this.isMuddy();
  }

  triggerMelonBump(canvasW) {
    const s = this.getScale(canvasW);
    this.state = "melonBounce";
    this.stateTimer = 0;
    this.targetX = null;
    this.targetY = null;
    this.squishVx -= 2.0;
    this.squishVy += 3.2;
    this.earFlapVel += 6.5;
    this.habitat.spawnDustBurst(this.x + 48 * s * this.facingScale, this.y - 140 * s, 6, 0.7 * s, (a) => `rgba(255, 248, 220, ${a * 0.7})`);
  }

  startEatMelon() {
    this.state = "melonEat";
    this.stateTimer = 0;
    this.targetX = null;
    this.targetY = null;
    this.earFlapVel += 8.0;
    this.audio.playMunch();
    this.habitat.spawnDustBurst(this.x + this.facing * 42, this.y - 68, 10, 0.9, (a) => `rgba(235, 58, 68, ${a * 0.85})`);
  }

  startWadeIn() {
    if (this.state === "drinking" || this.state === "spraying") return;
    this.userRequestedSpray = false;
    this.state = "wadingIn";
    this.stateTimer = 0;
    this.targetX = null;
    this.targetY = null;
    this.bathExitTarget = null;
    this.mudWashAlpha = this.mudHits > 0 ? 1 : 0;
    this.facing = 1;
  }

  startWadeOut(landX, landY, canvasW, canvasH) {
    if (this.state !== "soaking" && this.state !== "wadingIn" && this.state !== "wadingOut") return;
    this.userRequestedSpray = false;
    this.bathExitTarget = this.habitat.clampToDryWander(landX, landY, canvasW, canvasH);
    this.state = "wadingOut";
    this.stateTimer = 0;
    this.targetX = null;
    this.targetY = null;
    this.facing = -1;
  }

  startShocked(duration = 2.6) {
    this.state = "shocked";
    this.stateTimer = 0;
    this.shockedDuration = duration;
    this.shockedQuestionAlpha = 1;
    this.targetX = null;
    this.targetY = null;
  }

  walkTo(px, py, canvasW, canvasH) {
    if (
      this.state === "drinking" ||
      this.state === "spraying" ||
      this.state === "eating" ||
      this.state === "melonEat" ||
      this.state === "shocked" ||
      this.isInWater()
    ) {
      return;
    }
    const clamped = this.habitat.clampToSavanna(px, py, canvasW, canvasH);
    if (Math.hypot(clamped.x - this.x, clamped.y - this.y) > 22) {
      this.targetX = clamped.x;
      this.targetY = clamped.y;
      if (Math.abs(clamped.x - this.x) > 8) {
        this.facing = clamped.x >= this.x ? 1 : -1;
      }
      this.state = "walking";
      this.stateTimer = 0;
    }
  }

  getStepCameraShake() {
    if (this.stepShake <= 0.01) return { x: 0, y: 0 };
    return { x: 0, y: Math.sin(this.stepShake * Math.PI) * 2.1 };
  }

  update(dt, input, bananas, canvasW, canvasH, isNight, suspicionLevel, { melonActive = false, splitMelon = null } = {}) {
    let provGain = 0;
    const s = this.getScale(canvasW);
    this.time += dt;
    this.stateTimer += dt;
    this.soundCd = Math.max(0, this.soundCd - dt);
    this.stepShake = Math.max(0, this.stepShake - dt * 6.5);
    this.suspicion += (suspicionLevel - this.suspicion) * Math.min(1, dt * 6);
    this.sleepiness += ((isNight ? 0.56 : 0) - this.sleepiness) * Math.min(1, dt * 1.4);
    this.facingScale += (this.facing - this.facingScale) * Math.min(1, dt * 8.5);

    const k = 125;
    const damp = 12;
    this.squishVx += ((1 - this.squishX) * k - this.squishVx * damp) * dt;
    this.squishVy += ((1 - this.squishY) * k - this.squishVy * damp) * dt;
    this.squishX += this.squishVx * dt;
    this.squishY += this.squishVy * dt;
    this.pokeDepth = Math.max(0, this.pokeDepth - dt * 3.2);

    this.earFlapVel += (-this.earFlap * 45 - this.earFlapVel * 6.2) * dt;
    this.earFlap += this.earFlapVel * dt;

    const bodyC = this.getBodyCenter(s);

    if (this.state === "shocked") {
      this.trunkRaise += (0.4 - this.trunkRaise) * Math.min(1, dt * 6);
      if (this.stateTimer > (this.shockedDuration || 2.6)) {
        this.state = "idle";
        this.stateTimer = 0;
        this.shockedQuestionAlpha = 0;
      }
      return provGain;
    }

    if (this.state === "mudJoy") {
      this.tailWag = Math.sin(this.time * 18) * 0.55;
      if (this.stateTimer > 0.78) {
        this.state = "idle";
        this.stateTimer = 0;
      }
      return provGain;
    }

    if (this.state === "melonBounce") {
      this.trunkRaise += (1.15 - this.trunkRaise) * Math.min(1, dt * 16);
      if (this.stateTimer > 0.34) {
        this.state = "idle";
        this.stateTimer = 0;
      }
      return provGain;
    }

    if (this.state === "trumpeting") {
      this.trunkRaise += (1.15 - this.trunkRaise) * Math.min(1, dt * 12);
      this.tailWag = Math.sin(this.time * 18) * 0.5;
      if (this.stateTimer > 0.72) {
        this.state = "idle";
        this.stateTimer = 0;
      }
      return provGain;
    }

    if (this.state === "wadingIn") {
      const shore = this.habitat.getWaterShoreSpot();
      const bathSpot = this.habitat.getWaterBathSpot();
      const dx = bathSpot.x - this.x;
      const dy = bathSpot.y - this.y;
      const dist = Math.hypot(dx, dy);
      this.facing = dx >= -4 ? 1 : -1;

      if (dist > 6) {
        const speed = 82 * s;
        const step = Math.min(dist, speed * dt);
        this.x += (dx / dist) * step;
        this.y += (dy / dist) * step;
        this.walkPhase += step * 0.085;
        this.stepAccum += step;
        this.earFlapVel += Math.sin(this.walkPhase * 2) * 12 * dt;
        if (this.stepAccum > 32 * s) {
          this.stepAccum = 0;
          if (this.bathDepth < 0.15) {
            this.audio.playElephantStep();
            this.habitat.spawnDustBurst(this.x, this.y, 4, 0.55);
          } else {
            this.audio.playWaterSlurp?.();
            this.habitat.spawnWaterRipple(this.x, this.y + 4 * s);
          }
        }
      } else {
        this.x = bathSpot.x;
        this.y = bathSpot.y;
      }

      const spanX = Math.max(1, bathSpot.x - shore.x);
      const entryFrac = Math.max(0, Math.min(1, (this.x - shore.x) / spanX));
      const targetDepth = dist <= 10 ? 1 : Math.min(0.88, entryFrac * 0.94);
      if (this.bathDepth < targetDepth) {
        this.bathDepth = Math.min(targetDepth, this.bathDepth + dt * 0.85);
      }

      if (this.mudWashAlpha > 0 && this.bathDepth > 0.16) {
        this.mudWashAlpha = Math.max(0, this.mudWashAlpha - dt * 0.65);
        this.bathRippleTimer += dt;
        if (this.bathRippleTimer >= 0.24) {
          this.bathRippleTimer = 0;
          this.habitat.spawnWaterRipple(this.x + (Math.random() - 0.5) * 32 * s, this.y + 4 * s);
          this.habitat.spawnAirSprayDrops(
            this.x + (Math.random() - 0.5) * 44 * s,
            this.y - 12 * s,
            canvasW,
            6,
            (a) => `rgba(182, 78, 38, ${a * 0.72})`
          );
        }
      }

      if (dist <= 10 && this.bathDepth >= 0.99) {
        this.x = bathSpot.x;
        this.y = bathSpot.y;
        this.bathDepth = 1;
        this.mudHits = 0;
        this.mudWashAlpha = 0;
        this.state = "soaking";
        this.stateTimer = 0;
        this.facing = -1;
        this.bathRippleTimer = 0;
        this.habitat.spawnWaterRipple(this.x, this.y + 4 * s);
      }
      return provGain;
    }

    if (this.state === "soaking") {
      const bathSpot = this.habitat.getWaterBathSpot();
      this.x = bathSpot.x;
      this.y = bathSpot.y;
      this.bathDepth = 1;
      this.facing = -1;
      this.mudHits = 0;
      this.mudWashAlpha = 0;
      this.happySquint += (0.55 - this.happySquint) * Math.min(1, dt * 4);
      this.bathRippleTimer += dt;
      if (this.bathRippleTimer >= 1.55) {
        this.bathRippleTimer = 0;
        this.habitat.spawnWaterRipple(this.x + (Math.random() - 0.5) * 26 * s, this.y + 5 * s);
      }
      return provGain;
    }

    if (this.state === "wadingOut") {
      const shore = this.habitat.getWaterShoreSpot();
      const bathSpot = this.habitat.getWaterBathSpot();
      const target = this.bathExitTarget || shore;
      const dx = target.x - this.x;
      const dy = target.y - this.y;
      const dist = Math.hypot(dx, dy);
      if (Math.abs(dx) > 6) this.facing = dx >= 0 ? 1 : -1;

      if (dist > 8) {
        const speed = 88 * s;
        const step = Math.min(dist, speed * dt);
        this.x += (dx / dist) * step;
        this.y += (dy / dist) * step;
        this.walkPhase += step * 0.085;
        this.stepAccum += step;
        this.earFlapVel += Math.sin(this.walkPhase * 2) * 14 * dt;
        if (this.stepAccum > 32 * s) {
          this.stepAccum = 0;
          if (this.bathDepth > 0.12) {
            this.habitat.spawnWaterRipple(this.x, this.y + 4 * s);
            this.habitat.spawnAirSprayDrops(this.x, this.y - 10 * s, canvasW, 5);
          } else {
            this.audio.playElephantStep();
            this.habitat.spawnDustBurst(this.x, this.y, 4, 0.55);
          }
        }
      }

      const spanX = Math.max(1, bathSpot.x - shore.x);
      const waterFrac = Math.max(0, Math.min(1, (this.x - shore.x) / spanX));
      if (this.bathDepth > waterFrac) {
        this.bathDepth = Math.max(waterFrac, this.bathDepth - dt * 0.95);
      } else {
        this.bathDepth = Math.min(waterFrac, this.bathDepth + dt * 0.95);
      }

      if (dist <= 12 && this.bathDepth <= 0.02) {
        this.x = target.x;
        this.y = target.y;
        this.bathDepth = 0;
        this.state = "idle";
        this.stateTimer = 0;
        this.bathExitTarget = null;
      }
      return provGain;
    }

    if (this.state === "drinking") {
      this.facing = 1;
      this.trunkRaise += (-0.85 - this.trunkRaise) * Math.min(1, dt * 7);
      this.trunkReachX += (18 * s - this.trunkReachX) * Math.min(1, dt * 6);
      if (Math.random() < dt * 4.5) {
        const wp = this.habitat.getWaterSurfacePoint();
        this.habitat.spawnWaterRipple(wp.x - 24 + (Math.random() - 0.5) * 18, wp.y + (Math.random() - 0.5) * 12);
      }
      if (this.stateTimer > 0.95) {
        this.state = "spraying";
        this.stateTimer = 0;
        this._sprayMistTimer = 0;
        if (this.audio.playElephantSpray) this.audio.playElephantSpray();
        else this.audio.playWaterSpray();

        this.earFlapVel += 8;

        const tip = this.getTrunkTipWorld(canvasW);
        this.habitat.spawnAirSprayDrops(tip.x, tip.y - 36 * s, canvasW, 24, null);
        // 触发全屏持久玻璃水滴层！
        this.onSprayScreen?.({ fromX: tip.x, fromY: tip.y - 36 * s });
      }
      return provGain;
    }

    if (this.state === "spraying") {
      this.trunkRaise += (1.1 - this.trunkRaise) * Math.min(1, dt * 14);
      this.trunkReachX += (0 - this.trunkReachX) * Math.min(1, dt * 8);
      this.happySquint += (1 - this.happySquint) * Math.min(1, dt * 10);
      this.tailWag = Math.sin(this.time * 16) * 0.55;
      this._sprayMistTimer = (this._sprayMistTimer || 0) + dt;
      if (this.stateTimer < 1.85 && this._sprayMistTimer >= 0.48) {
        this._sprayMistTimer = 0;
        const tip = this.getTrunkTipWorld(canvasW);
        this.habitat.spawnAirSprayDrops(tip.x, tip.y - 36 * s, canvasW, 18);
      }
      if (this.stateTimer > 2.15) {
        this.state = "idle";
        this.stateTimer = 0;
        this.userRequestedSpray = false;
      }
      return provGain;
    }

    if (this.state === "eating" || this.state === "melonEat") {
      this.happySquint += (1 - this.happySquint) * Math.min(1, dt * 10);
      const maxDur = this.state === "melonEat" ? 2.0 : 2.1;
      if (this.stateTimer > maxDur) {
        this.state = "idle";
        this.stateTimer = 0;
      }
      return provGain;
    }

    // 工具 2：3D 小香蕉悬空吸引长鼻 & 耍象触发破防大笑
    if (input.tool === "secondary" && input.active) {
      const dx = input.x - this.x;
      const dy = input.y - bodyC.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 280 * s) {
        if (Math.abs(dx) > 26 * s) {
          this.facing = dx >= 0 ? 1 : -1;
        }
        const targetRX = Math.max(-12 * s, Math.min(34 * s, (dx * this.facingScale - 76 * s) * 0.35));
        const targetRY = Math.max(-36 * s, Math.min(26 * s, dy * 0.32));
        this.trunkReachX += (targetRX - this.trunkReachX) * Math.min(1, dt * 11);
        this.trunkReachY += (targetRY - this.trunkReachY) * Math.min(1, dt * 11);
        this.trunkRaise += (Math.max(-0.4, Math.min(0.8, -dy / (140 * s))) - this.trunkRaise) * Math.min(1, dt * 9);
        this.tailWag = Math.sin(this.time * 10) * 0.3;

        if (input.down && dist < 210 * s) {
          this.state = "teasing";
          this.earFlapVel += Math.sin(this.time * 12) * 18 * dt;
          provGain += input.speed > 180 ? dt * 36 : dt * 14;
          if (this.soundCd <= 0 && Math.random() < dt * 1.4) {
            this.audio.playElephantRumble();
            this.soundCd = 0.9;
          }
          return provGain;
        }
      }
    } else if (this.state === "teasing") {
      this.state = "idle";
    }

    this.trunkReachX += (0 - this.trunkReachX) * Math.min(1, dt * 6);
    this.trunkReachY += (0 - this.trunkReachY) * Math.min(1, dt * 6);

    // 工具 1：写实亚麻卷袖手轻抚揉大耳
    const hitPart = input.active ? this.hitTestPart(input.x, input.y, canvasW) : null;
    if (input.tool === "primary" && input.down && hitPart) {
      this.state = "petted";
      this.targetX = null;
      this.pokeOffsetX = Math.max(-1, Math.min(1, (input.x - bodyC.x) / (80 * s)));
      this.pokeOffsetY = Math.max(-1, Math.min(1, (input.y - bodyC.y) / (56 * s)));
      this.pokeDepth = Math.min(1, this.pokeDepth + dt * 8);
      this.squishX += (1.08 - this.squishX) * Math.min(1, dt * 10);
      this.squishY += (0.89 - this.squishY) * Math.min(1, dt * 10);
      this.happySquint += (1 - this.happySquint) * Math.min(1, dt * 9);
      this.earFlapVel += Math.sin(this.time * 9) * 26 * dt;
      this.tailWag = Math.sin(this.time * 11) * 0.35;

      if (input.speed > 560) {
        provGain += dt * 38;
      } else if (this.soundCd <= 0 && Math.random() < dt * 1.3) {
        this.audio.playElephantRumble();
        this.soundCd = 1.25;
      }
      return provGain;
    } else {
      this.happySquint += (0 - this.happySquint) * Math.min(1, dt * 7);
      if (this.state === "petted") this.state = "idle";
    }

    // 优先去吃裂开的红瓤大西瓜
    if (splitMelon && !splitMelon.eaten && !melonActive) {
      const dx = splitMelon.x - this.x;
      if (Math.abs(dx) > 12) this.facing = dx >= 0 ? 1 : -1;
      const eatX = splitMelon.x - this.facing * 68 * s;
      const dist = Math.hypot(eatX - this.x, splitMelon.y - this.y);
      if (dist > 34 * s) {
        this.targetX = eatX;
        this.targetY = splitMelon.y;
        this.state = "walking";
      } else {
        splitMelon.eaten = true;
        this.startEatMelon();
        return provGain;
      }
    }

    // 地面香蕉走近卷吃
    if (bananas.length > 0 && !melonActive) {
      const targetB = bananas[0];
      const eatX = targetB.x - this.facing * 72 * s;
      const dx = targetB.x - this.x;
      if (Math.abs(dx) > 14) this.facing = dx >= 0 ? 1 : -1;
      const dist = Math.hypot(eatX - this.x, targetB.y - this.y);
      if (dist > 34 * s) {
        this.targetX = eatX;
        this.targetY = targetB.y;
        this.state = "walking";
      } else {
        bananas.shift();
        this.startEatBanana();
        return provGain;
      }
    }

    // 走路步态
    if (this.state === "walking" && this.targetX !== null && this.targetY !== null) {
      const dx = this.targetX - this.x;
      const dy = this.targetY - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 10) {
        this.targetX = null;
        this.targetY = null;
        this.state = "idle";
        this.stateTimer = 0;
        if (this.userRequestedSpray && this.mudHits === 0 && this.habitat.isNearWaterhole(this.x, this.y)) {
          this.userRequestedSpray = false;
          this.startDrinkAndSpray();
        }
      } else {
        const speed = (isNight ? 62 : 98) * s;
        const step = Math.min(dist, speed * dt);
        const cl = this.habitat.clampToSavanna(
          this.x + (dx / dist) * step,
          this.y + (dy / dist) * step,
          canvasW,
          canvasH
        );
        this.x = cl.x;
        this.y = cl.y;
        this.walkPhase += step * 0.085;
        this.stepAccum += step;
        this.earFlapVel += Math.sin(this.walkPhase * 2) * 14 * dt;
        this.tailWag = Math.sin(this.walkPhase * 2) * 0.25;

        if (this.stepAccum > 34 * s) {
          this.stepAccum = 0;
          const alt = Math.sin(this.walkPhase) > 0 ? 1 : -1;
          this.habitat.addElephantFootprint(this.x + alt * 32 * s, this.y - 2 * s, s);
          this.habitat.spawnDustBurst(this.x + alt * 30 * s, this.y, 4, 0.55);
          this.audio.playElephantStep();
          this.stepShake = 1;
          this.squishVy -= 0.9;
        }
      }
      return provGain;
    }

    if (melonActive) {
      this.state = "idle";
      return provGain;
    }

    this.state = "idle";
    const idleTrunkTarget = isNight ? -0.35 : Math.sin(this.time * 1.5) * 0.08;
    this.trunkRaise += (idleTrunkTarget - this.trunkRaise) * Math.min(1, dt * 3.5);
    this.tailWag = Math.sin(this.time * 2.2) * 0.12;

    this.idleNextAction -= dt;
    if (this.idleNextAction <= 0) {
      this.idleNextAction = isNight ? 6.5 + Math.random() * 5 : 4.6 + Math.random() * 4.5;
      if (!isNight || Math.random() < 0.25) {
        const nx = this.x + (Math.random() > 0.5 ? 1 : -1) * (70 + Math.random() * 120) * s;
        const ny = this.y + (Math.random() - 0.5) * 40 * s;
        const dryTarget = this.habitat.clampToDryWander(nx, ny, canvasW, canvasH);
        this.userRequestedSpray = false;
        this.walkTo(dryTarget.x, dryTarget.y, canvasW, canvasH);
      }
    }

    return provGain;
  }

  _drawPartialMudSpots(ctx, s) {
    if (this.mudHits <= 0 || this.mudHits >= 3) return;
    const mudAlpha = this.state === "wadingIn" ? this.mudWashAlpha : 1;
    if (mudAlpha <= 0.03) return;
    ctx.save();
    ctx.fillStyle = `rgba(176, 70, 32, ${(0.72 * mudAlpha).toFixed(3)})`;
    const patches =
      this.mudHits === 1
        ? [
            { x: -16, y: -96, rx: 14, ry: 9, r: -0.3 },
            { x: 18, y: -62, rx: 11, ry: 8, r: 0.4 },
          ]
        : [
            { x: -16, y: -96, rx: 16, ry: 10, r: -0.3 },
            { x: 18, y: -62, rx: 13, ry: 9, r: 0.4 },
            { x: -38, y: -68, rx: 15, ry: 11, r: -0.2 },
            { x: 48, y: -110, rx: 12, ry: 8, r: 0.25 },
          ];
    for (const p of patches) {
      ctx.beginPath();
      ctx.ellipse(p.x * s, p.y * s, p.rx * s, p.ry * s, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  draw(ctx, canvasW) {
    const s = this.getScale(canvasW);
    const plump = this.getPlumpFactor();
    const poseKey = this.getCurrentPoseKey();
    const img = this.sprites[poseKey]?.complete && this.sprites[poseKey].naturalWidth > 0 ? this.sprites[poseKey] : this.sprites.idle;
    const breath = Math.sin(this.time * 2.1) * 0.015;
    const walkBob =
      this.state === "walking" || this.state === "wadingIn" || this.state === "wadingOut"
        ? Math.abs(Math.sin(this.walkPhase)) * -5.0 * s * (1 - this.bathDepth * 0.5)
        : 0;
    const swayRot =
      this.state === "walking" || this.state === "wadingIn" || this.state === "wadingOut"
        ? Math.sin(this.walkPhase) * 0.045 * (1 - this.bathDepth * 0.5)
        : this.state === "petted"
        ? Math.sin(this.time * 5.2) * 0.032
        : this.state === "eating" || this.state === "melonEat"
        ? Math.sin(this.time * 9.5) * 0.035
        : this.state === "teasing"
        ? Math.sin(this.time * 11) * 0.04
        : 0;

    const inBath = this.bathDepth > 0.01;
    const bathBob = inBath ? Math.sin(this.time * 2.1) * 2.2 * s * this.bathDepth : 0;

    ctx.save();
    ctx.translate(this.x, this.y);

    // 落地阴影（入水时平滑渐隐为水下阴影）
    if (this.bathDepth < 0.96) {
      ctx.save();
      ctx.globalAlpha = 1 - this.bathDepth;
      ctx.translate(-6 * s, 4 * s);
      const sg = ctx.createRadialGradient(0, 0, 14 * s, 0, 0, 106 * s);
      sg.addColorStop(0, "rgba(82, 52, 26, 0.44)");
      sg.addColorStop(0.65, "rgba(82, 52, 26, 0.18)");
      sg.addColorStop(1, "rgba(82, 52, 26, 0)");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.ellipse(0, 0, 104 * s, 28 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (inBath) {
      ctx.save();
      ctx.fillStyle = `rgba(38, 28, 18, ${(0.28 * this.bathDepth).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(0, 6 * s, 82 * s, 16 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    if (inBath) {
      // 水面裁剪线：低于 y = +4*s 的下半身没入草原水洼
      ctx.beginPath();
      ctx.rect(-canvasW, -canvasW, canvasW * 2, canvasW + 4 * s);
      ctx.clip();
    }

    const bodySinkY = this.bathDepth * (210 * s) * 0.56;
    const plumpScaleX = 1 + (plump - 1) * 0.34;
    const plumpScaleY = 1 + (plump - 1) * 0.24;
    const scaleX = -this.facingScale * this.squishX * plumpScaleX * (1 + breath);
    const scaleY = this.squishY * plumpScaleY * (1 - breath);

    const soakFade =
      inBath && this.bathDepth > 0.65 && this.spritesLoaded.soak
        ? Math.min(1, (this.bathDepth - 0.65) / 0.3)
        : 0;

    if (soakFade < 0.99 && img && img.complete && img.naturalWidth > 0) {
      ctx.save();
      ctx.translate(0, walkBob + bodySinkY + bathBob);
      ctx.rotate(swayRot);
      ctx.scale(scaleX, scaleY);
      const aspect = img.naturalWidth / img.naturalHeight;
      let targetW = 228 * s;
      if (poseKey === "spray") targetW = 252 * s;
      else if (poseKey === "drink") targetW = 240 * s;
      else if (poseKey === "walk") targetW = 236 * s;
      const drawW = targetW;
      const drawH = drawW / aspect;

      // 洗澡涉水途中若满身泥巴，底层先渲染干净姿态并平滑淡出泥衣
      if (this.state === "wadingIn" && this.isMuddy() && poseKey === "muddy" && this.mudWashAlpha < 0.98) {
        const cleanKey = Math.sin(this.walkPhase) > -0.15 ? "walk" : "idle";
        const cleanImg = this.sprites[cleanKey]?.complete ? this.sprites[cleanKey] : this.sprites.idle;
        if (cleanImg && cleanImg.complete && cleanImg.naturalWidth > 0) {
          ctx.save();
          ctx.globalAlpha = 1 - soakFade;
          ctx.drawImage(cleanImg, -drawW * 0.5, -drawH * 0.96, drawW, drawH);
          ctx.restore();
        }
        ctx.save();
        ctx.globalAlpha = (1 - soakFade) * this.mudWashAlpha;
        ctx.drawImage(img, -drawW * 0.5, -drawH * 0.96, drawW, drawH);
        ctx.restore();
      } else {
        ctx.save();
        ctx.globalAlpha = 1 - soakFade;
        ctx.drawImage(img, -drawW * 0.5, -drawH * 0.96, drawW, drawH);
        ctx.restore();
      }

      if (poseKey !== "muddy" && soakFade < 0.5) {
        this._drawPartialMudSpots(ctx, s);
      }
      ctx.restore();
    }

    if (soakFade > 0.01 && this.sprites.soak?.complete && this.sprites.soak.naturalWidth > 0) {
      const soakImg = this.sprites.soak;
      const aspect = soakImg.naturalWidth / soakImg.naturalHeight;
      const soakW = 198 * s;
      const soakH = soakW / aspect;
      ctx.save();
      ctx.translate(0, 4 * s + bathBob);
      ctx.scale(scaleX, scaleY);
      ctx.globalAlpha = soakFade;
      // 头部底缘严格对齐水面基线 y = +4*s（完全不受体格胖瘦形变偏移）
      ctx.drawImage(soakImg, -soakW * 0.5, -soakH, soakW, soakH);
      ctx.restore();
    }
    ctx.restore();

    // 水洼浸泡时的贴合水面波纹环
    if (inBath) {
      ctx.save();
      const mudTint = this.mudWashAlpha > 0.05 && this.state === "wadingIn";
      ctx.strokeStyle = mudTint
        ? `rgba(218, 126, 86, ${(0.52 * this.bathDepth).toFixed(3)})`
        : `rgba(246, 255, 250, ${(0.58 * Math.min(1, this.bathDepth * 1.4)).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.5, 2.2 * s);
      const ringW = (92 - this.bathDepth * 12 + Math.sin(this.time * 2.3) * 3) * s;
      ctx.beginPath();
      ctx.ellipse(0, 4 * s, ringW, 11 * s, 0, 0.08 * Math.PI, 0.92 * Math.PI);
      ctx.stroke();
      ctx.restore();
    }

    if (this.state === "petted") {
      ctx.save();
      const pulse = 0.55 + 0.45 * Math.sin(this.time * 6);
      ctx.fillStyle = `rgba(255, 244, 180, ${0.82 * pulse})`;
      ctx.font = `600 ${Math.round(18 * s)}px system-ui, sans-serif`;
      ctx.fillText("♪", this.facingScale * 36 * s, -158 * s - ((this.time * 24) % 22) * s);
      ctx.restore();
    }

    // 瓜被翼龙劫走后头顶弹出大号漫画懵逼 ???
    if (this.state === "shocked") {
      ctx.save();
      const bob = Math.sin(this.time * 9) * 3 * s;
      ctx.font = `900 ${Math.round(36 * s)}px "PingFang SC", sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = Math.max(4, 6 * s);
      ctx.strokeStyle = "#2b1d10";
      ctx.fillStyle = "#ffe54c";
      ctx.strokeText("???", 0, -186 * s + bob);
      ctx.fillText("???", 0, -186 * s + bob);
      ctx.restore();
    }

    ctx.restore();
  }
}

/**
 * 奶象稀树草原完整场景（支持全屏喷水回调 + 红泥浴 + 颠西瓜与翼龙抢瓜奇遇）
 */
export class ElephantScene {
  constructor(audio, opts = {}) {
    this.id = "elephant";
    this.audio = audio;
    this.onScreenSpray = opts?.onScreenSpray || null;
    if (audio?.preloadAudioClip) audio.preloadAudioClip("assets/audio/elephant-spray.mp3");

    this.habitat = new SavannaHabitat();
    this.elephant = new NaiElephant(this.habitat, audio, (info) => {
      this.onScreenSpray?.(info);
    });

    this.bananas = [];
    this.mudballs = []; // 飞行中的红泥团
    this.melon = null;  // 进行中的大西瓜颠球实体
    this.splitMelon = null; // 摔裂在地的大西瓜瓣
    this.pteroSteal = null; // 🦖 奶翼龙俯冲抢瓜演出状态

    // 图鉴 7 态自动发现旗标
    this.didDrinkFlag = false;
    this.didEatFlag = false;
    this.didTrumpetFlag = false;
    this.didMudFlag = false;
    this.didMelonFlag = false;
    this.didPteroStealFlag = false;

    // 写实 3D 道具与翼龙客串贴图
    this.propImgs = {};
    const imgSpecs = {
      banana: "assets/images/prop-banana.webp",
      mudball: "assets/images/prop-mudball.webp",
      watermelon: "assets/images/prop-watermelon.webp",
      watermelonSplit: "assets/images/prop-watermelon-split.webp",
      pteroGlide: "assets/images/ptero-glide.webp",
      pteroSteal: "assets/images/ptero-steal-melon.webp",
    };
    for (const [key, src] of Object.entries(imgSpecs)) {
      const im = new Image();
      this.propImgs[key] = im;
      loadImageWithRetry(im, src, { priority: "low" });
    }

    this.meta = {
      tag: "NAI FIELD GUIDE · NO. 03",
      name: "奶象",
      latin: "Elephas nailongus",
      desc: "栖息于东非稀树草原浅水洼旁。奶黄软胶大身躯配上大圆耳与卷翘小长鼻，既爱洗红泥防晒澡，又爱对着镜头喷水捣蛋。",
      tips: [
        { label: "揉耳 / 戳屁股：", text: "轻抚大圆耳会开心扇风“呜噜~”；戳圆屁股会吹响滑稽小号象鸣。" },
        { label: "水洼喷全屏：", text: "点右侧浅水洼引导它喝水，它会直接把水喷满整个屏幕！不用选抹布，直接在有水处滑动擦净吧。" },
        { label: "小香蕉 / 红泥：", text: "喂食 3D 香蕉或挥舞悬空耍象；甩红泥团后点右侧水洼，奶象会慢慢走进去泡澡洗净，点陆地再慢悠悠走出来！" },
        { label: "冰镇大西瓜：", text: "抛起大西瓜配合长鼻节奏颠球，手滑摔裂了还能直接吃红瓤瓜～" },
      ],
      warn: "",
      sizeTitle: "奶象体格",
      scaleLabel: "体格",
      plumpLabel: "圆润",
      secondaryToolLabel: "3D 金黄小香蕉投喂与耍象",
      secondaryToolTitle: "投喂小香蕉",
      tertiaryToolLabel: "草原红泥巴团防晒泥浴",
      tertiaryToolTitle: "草原红泥浴",
      quaternaryToolLabel: "冰镇大西瓜颠球互动",
      quaternaryToolTitle: "冰镇大西瓜",
      photoCaption: "奶象 Elephas nailongus · 东非草原水洼生态",
      photoLaughCaption: "奶象 · 罕见第四面墙破功实录",
      dayTag: "SAVANNA SUNSET",
      nightTag: "STARRY SAVANNA",
    };
  }

  init(w, h) {
    this.habitat._computeCoverRect(w, h);
    this.elephant.setPosition(w * 0.45, h * 0.74);
  }

  onResize(prevW, prevH, w, h) {
    if (prevW > 0 && prevH > 0) {
      if (this.elephant.state === "soaking") {
        this.habitat._computeCoverRect(w, h);
        const spot = this.habitat.getWaterBathSpot();
        this.elephant.setPosition(spot.x, spot.y);
      } else {
        this.elephant.setPosition((this.elephant.x / prevW) * w, (this.elephant.y / prevH) * h);
      }
      if (this.elephant.bathExitTarget) {
        this.elephant.bathExitTarget.x = (this.elephant.bathExitTarget.x / prevW) * w;
        this.elephant.bathExitTarget.y = (this.elephant.bathExitTarget.y / prevH) * h;
      }
      for (const b of this.bananas) {
        b.x = (b.x / prevW) * w;
        b.y = (b.y / prevH) * h;
      }
      if (this.splitMelon) {
        this.splitMelon.x = (this.splitMelon.x / prevW) * w;
        this.splitMelon.y = (this.splitMelon.y / prevH) * h;
      }
    }
  }

  setNightMode(isNight, instant = false) {
    this.habitat.setNightMode(isNight, instant);
  }

  setSizeParams(scaleLevel, plumpLevel) {
    this.elephant.sizeLevel = scaleLevel;
    this.elephant.plumpLevel = plumpLevel;
  }

  getSizeParams() {
    return { scale: this.elephant.sizeLevel, plump: this.elephant.plumpLevel };
  }

  onToolChange() {}

  getEntityPosition() {
    return { x: this.elephant.x, y: this.elephant.y - 24 };
  }

  isHoveringEasterHotspot() {
    return false;
  }

  getAmbienceMetric() {
    return this.habitat.breezePhase;
  }

  getExtraCameraShake() {
    return this.elephant.getStepCameraShake();
  }

  spawnEasterBurst(x, y, isStart) {
    this.habitat.spawnDustBurst(x, y, isStart ? 18 : 14, isStart ? 1.3 : 1.0);
    if (!isStart) this.audio.playElephantStep();
  }

  _launchMudball(targetX, targetY, canvasW, canvasH) {
    const startX = Math.max(40, Math.min(canvasW - 40, targetX + (Math.random() - 0.5) * 56));
    const startY = canvasH + 28;
    const s = this.elephant.getScale(canvasW);
    const body = this.elephant.getBodyCenter(s);
    const directHit = Math.hypot(targetX - body.x, targetY - body.y) < viewport.scaledHit(135, canvasW);
    const tx = directHit ? body.x + (Math.random() - 0.5) * 26 * s : targetX;
    const ty = directHit ? body.y - 8 * s : targetY;
    this.mudballs.push({
      x: startX,
      y: startY,
      startX,
      startY,
      targetX: tx,
      targetY: ty,
      t: 0,
      dur: 0.34,
      rot: 0,
      directHit,
    });
  }

  _launchWatermelon(canvasW, canvasH) {
    const s = this.elephant.getScale(canvasW);
    const tip = this.elephant.getTrunkTipWorld(canvasW);
    this.splitMelon = null;
    this.melon = {
      phase: "toss",
      x: canvasW * 0.5,
      y: canvasH + 26,
      startX: canvasW * 0.5,
      startY: canvasH + 26,
      targetX: tip.x,
      targetY: Math.max(64, this.elephant.y - 120 * s),
      t: 0,
      dur: 0.42,
      vx: 0,
      vy: 0,
      rot: 0,
      combo: 0,
      readyTapTimer: 0,
      stealTriggered: false,
    };
  }

  _bounceMelon(canvasW, canvasH) {
    const m = this.melon;
    if (!m) return;
    const s = this.elephant.getScale(canvasW);
    m.phase = "juggle";
    m.combo += 1;
    this.didMelonFlag = true;
    m.readyTapTimer = 0;

    // 随连颠次数微微加速并稳稳落在鼻尖节奏区
    const speedBoost = 1 + (m.combo - 1) * 0.085;
    m.vy = -Math.min(canvasH * 1.15, (430 + m.combo * 24) * s * speedBoost);
    m.vx = ((Math.random() - 0.5) * 44) * s;
    m.y = Math.min(m.y, this.elephant.y - 115 * s);
    this.elephant.triggerMelonBump(canvasW);
    this.audio.playMelonBounce?.(m.combo);

    if (m.combo >= 5 && !m.stealTriggered) {
      m.stealTriggered = true;
    }
  }

  _triggerPteroSteal(canvasW, canvasH) {
    if (!this.melon || this.pteroSteal) return;
    const m = this.melon;
    const s = this.elephant.getScale(canvasW);
    // 严格从靠近奶象那一侧的屏幕边缘俯冲飞入！
    const fromLeft = this.elephant.x < canvasW * 0.5;
    const startX = fromLeft ? -110 * s : canvasW + 110 * s;
    const startY = Math.max(48, canvasH * 0.14);
    const exitX = fromLeft ? canvasW + 140 * s : -140 * s;
    const exitY = -80 * s;

    this.pteroSteal = {
      phase: "approach",
      fromLeft,
      x: startX,
      y: startY,
      startX,
      startY,
      exitX,
      exitY,
      t: 0,
      approachDur: 0.44,
      fleeDur: 0.92,
      grabX: m.x,
      grabY: m.y,
    };
    this.audio.playPteroSwoop?.();
  }

  onPointerDown(p, input, canvasW, canvasH, easterEgg) {
    if (easterEgg.active) return;

    if (input.tool === "primary") {
      const hitWater = this.habitat.isWaterholePoint(p.x, p.y);
      if (this.elephant.state === "soaking" || this.elephant.state === "wadingIn") {
        if (this.elephant.hitTestPart(p.x, p.y, canvasW)) {
          this.elephant.earFlapVel += 6.5;
          this.elephant.happySquint = 1;
          this.audio.playElephantRumble();
          this.habitat.spawnWaterRipple(this.elephant.x, this.elephant.y + 4);
        } else if (!hitWater) {
          this.elephant.startWadeOut(p.x, p.y, canvasW, canvasH);
        } else {
          this.habitat.spawnWaterRipple(p.x, p.y);
        }
      } else if (this.elephant.state === "wadingOut") {
        if (!hitWater) {
          this.elephant.startWadeOut(p.x, p.y, canvasW, canvasH);
        } else {
          this.habitat.spawnWaterRipple(p.x, p.y);
        }
      } else if (this.elephant.hitTestPart(p.x, p.y, canvasW)) {
        this.elephant.userRequestedSpray = false;
        const gain = this.elephant.onPoke(p.x, p.y, canvasW);
        if (this.elephant.state === "trumpeting") this.didTrumpetFlag = true;
        easterEgg.addProvocation(gain, this.elephant.x, this.elephant.y - 18, (bx, by, start) =>
          this.spawnEasterBurst(bx, by, start)
        );
      } else if (hitWater) {
        this.habitat.spawnWaterRipple(p.x, p.y);
        if (this.elephant.mudHits > 0) {
          this.elephant.startWadeIn();
        } else {
          this.elephant.userRequestedSpray = true;
          const spot = this.habitat.getWaterDrinkSpot();
          if (Math.hypot(spot.x - this.elephant.x, spot.y - this.elephant.y) <= 26 && this.elephant.state === "idle") {
            this.elephant.userRequestedSpray = false;
            this.elephant.startDrinkAndSpray();
          } else {
            this.elephant.walkTo(spot.x, spot.y, canvasW, canvasH);
          }
        }
      } else {
        this.elephant.userRequestedSpray = false;
        this.elephant.walkTo(p.x, p.y, canvasW, canvasH);
      }
    } else if (input.tool === "secondary") {
      if (this.elephant.isInWater()) {
        if (!this.habitat.isWaterholePoint(p.x, p.y)) {
          const drop = this.habitat.clampToDryWander(p.x, p.y, canvasW, canvasH, 80);
          this.bananas.push({ x: drop.x, y: drop.y, rot: (Math.random() - 0.5) * 0.6 });
          if (this.bananas.length > 4) this.bananas.shift();
          this.audio.playSeedDrop();
        }
        return;
      }
      const tip = this.elephant.getTrunkTipWorld(canvasW);
      if (Math.hypot(p.x - tip.x, p.y - tip.y) < viewport.scaledHit(84, canvasW)) {
        this.elephant.startEatBanana();
        this.didEatFlag = true;
      } else {
        const uv = this.habitat.canvasToUV(p.x, p.y);
        if (uv.v >= 0.55) {
          const drop = this.habitat.clampToSavanna(p.x, p.y, canvasW, canvasH, 80);
          this.bananas.push({ x: drop.x, y: drop.y, rot: (Math.random() - 0.5) * 0.6 });
          if (this.bananas.length > 4) this.bananas.shift();
          this.audio.playSeedDrop();
        }
      }
    } else if (input.tool === "tertiary") {
      this._launchMudball(p.x, p.y, canvasW, canvasH);
    } else if (input.tool === "quaternary") {
      if (this.pteroSteal || this.elephant.isInWater()) return;
      if (!this.melon) {
        this._launchWatermelon(canvasW, canvasH);
      } else if (this.melon.phase === "juggle") {
        // 颠球下落时点击配合长鼻顶起
        const m = this.melon;
        const s = this.elephant.getScale(canvasW);
        const minHitY = this.elephant.y - 265 * s;
        const maxHitY = this.elephant.y - 12 * s;
        if (m.vy > 0 && m.y >= minHitY && m.y <= maxHitY) {
          this._bounceMelon(canvasW, canvasH);
        } else {
          m.readyTapTimer = 0.24;
        }
      }
    }
  }

  onPointerMove() {}

  onKeyAction(canvasW, easterEgg) {
    if (easterEgg.active) return;
    if (this.melon && this.melon.phase === "juggle" && !this.pteroSteal) {
      this.melon.readyTapTimer = 0.24;
      return;
    }
    const gain = this.elephant.onPoke(this.elephant.x, this.elephant.y - 66, canvasW);
    if (this.elephant.state === "trumpeting") this.didTrumpetFlag = true;
    easterEgg.addProvocation(gain, this.elephant.x, this.elephant.y - 18, (bx, by, start) =>
      this.spawnEasterBurst(bx, by, start)
    );
  }

  update(dt, input, canvasW, canvasH, isNight, easterEgg) {
    this.habitat.update(dt);
    if (easterEgg.active) return;

    const s = this.elephant.getScale(canvasW);
    const bodyC = this.elephant.getBodyCenter(s);

    // 1. 更新飞行中的红泥巴团
    for (let i = this.mudballs.length - 1; i >= 0; i--) {
      const mb = this.mudballs[i];
      mb.t += dt / mb.dur;
      mb.rot += dt * 11;
      const p = Math.min(1, mb.t);
      const arc = Math.sin(p * Math.PI) * 90 * s;
      mb.x = mb.startX + (mb.targetX - mb.startX) * p;
      mb.y = mb.startY + (mb.targetY - mb.startY) * p - arc;

      if (p >= 1) {
        const hitBody = mb.directHit || Math.hypot(mb.x - bodyC.x, mb.y - bodyC.y) < viewport.scaledHit(115, canvasW);
        if (hitBody && !this.elephant.isInWater()) {
          const fullMud = this.elephant.applyMudHit(canvasW);
          if (fullMud) this.didMudFlag = true;
        } else {
          this.audio.playMudSplat?.();
          if (this.elephant.isInWater()) {
            this.habitat.spawnWaterRipple(mb.x, mb.y);
          }
          this.habitat.spawnDustBurst(mb.x, mb.y, 10, 0.9 * s, (a) => `rgba(176, 70, 32, ${a * 0.72})`);
        }
        this.mudballs.splice(i, 1);
      }
    }

    // 2. 更新大西瓜颠球 & 翼龙抢瓜奇遇
    if (this.pteroSteal) {
      const ps = this.pteroSteal;
      if (ps.phase === "approach") {
        ps.t += dt / ps.approachDur;
        const p = Math.min(1, ps.t);
        if (this.melon) {
          ps.grabX = this.melon.x;
          ps.grabY = this.melon.y;
        }
        const ease = 1 - Math.pow(1 - p, 2);
        ps.x = ps.startX + (ps.grabX - ps.startX) * ease;
        ps.y = ps.startY + (ps.grabY - 38 * s - ps.startY) * ease;
        if (p >= 1) {
          ps.phase = "flee";
          ps.t = 0;
          ps.grabbedX = ps.x;
          ps.grabbedY = ps.y;
          this.melon = null;
          this.didPteroStealFlag = true;
          this.elephant.startShocked(2.4);
          this.habitat.spawnDustBurst(ps.x, ps.y, 14, s, (a) => `rgba(255, 245, 200, ${a * 0.8})`);
        }
      } else {
        ps.t += dt / ps.fleeDur;
        const p = Math.min(1, ps.t);
        const easeIn = p * p;
        ps.x = ps.grabbedX + (ps.exitX - ps.grabbedX) * p;
        ps.y = ps.grabbedY + (ps.exitY - ps.grabbedY) * easeIn;
        if (p >= 1) {
          this.pteroSteal = null;
        }
      }
    } else if (this.melon) {
      const m = this.melon;
      m.rot += dt * (m.phase === "toss" ? 8 : 5.5);
      if (m.phase === "toss") {
        m.t += dt / m.dur;
        const p = Math.min(1, m.t);
        const arc = Math.sin(p * Math.PI) * 110 * s;
        m.x = m.startX + (m.targetX - m.startX) * p;
        m.y = m.startY + (m.targetY - m.startY) * p - arc;
        if (p >= 1) {
          this._bounceMelon(canvasW, canvasH);
        }
      } else if (m.phase === "juggle") {
        const grav = 700 * s * (1 + Math.max(0, m.combo - 1) * 0.08);
        m.vy += grav * dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        // 柔和拉回长鼻正上方水平位
        const idealX = this.elephant.x + 52 * s * this.elephant.facingScale;
        m.x += (idealX - m.x) * Math.min(1, dt * 4.5);

        if (m.readyTapTimer > 0) {
          m.readyTapTimer = Math.max(0, m.readyTapTimer - dt);
          if (m.vy > 0 && m.y >= this.elephant.y - 265 * s && m.y <= this.elephant.y - 12 * s) {
            this._bounceMelon(canvasW, canvasH);
          }
        }

        // 第 5 下到达高空顶点附近 -> 触发 🦖 奶翼龙俯冲抢瓜！
        if (m.stealTriggered && m.vy > -110 * s) {
          this._triggerPteroSteal(canvasW, canvasH);
        } else if (m.y >= this.elephant.y - 6 * s) {
          // 失手砸地裂开成红瓤大西瓜！
          this.audio.playMelonCrack?.();
          this.habitat.spawnAirSprayDrops(
            m.x,
            this.elephant.y - 12 * s,
            canvasW,
            24,
            (a) => `rgba(235, 58, 68, ${a * 0.85})`
          );
          this.splitMelon = {
            x: Math.max(80, Math.min(canvasW - 80, m.x)),
            y: this.elephant.y,
            eaten: false,
            timer: 0,
          };
          this.didMelonFlag = true;
          this.melon = null;
        }
      }
    }

    if (this.splitMelon) {
      this.splitMelon.timer += dt;
      if (this.splitMelon.eaten && this.elephant.state !== "melonEat" && this.splitMelon.timer > 0.35) {
        this.splitMelon = null;
      }
    }

    const provGain = this.elephant.update(
      dt,
      input,
      this.bananas,
      canvasW,
      canvasH,
      isNight,
      easterEgg.getSuspicionLevel(),
      { melonActive: Boolean(this.melon || this.pteroSteal), splitMelon: this.splitMelon }
    );

    if (this.elephant.state === "eating") this.didEatFlag = true;
    if (this.elephant.state === "drinking" || this.elephant.state === "spraying") this.didDrinkFlag = true;
    if (this.elephant.state === "trumpeting" || this.elephant.state === "teasing") this.didTrumpetFlag = true;
    if (this.elephant.state === "melonEat") this.didMelonFlag = true;

    if (provGain > 0) {
      easterEgg.addProvocation(provGain, this.elephant.x, this.elephant.y - 18, (bx, by, start) =>
        this.spawnEasterBurst(bx, by, start)
      );
    }
  }

  _drawPropImg(ctx, img, x, y, drawW, rot = 0, shadowY = 0, flipX = 1) {
    if (!img || !img.complete || img.naturalWidth <= 0) return;
    const drawH = drawW / (img.naturalWidth / img.naturalHeight);
    ctx.save();
    if (shadowY !== null) {
      ctx.save();
      ctx.translate(x, y + shadowY);
      ctx.fillStyle = "rgba(58, 36, 16, 0.28)";
      ctx.beginPath();
      ctx.ellipse(0, 0, drawW * 0.44, drawW * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(flipX, 1);
    ctx.drawImage(img, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
    ctx.restore();
  }

  drawBackground(ctx, w, h) {
    this.habitat.drawBackground(ctx, w, h);
    const s = this.elephant.getScale(w);

    for (const b of this.bananas) {
      this._drawPropImg(ctx, this.propImgs.banana, b.x, b.y - 16 * s, 54 * s, b.rot, 14 * s);
    }

    if (this.splitMelon && !this.splitMelon.eaten) {
      this._drawPropImg(ctx, this.propImgs.watermelonSplit, this.splitMelon.x, this.splitMelon.y - 24 * s, 86 * s, 0, 22 * s);
    }
  }

  drawEntity(ctx, w) {
    this.elephant.draw(ctx, w);
  }

  drawPropsDuringEasterEgg(ctx, w) {
    const s = this.elephant.getScale(w);
    if (this.splitMelon && !this.splitMelon.eaten) {
      this._drawPropImg(ctx, this.propImgs.watermelonSplit, this.splitMelon.x, this.splitMelon.y - 24 * s, 86 * s, 0, 22 * s);
    }
  }

  drawSecondaryCursor(ctx, input, canvasW) {
    if (this.elephant.state === "eating") return;
    const cs = viewport.getPropScale(canvasW, 0.54, 1.08);
    const tilt = input.down ? -0.32 : -0.08;
    this._drawPropImg(ctx, this.propImgs.banana, input.x, input.y, 64 * cs, tilt, null);
  }

  drawTertiaryCursor(ctx, input, canvasW) {
    const cs = viewport.getPropScale(canvasW, 0.54, 1.08);
    const tilt = input.down ? -0.18 : 0.05;
    this._drawPropImg(ctx, this.propImgs.mudball, input.x, input.y, 52 * cs, tilt, null);
  }

  drawQuaternaryCursor(ctx, input, canvasW) {
    if (this.melon || this.pteroSteal) return;
    const cs = viewport.getPropScale(canvasW, 0.54, 1.08);
    this._drawPropImg(ctx, this.propImgs.watermelon, input.x, input.y, 68 * cs, input.down ? -0.12 : 0.05, null);
  }

  drawForeground(ctx, w, h) {
    const s = this.elephant.getScale(w);

    // 飞行中的红泥团
    for (const mb of this.mudballs) {
      this._drawPropImg(ctx, this.propImgs.mudball, mb.x, mb.y, 44 * s, mb.rot, null);
    }

    // 进行中的大西瓜颠球
    if (this.melon) {
      const m = this.melon;
      const melonW = (m.phase === "toss" ? 86 - 16 * Math.min(1, m.t) : 70) * s;
      const groundDist = Math.max(0, this.elephant.y - m.y);
      const shAlpha = Math.max(0.08, 0.34 - groundDist / (420 * s));
      ctx.save();
      ctx.fillStyle = `rgba(60, 38, 16, ${shAlpha})`;
      ctx.beginPath();
      ctx.ellipse(m.x, this.elephant.y + 4 * s, 32 * s, 10 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 颠球时机高亮光环
      if (m.phase === "juggle" && m.vy > 0 && m.y >= this.elephant.y - 265 * s && m.y <= this.elephant.y - 12 * s) {
        ctx.save();
        ctx.strokeStyle = "rgba(255, 224, 92, 0.82)";
        ctx.lineWidth = 3 * s;
        ctx.beginPath();
        ctx.arc(m.x, m.y, 44 * s, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      this._drawPropImg(ctx, this.propImgs.watermelon, m.x, m.y, melonW, m.rot, null);

      // 轻巧连颠计数胶囊
      if (m.phase === "juggle" && m.combo > 0) {
        ctx.save();
        const label = m.combo >= 5 ? "🍉 5 连颠！小心头顶…" : `🍉 连颠 ${m.combo} / 5（下落时点屏顶起）`;
        ctx.font = `700 ${Math.round(Math.max(11, 13 * s))}px "PingFang SC", sans-serif`;
        const tw = ctx.measureText(label).width + 24;
        const bx = w * 0.5 - tw * 0.5;
        const by = Math.max(52, h * 0.09);
        ctx.fillStyle = "rgba(42, 28, 16, 0.72)";
        ctx.beginPath();
        ctx.roundRect(bx, by, tw, 28, 999);
        ctx.fill();
        ctx.fillStyle = "#fff5d6";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, w * 0.5, by + 14.5);
        ctx.restore();
      }
    }

    // 🦖 奶翼龙俯冲抢瓜演出（原图均朝左，left->right 水平翻转）
    if (this.pteroSteal) {
      const ps = this.pteroSteal;
      const isStealing = ps.phase === "flee";
      const img = isStealing ? this.propImgs.pteroSteal : this.propImgs.pteroGlide;
      const flipX = ps.fromLeft ? -1 : 1;
      const tilt = isStealing ? (ps.fromLeft ? -0.18 : 0.18) : ps.fromLeft ? 0.14 : -0.14;
      const drawW = (isStealing ? 182 : 176) * s;
      this._drawPropImg(ctx, img, ps.x, ps.y, drawW, tilt, null, flipX);
    }

    this.habitat.drawForegroundLighting(ctx, w, h);
  }
}
