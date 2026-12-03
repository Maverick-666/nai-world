import { loadImageWithRetry } from "../imgLoader.js";
import { viewport } from "../viewport.js?v=2.6.0";

/**
 * 奶象稀树草原水洼生态场景（Elephas nailongus · NO. 03）：
 * - 东非落日稀树草原红土地 + 右侧清澈浅水洼（实时涟漪倒影）+ 远景金合欢剪影树 + 随风金黄茅草
 * - 白昼暖金落日草原 ↔ 月夜璀璨星空与划过流星
 * - 左下角开小红花的迷你草原仙人掌（隐藏彩蛋双击热区）
 * - 奶象本体（1:1 还原奶黄磨砂 3D 软胶原型）：圆润象背、超大弧形内凹圆耳、4 条小粗柱腿、卷翘灵动小长鼻、球头小尾巴、纯绿黑无白点大眼
 * - 招牌互动：重步大象脚印与微微震地、揉大耳朵开心扇风呜噜、戳胖屁股受惊吹小号象鸣、水洼吸水对着镜头喷水花并在玻璃画布留下缓缓滑落的晶莹水珠、金黄小香蕉投喂与悬空耍象！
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
    this.drawRect = { x: 0, y: 0, w: 1, h: 1 };

    this.time = 0;
    this.breezePhase = 0.5;
    this.targetNight = 0;
    this.nightMix = 0;

    this.cactusHover = false;
    this.cactusGlow = 0;

    // 脚印、红土尘埃、水洼涟漪、喷射水花粒子、以及挂在镜头玻璃上的透明水珠！
    this.footprints = [];
    this.dust = [];
    this.ripples = [];
    this.sprayDrops = [];
    this.screenDroplets = [];

    // 星空与流星（月夜）
    const rand = createSeededRandom(9981);
    this.stars = Array.from({ length: 54 }, () => ({
      u: rand(),
      v: rand() * 0.42,
      r: 0.9 + rand() * 1.6,
      phase: rand() * Math.PI * 2,
      spd: 1.2 + rand() * 2.4,
    }));
    this.shootingStar = null;
    this.nextShootingStar = 2.8;

    // 随风轻晃的前景/边缘金黄茅草簇
    this.grassTufts = [
      { u: 0.05, v: 0.78, scale: 1.05, blades: 7 },
      { u: 0.11, v: 0.86, scale: 0.9, blades: 6 },
      { u: 0.24, v: 0.58, scale: 0.68, blades: 5 },
      { u: 0.56, v: 0.56, scale: 0.62, blades: 5 },
      { u: 0.93, v: 0.84, scale: 1.0, blades: 7 },
    ];
  }

  /** 离屏预渲染温暖辽阔的东非落日稀树草原水洼底图 */
  _buildSavannaBackdrop(W, H) {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d");
    const rand = createSeededRandom(334455);

    // 1. 落日暖金稀树草原天空渐变
    const skyGrad = g.createLinearGradient(0, 0, 0, H * 0.56);
    skyGrad.addColorStop(0, "#7ea3b8");
    skyGrad.addColorStop(0.38, "#c9b99c");
    skyGrad.addColorStop(0.76, "#efc688");
    skyGrad.addColorStop(1, "#f7d99e");
    g.fillStyle = skyGrad;
    g.fillRect(0, 0, W, H * 0.6);

    // 温暖落日柔和太阳光轮（右上偏中）
    const sunGrad = g.createRadialGradient(W * 0.74, H * 0.34, 16, W * 0.74, H * 0.34, W * 0.32);
    sunGrad.addColorStop(0, "rgba(255, 250, 224, 0.92)");
    sunGrad.addColorStop(0.22, "rgba(255, 226, 152, 0.55)");
    sunGrad.addColorStop(0.65, "rgba(248, 192, 112, 0.18)");
    sunGrad.addColorStop(1, "rgba(248, 192, 112, 0)");
    g.fillStyle = sunGrad;
    g.fillRect(0, 0, W, H * 0.62);

    // 2. 柔雾远山与草原地平线
    g.fillStyle = "rgba(176, 134, 92, 0.42)";
    g.beginPath();
    g.moveTo(0, H * 0.49);
    g.quadraticCurveTo(W * 0.22, H * 0.42, W * 0.44, H * 0.47);
    g.quadraticCurveTo(W * 0.72, H * 0.41, W, H * 0.48);
    g.lineTo(W, H * 0.62);
    g.lineTo(0, H * 0.62);
    g.closePath();
    g.fill();

    // 3. 远方非洲经典金合欢剪影树（Acacia trees）
    this._drawAcaciaTree(g, W * 0.21, H * 0.505, 0.88, "rgba(116, 84, 54, 0.58)");
    this._drawAcaciaTree(g, W * 0.86, H * 0.495, 1.08, "rgba(104, 74, 48, 0.65)");
    this._drawAcaciaTree(g, W * 0.43, H * 0.485, 0.52, "rgba(132, 98, 66, 0.42)");

    // 4. 多频 fBM 法线光照红土草原地面（细腻自然泥土颗粒与柔和光影）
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
      const persp = (v - 0.49) / 0.51; // 0 地平线 -> 1 前景
      for (let x = 0; x < W; x++) {
        const u = x / W;
        const surfWave = Math.sin(u * 5.2) * 0.008;
        if (v < 0.495 + surfWave) continue;

        const nx = u * 14;
        const ny = v * 16;
        const h0 = fbm(nx, ny);
        const hx = fbm(nx + 0.08, ny) - h0;
        const hy = fbm(nx, ny + 0.08) - h0;
        const grain = sampleNoise(u * 95, v * 72);

        // 柔和温润红土/赭黄稀树草原地表法线光照（细腻丝绒土感，不过度凹凸）
        const light = Math.max(0.72, Math.min(1.16, 0.96 - hx * 1.35 - hy * 1.65));
        const sunWash = Math.max(0, 1 - Math.hypot((u - 0.54) * 1.25, (v - 0.68) * 2.4)) * 22;

        // 判断是否落入右侧草原浅水洼（椭圆不规则水坑：中心 u=0.83, v=0.73）
        const wu = (u - 0.84) / 0.24;
        const wv = (v - 0.74) / 0.155;
        const wDist = Math.hypot(wu, wv) + (h0 - 0.5) * 0.22;

        // 干燥暖赭黄红土基础色
        let r = (196 + h0 * 20 + grain * 10 + sunWash) * light;
        let gr = (152 + h0 * 16 + grain * 9 + sunWash * 0.85) * light;
        let b = (100 + h0 * 12 + grain * 7 + sunWash * 0.55) * light;

        // 远景地平线带微微草原干草金绿调
        if (persp < 0.22) {
          const grassMix = (1 - persp / 0.22) * 0.55;
          r = r * (1 - grassMix) + 178 * grassMix;
          gr = gr * (1 - grassMix) + 148 * grassMix;
          b = b * (1 - grassMix) + 86 * grassMix;
        }

        // 水洼周边湿润深色泥岸带
        if (wDist < 1.18 && wDist >= 0.96) {
          const wet = 1 - (wDist - 0.96) / 0.22;
          r *= 1 - wet * 0.34;
          gr *= 1 - wet * 0.34;
          b *= 1 - wet * 0.32;
        } else if (wDist < 0.96) {
          // 倒映暖金天光与青蓝苍穹的清澈草原浅水洼
          const depth = Math.min(1, (0.96 - wDist) * 2.6);
          const waterR = 112 + (1 - depth) * 62 + Math.sin(v * 68 + h0 * 6) * 8;
          const waterG = 148 + (1 - depth) * 32 + Math.sin(v * 68 + h0 * 6) * 8;
          const waterB = 152 + depth * 18;
          const shoreBlend = Math.min(1, (0.96 - wDist) * 9);
          r = r * (1 - shoreBlend) + waterR * shoreBlend;
          gr = gr * (1 - shoreBlend) + waterG * shoreBlend;
          b = b * (1 - shoreBlend) + waterB * shoreBlend;
        }

        const idx = ((y - horizonY) * W + x) * 4;
        px[idx] = Math.max(0, Math.min(255, r));
        px[idx + 1] = Math.max(0, Math.min(255, gr));
        px[idx + 2] = Math.max(0, Math.min(255, b));
        px[idx + 3] = 255;
      }
    }
    g.putImageData(imgData, 0, horizonY);

    // 5. 水洼水面暖阳反光柔带
    const waterGlint = g.createRadialGradient(W * 0.82, H * 0.71, 10, W * 0.82, H * 0.72, W * 0.16);
    waterGlint.addColorStop(0, "rgba(255, 246, 206, 0.38)");
    waterGlint.addColorStop(0.55, "rgba(255, 224, 152, 0.14)");
    waterGlint.addColorStop(1, "rgba(255, 224, 152, 0)");
    g.fillStyle = waterGlint;
    g.beginPath();
    g.ellipse(W * 0.82, H * 0.72, W * 0.17, H * 0.09, -0.05, 0, Math.PI * 2);
    g.fill();

    // 6. 左下角带小红花的迷你草原仙人掌（隐藏彩蛋双击热区：u=0.145, v=0.695）
    this._drawSavannaCactus(g, W * 0.145, H * 0.695, 1.0);

    return c;
  }

  _drawAcaciaTree(g, x, y, scale, color) {
    g.save();
    g.translate(x, y);
    g.scale(scale, scale);
    g.fillStyle = color;
    g.strokeStyle = color;
    g.lineCap = "round";

    // 略带弧度的细长主干与伞状分枝
    g.lineWidth = 4.5;
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(3, -24, -2, -52);
    g.stroke();

    g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(-1, -34);
    g.quadraticCurveTo(-18, -46, -34, -52);
    g.moveTo(0, -38);
    g.quadraticCurveTo(22, -48, 38, -53);
    g.stroke();

    // 标志性平顶宽阔金合欢树冠
    const puffs = [
      { cx: -32, cy: -56, rx: 24, ry: 7.5 },
      { cx: 0, cy: -60, rx: 32, ry: 9.5 },
      { cx: 34, cy: -56, rx: 26, ry: 8 },
      { cx: -12, cy: -54, rx: 22, ry: 7 },
      { cx: 16, cy: -54, rx: 22, ry: 7 },
    ];
    for (const p of puffs) {
      g.beginPath();
      g.ellipse(p.cx, p.cy, p.rx, p.ry, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  _drawSavannaCactus(g, cx, cy, scale) {
    g.save();
    g.translate(cx, cy);
    g.scale(scale, scale);

    // 贴地阴影
    const sh = g.createRadialGradient(8, 22, 4, 8, 22, 30);
    sh.addColorStop(0, "rgba(84, 54, 28, 0.45)");
    sh.addColorStop(1, "rgba(84, 54, 28, 0)");
    g.fillStyle = sh;
    g.beginPath();
    g.ellipse(8, 22, 30, 11, 0.08, 0, Math.PI * 2);
    g.fill();

    // 胖乎乎小仙人掌球 + 一只小侧芽
    const cGrad = g.createRadialGradient(-8, -8, 3, 0, 2, 26);
    cGrad.addColorStop(0, "#8EB860");
    cGrad.addColorStop(0.6, "#5C873C");
    cGrad.addColorStop(1, "#3B5B26");

    // 右侧小圆芽
    g.fillStyle = cGrad;
    g.beginPath();
    g.ellipse(18, 8, 10, 11, 0.25, 0, Math.PI * 2);
    g.fill();

    // 主仙人掌圆球
    g.beginPath();
    g.ellipse(0, 2, 19, 22, 0, 0, Math.PI * 2);
    g.fill();

    // 柔和竖棱纹
    g.strokeStyle = "rgba(44, 72, 28, 0.26)";
    g.lineWidth = 1.6;
    for (const off of [-8, 0, 8]) {
      g.beginPath();
      g.moveTo(off * 0.65, -18);
      g.quadraticCurveTo(off * 1.25, 2, off * 0.7, 22);
      g.stroke();
    }

    // 头顶绽放的一朵鲜亮珊瑚小红花（醒目可爱，适合作为隐藏双击点！）
    const petals = 6;
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * Math.PI * 2;
      g.fillStyle = i % 2 === 0 ? "#F2644B" : "#E04A38";
      g.beginPath();
      g.ellipse(Math.cos(a) * 6, -21 + Math.sin(a) * 4.2, 5.5, 3.6, a, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = "#FFE46B";
    g.beginPath();
    g.arc(0, -21, 3.4, 0, Math.PI * 2);
    g.fill();

    g.restore();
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

  /** 左下角小红花仙人掌隐藏彩蛋热区（精准对齐 savanna-day.webp 实拍红花仙人掌） */
  getCactusHitCircle() {
    const p = this.photoLoaded ? this.uvToCanvas(0.205, 0.77) : this.uvToCanvas(0.145, 0.695);
    return { x: p.x, y: p.y, r: Math.min(this.drawRect.w, this.drawRect.h) * 0.06 };
  }

  /** 右侧水洼饮水点（奶象走来吸水喷水花的最佳岸边坐标） */
  getWaterDrinkSpot() {
    return this.photoLoaded ? this.uvToCanvas(0.49, 0.71) : this.uvToCanvas(0.65, 0.74);
  }

  /** 水洼水面中心（用于激发涟漪） */
  getWaterSurfacePoint() {
    return this.photoLoaded ? this.uvToCanvas(0.71, 0.70) : this.uvToCanvas(0.76, 0.74);
  }

  /** 是否靠近浅水洼 */
  isNearWaterhole(x, y) {
    const uv = this.canvasToUV(x, y);
    if (this.photoLoaded) {
      return uv.u > 0.43 && uv.v > 0.56 && uv.v < 0.86;
    }
    return uv.u > 0.56 && uv.v > 0.62 && uv.v < 0.86;
  }

  /** 限制奶象在开阔红土草原岸边活动（不踏进深水中心也不踩仙人掌） */
  clampToSavanna(x, y, canvasW, canvasH, margin = 86) {
    const uv = this.canvasToUV(x, y);
    const u = this.photoLoaded ? Math.max(0.22, Math.min(0.55, uv.u)) : Math.max(0.24, Math.min(0.68, uv.u));
    const v = Math.max(0.56, Math.min(0.86, uv.v));
    const p = this.uvToCanvas(u, v);
    return {
      x: Math.max(margin, Math.min(canvasW - margin, p.x)),
      y: Math.max(canvasH * 0.54, Math.min(canvasH - 36, p.y)),
    };
  }

  /** 踩出圆润扎实的大象泥土脚印 */
  addElephantFootprint(x, y, scale = 1) {
    this.footprints.push({
      x,
      y,
      r: 13 * scale,
      age: 0,
      life: 14,
    });
    if (this.footprints.length > 75) this.footprints.shift();
  }

  spawnDustBurst(x, y, count = 10, scale = 1) {
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * 0.1 - Math.random() * Math.PI * 0.8;
      const spd = (32 + Math.random() * 76) * scale;
      this.dust.push({
        x: x + (Math.random() - 0.5) * 44,
        y: y + (Math.random() - 0.5) * 12,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 12,
        r: (4 + Math.random() * 7) * scale,
        age: 0,
        life: 0.65 + Math.random() * 0.45,
      });
    }
  }

  spawnWaterRipple(x, y) {
    this.ripples.push({ x, y, r: 8, maxR: 58 + Math.random() * 26, age: 0, life: 1.4 });
    if (this.ripples.length > 16) this.ripples.shift();
  }

  /** 奶象朝镜头喷出弧形水花，并把晶莹透明的水珠挂到画布“玻璃”上缓缓滑落！ */
  spawnScreenWaterSpray(fromX, fromY, canvasW, canvasH) {
    // 1. 空中飞向镜头的水花粒子
    for (let i = 0; i < 28; i++) {
      const ang = -Math.PI * 0.25 - Math.random() * Math.PI * 0.5;
      const spd = 160 + Math.random() * 260;
      this.sprayDrops.push({
        x: fromX + (Math.random() - 0.5) * 16,
        y: fromY + (Math.random() - 0.5) * 12,
        vx: Math.cos(ang) * spd + (canvasW * 0.5 - fromX) * 0.55,
        vy: Math.sin(ang) * spd - 60,
        r: 2.8 + Math.random() * 4.2,
        age: 0,
        life: 0.45 + Math.random() * 0.35,
      });
    }

    // 2. 挂在“屏幕玻璃”上的 10-13 颗晶莹水珠（大小错落，带真实折射高光与重力缓滑！）
    const dropCount = 10 + Math.floor(Math.random() * 4);
    for (let i = 0; i < dropCount; i++) {
      const r = 5.5 + Math.random() * 11.5;
      this.screenDroplets.push({
        x: canvasW * (0.16 + Math.random() * 0.68),
        y: canvasH * (0.12 + Math.random() * 0.54),
        r,
        vy: r > 11 ? 10 + Math.random() * 14 : 2.5 + Math.random() * 5,
        age: 0,
        delay: 0.12 + Math.random() * 0.22,
        life: 5.5 + Math.random() * 3.5,
      });
    }
    if (this.screenDroplets.length > 26) {
      this.screenDroplets.splice(0, this.screenDroplets.length - 26);
    }
  }

  update(dt, pointerX, pointerY) {
    this.time += dt;
    this.breezePhase = 0.5 + 0.5 * Math.sin(this.time * 0.62);
    this.nightMix += (this.targetNight - this.nightMix) * Math.min(1, dt * 4.5);

    const cac = this.getCactusHitCircle();
    this.cactusHover = Math.hypot(pointerX - cac.x, pointerY - cac.y) <= cac.r;
    this.cactusGlow += ((this.cactusHover ? 1 : 0) - this.cactusGlow) * Math.min(1, dt * 8);

    // 月夜流星调度
    if (this.nightMix > 0.5) {
      if (this.shootingStar) {
        this.shootingStar.age += dt;
        if (this.shootingStar.age >= this.shootingStar.life) {
          this.shootingStar = null;
        }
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

    for (let i = this.screenDroplets.length - 1; i >= 0; i--) {
      const dr = this.screenDroplets[i];
      dr.age += dt;
      if (dr.age > dr.delay) {
        dr.y += dr.vy * dt;
        dr.x += Math.sin(this.time * 2.2 + i) * 1.4 * dt;
      }
      if (dr.age >= dr.life) this.screenDroplets.splice(i, 1);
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

    // 圆润扎实的大象红土脚印（带立体凹影与微亮泥边）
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

    // 仙人掌小红花悬停微光
    if (this.cactusGlow > 0.02) {
      const cac = this.getCactusHitCircle();
      ctx.save();
      const rg = ctx.createRadialGradient(cac.x, cac.y - 12, 4, cac.x, cac.y - 12, cac.r * 1.45);
      rg.addColorStop(0, `rgba(255, 236, 178, ${0.44 * this.cactusGlow})`);
      rg.addColorStop(1, "rgba(255, 236, 178, 0)");
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(cac.x, cac.y - 12, cac.r * 1.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 中远景茅草簇（位于奶象活动区域后方，画在背景层避免遮挡奶象身体！）
    this._drawGrassTufts(ctx, (t) => t.v < 0.72);
  }

  _drawGrassTufts(ctx, predicate) {
    // 实拍 savanna-day.webp 已自带逼真干草，仅在程序化兜底模式绘制矢量草簇
    if (this.photoLoaded) return;
    ctx.save();
    for (const tuft of this.grassTufts) {
      if (!predicate(tuft)) continue;
      const p = this.uvToCanvas(tuft.u, tuft.v);
      const sway = Math.sin(this.time * 1.9 + tuft.u * 9) * 7 * tuft.scale;
      for (let i = 0; i < tuft.blades; i++) {
        const frac = i / (tuft.blades - 1) - 0.5;
        const bh = (24 + (i % 3) * 9) * tuft.scale;
        ctx.strokeStyle = i % 2 === 0 ? "rgba(186, 152, 74, 0.85)" : "rgba(154, 122, 56, 0.82)";
        ctx.lineWidth = 2.1 * tuft.scale;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p.x + frac * 12 * tuft.scale, p.y);
        ctx.quadraticCurveTo(
          p.x + frac * 18 * tuft.scale + sway * 0.5,
          p.y - bh * 0.55,
          p.x + frac * 28 * tuft.scale + sway,
          p.y - bh
        );
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  drawForegroundLighting(ctx, w, h) {
    // 仅将前景角落茅草簇画在最前层，保留纵深框景感
    this._drawGrassTufts(ctx, (t) => t.v >= 0.72);

    // 踩踏扬起的暖黄草原尘埃
    if (this.dust.length > 0) {
      ctx.save();
      for (const d of this.dust) {
        const a = Math.max(0, 1 - d.age / d.life);
        ctx.fillStyle = `rgba(222, 186, 134, ${a * 0.36})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r * (1 + (1 - a) * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 空中飞溅的水花粒子
    if (this.sprayDrops.length > 0) {
      ctx.save();
      for (const sp of this.sprayDrops) {
        const a = Math.max(0, 1 - sp.age / sp.life);
        ctx.fillStyle = `rgba(226, 248, 255, ${a * 0.85})`;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 月夜靛紫稀树草原星空 + 闪烁繁星 + 划过流星
    if (this.nightMix > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = `rgba(54, 58, 114, ${this.nightMix * 0.78})`;
      ctx.fillRect(0, 0, w, h);

      ctx.globalCompositeOperation = "source-over";
      const skyDark = ctx.createLinearGradient(0, 0, 0, h * 0.52);
      skyDark.addColorStop(0, `rgba(14, 18, 48, ${this.nightMix * 0.68})`);
      skyDark.addColorStop(1, "rgba(18, 22, 54, 0)");
      ctx.fillStyle = skyDark;
      ctx.fillRect(0, 0, w, h * 0.52);

      // 繁星闪烁
      for (const st of this.stars) {
        const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(this.time * st.spd + st.phase));
        ctx.fillStyle = `rgba(240, 246, 255, ${tw * this.nightMix * 0.92})`;
        ctx.beginPath();
        ctx.arc(st.u * w, st.v * h, st.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 偶发浪漫草原流星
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

    // === 挂在画布“玻璃镜头”上的晶莹水珠（最顶层！折射高光 + 微微滑落）===
    if (this.screenDroplets.length > 0) {
      ctx.save();
      for (const dr of this.screenDroplets) {
        if (dr.age < dr.delay) continue;
        const t = (dr.age - dr.delay) / (dr.life - dr.delay);
        const alpha = t < 0.08 ? t / 0.08 : t > 0.72 ? Math.max(0, (1 - t) / 0.28) : 1;
        const r = dr.r;

        ctx.save();
        ctx.globalAlpha = alpha * 0.92;
        ctx.translate(dr.x, dr.y);

        // 水珠下方柔微投射阴影
        ctx.fillStyle = "rgba(32, 44, 52, 0.22)";
        ctx.beginPath();
        ctx.ellipse(2, 3.5, r * 0.96, r * 1.08, 0, 0, Math.PI * 2);
        ctx.fill();

        // 半透明清透水体与边缘折射
        const dg = ctx.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.1, 0, 0, r * 1.1);
        dg.addColorStop(0, "rgba(255, 255, 255, 0.42)");
        dg.addColorStop(0.55, "rgba(218, 242, 255, 0.18)");
        dg.addColorStop(0.88, "rgba(182, 224, 244, 0.46)");
        dg.addColorStop(1, "rgba(255, 255, 255, 0.62)");
        ctx.fillStyle = dg;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.92, r * 1.06, 0, 0, Math.PI * 2);
        ctx.fill();

        // 左上晶莹玻璃反光点 + 底部弯月折射亮弧
        ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
        ctx.beginPath();
        ctx.ellipse(-r * 0.32, -r * 0.36, r * 0.24, r * 0.16, -0.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
        ctx.lineWidth = Math.max(1, r * 0.12);
        ctx.beginPath();
        ctx.arc(0, r * 0.12, r * 0.68, 0.35, Math.PI - 0.35);
        ctx.stroke();

        ctx.restore();
      }
      ctx.restore();
    }
  }
}

/**
 * 奶象实体（Elephas nailongus — 1:1 还原奶黄磨砂 3D 软胶原型）
 */
class NaiElephant {
  constructor(habitat, audio) {
    this.habitat = habitat;
    this.audio = audio;

    this.x = 450;
    this.y = 430; // 四条粗柱腿落地的红土坐标
    this.targetX = null;
    this.targetY = null;

    // 体型滑块 0..10
    this.sizeLevel = 5;
    this.plumpLevel = 5;

    // 朝向：-1 朝左（还原原图经典朝向！），+1 朝右，支持丝滑转身
    this.facing = -1;
    this.facingScale = -1;

    // 状态机: idle | walking | petted | trumpeting | drinking | spraying | eating | teasing
    this.state = "idle";
    this.stateTimer = 0;
    this.idleNextAction = 3.6;

    this.time = 0;
    this.walkPhase = 0;
    this.stepAccum = 0;
    this.stepShake = 0;

    // 大耳朵扇风、卷翘长鼻动态控制、小圆球尾巴摇摆
    this.earFlap = 0;
    this.earFlapVel = 0;
    this.trunkRaise = 0; // -1 垂下吸水, 0 自然卷翘, +1 高举吹小号/喷水
    this.trunkReachX = 0; // 追随香蕉伸展偏移
    this.trunkReachY = 0;
    this.tailWag = 0;

    // 软体弹性弹簧
    this.squishX = 1;
    this.squishY = 1;
    this.squishVx = 0;
    this.squishVy = 0;
    this.pokeOffsetX = 0;
    this.pokeOffsetY = 0;
    this.pokeDepth = 0;

    // 眼神与情绪
    this.lookX = 0;
    this.lookY = 0;
    this.blinkTimer = 2.8;
    this.blinkPhase = 0;
    this.happySquint = 0;
    this.suspicion = 0;
    this.sleepiness = 0;

    this.recentPokes = [];
    this.soundCd = 0;
    this.wantPostEatSpray = false;
    this.eatingBananaProgress = 0;

    // 加载 5 张真实 3D 奶象手办级多姿态贴图（站立 / 迈步走路 / 眯眼卷香蕉吃 / 仰鼻喷水花 / 低鼻饮水）
    this.sprites = {};
    for (const name of ["idle", "walk", "happy", "spray", "drink"]) {
      const img = new Image();
      img.src = `assets/images/elephant-${name}.webp`;
      this.sprites[name] = img;
    }
  }

  getCurrentPoseKey() {
    if (this.state === "eating") return "happy";
    if (this.state === "drinking") return "drink";
    if (this.state === "spraying" || this.state === "trumpeting") return "spray";
    if (this.state === "walking") {
      return Math.sin(this.walkPhase) > -0.15 ? "walk" : "idle";
    }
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
    return 0.82 + (this.plumpLevel / 10) * 0.40;
  }

  getBodyCenter(s) {
    return { x: this.x, y: this.y - 84 * s };
  }

  /** 获取长鼻尖端的世界坐标（精准对齐真实 3D 奶象长鼻喷水口与香蕉接食位） */
  getTrunkTipWorld(canvasW) {
    const s = this.getScale(canvasW);
    if (this.state === "spraying" || this.state === "trumpeting") {
      return {
        x: this.x + 68 * s * this.facingScale,
        y: this.y - 188 * s,
      };
    }
    if (this.state === "drinking") {
      return {
        x: this.x + 98 * s * this.facingScale,
        y: this.y - 24 * s,
      };
    }
    return {
      x: this.x + 88 * s * this.facingScale,
      y: this.y - 60 * s,
    };
  }

  /** 检测点击区域：body | ear | butt（触屏自动放大热区） */
  hitTestPart(px, py, canvasW) {
    const s = this.getScale(canvasW);
    const m = viewport.hitMult();
    const plump = this.getPlumpFactor();
    const c = this.getBodyCenter(s);
    const lx = (px - c.x) * this.facingScale; // >0 为前头方向, <0 为后屁股方向
    const ly = py - c.y;

    const dx = lx / (104 * s * m);
    const dy = ly / (84 * s * plump * m);
    if (dx * dx + dy * dy > 1.1) return null;
    if (lx < -32 * s) return "butt";
    if (lx > -18 * s && lx < 42 * s && ly < 22 * s) return "ear";
    return "body";
  }

  /** 收到手掌点击/戳击 */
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

    // 缺德戳圆屁股，或者连戳 3 次 -> 高举长鼻吹响滑稽小号象鸣“噗——叭！”
    if (part === "butt" || this.recentPokes.length >= 3) {
      this.startTrumpet(part === "butt");
      return part === "butt" ? 18 : 24;
    }

    // 揉大耳朵/大脑袋 -> 开心大耳朵扇风 + 温柔低沉“呜噜~”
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
      this.x += this.facing * 26;
    }
  }

  startDrinkAndSpray() {
    this.state = "drinking";
    this.stateTimer = 0;
    this.facing = 1; // 面向右侧浅水洼！
    this.audio.playWaterSlurp();
    const wp = this.habitat.getWaterSurfacePoint();
    this.habitat.spawnWaterRipple(wp.x - 24, wp.y);
  }

  startEatBanana() {
    this.state = "eating";
    this.stateTimer = 0;
    this.eatingBananaProgress = 0;
    this.earFlapVel += 7.5;
    this.audio.playMunch();
    this.hasEatenBanana = true;
    // 吃完香蕉心情极好，会主动走向水洼喝水喷出真实彩虹水雾与漫天折射水珠！
    this.wantPostEatSpray = true;
  }

  walkTo(px, py, canvasW, canvasH) {
    if (this.state === "drinking" || this.state === "spraying" || this.state === "eating") return;
    const clamped = this.habitat.clampToSavanna(px, py, canvasW, canvasH);
    if (Math.hypot(clamped.x - this.x, clamped.y - this.y) > 28) {
      this.targetX = clamped.x;
      this.targetY = clamped.y;
      if (Math.abs(clamped.x - this.x) > 10) {
        this.facing = clamped.x >= this.x ? 1 : -1;
      }
      this.state = "walking";
      this.stateTimer = 0;
    }
  }

  getStepCameraShake() {
    if (this.stepShake <= 0.01) return { x: 0, y: 0 };
    return {
      x: 0,
      y: Math.sin(this.stepShake * Math.PI) * 2.1,
    };
  }

  update(dt, input, bananas, canvasW, canvasH, isNight, suspicionLevel) {
    let provGain = 0;
    const s = this.getScale(canvasW);
    this.time += dt;
    this.stateTimer += dt;
    this.soundCd = Math.max(0, this.soundCd - dt);
    this.stepShake = Math.max(0, this.stepShake - dt * 6.5);
    this.suspicion += (suspicionLevel - this.suspicion) * Math.min(1, dt * 6);
    this.sleepiness += ((isNight ? 0.56 : 0) - this.sleepiness) * Math.min(1, dt * 1.4);

    // 丝滑左右转身
    this.facingScale += (this.facing - this.facingScale) * Math.min(1, dt * 8.5);

    // 软体弹簧物理
    const k = 125;
    const damp = 12;
    this.squishVx += ((1 - this.squishX) * k - this.squishVx * damp) * dt;
    this.squishVy += ((1 - this.squishY) * k - this.squishVy * damp) * dt;
    this.squishX += this.squishVx * dt;
    this.squishY += this.squishVy * dt;
    this.pokeDepth = Math.max(0, this.pokeDepth - dt * 3.2);

    // 大耳朵弹簧物理扇风
    this.earFlapVel += (-this.earFlap * 45 - this.earFlapVel * 6.2) * dt;
    this.earFlap += this.earFlapVel * dt;

    // 眨眼
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blinkPhase += dt * 10;
      if (this.blinkPhase >= Math.PI) {
        this.blinkPhase = 0;
        this.blinkTimer = 2.6 + Math.random() * 4.0;
      }
    }

    const bodyC = this.getBodyCenter(s);

    // 眼球追踪
    if (input.active) {
      const dx = input.x - (bodyC.x + this.facingScale * 40 * s);
      const dy = input.y - (bodyC.y - 8 * s);
      const dist = Math.hypot(dx, dy) || 1;
      const mag = Math.min(1, dist / (190 * s));
      this.lookX += ((dx / dist) * mag - this.lookX) * Math.min(1, dt * 9);
      this.lookY += ((dy / dist) * mag - this.lookY) * Math.min(1, dt * 9);
    } else {
      this.lookX += (0 - this.lookX) * Math.min(1, dt * 4);
      this.lookY += (0 - this.lookY) * Math.min(1, dt * 4);
    }

    // === 状态：小号象鸣抗议 ===
    if (this.state === "trumpeting") {
      this.trunkRaise += (1.15 - this.trunkRaise) * Math.min(1, dt * 12);
      this.tailWag = Math.sin(this.time * 18) * 0.5;
      if (this.stateTimer > 0.72) {
        this.state = "idle";
        this.stateTimer = 0;
      }
      return provGain;
    }

    // === 状态：水洼咕噜咕噜吸水 → 甩鼻朝屏幕喷水花！===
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
        if (this.audio.playElephantSpray) {
          this.audio.playElephantSpray();
        } else {
          this.audio.playWaterSpray();
        }
        this.earFlapVel += 8;
        const tip = this.getTrunkTipWorld(canvasW);
        this.habitat.spawnScreenWaterSpray(tip.x, tip.y - 36 * s, canvasW, canvasH);
        if (this.hasEatenBanana) {
          this.hasEatenBanana = false;
          this.rainbowBathReady = true;
          this.rainbowNozzle = { x: tip.x, y: tip.y - 36 * s };
          // 额外加码一波镜头折射水珠！
          this.habitat.spawnScreenWaterSpray(tip.x, tip.y - 44 * s, canvasW, canvasH);
        }
      }
      return provGain;
    }

    if (this.state === "spraying") {
      this.trunkRaise += (1.1 - this.trunkRaise) * Math.min(1, dt * 14);
      this.trunkReachX += (0 - this.trunkReachX) * Math.min(1, dt * 8);
      this.happySquint += (1 - this.happySquint) * Math.min(1, dt * 10);
      this.tailWag = Math.sin(this.time * 16) * 0.55;
      // 持续喷洒水雾水珠，与 2.25s 真实喷水音效精准对齐节奏
      this._sprayMistTimer = (this._sprayMistTimer || 0) + dt;
      if (this.stateTimer < 1.85 && this._sprayMistTimer >= 0.48) {
        this._sprayMistTimer = 0;
        const tip = this.getTrunkTipWorld(canvasW);
        this.habitat.spawnScreenWaterSpray(tip.x, tip.y - 36 * s, canvasW, canvasH);
      }
      if (this.stateTimer > 2.15) {
        this.state = "idle";
        this.stateTimer = 0;
        this.wantPostEatSpray = false;
      }
      return provGain;
    }

    // === 状态：开心吧唧吧唧吃香蕉（切入真实 3D 眯眼卷香蕉姿态，持续 2.2 秒让用户看清！）===
    if (this.state === "eating") {
      this.eatingBananaProgress = Math.min(1, this.stateTimer / 2.2);
      this.happySquint += (1 - this.happySquint) * Math.min(1, dt * 10);
      if (this.stateTimer > 2.2) {
        this.state = "idle";
        this.stateTimer = 0;
        if (this.wantPostEatSpray) {
          // 吃美了，屁颠屁颠走向水洼喷快乐水花！
          const spot = this.habitat.getWaterDrinkSpot();
          this.walkTo(spot.x, spot.y, canvasW, canvasH);
        }
      }
      return provGain;
    }

    // === 工具 2：金黄小香蕉吸引长鼻 & 悬空耍象 ===
    if (input.tool === "secondary" && input.active) {
      const dx = input.x - this.x;
      const dy = input.y - bodyC.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 280 * s) {
        if (Math.abs(dx) > 26 * s) {
          this.facing = dx >= 0 ? 1 : -1;
        }
        // 长鼻子像磁铁一样实时伸长追随香蕉！
        const targetRX = Math.max(-12 * s, Math.min(34 * s, (dx * this.facingScale - 76 * s) * 0.35));
        const targetRY = Math.max(-36 * s, Math.min(26 * s, dy * 0.32));
        this.trunkReachX += (targetRX - this.trunkReachX) * Math.min(1, dt * 11);
        this.trunkReachY += (targetRY - this.trunkReachY) * Math.min(1, dt * 11);
        this.trunkRaise += (Math.max(-0.4, Math.min(0.8, -dy / (140 * s))) - this.trunkRaise) * Math.min(1, dt * 9);
        this.tailWag = Math.sin(this.time * 10) * 0.3;

        // 按住香蕉在鼻尖前来回晃动不给吃（疯狂耍象！）
        if (input.down && dist < 210 * s) {
          this.state = "teasing";
          this.earFlapVel += Math.sin(this.time * 12) * 18 * dt;
          if (input.speed > 180) {
            provGain += dt * 36;
          } else {
            provGain += dt * 14;
          }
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

    // 回正长鼻偏移
    this.trunkReachX += (0 - this.trunkReachX) * Math.min(1, dt * 6);
    this.trunkReachY += (0 - this.trunkReachY) * Math.min(1, dt * 6);

    // === 工具 1：写实人手轻抚揉大耳朵 ===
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
      this.trunkRaise += (0.28 - this.trunkRaise) * Math.min(1, dt * 6);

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

    // === 寻找地面掉落的香蕉走过去卷起来吃！===
    if (bananas.length > 0) {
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

    // === 重步走路（“咚、咚、咚”大象脚印 + 微微震地 + 走到水洼边自动吸水喷屏！）===
    if (this.state === "walking" && this.targetX !== null && this.targetY !== null) {
      const dx = this.targetX - this.x;
      const dy = this.targetY - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 10) {
        this.targetX = null;
        this.targetY = null;
        this.state = "idle";
        this.stateTimer = 0;
        // 到达水洼岸边自动吸水朝镜头喷水花！
        if (this.habitat.isNearWaterhole(this.x, this.y) && (this.wantPostEatSpray || Math.random() < 0.72)) {
          this.startDrinkAndSpray();
        }
      } else {
        const speed = (isNight ? 60 : 94) * s;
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

    // === 闲暇呼吸、月夜垂鼻打盹 & 自主去水洼喝水喷屏 ===
    this.state = "idle";
    const idleTrunkTarget = isNight ? -0.35 : Math.sin(this.time * 1.5) * 0.08;
    this.trunkRaise += (idleTrunkTarget - this.trunkRaise) * Math.min(1, dt * 3.5);
    this.tailWag = Math.sin(this.time * 2.2) * 0.12;

    this.idleNextAction -= dt;
    if (this.idleNextAction <= 0) {
      this.idleNextAction = isNight ? 6.5 + Math.random() * 5 : 4.2 + Math.random() * 4.5;
      if (!isNight && Math.random() < 0.34) {
        // 偶尔自己兴冲冲走去水洼吸水喷屏幕玩！
        const spot = this.habitat.getWaterDrinkSpot();
        this.walkTo(spot.x, spot.y, canvasW, canvasH);
      } else if (!isNight || Math.random() < 0.25) {
        const nx = this.x + (Math.random() > 0.5 ? 1 : -1) * (80 + Math.random() * 140) * s;
        const ny = this.y + (Math.random() - 0.5) * 44 * s;
        this.walkTo(nx, ny, canvasW, canvasH);
      }
    }

    return provGain;
  }

  /** 绘制真实 3D 5 态驱动奶象（站立 / 迈步 / 眯眼吃香蕉 / 低鼻饮水 / 仰鼻喷水花） */
  draw(ctx, canvasW) {
    const s = this.getScale(canvasW);
    const plump = this.getPlumpFactor();
    const poseKey = this.getCurrentPoseKey();
    const img = this.sprites[poseKey];
    const breath = Math.sin(this.time * 2.1) * 0.015;
    const walkBob = this.state === "walking" ? Math.abs(Math.sin(this.walkPhase)) * -5.0 * s : 0;
    const swayRot =
      this.state === "walking"
        ? Math.sin(this.walkPhase) * 0.045
        : this.state === "petted"
        ? Math.sin(this.time * 5.2) * 0.032
        : this.state === "eating"
        ? Math.sin(this.time * 9.5) * 0.03
        : this.state === "teasing"
        ? Math.sin(this.time * 11) * 0.04
        : 0;

    ctx.save();
    ctx.translate(this.x, this.y);

    // 1. 草原红土落地柔和阴影（日光偏右上，影微偏左下）
    ctx.save();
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

    // 2. 真实 3D 奶象主体（5 张原图均面向左侧 -1，故按 -facingScale 丝滑翻转！）
    ctx.save();
    ctx.translate(0, walkBob);
    ctx.rotate(swayRot);
    const plumpScaleX = 1 + (plump - 1) * 0.34;
    const plumpScaleY = 1 + (plump - 1) * 0.24;
    ctx.scale(
      -this.facingScale * this.squishX * plumpScaleX * (1 + breath),
      this.squishY * plumpScaleY * (1 - breath)
    );

    if (img && img.complete && img.naturalWidth > 0) {
      const aspect = img.naturalWidth / img.naturalHeight;
      let targetW = 228 * s;
      if (poseKey === "spray") {
        // 喷水姿态左上包含晶莹水花，略放大宽度以保持象身与其余 4 态完全等大！
        targetW = 252 * s;
      } else if (poseKey === "drink") {
        targetW = 240 * s;
      } else if (poseKey === "walk") {
        targetW = 236 * s;
      }
      const drawW = targetW;
      const drawH = drawW / aspect;
      ctx.drawImage(img, -drawW * 0.5, -drawH * 0.96, drawW, drawH);
    }

    ctx.restore();

    // 轻抚大耳朵时飘出温柔开心微光小音符，增强治愈触感反馈
    if (this.state === "petted") {
      ctx.save();
      const pulse = 0.55 + 0.45 * Math.sin(this.time * 6);
      ctx.fillStyle = `rgba(255, 244, 180, ${0.82 * pulse})`;
      ctx.font = `600 ${Math.round(18 * s)}px system-ui, sans-serif`;
      ctx.fillText("♪", this.facingScale * 36 * s, -158 * s - ((this.time * 24) % 22) * s);
      ctx.restore();
    }

    ctx.restore();
  }
}

/**
 * 奶象稀树草原完整场景
 */
export class ElephantScene {
  constructor(audio) {
    this.id = "elephant";
    this.audio = audio;
    if (audio?.preloadAudioClip) audio.preloadAudioClip("assets/audio/elephant-spray.mp3");
    this.habitat = new SavannaHabitat();
    this.elephant = new NaiElephant(this.habitat, audio);
    this.bananas = [];
    this.lastCactusTap = 0;

    this.meta = {
      tag: "NAI FIELD GUIDE · NO. 03",
      name: "奶象",
      latin: "Elephas nailongus",
      desc: "栖息于东非稀树草原浅水洼旁。奶黄软胶大身躯配上大圆耳与卷翘小长鼻，步履憨厚却极爱对着镜头喷水捣蛋。",
      tips: [
        { label: "揉耳 / 戳屁股：", text: "轻抚大圆耳会开心啪嗒扇风并发出温柔“呜噜~”；缺德戳胖屁股会受惊举鼻吹响滑稽小号象鸣！" },
        { label: "水洼喷屏幕：", text: "点右侧浅水洼边引导它去喝水，它会咕噜吸水后朝镜头喷出一屏幕缓缓滑落的晶莹水珠！" },
        { label: "小香蕉 / 耍象：", text: "切到香蕉工具，长鼻会像磁铁一样追着香蕉摆动；点一下喂给它吃，按住悬空反复晃可疯狂耍象。" },
        { label: "银河星夜：", text: "点右上角月亮切夜晚，稀树草原繁星闪烁还有偶发流星，奶象会垂鼻打盹。" },
      ],
      warn: "",
      sizeTitle: "奶象体格",
      scaleLabel: "体格",
      plumpLabel: "圆润",
      secondaryToolLabel: "金黄小香蕉投喂与耍象模式",
      secondaryToolTitle: "投喂小香蕉 / 耍象",
      photoCaption: "奶象 Elephas nailongus · 东非草原水洼生态",
      photoLaughCaption: "奶象 · 罕见第四面墙破功实录",
      dayTag: "SAVANNA SUNSET",
      nightTag: "STARRY SAVANNA",
    };
  }

  init(w, h) {
    this.elephant.setPosition(w * 0.45, h * 0.74);
  }

  onResize(prevW, prevH, w, h) {
    if (prevW > 0 && prevH > 0) {
      this.elephant.setPosition((this.elephant.x / prevW) * w, (this.elephant.y / prevH) * h);
      for (const b of this.bananas) {
        b.x = (b.x / prevW) * w;
        b.y = (b.y / prevH) * h;
      }
    }
  }

  setNightMode(isNight) {
    this.habitat.setNightMode(isNight);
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
    if (!isStart) {
      this.audio.playElephantStep();
    }
  }

  onPointerDown(p, input, canvasW, canvasH, easterEgg) {
    if (easterEgg.active) return;

    if (input.tool === "primary") {
      if (this.elephant.hitTestPart(p.x, p.y, canvasW)) {
        const gain = this.elephant.onPoke(p.x, p.y, canvasW);
        easterEgg.addProvocation(gain, this.elephant.x, this.elephant.y - 18, (bx, by, start) =>
          this.spawnEasterBurst(bx, by, start)
        );
      } else {
        // 如果点了右侧浅水洼区域，引导奶象兴冲冲走去吸水喷屏幕！
        const uv = this.habitat.canvasToUV(p.x, p.y);
        const waterThreshold = this.habitat.photoLoaded ? 0.52 : 0.62;
        if (uv.u > waterThreshold && uv.v > 0.55) {
          this.elephant.wantPostEatSpray = true;
          const spot = this.habitat.getWaterDrinkSpot();
          this.elephant.walkTo(spot.x, spot.y, canvasW, canvasH);
          this.habitat.spawnWaterRipple(p.x, p.y);
        } else {
          this.elephant.walkTo(p.x, p.y, canvasW, canvasH);
        }
      }
    } else if (input.tool === "secondary") {
      // 拿香蕉点在鼻尖附近 -> 直接喂进长鼻；点在红土地上 -> 放下小香蕉等它走过来吃！
      const tip = this.elephant.getTrunkTipWorld(canvasW);
      if (Math.hypot(p.x - tip.x, p.y - tip.y) < 76) {
        this.elephant.startEatBanana();
      } else {
        const uv = this.habitat.canvasToUV(p.x, p.y);
        if (uv.v >= 0.57) {
          const drop = this.habitat.clampToSavanna(p.x, p.y, canvasW, canvasH, 86);
          this.bananas.push({ x: drop.x, y: drop.y, rot: (Math.random() - 0.5) * 0.6 });
          if (this.bananas.length > 4) this.bananas.shift();
          this.audio.playSeedDrop();
        }
      }
    }
  }

  onPointerMove() {}

  onKeyAction(canvasW, easterEgg) {
    if (!easterEgg.active) {
      const gain = this.elephant.onPoke(this.elephant.x, this.elephant.y - 66, canvasW);
      easterEgg.addProvocation(gain, this.elephant.x, this.elephant.y - 18, (bx, by, start) =>
        this.spawnEasterBurst(bx, by, start)
      );
    }
  }

  update(dt, input, canvasW, canvasH, isNight, easterEgg, propShow) {
    this.habitat.update(dt, input.x, input.y);
    if (!easterEgg.active) {
      const provGain = this.elephant.update(
        dt,
        input,
        this.bananas,
        canvasW,
        canvasH,
        isNight,
        easterEgg.getSuspicionLevel()
      );
      if (this.elephant.rainbowBathReady) {
        this.elephant.rainbowBathReady = false;
        const nz = this.elephant.rainbowNozzle || { x: this.elephant.x, y: this.elephant.y - 140 };
        propShow?.trigger("elephant", this.elephant.x, this.elephant.y, canvasW, canvasH, {
          force: true,
          nozzleX: nz.x,
          nozzleY: nz.y,
          facing: this.elephant.facingScale,
        });
      }
      if (provGain > 0) {
        easterEgg.addProvocation(provGain, this.elephant.x, this.elephant.y - 18, (bx, by, start) =>
          this.spawnEasterBurst(bx, by, start)
        );
      }
    }
  }

  drawBackground(ctx, w, h) {
    this.habitat.drawBackground(ctx, w, h);

    // 绘制放在草原红土上的金黄小香蕉
    for (const b of this.bananas) {
      this._drawBananaGraphic(ctx, b.x, b.y, 0.78, b.rot, true);
    }
  }

  drawEntity(ctx, w) {
    this.elephant.draw(ctx, w);
  }

  drawSecondaryCursor(ctx, input) {
    // 奶象正卷着真实 3D 剥皮香蕉大快朵颐时隐藏光标香蕉，避免画面重复
    if (this.elephant.state === "eating") return;
    const tilt = input.down ? -0.32 : -0.1;
    this._drawBananaGraphic(ctx, input.x, input.y, 1.05, tilt, false);
  }

  _drawBananaGraphic(ctx, x, y, scale, rot, onGround) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(scale, scale);

    // 投影
    ctx.save();
    ctx.translate(onGround ? 4 : 10, onGround ? 6 : 14);
    ctx.strokeStyle = "rgba(68, 44, 18, 0.25)";
    ctx.lineWidth = 11;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-18, -10);
    ctx.quadraticCurveTo(-4, 14, 22, 6);
    ctx.stroke();
    ctx.restore();

    // 饱满金黄香蕉弯月体
    const bGrad = ctx.createLinearGradient(-16, -12, 20, 12);
    bGrad.addColorStop(0, "#FFF178");
    bGrad.addColorStop(0.55, "#F9CE34");
    bGrad.addColorStop(1, "#DFA61C");
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.moveTo(-18, -12);
    ctx.quadraticCurveTo(-14, 16, 22, 9);
    ctx.quadraticCurveTo(26, 7, 23, 3);
    ctx.quadraticCurveTo(0, 6, -12, -14);
    ctx.closePath();
    ctx.fill();

    // 香蕉柔和脊线高光
    ctx.strokeStyle = "rgba(255, 253, 220, 0.65)";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-12, -6);
    ctx.quadraticCurveTo(-3, 7, 16, 5);
    ctx.stroke();

    // 褐色小果蒂与果尖
    ctx.strokeStyle = "#6E4A22";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-16, -12);
    ctx.lineTo(-21, -18);
    ctx.stroke();
    ctx.fillStyle = "#5A3A18";
    ctx.beginPath();
    ctx.arc(23, 6, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawForeground(ctx, w, h) {
    this.habitat.drawForegroundLighting(ctx, w, h);
  }
}
