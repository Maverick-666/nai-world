import { loadImageWithRetry } from "../imgLoader.js";
import { viewport } from "../viewport.js?v=2.7.0";

/**
 * 奶鸟森林青苔生态场景（Avia nailongus）：
 * - 高质感微距自然纪录片风青苔倒木 + 柔焦深绿林间虚化背景（支持可选外部 forest-moss.webp 覆盖）
 * - 白昼丁达尔光束 + 飘散金色微尘花粉；月夜冷青林间 + 18 只呼吸飞舞暖黄萤火虫
 * - 左下角野生小红蘑菇（隐藏彩蛋双击热区）
 * - 奶鸟本体：圆滚滚磨砂奶黄上背 + 奶油浅黄圆肚皮 + 迷你小短翅 + 纤细鸭蹼长腿 + 纯绿黑死鱼眼 + 微尖微张小嘴
 * - 物种专属行为：25° 咔哒歪头杀、鸭蹼蹦跳、轻抚摊成“奶黄蛋挞”、连戳“原地扑棱起飞半厘米后啪叽掉落”、月夜单脚金鸡独立、撒小米疯狂“笃笃笃”啄食、悬空遛鸟触发破功大笑！
 */

function createSeededRandom(seed = 42) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

class ForestMossHabitat {
  constructor() {
    this.offscreen = null;
    this.photoLoaded = false;
    this.photoBg = new Image();
    loadImageWithRetry(this.photoBg, "assets/images/forest-moss.webp", {
      priority: "high",
      onLoad: () => {
        this.photoLoaded = true;
        this.offscreen = null;
      },
      onFailure: () => {
        if (!this.photoLoaded) this.offscreen ??= this._buildMacroForestBackdrop(1280, 800);
      },
    });

    this.drawRect = { x: 0, y: 0, w: 1, h: 1 };
    this.time = 0;
    this.breezePhase = 0.5;
    this.targetNight = 0;
    this.nightMix = 0;

    this.mushroomHover = false;
    this.mushroomGlow = 0;

    // 空气花粉微尘（白昼）
    this.pollen = Array.from({ length: 24 }, (_, i) => ({
      u: (i * 0.137 + 0.05) % 1,
      v: (i * 0.219 + 0.08) % 0.78,
      r: 1.4 + (i % 3) * 0.9,
      spd: 0.008 + (i % 5) * 0.003,
      phase: i * 1.4,
    }));

    // 暖黄萤火虫（月夜）
    this.fireflies = Array.from({ length: 20 }, (_, i) => ({
      u: 0.06 + ((i * 0.193) % 0.88),
      v: 0.08 + ((i * 0.271) % 0.72),
      r: 2.2 + (i % 3) * 0.8,
      phase: i * 1.7,
      speed: 0.45 + (i % 4) * 0.22,
      driftX: 0.03 + (i % 3) * 0.018,
      driftY: 0.025 + (i % 4) * 0.012,
    }));

    // 踩出的青苔压痕、飞溅青苔碎屑与飘落小黄绒毛
    this.mossPrints = [];
    this.debris = [];
    this.feathers = [];
  }

  get bgLoaded() {
    return Boolean(this.offscreen);
  }

  /** 离屏预渲染 DSLR 微距自然纪录片质感的森林青苔倒木底图 */
  _buildMacroForestBackdrop(W, H) {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d");
    const rand = createSeededRandom(20261129);

    // 1. 柔焦森林绿底色渐变（贴合奶鸟原图浓郁清透的森林浅景深）
    const bgGrad = g.createLinearGradient(0, 0, W * 0.25, H);
    bgGrad.addColorStop(0, "#1c331e");
    bgGrad.addColorStop(0.28, "#2c4c29");
    bgGrad.addColorStop(0.58, "#3e5f30");
    bgGrad.addColorStop(1, "#20331c");
    g.fillStyle = bgGrad;
    g.fillRect(0, 0, W, H);

    // 2. 柔和远景林间树影竖纹（制造森林纵深感）
    for (let i = 0; i < 14; i++) {
      const tx = rand() * W;
      const tw = 36 + rand() * 95;
      const trGrad = g.createLinearGradient(tx, 0, tx + tw, 0);
      trGrad.addColorStop(0, "rgba(14, 28, 14, 0)");
      trGrad.addColorStop(0.5, `rgba(14, 28, 14, ${0.14 + rand() * 0.18})`);
      trGrad.addColorStop(1, "rgba(14, 28, 14, 0)");
      g.fillStyle = trGrad;
      g.fillRect(tx, 0, tw, H * 0.72);
    }

    // 3. 大光圈奶油焦外光斑（DSLR f/1.4 斑驳森林散景）
    for (let i = 0; i < 78; i++) {
      const bx = rand() * W;
      const by = rand() * H * 0.64;
      const br = 24 + rand() * 92;
      const warm = rand();
      const col =
        warm > 0.74
          ? "rgba(232, 240, 152,"
          : warm > 0.36
          ? "rgba(118, 174, 82,"
          : "rgba(38, 76, 36,";
      const alpha = warm > 0.74 ? 0.08 + rand() * 0.14 : 0.12 + rand() * 0.16;
      const rg = g.createRadialGradient(bx, by, br * 0.15, bx, by, br);
      rg.addColorStop(0, `${col} ${alpha})`);
      rg.addColorStop(0.65, `${col} ${alpha * 0.55})`);
      rg.addColorStop(1, `${col} 0)`);
      g.fillStyle = rg;
      g.beginPath();
      g.arc(bx, by, br, 0, Math.PI * 2);
      g.fill();
    }

    // 4. 宽阔厚实的森林青苔岩木舞台（多频 fBM 高度场 + 左上日光法线光照，呈现真实微距摄影青苔岩石质感！）
    const topProfile = (u) =>
      H * (0.59 - Math.sin(u * Math.PI) * 0.085 + Math.sin(u * 9.2 + 0.6) * 0.014 + Math.cos(u * 19.5) * 0.006);

    // 生成确定性 2D 网格值噪声用于多频 fBM 真实岩石/绒苔微距质感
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
      const a = grid[yi * gridN + xi];
      const b = grid[yi * gridN + x1];
      const c0 = grid[y1 * gridN + xi];
      const d = grid[y1 * gridN + x1];
      return (a * (1 - u) + b * u) * (1 - v) + (c0 * (1 - u) + d * u) * v;
    };
    const fbm = (x, y) =>
      sampleNoise(x, y) * 0.52 +
      sampleNoise(x * 2.13, y * 2.13) * 0.27 +
      sampleNoise(x * 4.41, y * 4.41) * 0.14 +
      sampleNoise(x * 8.9, y * 8.9) * 0.07;

    // 逐像素渲染高精微距岩石与丝绒青苔层（仅遍历下方 52% 区域，约 25ms 完成）
    const startY = Math.floor(H * 0.46);
    const imgData = g.getImageData(0, startY, W, H - startY);
    const px = imgData.data;

    for (let y = startY; y < H; y++) {
      const v = y / H;
      for (let x = 0; x < W; x++) {
        const u = x / W;
        const surfY = topProfile(u);
        const depth = y - surfY;
        if (depth < -3) continue;

        const edgeAlpha = depth < 0 ? (depth + 3) / 3 : 1;
        const nx = u * 16.5;
        const ny = v * 11.0;
        const h0 = fbm(nx, ny);
        const hx = fbm(nx + 0.09, ny) - h0;
        const hy = fbm(nx, ny + 0.09) - h0;
        const fineGrain = sampleNoise(u * 96, v * 64);

        // 左上方向自然森林柔光法线着色
        const light = Math.max(0.28, Math.min(1.42, 0.86 - hx * 3.8 - hy * 4.4));
        // 中部林间丁达尔阳光温暖聚光
        const sunSpot = Math.max(0, 1 - Math.hypot((u - 0.5) * 1.45, (v - 0.64) * 3.1));

        // 顶部为绒密湿润绿青苔，下方自然过渡到深褐粗粝苔石/老树皮
        const depthRatio = depth / (H * 0.36);
        const mossMask = Math.max(
          0,
          Math.min(1, 1.18 - depthRatio * 1.28 + (h0 - 0.5) * 0.72 + (fineGrain - 0.5) * 0.22)
        );

        // 湿润森林青苔色彩（深橄榄绿 → 鲜翠苔绿 → 阳光金绿苔尖）
        const mR = (46 + h0 * 44 + sunSpot * 42 + fineGrain * 18) * light;
        const mG = (76 + h0 * 66 + sunSpot * 48 + fineGrain * 22) * light;
        const mB = (26 + h0 * 24 + sunSpot * 12 + fineGrain * 10) * light;

        // 真实风化森林岩石 / 潮湿老树皮色彩
        const rBase = (58 + h0 * 46 + fineGrain * 20) * light * (1 - depthRatio * 0.25);
        const rR = rBase * 1.08;
        const rG = rBase * 0.94;
        const rB = rBase * 0.72;

        // 底部柔和自然景深暗化
        const bottomShade = 1 - Math.max(0, (v - 0.8) * 1.65);

        const outR = Math.max(0, Math.min(255, (rR * (1 - mossMask) + mR * mossMask) * bottomShade));
        const outG = Math.max(0, Math.min(255, (rG * (1 - mossMask) + mG * mossMask) * bottomShade));
        const outB = Math.max(0, Math.min(255, (rB * (1 - mossMask) + mB * mossMask) * bottomShade));

        const idx = ((y - startY) * W + x) * 4;
        if (edgeAlpha >= 0.999) {
          px[idx] = outR;
          px[idx + 1] = outG;
          px[idx + 2] = outB;
          px[idx + 3] = 255;
        } else {
          px[idx] = px[idx] * (1 - edgeAlpha) + outR * edgeAlpha;
          px[idx + 1] = px[idx + 1] * (1 - edgeAlpha) + outG * edgeAlpha;
          px[idx + 2] = px[idx + 2] * (1 - edgeAlpha) + outB * edgeAlpha;
        }
      }
    }
    g.putImageData(imgData, 0, startY);

    // 顶部青苔边缘点缀细腻微距茸毛嫩芽，打破平滑轮廓更有真实摄影感
    for (let i = 0; i < 620; i++) {
      const u = rand();
      const x = u * W;
      const baseY = topProfile(u) + rand() * H * 0.22;
      const sunBoost = Math.max(0, 1 - Math.abs(u - 0.5) * 2.1);
      g.strokeStyle =
        rand() > 0.4
          ? `rgba(${Math.round(118 + sunBoost * 55)}, ${Math.round(162 + sunBoost * 48)}, 52, ${0.26 + rand() * 0.34})`
          : `rgba(54, 88, 30, ${0.28 + rand() * 0.3})`;
      g.lineWidth = 1.0 + rand() * 1.1;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(x, baseY);
      g.lineTo(x + (rand() - 0.5) * 4, baseY - 3.5 - rand() * 5.5);
      g.stroke();
    }

    // 5. 左右角落点缀几片柔软蕨类嫩叶，增强自然微距框景
    this._drawFernFrond(g, W * 0.05, H * 0.76, -0.85, 1.05);
    this._drawFernFrond(g, W * 0.09, H * 0.86, -0.35, 0.85);
    this._drawFernFrond(g, W * 0.94, H * 0.74, -2.35, 1.0);

    // 6. 左下角可爱野生小红蘑菇（隐藏彩蛋双击热区：u=0.145, v=0.66）
    this._drawWoodlandMushroom(g, W * 0.145, H * 0.66, 1.0);
    this._drawWoodlandMushroom(g, W * 0.182, H * 0.695, 0.54);

    return c;
  }

  _drawFernFrond(g, x, y, angle, scale) {
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.scale(scale, scale);

    g.strokeStyle = "rgba(66, 108, 42, 0.82)";
    g.lineWidth = 3;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(64, -10, 128, 4);
    g.stroke();

    for (let i = 1; i <= 11; i++) {
      const t = i / 12;
      const lx = t * 124;
      const ly = -Math.sin(t * Math.PI) * 6;
      const len = (1 - t * 0.65) * 26;
      for (const side of [-1, 1]) {
        g.fillStyle = side === -1 ? "rgba(92, 144, 52, 0.84)" : "rgba(72, 118, 42, 0.84)";
        g.beginPath();
        g.ellipse(lx + 4, ly + side * len * 0.55, len * 0.58, 4.5 * (1 - t * 0.4), side * 1.1, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
  }

  _drawWoodlandMushroom(g, cx, cy, scale) {
    g.save();
    g.translate(cx, cy);
    g.scale(scale, scale);

    // 蘑菇底部贴地软影
    const sh = g.createRadialGradient(6, 20, 4, 6, 20, 34);
    sh.addColorStop(0, "rgba(18, 28, 12, 0.56)");
    sh.addColorStop(1, "rgba(18, 28, 12, 0)");
    g.fillStyle = sh;
    g.beginPath();
    g.ellipse(6, 20, 34, 13, 0.08, 0, Math.PI * 2);
    g.fill();

    // 温润奶白色蘑菇茎
    const stemGrad = g.createLinearGradient(-10, -4, 12, 20);
    stemGrad.addColorStop(0, "#FFF9EA");
    stemGrad.addColorStop(0.65, "#E8DBC0");
    stemGrad.addColorStop(1, "#BEAD8E");
    g.fillStyle = stemGrad;
    g.beginPath();
    g.moveTo(-8, -4);
    g.quadraticCurveTo(-11, 10, -12, 20);
    g.quadraticCurveTo(0, 25, 11, 20);
    g.quadraticCurveTo(10, 10, 7, -4);
    g.closePath();
    g.fill();

    // 伞盖底面褶皱暖影
    g.fillStyle = "#D8C5A0";
    g.beginPath();
    g.ellipse(0, -3, 28, 8, -0.06, 0, Math.PI * 2);
    g.fill();

    // 饱满鲜亮红伞盖
    const capGrad = g.createRadialGradient(-10, -22, 4, 0, -12, 34);
    capGrad.addColorStop(0, "#F5694E");
    capGrad.addColorStop(0.55, "#CF3C2B");
    capGrad.addColorStop(1, "#8D2218");
    g.fillStyle = capGrad;
    g.beginPath();
    g.moveTo(-30, -3);
    g.bezierCurveTo(-30, -30, 26, -34, 30, -5);
    g.quadraticCurveTo(0, 2, -30, -3);
    g.closePath();
    g.fill();

    // 可爱的野生白圆斑点
    const spots = [
      { x: -12, y: -18, rx: 5, ry: 3.4, r: -0.35 },
      { x: 6, y: -21, rx: 4.6, ry: 3.1, r: 0.2 },
      { x: 17, y: -12, rx: 3.6, ry: 2.5, r: 0.45 },
      { x: -2, y: -10, rx: 4.2, ry: 2.8, r: -0.1 },
      { x: -20, y: -9, rx: 3.0, ry: 2.2, r: -0.5 },
    ];
    g.fillStyle = "rgba(255, 250, 236, 0.92)";
    for (const sp of spots) {
      g.beginPath();
      g.ellipse(sp.x, sp.y, sp.rx, sp.ry, sp.r, 0, Math.PI * 2);
      g.fill();
    }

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

  /** 左下角小红蘑菇隐藏彩蛋热区（精准对齐 forest-moss.webp 实拍红蘑菇） */
  getMushroomHitCircle() {
    const p = this.photoLoaded ? this.uvToCanvas(0.198, 0.785) : this.uvToCanvas(0.145, 0.655);
    return { x: p.x, y: p.y, r: Math.min(this.drawRect.w, this.drawRect.h) * 0.058 };
  }

  /** 将坐标限制在可活动的青苔倒木表面 */
  clampToMossLog(x, y, canvasW, canvasH, margin = 76) {
    const uv = this.canvasToUV(x, y);
    const u = Math.max(0.24, Math.min(0.85, uv.u));
    // 实拍青苔倒木表面位于 v = 0.56 .. 0.84 之间
    const v = Math.max(0.56, Math.min(0.84, uv.v));
    const p = this.uvToCanvas(u, v);
    return {
      x: Math.max(margin, Math.min(canvasW - margin, p.x)),
      y: Math.max(canvasH * 0.55, Math.min(canvasH - 42, p.y)),
    };
  }

  addMossPrint(x, y, scale = 1) {
    this.mossPrints.push({ x, y, r: 7.5 * scale, age: 0, life: 8.5 });
    if (this.mossPrints.length > 90) this.mossPrints.shift();
  }

  spawnMossBurst(x, y, count = 12, includeFeathers = true) {
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * 0.12 - Math.random() * Math.PI * 0.76;
      const spd = 48 + Math.random() * 105;
      this.debris.push({
        x: x + (Math.random() - 0.5) * 34,
        y: y + (Math.random() - 0.5) * 10,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 24,
        r: 2 + Math.random() * 3.2,
        age: 0,
        life: 0.55 + Math.random() * 0.35,
        color: Math.random() > 0.35 ? "#6ea03a" : "#3f6324",
      });
    }
    if (includeFeathers) {
      const fCount = 1 + (Math.random() > 0.45 ? 1 : 0);
      for (let i = 0; i < fCount; i++) {
        this.spawnFeather(x + (Math.random() - 0.5) * 32, y - 38 - Math.random() * 24);
      }
    }
  }

  spawnFeather(x, y) {
    this.feathers.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 24,
      vy: 14 + Math.random() * 14,
      swayPhase: Math.random() * Math.PI * 2,
      rot: (Math.random() - 0.5) * 0.8,
      age: 0,
      life: 2.6 + Math.random() * 1.1,
    });
    if (this.feathers.length > 24) this.feathers.shift();
  }

  update(dt, pointerX, pointerY) {
    this.time += dt;
    this.breezePhase = 0.5 + 0.5 * Math.sin(this.time * 0.72);
    this.nightMix += (this.targetNight - this.nightMix) * Math.min(1, dt * 4.5);

    const mush = this.getMushroomHitCircle();
    this.mushroomHover = Math.hypot(pointerX - mush.x, pointerY - mush.y) <= mush.r;
    this.mushroomGlow += ((this.mushroomHover ? 1 : 0) - this.mushroomGlow) * Math.min(1, dt * 8);

    for (const p of this.pollen) {
      p.u += p.spd * dt;
      if (p.u > 1.05) p.u = -0.05;
    }

    for (let i = this.mossPrints.length - 1; i >= 0; i--) {
      this.mossPrints[i].age += dt;
      if (this.mossPrints[i].age >= this.mossPrints[i].life) this.mossPrints.splice(i, 1);
    }

    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.age += dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vy += 310 * dt;
      if (d.age >= d.life) this.debris.splice(i, 1);
    }

    for (let i = this.feathers.length - 1; i >= 0; i--) {
      const f = this.feathers[i];
      f.age += dt;
      f.x += (f.vx + Math.sin(this.time * 3.4 + f.swayPhase) * 28) * dt;
      f.y += f.vy * dt;
      f.rot = Math.sin(this.time * 3.4 + f.swayPhase) * 0.45;
      if (f.age >= f.life) this.feathers.splice(i, 1);
    }
  }

  _computeCoverRect(w, h) {
    const srcW = this.photoLoaded ? this.photoBg.naturalWidth : 1280;
    const srcH = this.photoLoaded ? this.photoBg.naturalHeight : 800;
    const scale = Math.max(w / srcW, h / srcH);
    const dw = srcW * scale;
    const dh = srcH * scale;
    this.drawRect = { x: (w - dw) * 0.5, y: (h - dh) * 0.5, w: dw, h: dh };
  }

  drawBackground(ctx, w, h) {
    this._computeCoverRect(w, h);
    const src = this.photoLoaded ? this.photoBg : this.offscreen;
    if (!src) return;
    ctx.drawImage(src, this.drawRect.x, this.drawRect.y, this.drawRect.w, this.drawRect.h);

    // 青苔鸭蹼压痕
    if (this.mossPrints.length > 0) {
      ctx.save();
      for (const mp of this.mossPrints) {
        const t = 1 - mp.age / mp.life;
        ctx.fillStyle = `rgba(26, 46, 16, ${t * t * 0.28})`;
        ctx.beginPath();
        ctx.ellipse(mp.x, mp.y, mp.r * 1.15, mp.r * 0.48, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 小红蘑菇隐藏彩蛋悬停柔和光晕
    if (this.mushroomGlow > 0.02) {
      const mush = this.getMushroomHitCircle();
      ctx.save();
      const rg = ctx.createRadialGradient(mush.x, mush.y - 6, 4, mush.x, mush.y - 6, mush.r * 1.5);
      rg.addColorStop(0, `rgba(255, 238, 175, ${0.42 * this.mushroomGlow})`);
      rg.addColorStop(1, "rgba(255, 238, 175, 0)");
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(mush.x, mush.y - 6, mush.r * 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawForegroundLighting(ctx, w, h) {
    // 飞溅青苔碎屑
    if (this.debris.length > 0) {
      ctx.save();
      for (const d of this.debris) {
        ctx.globalAlpha = Math.max(0, 1 - d.age / d.life);
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 缓缓飘落的奶黄小绒毛
    if (this.feathers.length > 0) {
      ctx.save();
      for (const f of this.feathers) {
        const a = f.age < 0.2 ? f.age / 0.2 : Math.max(0, 1 - (f.age - 0.2) / (f.life - 0.2));
        ctx.save();
        ctx.globalAlpha = a * 0.92;
        ctx.translate(f.x, f.y);
        ctx.rotate(f.rot);
        ctx.fillStyle = "#FBE072";
        ctx.beginPath();
        ctx.ellipse(0, 0, 7.5, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#E2B538";
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(-7, 0);
        ctx.lineTo(7, 0);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    // 白昼丁达尔光束 & 飘散金色花粉
    const dayAlpha = Math.max(0, 1 - this.nightMix * 1.25);
    if (dayAlpha > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const beams = [
        { x0: w * 0.14, x1: w * 0.44, width: w * 0.14, phase: 0 },
        { x0: w * 0.34, x1: w * 0.68, width: w * 0.16, phase: 1.8 },
        { x0: w * 0.58, x1: w * 0.88, width: w * 0.11, phase: 3.4 },
      ];
      for (const b of beams) {
        const pulse = 0.065 + 0.03 * Math.sin(this.time * 0.65 + b.phase);
        const grad = ctx.createLinearGradient(b.x0, 0, b.x1, h * 0.88);
        grad.addColorStop(0, `rgba(255, 248, 198, ${pulse * dayAlpha})`);
        grad.addColorStop(0.6, `rgba(255, 244, 182, ${pulse * 0.45 * dayAlpha})`);
        grad.addColorStop(1, "rgba(255, 244, 182, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(b.x0 - b.width * 0.5, 0);
        ctx.lineTo(b.x0 + b.width * 0.5, 0);
        ctx.lineTo(b.x1 + b.width * 0.8, h * 0.92);
        ctx.lineTo(b.x1 - b.width * 0.7, h * 0.92);
        ctx.closePath();
        ctx.fill();
      }

      // 飘浮金色花粉微尘
      for (const p of this.pollen) {
        const px = p.u * w;
        const py = (p.v + Math.sin(this.time * 0.9 + p.phase) * 0.025) * h;
        const a = (0.28 + 0.25 * Math.sin(this.time * 1.6 + p.phase)) * dayAlpha;
        ctx.fillStyle = `rgba(255, 248, 196, ${a})`;
        ctx.beginPath();
        ctx.arc(px, py, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 月夜冷青深林滤镜 + 暖黄萤火虫群！
    if (this.nightMix > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = `rgba(38, 72, 92, ${this.nightMix * 0.74})`;
      ctx.fillRect(0, 0, w, h);

      ctx.globalCompositeOperation = "source-over";
      const vig = ctx.createRadialGradient(w * 0.5, h * 0.52, w * 0.24, w * 0.5, h * 0.52, w * 0.72);
      vig.addColorStop(0, "rgba(6, 16, 18, 0)");
      vig.addColorStop(1, `rgba(4, 12, 16, ${this.nightMix * 0.48})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);

      // 暖黄闪烁萤火虫（越暗越梦幻）
      ctx.globalCompositeOperation = "screen";
      for (const ff of this.fireflies) {
        const glow = 0.22 + 0.78 * Math.pow(0.5 + 0.5 * Math.sin(this.time * (1.8 + ff.speed) + ff.phase), 2.2);
        const fx = (ff.u + Math.sin(this.time * ff.speed + ff.phase) * ff.driftX) * w;
        const fy = (ff.v + Math.cos(this.time * ff.speed * 0.85 + ff.phase) * ff.driftY) * h;
        const haloR = ff.r * (4.5 + glow * 4.5);

        const rg = ctx.createRadialGradient(fx, fy, 0.5, fx, fy, haloR);
        rg.addColorStop(0, `rgba(255, 250, 178, ${glow * this.nightMix * 0.95})`);
        rg.addColorStop(0.35, `rgba(218, 240, 108, ${glow * this.nightMix * 0.45})`);
        rg.addColorStop(1, "rgba(170, 220, 72, 0)");
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(fx, fy, haloR, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

/**
 * 奶鸟实体（Avia nailongus）
 */
class NaiBird {
  constructor(habitat, audio) {
    this.habitat = habitat;
    this.audio = audio;

    this.x = 500;
    this.y = 420; // 脚掌落地的青苔坐标
    this.targetX = null;
    this.targetY = null;

    // 体型滑块 0..10
    this.sizeLevel = 5;
    this.plumpLevel = 5;

    // 朝向：+1 朝右（默认还原原图），-1 朝左，支持丝滑转身
    this.facing = 1;
    this.facingScale = 1;

    // 状态机: idle | hopping | petted | pecking | flapping | teasingJump
    this.state = "idle";
    this.stateTimer = 0;
    this.idleNextAction = 2.8;

    this.time = 0;
    this.jumpHeight = 0; // 离地高度（蹦跳 / 原地扑棱起飞半厘米）
    this.hopPhase = 0;
    this.flapTimer = 0;
    this.flapSoundCd = 0;

    // 蛋挞蹲伏度（0 = 站直细腿, 1 = 舒服摊成青苔奶黄蛋挞）
    this.sitAmount = 0;
    // 歪头杀角度（弧度）
    this.headTilt = 0;
    this.targetHeadTilt = 0;
    // 啄米下俯角
    this.peckPitch = 0;
    this.peckPhase = 0;
    this.beakOpen = 0;
    // 吃饱暂时的圆肚皮加成
    this.fullBelly = 0;
    // 月夜单腿金鸡独立
    this.oneLegTuck = 0;

    // 软体弹性弹簧
    this.squishX = 1;
    this.squishY = 1;
    this.squishVx = 0;
    this.squishVy = 0;
    this.pokeOffsetX = 0;
    this.pokeOffsetY = 0;
    this.pokeDepth = 0;

    // 眼睛与情绪
    this.lookX = 0;
    this.lookY = 0;
    this.blinkTimer = 2.5;
    this.blinkPhase = 0;
    this.happySquint = 0;
    this.suspicion = 0;
    this.sleepiness = 0;

    this.recentPokes = [];
    this.chirpCooldown = 0;
    this.teaseTimer = 0;

    // 加载 4 张真实 3D 奶鸟手办级多姿态贴图（站立 / 趴地蛋挞 / 惊慌扑棱 / 月夜单腿打盹）
    this.sprites = {};
    for (const name of ["idle", "lie", "flap", "sleep"]) {
      const img = new Image();
      loadImageWithRetry(img, `assets/images/bird-${name}.webp`, {priority: name === "idle" ? "high" : "auto"});
      this.sprites[name] = img;
    }
  }

  getCurrentPoseKey() {
    if (this.state === "flapping" || this.state === "teasingJump") return "flap";
    if (this.state === "petted" || this.sitAmount > 0.45) return "lie";
    if (this.oneLegTuck > 0.35) return "sleep";
    return "idle";
  }

  setPosition(x, y) {
    this.x = x;
    this.y = y;
  }

  getScale(canvasW) {
    const base = viewport.getEntityScale(canvasW, 0.48, 1.14);
    return base * (0.68 + (this.sizeLevel / 10) * 0.68);
  }

  getPlumpFactor() {
    return 0.8 + (this.plumpLevel / 10) * 0.44 + this.fullBelly * 0.14;
  }

  /** 获取当前圆身子中心坐标（考虑蹲伏和起跳高度） */
  getBodyCenter(s) {
    const legH = 54 * s * (1 - this.sitAmount * 0.72);
    return {
      x: this.x,
      y: this.y - legH - 42 * s - this.jumpHeight * s,
    };
  }

  hitTestBody(px, py, canvasW) {
    const s = this.getScale(canvasW);
    const m = viewport.hitMult();
    const plump = this.getPlumpFactor();
    const c = this.getBodyCenter(s);
    const dx = (px - c.x) / (76 * s * m);
    const dy = (py - c.y) / (58 * s * plump * m);
    return dx * dx + dy * dy <= 1.05;
  }

  onPoke(px, py, canvasW) {
    const now = performance.now();
    this.recentPokes.push(now);
    this.recentPokes = this.recentPokes.filter((t) => now - t < 1600);

    const s = this.getScale(canvasW);
    const c = this.getBodyCenter(s);
    this.pokeOffsetX = Math.max(-1, Math.min(1, (px - c.x) / (64 * s)));
    this.pokeOffsetY = Math.max(-1, Math.min(1, (py - c.y) / (50 * s)));

    this.squishVx += 2.6;
    this.squishVy -= 3.1;
    this.pokeDepth = 1;

    // 1.6 秒内连续猛戳 3 次 -> 触发魔性「原地扑棱起飞半厘米后啪叽掉落」！
    if (this.recentPokes.length >= 3 && this.state !== "flapping") {
      this.startFailedTakeoff();
      return 28;
    }

    if (this.chirpCooldown <= 0) {
      this.audio.playBirdChirp(true);
      this.beakOpen = 0.7;
      this.chirpCooldown = 0.45;
      if (Math.random() < 0.4) {
        this.habitat.spawnFeather(c.x, c.y - 20 * s);
      }
    } else {
      this.audio.playSquish(0.75);
    }

    return this.recentPokes.length >= 2 ? 12 : 4;
  }

  /** 经典搞笑技能：疯狂扑棱迷你小短翅离地半厘米，坚持不到 1 秒因太胖重重摔回青苔 */
  startFailedTakeoff() {
    this.state = "flapping";
    this.stateTimer = 0;
    this.flapTimer = 0.82;
    this.targetX = null;
    this.targetY = null;
    this.sitAmount = 0;
    this.audio.playBirdChirp(false);
    this.audio.playWingFlap();
    this.habitat.spawnMossBurst(this.x, this.y, 10, true);
  }

  hopTo(px, py, canvasW, canvasH, isUserGuided = false) {
    if (this.state === "flapping") return;
    const clamped = this.habitat.clampToMossLog(px, py, canvasW, canvasH);
    if (Math.hypot(clamped.x - this.x, clamped.y - this.y) > 26) {
      this.targetX = clamped.x;
      this.targetY = clamped.y;
      if (Math.abs(clamped.x - this.x) > 8) {
        this.facing = clamped.x >= this.x ? 1 : -1;
      }
      this.state = "hopping";
      this.stateTimer = 0;
      if (isUserGuided && this.chirpCooldown <= 0) {
        if (this.audio.playBirdChatter) {
          this.audio.playBirdChatter();
        } else {
          this.audio.playBirdChirp(true);
        }
        this.beakOpen = 0.68;
        this.chirpCooldown = 0.55;
      }
    }
  }

  update(dt, input, seeds, canvasW, canvasH, isNight, suspicionLevel) {
    let provGain = 0;
    const s = this.getScale(canvasW);
    this.time += dt;
    this.stateTimer += dt;
    this.chirpCooldown = Math.max(0, this.chirpCooldown - dt);
    this.flapSoundCd = Math.max(0, this.flapSoundCd - dt);
    this.fullBelly = Math.max(0, this.fullBelly - dt * 0.04);
    this.suspicion += (suspicionLevel - this.suspicion) * Math.min(1, dt * 6);
    this.sleepiness += ((isNight ? 0.58 : 0) - this.sleepiness) * Math.min(1, dt * 1.4);
    this.beakOpen = Math.max(0, this.beakOpen - dt * 4.2);

    // 平滑左右转身
    this.facingScale += (this.facing - this.facingScale) * Math.min(1, dt * 11);

    // 软胶布丁弹性弹簧
    const k = 155;
    const damp = 12.2;
    this.squishVx += ((1 - this.squishX) * k - this.squishVx * damp) * dt;
    this.squishVy += ((1 - this.squishY) * k - this.squishVy * damp) * dt;
    this.squishX += this.squishVx * dt;
    this.squishY += this.squishVy * dt;
    this.pokeDepth = Math.max(0, this.pokeDepth - dt * 3.5);

    // 眨眼
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blinkPhase += dt * 11;
      if (this.blinkPhase >= Math.PI) {
        this.blinkPhase = 0;
        this.blinkTimer = 2.2 + Math.random() * 3.6;
      }
    }

    const bodyC = this.getBodyCenter(s);

    // 眼球追踪 & 小鸟标志性“咔哒歪头杀”
    if (input.active) {
      const dx = input.x - bodyC.x;
      const dy = input.y - bodyC.y;
      const dist = Math.hypot(dx, dy) || 1;
      const mag = Math.min(1, dist / (180 * s));
      this.lookX += ((dx / dist) * mag - this.lookX) * Math.min(1, dt * 10);
      this.lookY += ((dy / dist) * mag - this.lookY) * Math.min(1, dt * 10);

      // 静止凝视指针时歪头 20° 呆萌打量
      if (this.state === "idle" && dist < 260 * s && !input.down) {
        if (Math.abs(dx) > 45 * s) {
          this.facing = dx >= 0 ? 1 : -1;
        }
        this.targetHeadTilt = (dy < -20 * s ? -0.32 : 0.24) * (dx >= 0 ? 1 : -1);
      } else {
        this.targetHeadTilt = 0;
      }
    } else {
      this.lookX += (0 - this.lookX) * Math.min(1, dt * 4);
      this.lookY += (0 - this.lookY) * Math.min(1, dt * 4);
      this.targetHeadTilt = 0;
    }
    this.headTilt += (this.targetHeadTilt - this.headTilt) * Math.min(1, dt * 9);

    // === 状态 1：原地扑棱起飞半厘米（失败摔落）===
    if (this.state === "flapping") {
      this.flapTimer -= dt;
      const progress = 1 - Math.max(0, this.flapTimer / 0.82);
      // 奋力挣扎离地 ~48px 后失速重摔
      if (progress < 0.72) {
        this.jumpHeight = Math.sin((progress / 0.72) * Math.PI * 0.72) * 52 + Math.sin(this.time * 32) * 5;
        if (this.flapSoundCd <= 0) {
          this.audio.playWingFlap();
          this.flapSoundCd = 0.14;
        }
      } else {
        const fallT = (progress - 0.72) / 0.28;
        this.jumpHeight = Math.max(0, 44 * (1 - fallT * fallT));
      }

      if (this.flapTimer <= 0) {
        this.jumpHeight = 0;
        this.state = "idle";
        this.stateTimer = 0;
        // 啪叽重重摔回青苔，肚皮大回弹！
        this.squishVx += 4.6;
        this.squishVy -= 5.2;
        this.audio.playThud();
        this.habitat.spawnMossBurst(this.x, this.y, 14, true);
      }
      return provGain;
    }

    // === 道具 2：悬空按住小米勺在鸟头顶晃（疯狂遛鸟！）===
    const isTeasingAbove =
      input.tool === "secondary" &&
      input.down &&
      input.active &&
      input.y < bodyC.y - 34 * s &&
      Math.hypot(input.x - bodyC.x, input.y - bodyC.y) < 230 * s;

    if (isTeasingAbove) {
      this.state = "teasingJump";
      this.sitAmount += (0 - this.sitAmount) * Math.min(1, dt * 14);
      this.facing = input.x >= this.x ? 1 : -1;
      this.teaseTimer += dt;
      // 急得原地乱蹦扑棱短翅去够小米！
      const hopCycle = Math.abs(Math.sin(this.time * 10.5));
      this.jumpHeight = hopCycle * 30;
      this.beakOpen = 0.55;
      if (this.flapSoundCd <= 0) {
        this.audio.playWingFlap();
        this.flapSoundCd = 0.22;
      }
      if (this.chirpCooldown <= 0) {
        this.audio.playBirdChirp(false);
        this.chirpCooldown = 0.55;
      }
      // 顺着木勺水平方向焦急小碎步跟跑
      const moveX = (input.x - this.x) * Math.min(1, dt * 2.6);
      const next = this.habitat.clampToMossLog(this.x + moveX, this.y, canvasW, canvasH);
      this.x = next.x;
      provGain += dt * 34;
      return provGain;
    } else if (this.state === "teasingJump") {
      this.jumpHeight = 0;
      this.state = "idle";
      this.teaseTimer = 0;
    }

    // === 道具 1：写实人手轻抚 -> 舒服摊成青苔“奶黄蛋挞” ===
    const onBody = input.active && this.hitTestBody(input.x, input.y, canvasW);
    if (input.tool === "primary" && input.down && onBody) {
      this.state = "petted";
      this.targetX = null;
      this.jumpHeight += (0 - this.jumpHeight) * Math.min(1, dt * 16);
      this.sitAmount += (1 - this.sitAmount) * Math.min(1, dt * 9);
      this.oneLegTuck += (0 - this.oneLegTuck) * Math.min(1, dt * 12);
      this.pokeOffsetX = Math.max(-1, Math.min(1, (input.x - bodyC.x) / (64 * s)));
      this.pokeOffsetY = Math.max(-1, Math.min(1, (input.y - bodyC.y) / (46 * s)));
      this.pokeDepth = Math.min(1, this.pokeDepth + dt * 8);
      this.squishX += (1.13 - this.squishX) * Math.min(1, dt * 10);
      this.squishY += (0.83 - this.squishY) * Math.min(1, dt * 10);
      this.happySquint += (1 - this.happySquint) * Math.min(1, dt * 9);

      if (input.speed > 560) {
        provGain += dt * 40;
      } else {
        if ((this.seedsEatenCount || 0) >= 3) {
          this.postMealPetTime = (this.postMealPetTime || 0) + dt;
          if (this.postMealPetTime >= 0.35) {
            this.seedsEatenCount = 0;
            this.postMealPetTime = 0;
            this.chorusReady = true;
            this.audio.playBirdChirp(true);
            this.beakOpen = 0.85;
            this.squishVy += 2.2;
          }
        }
        if (this.chirpCooldown <= 0 && Math.random() < dt * 1.4) {
          this.audio.playBirdChirp(true);
          this.beakOpen = 0.5;
          this.chirpCooldown = 1.25;
          if (Math.random() < 0.35) {
            this.habitat.spawnFeather(bodyC.x, bodyC.y - 16 * s);
          }
        }
      }
      return provGain;
    } else {
      this.happySquint += (0 - this.happySquint) * Math.min(1, dt * 7);
      if (this.state === "petted") {
        this.state = "idle";
      }
    }

    // === 寻找地面散落的小米粒并疯狂“笃笃笃”啄食！===
    const landedSeeds = seeds.filter((sd) => sd.landed);
    if (landedSeeds.length > 0) {
      this.sitAmount += (0 - this.sitAmount) * Math.min(1, dt * 10);
      this.oneLegTuck += (0 - this.oneLegTuck) * Math.min(1, dt * 12);

      // 找最近的一颗小米
      let nearest = landedSeeds[0];
      let bestDist = Infinity;
      for (const sd of landedSeeds) {
        const d = Math.hypot(sd.x - this.x, sd.y - this.y);
        if (d < bestDist) {
          bestDist = d;
          nearest = sd;
        }
      }

      const beakReachX = nearest.x - this.facing * 42 * s;
      const dx = nearest.x - this.x;
      if (Math.abs(dx) > 10) {
        this.facing = dx >= 0 ? 1 : -1;
      }

      const distToPeck = Math.hypot(beakReachX - this.x, nearest.y - this.y);
      if (distToPeck > 26 * s) {
        // 哒哒哒蹦跳冲向小米！
        this.state = "hopping";
        const spd = 165 * s;
        const step = Math.min(distToPeck, spd * dt);
        const nx = this.x + ((beakReachX - this.x) / distToPeck) * step;
        const ny = this.y + ((nearest.y - this.y) / distToPeck) * step;
        const cl = this.habitat.clampToMossLog(nx, ny, canvasW, canvasH);
        this.x = cl.x;
        this.y = cl.y;
        this.hopPhase += dt * 15;
        this.jumpHeight = Math.abs(Math.sin(this.hopPhase)) * 18;
        this.peckPitch += (0 - this.peckPitch) * Math.min(1, dt * 12);
      } else {
        // 到达米粒旁：高速打桩机“笃笃笃”低头啄食！
        this.state = "pecking";
        this.jumpHeight += (0 - this.jumpHeight) * Math.min(1, dt * 16);
        const prevPhase = this.peckPhase;
        this.peckPhase += dt * 17;
        const wave = Math.sin(this.peckPhase);
        this.peckPitch = Math.max(0, wave) * 0.72;
        this.beakOpen = Math.max(0, wave) * 0.85;

        // 每次啄到最低点吃掉一颗小米！
        if (Math.sin(prevPhase) < 0.85 && wave >= 0.85) {
          const idx = seeds.indexOf(nearest);
          if (idx >= 0) {
            seeds.splice(idx, 1);
            this.audio.playBirdPeck();
            this.seedsEatenCount = (this.seedsEatenCount || 0) + 1;
            this.fullBelly = Math.min(1, this.fullBelly + 0.16);
            this.squishVx += 1.2;
            this.squishVy -= 1.0;
            this.habitat.spawnMossBurst(nearest.x, nearest.y, 3, false);
            if (seeds.length === 0) {
              // 吃光最后一口，开心啾一声！
              setTimeout(() => this.audio.playBirdChirp(true), 120);
            }
          }
        }
      }
      return provGain;
    }

    // 没米粒时回正啄米倾角
    this.peckPitch += (0 - this.peckPitch) * Math.min(1, dt * 10);

    // === 蹦跳移动至目标点 ===
    if (this.state === "hopping" && this.targetX !== null && this.targetY !== null) {
      this.sitAmount += (0 - this.sitAmount) * Math.min(1, dt * 12);
      this.oneLegTuck += (0 - this.oneLegTuck) * Math.min(1, dt * 12);
      const dx = this.targetX - this.x;
      const dy = this.targetY - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 8) {
        this.targetX = null;
        this.targetY = null;
        this.jumpHeight = 0;
        this.state = "idle";
        this.stateTimer = 0;
        // 落地 Q 弹“duang!”
        this.squishVx += 2.2;
        this.squishVy -= 2.4;
        this.habitat.addMossPrint(this.x, this.y, s);
      } else {
        const speed = (isNight ? 88 : 138) * s;
        const step = Math.min(dist, speed * dt);
        const cl = this.habitat.clampToMossLog(
          this.x + (dx / dist) * step,
          this.y + (dy / dist) * step,
          canvasW,
          canvasH
        );
        this.x = cl.x;
        this.y = cl.y;
        const prevSin = Math.sin(this.hopPhase);
        this.hopPhase += dt * 12.5;
        const curSin = Math.sin(this.hopPhase);
        this.jumpHeight = Math.abs(curSin) * 24;
        if (prevSin * curSin <= 0) {
          this.squishVx += 1.4;
          this.squishVy -= 1.5;
          this.habitat.addMossPrint(this.x, this.y, s);
        }
      }
      return provGain;
    }

    // === 闲暇呼吸、月夜单脚金鸡独立 & 自主蹦跳 ===
    this.state = "idle";
    this.jumpHeight += (0 - this.jumpHeight) * Math.min(1, dt * 12);

    const wantOneLeg = isNight && this.stateTimer > 1.8 && !input.active;
    this.oneLegTuck += ((wantOneLeg ? 1 : 0) - this.oneLegTuck) * Math.min(1, dt * 3.5);
    const wantNightCozy = isNight && this.stateTimer > 5.5 && !input.active;
    this.sitAmount += ((wantNightCozy ? 0.65 : 0) - this.sitAmount) * Math.min(1, dt * 2.2);

    this.idleNextAction -= dt;
    if (this.idleNextAction <= 0) {
      this.idleNextAction = isNight ? 6.5 + Math.random() * 5 : 3.2 + Math.random() * 4.2;
      if (!isNight || Math.random() < 0.35) {
        const nextX = this.x + (Math.random() > 0.5 ? 1 : -1) * (65 + Math.random() * 130) * s;
        const nextY = this.y + (Math.random() - 0.5) * 44 * s;
        this.hopTo(nextX, nextY, canvasW, canvasH);
      }
    }

    return provGain;
  }

  /** 绘制真实 3D 4 态驱动奶鸟（站立 / 趴地奶黄蛋挞 / 原地扑棱 / 月夜金鸡独立） */
  draw(ctx, canvasW) {
    const s = this.getScale(canvasW);
    const plump = this.getPlumpFactor();
    const poseKey = this.getCurrentPoseKey();
    const img = this.sprites[poseKey];
    const isLying = poseKey === "lie";
    const isFlapping = poseKey === "flap";
    const breath = Math.sin(this.time * 2.7) * 0.018;
    const liftY = this.jumpHeight * s;

    ctx.save();
    ctx.translate(this.x, this.y);

    // 1. 青苔上的贴地柔和投影（起跳时变小变淡，趴成蛋挞时加宽）
    const airFactor = Math.max(0.42, 1 - this.jumpHeight / 95);
    const shRx = (isLying ? 92 : 70) * s * airFactor;
    const shRy = (isLying ? 26 : 20) * s * airFactor;
    ctx.save();
    ctx.translate(8 * s, 4 * s);
    const sg = ctx.createRadialGradient(0, 0, 8 * s, 0, 0, shRx);
    sg.addColorStop(0, `rgba(18, 32, 12, ${0.46 * airFactor})`);
    sg.addColorStop(0.65, `rgba(18, 32, 12, ${0.18 * airFactor})`);
    sg.addColorStop(1, "rgba(18, 32, 12, 0)");
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(0, 0, shRx, shRy, 0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. 3D 奶鸟主体（原图 4 态均自然朝右，与 this.facingScale 同向！）
    ctx.save();
    ctx.translate(0, -liftY);

    // 啄米下俯、好奇歪头与惊慌扑棱微抖动
    const flapJitter = isFlapping ? Math.sin(this.time * 42) * 0.09 : 0;
    const hopTilt = this.state === "hopping" ? Math.sin(this.hopPhase) * 0.065 : 0;
    const peckRot = this.peckPitch * 0.62;
    const curiousTilt = poseKey === "idle" ? this.headTilt * 0.42 : 0;

    // 围绕脚底或身躯重心旋转
    const pivotY = isLying ? -36 * s : -28 * s;
    ctx.translate(0, pivotY);
    ctx.scale(this.facingScale, 1);
    ctx.rotate(peckRot + curiousTilt * this.facingScale + flapJitter + hopTilt);
    const plumpScaleX = 1 + (plump - 1) * 0.34;
    const plumpScaleY = 1 + (plump - 1) * 0.28;
    ctx.scale(
      this.squishX * plumpScaleX * (1 + breath),
      this.squishY * plumpScaleY * (1 - breath)
    );
    ctx.translate(0, -pivotY);

    if (img && img.complete && img.naturalWidth > 0) {
      const aspect = img.naturalWidth / img.naturalHeight;
      let targetH = 196 * s;
      let yAnchorRatio = 0.96;
      if (isLying) {
        targetH = 116 * s;
        yAnchorRatio = 0.92;
      } else if (isFlapping) {
        targetH = 192 * s;
        yAnchorRatio = 0.94;
      }
      const drawW = targetH * aspect;
      const drawH = targetH;
      ctx.drawImage(img, -drawW * 0.5, -drawH * yAnchorRatio, drawW, drawH);
    }

    ctx.restore();
    ctx.restore();
  }
}

/**
 * 奶鸟森林生态完整场景
 */
export class BirdScene {
  constructor(audio) {
    this.id = "bird";
    this.audio = audio;
    this.habitat = new ForestMossHabitat();
    this.bird = new NaiBird(this.habitat, audio);
    this.seeds = []; // 地面弹跳与等待啄食的小米粒
    this.lastMushroomTap = 0;

    this.meta = {
      tag: "NAI FIELD GUIDE · NO. 02",
      name: "奶鸟",
      latin: "Avia nailongus",
      desc: "栖息于幽静森林青苔苔石之上。圆滚滚大肚皮配以迷你短翅与三趾鸭蹼细腿，呆萌感拉满。",
      tips: [
        { label: "轻抚 / 逗鸟：", text: "指针靠近触发 25° 呆萌歪头杀；按住轻揉会摊成软糯“奶黄蛋挞”；连续快戳 3 下惊慌原地扑棱起飞半厘米后啪叽摔落！" },
        { label: "撒小米 / 遛鸟：", text: "切到小米工具点青苔撒米，看它哒哒冲去高频狂啄；按住悬在头顶晃动可疯狂遛鸟。" },
        { label: "萤火虫月夜：", text: "点右上角月亮切夜晚，萤火虫漫林飞舞，奶鸟会单腿金鸡独立打瞌睡。" },
      ],
      warn: "",
      sizeTitle: "奶鸟体格",
      scaleLabel: "体格",
      plumpLabel: "圆滚",
      secondaryToolLabel: "撒小米喂食与遛鸟模式",
      secondaryToolTitle: "撒小米 / 遛鸟",
      photoCaption: "奶鸟 Avia nailongus · 森林青苔微景观",
      photoLaughCaption: "奶鸟 · 罕见第四面墙破功实录",
      dayTag: "SUNLIT FOREST",
      nightTag: "FIREFLY NIGHT",
    };
  }

  init(w, h) {
    this.bird.setPosition(w * 0.52, h * 0.72);
  }

  onResize(prevW, prevH, w, h) {
    if (prevW > 0 && prevH > 0) {
      this.bird.setPosition((this.bird.x / prevW) * w, (this.bird.y / prevH) * h);
      for (const sd of this.seeds) {
        sd.x = (sd.x / prevW) * w;
        sd.y = (sd.y / prevH) * h;
        sd.targetY = (sd.targetY / prevH) * h;
      }
    }
  }

  setNightMode(isNight) {
    this.habitat.setNightMode(isNight);
  }

  setSizeParams(scaleLevel, plumpLevel) {
    this.bird.sizeLevel = scaleLevel;
    this.bird.plumpLevel = plumpLevel;
  }

  getSizeParams() {
    return { scale: this.bird.sizeLevel, plump: this.bird.plumpLevel };
  }

  onToolChange() {}

  getEntityPosition() {
    return { x: this.bird.x, y: this.bird.y - 20 };
  }

  isHoveringEasterHotspot() {
    return false;
  }

  getAmbienceMetric() {
    return this.habitat.breezePhase;
  }

  spawnEasterBurst(x, y, isStart) {
    this.habitat.spawnMossBurst(x, y, isStart ? 20 : 14, true);
    if (!isStart) {
      this.audio.playWingFlap();
    }
  }

  /** 在青苔倒木上撒落一撮金黄弹跳小米 */
  scatterSeeds(px, py, canvasW, canvasH) {
    const landing = this.habitat.clampToMossLog(px, py, canvasW, canvasH, 60);
    const count = 4 + Math.floor(Math.random() * 3);
    for (let i = 0; i < count; i++) {
      const targetX = Math.max(55, Math.min(canvasW - 55, landing.x + (Math.random() - 0.5) * 66));
      const targetY = Math.max(canvasH * 0.61, Math.min(canvasH - 36, landing.y + (Math.random() - 0.5) * 28));
      this.seeds.push({
        x: px + (Math.random() - 0.5) * 14,
        y: py,
        vx: (targetX - px) * 2.1 + (Math.random() - 0.5) * 35,
        vy: -55 - Math.random() * 65,
        targetY,
        landed: false,
        bounces: 0,
        rot: Math.random() * Math.PI,
        r: 3.1 + Math.random() * 1.1,
      });
    }
    if (this.seeds.length > 36) {
      this.seeds.splice(0, this.seeds.length - 36);
    }
    this.audio.playSeedDrop();
  }

  onPointerDown(p, input, canvasW, canvasH, easterEgg) {
    if (easterEgg.active) return;

    if (input.tool === "primary") {
      if (this.bird.hitTestBody(p.x, p.y, canvasW)) {
        const gain = this.bird.onPoke(p.x, p.y, canvasW);
        easterEgg.addProvocation(gain, this.bird.x, this.bird.y - 16, (bx, by, start) =>
          this.spawnEasterBurst(bx, by, start)
        );
      } else {
        this.bird.hopTo(p.x, p.y, canvasW, canvasH, true);
      }
    } else if (input.tool === "secondary") {
      // 如果点在奶鸟头顶空中则进入悬空遛鸟，不撒下；点在青苔表面则立刻撒小米！
      const s = this.bird.getScale(canvasW);
      const bodyC = this.bird.getBodyCenter(s);
      const isHoveringAboveBird = p.y < bodyC.y - 34 * s && Math.abs(p.x - bodyC.x) < 170 * s;
      if (!isHoveringAboveBird) {
        this.scatterSeeds(p.x, p.y, canvasW, canvasH);
        // 把米粒撒得很远让奶鸟反复折返跑也会悄悄攒一点挑衅值
        if (Math.hypot(p.x - this.bird.x, p.y - this.bird.y) > canvasW * 0.34) {
          easterEgg.addProvocation(12, this.bird.x, this.bird.y - 16, (bx, by, start) =>
            this.spawnEasterBurst(bx, by, start)
          );
        }
      }
    }
  }

  onPointerMove() {}

  onKeyAction(canvasW, easterEgg) {
    if (!easterEgg.active) {
      const gain = this.bird.onPoke(this.bird.x, this.bird.y - 60, canvasW);
      easterEgg.addProvocation(gain, this.bird.x, this.bird.y - 16, (bx, by, start) =>
        this.spawnEasterBurst(bx, by, start)
      );
    }
  }

  update(dt, input, canvasW, canvasH, isNight, easterEgg, propShow) {
    this.habitat.update(dt, input.x, input.y);

    // 更新抛洒弹跳的小米粒物理
    for (const sd of this.seeds) {
      if (sd.landed) continue;
      sd.x += sd.vx * dt;
      sd.y += sd.vy * dt;
      sd.vy += 460 * dt;
      if (sd.y >= sd.targetY) {
        sd.y = sd.targetY;
        if (sd.bounces < 1) {
          sd.vy = -Math.abs(sd.vy) * 0.28;
          sd.vx *= 0.45;
          sd.bounces++;
        } else {
          sd.landed = true;
          sd.vx = 0;
          sd.vy = 0;
        }
      }
    }

    if (!easterEgg.active) {
      const provGain = this.bird.update(
        dt,
        input,
        this.seeds,
        canvasW,
        canvasH,
        isNight,
        easterEgg.getSuspicionLevel()
      );
      if (this.bird.chorusReady) {
        this.bird.chorusReady = false;
        propShow?.trigger("bird", this.bird.x, this.bird.y, canvasW, canvasH, { force: true });
      }
      if (provGain > 0) {
        easterEgg.addProvocation(provGain, this.bird.x, this.bird.y - 16, (bx, by, start) =>
          this.spawnEasterBurst(bx, by, start)
        );
      }
    }
  }

  drawBackground(ctx, w, h) {
    this.habitat.drawBackground(ctx, w, h);

    // 绘制散落在青苔上的金黄小米粒（带柔和接触影）
    if (this.seeds.length > 0) {
      ctx.save();
      for (const sd of this.seeds) {
        ctx.fillStyle = "rgba(18, 32, 12, 0.36)";
        ctx.beginPath();
        ctx.ellipse(sd.x + 1.5, sd.y + 2.2, sd.r * 1.1, sd.r * 0.65, sd.rot, 0, Math.PI * 2);
        ctx.fill();

        const sg = ctx.createRadialGradient(sd.x - 1, sd.y - 1, 0.5, sd.x, sd.y, sd.r * 1.4);
        sg.addColorStop(0, "#FFF5B4");
        sg.addColorStop(0.55, "#F2C438");
        sg.addColorStop(1, "#C48A18");
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.ellipse(sd.x, sd.y, sd.r * 1.2, sd.r * 0.78, sd.rot, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawEntity(ctx, w) {
    this.bird.draw(ctx, w);
  }

  /** 绘制撒小米小木勺光标（盛着金黄小米，按住可悬空遛鸟！） */
  drawSecondaryCursor(ctx, input) {
    const x = input.x;
    const y = input.y;
    const tilt = input.down ? -0.35 : -0.12;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);

    // 木勺柔和阴影
    ctx.save();
    ctx.translate(10, 14);
    ctx.fillStyle = "rgba(20, 32, 14, 0.25)";
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 13, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(20, 32, 14, 0.22)";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(14, 6);
    ctx.lineTo(66, 36);
    ctx.stroke();
    ctx.restore();

    // 木勺长柄
    const handleGrad = ctx.createLinearGradient(12, 4, 66, 36);
    handleGrad.addColorStop(0, "#C79B64");
    handleGrad.addColorStop(1, "#8A6035");
    ctx.strokeStyle = handleGrad;
    ctx.lineWidth = 7.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(12, 5);
    ctx.lineTo(64, 34);
    ctx.stroke();

    // 圆润小木勺兜
    const bowlGrad = ctx.createRadialGradient(-4, -4, 2, 0, 0, 19);
    bowlGrad.addColorStop(0, "#DFB47C");
    bowlGrad.addColorStop(0.7, "#AD7C47");
    bowlGrad.addColorStop(1, "#7F552A");
    ctx.fillStyle = bowlGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 13, 0.22, 0, Math.PI * 2);
    ctx.fill();

    // 勺兜内凹影
    ctx.fillStyle = "rgba(92, 58, 26, 0.42)";
    ctx.beginPath();
    ctx.ellipse(-1, 0, 13, 8.5, 0.22, 0, Math.PI * 2);
    ctx.fill();

    // 勺子里盛满一颗颗金黄饱满的小米粒
    const grains = [
      { gx: -5, gy: -2, r: 2.8 },
      { gx: 1, gy: -3, r: 3.0 },
      { gx: 6, gy: 0, r: 2.7 },
      { gx: -1, gy: 2.5, r: 2.9 },
      { gx: -7, gy: 2, r: 2.5 },
      { gx: 4, gy: 3.5, r: 2.6 },
    ];
    for (const gr of grains) {
      ctx.fillStyle = "#FBE06B";
      ctx.beginPath();
      ctx.ellipse(gr.gx, gr.gy, gr.r * 1.2, gr.r * 0.8, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  drawForeground(ctx, w, h) {
    this.habitat.drawForegroundLighting(ctx, w, h);
  }
}
