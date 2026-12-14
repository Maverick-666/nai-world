import { sizeMultiplier } from "../size.js";
import { loadImageWithRetry } from "../imgLoader.js";
import { viewport } from "../viewport.js?v=2.7.0";

/**
 * NO. 12「🐢 奶龟」阳光林间溪石浅滩生态场景（Testudo nailongus · v2.7.0）
 *
 * 极简 2 槽道具 + 隐藏跨图联动《🐢×🐰 龟兔赛跑》两日剧场入口：
 * 1. ✋ 互动手掌：
 *    - 温柔轻抚圆头/龟壳 → 站起来双爪揣圆肚皮撒娇（「直立揣肚」pet）
 *    - 轻戳受惊缩进圆壳（turtle-shell.webp），再横向一推在青石上像冰壶一样弹弹弹！（「缩壳弹弹」shell）
 *    - 在缩壳状态下连续逗弄/快戳 → 四脚朝天翻壳摇晃乱划 → 猛然挺身站立触发破防爆笑！（laugh）
 * 2. 🥬 脆嫩生菜叶：
 *    - 投喂青石上 → 奶龟伸长脖子咔嚓啃菜（「慢悠啃菜」eat）
 *    - ✨ Day 1 触发：奶龟吃菜时，右侧树丛掩体后悄悄探出偷看的 🐰 奶兔脑袋！点击奶兔 → 奶龟发起第一天龟兔赛跑挑战！
 *    - ❗ Day 2 触发：第一天获胜返回正常界面后，无论奶龟在干嘛，奶兔都会在原掩体位置探头并顶着跳动红色感叹号「❗」，点击后奶兔主动发起第二天复仇挑战！
 */

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function createSeededRandom(seed = 202612) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const LS_RACE_PROGRESS = "nai_world_turtle_race_prog_v1";

function loadRaceProgress() {
  try {
    const raw = localStorage.getItem(LS_RACE_PROGRESS);
    if (!raw) return { day1Won: false, day2Won: false };
    const p = JSON.parse(raw);
    return { day1Won: Boolean(p?.day1Won), day2Won: Boolean(p?.day2Won) };
  } catch {
    return { day1Won: false, day2Won: false };
  }
}

function saveRaceProgress(prog) {
  try {
    localStorage.setItem(LS_RACE_PROGRESS, JSON.stringify({
      day1Won: Boolean(prog.day1Won),
      day2Won: Boolean(prog.day2Won),
    }));
  } catch {
    // ignore
  }
}

class StreamHabitat {
  constructor() {
    this.bgImage = new Image();
    this.bgLoaded = false;
    loadImageWithRetry(this.bgImage, "assets/images/bg-turtle-day.webp", {
      priority: "high",
      onLoad: () => {
        this.bgLoaded = true;
      },
    });

    this.nightImage = new Image();
    this.nightLoaded = false;
    loadImageWithRetry(this.nightImage, "assets/images/bg-turtle-night.webp", {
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
    this.comicPops = [];

    const rand = createSeededRandom(1212);
    this.fireflies = Array.from({ length: 18 }, () => ({
      u: 0.05 + rand() * 0.88,
      v: 0.14 + rand() * 0.65,
      r: 1.8 + rand() * 2.4,
      phase: rand() * Math.PI * 2,
      spd: 1.2 + rand() * 1.8,
      driftU: (rand() - 0.5) * 0.025,
      driftV: (rand() - 0.5) * 0.02,
    }));

    // 左侧清澈林间溪流动态水纹、跃动光斑与漂流小叶（1:1 贴合 bg-turtle-day 左侧溪道）
    this.streamRibbons = Array.from({ length: 18 }, (_, i) => ({
      t: (i / 18) + rand() * 0.05,
      lane: 0.08 + rand() * 0.82, // 0=靠左岸, 1=靠青石边
      speed: 0.22 + rand() * 0.16,
      len: 0.045 + rand() * 0.055,
      width: 1.4 + rand() * 2.1,
      phase: rand() * Math.PI * 2,
      alpha: 0.22 + rand() * 0.28,
    }));
    this.streamSparkles = Array.from({ length: 28 }, () => ({
      t: rand(),
      lane: 0.05 + rand() * 0.88,
      speed: 0.18 + rand() * 0.18,
      phase: rand() * Math.PI * 2,
      twinkleSpd: 3.2 + rand() * 4.5,
      r: 1.2 + rand() * 2.1,
    }));
    this.streamLeaves = Array.from({ length: 3 }, (_, i) => ({
      t: i / 3 + rand() * 0.2,
      lane: 0.25 + rand() * 0.48,
      speed: 0.095 + rand() * 0.035,
      rot: rand() * Math.PI * 2,
      spin: (rand() - 0.5) * 1.8,
      size: 4.5 + rand() * 2.5,
    }));
  }

  /** 将溪流参数 (t: 上游0 -> 下游1, lane: 左岸0 -> 石岸1) 映射到背景归一化 UV */
  _streamPointUV(t, lane) {
    // 严格沿 bg-turtle-day 左侧溪道走向：上游小跌水 (0.04..0.28, 0.39) -> 中游浅滩 (0.00..0.22, 0.65) -> 下游鹅卵石滩 (0.00..0.37, 0.99)
    let leftU;
    let rightU;
    if (t < 0.35) {
      const k = t / 0.35;
      leftU = 0.04 * (1 - k);
      rightU = 0.275 - 0.065 * k;
    } else if (t < 0.72) {
      const k = (t - 0.35) / 0.37;
      leftU = 0.0;
      rightU = 0.21 + 0.025 * k;
    } else {
      const k = (t - 0.72) / 0.28;
      leftU = 0.0;
      rightU = 0.235 + 0.145 * k;
    }
    const u = leftU + (rightU - leftU) * lane;
    const v = 0.385 + t * 0.615;
    return { u, v };
  }

  /** 在左侧实景溪流上叠加细腻写实的流动水波、跌水白沫、阳光/月光碎金与鹅卵石水纹 */
  _drawAnimatedStream(ctx) {
    const { w: dw } = this.drawRect;
    const sc = clamp(dw / 1200, 0.55, 1.35);
    const now = this.time;
    const nm = this.nightMix;

    ctx.save();
    // 严格裁剪到左侧溪流轮廓内，绝不溢出到右侧青石平台！
    ctx.beginPath();
    const poly = [
      [0.0, 0.44],
      [0.10, 0.385],
      [0.295, 0.385],
      [0.24, 0.49],
      [0.185, 0.57],
      [0.125, 0.665],
      [0.205, 0.725],
      [0.245, 0.805],
      [0.345, 0.90],
      [0.425, 1.0],
      [0.0, 1.0],
    ];
    for (let i = 0; i < poly.length; i++) {
      const pt = this.uvToCanvas(poly[i][0], poly[i][1]);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.closePath();
    ctx.clip();

    // 1. 上游小跌水处的动态白沫微澜（u=0.02..0.24, v=0.41..0.52）
    const foamColor = nm > 0.5 ? "185, 226, 255" : "255, 252, 240";
    for (let i = 0; i < 6; i++) {
      const cycle = (now * (0.95 + i * 0.11) + i * 0.19) % 1;
      const fu = 0.03 + ((i * 0.038 + cycle * 0.025) % 0.22);
      const fv = 0.425 + cycle * 0.095;
      const fp = this.uvToCanvas(fu, fv);
      const fade = Math.sin(cycle * Math.PI);
      ctx.fillStyle = `rgba(${foamColor}, ${(0.24 * fade * (1 - nm * 0.32)).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(fp.x, fp.y, (16 + cycle * 12) * sc, (3.2 + cycle * 2.2) * sc, -0.08, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. 顺溪流蜿蜒滑落的柔和丝绸水波纹
    ctx.lineCap = "round";
    for (const rb of this.streamRibbons) {
      const t0 = (rb.t + now * rb.speed) % 1;
      const t1 = Math.min(0.995, t0 + rb.len);
      const wave = Math.sin(now * 3.1 + rb.phase + t0 * 8) * 0.018;
      const p0 = this._streamPointUV(t0, clamp(rb.lane + wave, 0.04, 0.94));
      const pMid = this._streamPointUV((t0 + t1) * 0.5, clamp(rb.lane - wave * 0.8, 0.04, 0.94));
      const p1 = this._streamPointUV(t1, clamp(rb.lane + wave * 0.5, 0.04, 0.94));
      const c0 = this.uvToCanvas(p0.u, p0.v);
      const cm = this.uvToCanvas(pMid.u, pMid.v);
      const c1 = this.uvToCanvas(p1.u, p1.v);
      const edgeFade = Math.sin(t0 * Math.PI);
      const a = rb.alpha * edgeFade * (1 - nm * 0.25);

      ctx.strokeStyle = nm > 0.5
        ? `rgba(176, 224, 255, ${a.toFixed(3)})`
        : `rgba(255, 252, 236, ${a.toFixed(3)})`;
      ctx.lineWidth = rb.width * sc * (0.7 + t0 * 0.65);
      ctx.beginPath();
      ctx.moveTo(c0.x, c0.y);
      ctx.quadraticCurveTo(cm.x, cm.y, c1.x, c1.y);
      ctx.stroke();
    }

    // 3. 水中两块光滑湿润鹅卵石周围的微弱水波扩散涟漪
    const pebbles = [
      { u: 0.205, v: 0.745, rx: 44, ry: 13 },
      { u: 0.265, v: 0.875, rx: 52, ry: 15 },
    ];
    for (let pi = 0; pi < pebbles.length; pi++) {
      const pb = pebbles[pi];
      const pp = this.uvToCanvas(pb.u, pb.v);
      for (let r = 0; r < 2; r++) {
        const k = (now * 0.55 + pi * 0.37 + r * 0.5) % 1;
        const alpha = (1 - k) * 0.28 * (1 - nm * 0.25);
        ctx.strokeStyle = `rgba(${foamColor}, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1.4 * sc;
        ctx.beginPath();
        ctx.ellipse(
          pp.x - k * 10 * sc,
          pp.y + 8 * sc + k * 6 * sc,
          (pb.rx + k * 24) * sc,
          (pb.ry + k * 8) * sc,
          0.12,
          0.15,
          Math.PI * 1.1
        );
        ctx.stroke();
      }
    }

    // 4. 顺流闪烁的阳光碎金 / 月光银鳞光点
    for (const sp of this.streamSparkles) {
      const t = (sp.t + now * sp.speed) % 1;
      const uv = this._streamPointUV(t, sp.lane);
      const pt = this.uvToCanvas(uv.u, uv.v);
      const tw = Math.pow(0.5 + 0.5 * Math.sin(now * sp.twinkleSpd + sp.phase), 2.4);
      const edgeFade = Math.sin(t * Math.PI);
      const a = tw * edgeFade * (nm > 0.5 ? 0.62 : 0.78);
      if (a < 0.06) continue;
      const rad = sp.r * sc * (0.75 + t * 0.55);
      ctx.fillStyle = nm > 0.5
        ? `rgba(210, 240, 255, ${a.toFixed(3)})`
        : `rgba(255, 250, 214, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y, rad * 1.9, rad * 0.72, -0.18, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. 偶有 2~3 片迷你绿叶顺溪水悠悠漂过
    for (const lf of this.streamLeaves) {
      const t = (lf.t + now * lf.speed) % 1;
      const uv = this._streamPointUV(t, clamp(lf.lane + Math.sin(now * 1.7 + lf.rot) * 0.06, 0.1, 0.85));
      const pt = this.uvToCanvas(uv.u, uv.v);
      const fade = Math.min(1, Math.sin(t * Math.PI) * 2.2);
      const sz = lf.size * sc * (0.75 + t * 0.55);
      ctx.save();
      ctx.globalAlpha = fade * (nm > 0.5 ? 0.52 : 0.76);
      ctx.translate(pt.x, pt.y);
      ctx.rotate(lf.rot + now * lf.spin);
      ctx.fillStyle = nm > 0.5 ? "#38684e" : "#6ca83a";
      ctx.beginPath();
      ctx.ellipse(0, 0, sz, sz * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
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
    const dx = (w - dw) * 0.5;
    const dy = (h - dh) * 0.52;
    this.drawRect = { x: dx, y: dy, w: dw, h: dh };
    return this.drawRect;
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

  /** 右侧树丛三叶草掩体精准探头坐标（对应 bg-turtle-day 右侧草丛暗洞位置） */
  getBushPeekPoint() {
    return this.uvToCanvas(0.752, 0.445);
  }

  /** 阳光溪边平整青石活动台边界（左避溪水、右留边缘） */
  getRockBounds(canvasW, canvasH) {
    const tl = this.uvToCanvas(0.355, 0.615);
    const br = this.uvToCanvas(0.865, 0.875);
    return {
      minX: Math.max(canvasW * 0.28, tl.x),
      maxX: Math.min(canvasW - 34, br.x),
      minY: Math.max(canvasH * 0.57, tl.y),
      maxY: Math.min(canvasH - 22, br.y),
    };
  }

  clampToRock(x, y, canvasW, canvasH) {
    const b = this.getRockBounds(canvasW, canvasH);
    return {
      x: clamp(x, b.minX, b.maxX),
      y: clamp(y, b.minY, b.maxY),
    };
  }

  spawnParticles(x, y, count = 8, mode = "dust") {
    for (let i = 0; i < count; i++) {
      let vx = (Math.random() - 0.5) * 165;
      let vy = -65 - Math.random() * 125;
      let gravity = 280;
      let size = 3.2 + Math.random() * 3.8;
      let life = 0.55 + Math.random() * 0.42;
      let color = "#c8b38b";
      let text = null;

      if (mode === "leaf") {
        color = i % 2 === 0 ? "#6ccf42" : "#9fe864";
        size = 3.6 + Math.random() * 4.2;
      } else if (mode === "happy") {
        vx = (Math.random() - 0.5) * 85;
        vy = -65 - Math.random() * 68;
        gravity = -16;
        size = 15 + Math.random() * 4;
        life = 0.88 + Math.random() * 0.38;
        text = Math.random() > 0.45 ? "♥" : "♪";
        color = Math.random() > 0.5 ? "#ff7a99" : "#ffd84d";
      } else if (mode === "spark") {
        vx = (Math.random() - 0.5) * 240;
        vy = -80 - Math.random() * 150;
        color = i % 2 === 0 ? "#fff1a6" : "#a8f07a";
        size = 3 + Math.random() * 3.6;
      } else if (mode === "splash") {
        color = i % 2 === 0 ? "#d9f7ff" : "#6edcf5";
        gravity = 320;
      } else if (mode === "sweat") {
        color = "#9be7ff";
        size = 4.2 + Math.random() * 2.2;
      }

      this.particles.push({ x, y, vx, vy, gravity, size, age: 0, life, color, text });
    }
    if (this.particles.length > 220) {
      this.particles.splice(0, this.particles.length - 220);
    }
  }

  spawnComicPop(x, y, text = "!!", color = "#ffe45e", life = 1.15) {
    this.comicPops.push({ x, y, text, color, age: 0, life });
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

    for (let i = this.comicPops.length - 1; i >= 0; i--) {
      const cp = this.comicPops[i];
      cp.age += dt;
      if (cp.age >= cp.life) this.comicPops.splice(i, 1);
    }
  }

  drawBackground(ctx, w, h) {
    this.computeDrawRect(w, h);
    const { x, y, w: dw, h: dh } = this.drawRect;

    if (this.bgLoaded) {
      ctx.drawImage(this.bgImage, x, y, dw, dh);
    } else {
      ctx.fillStyle = "#5c8c54";
      ctx.fillRect(0, 0, w, h);
    }

    if (this.nightMix > 0.01 && this.nightLoaded) {
      ctx.save();
      ctx.globalAlpha = this.nightMix;
      ctx.drawImage(this.nightImage, x, y, dw, dh);
      ctx.restore();
    }

    // 左侧清澈林间溪流实时流动动画（水波、跌水白沫、碎金光斑、鹅卵石水纹与顺流小叶）
    this._drawAnimatedStream(ctx);

    // 夜晚柔和飞舞的暖黄萤火虫
    if (this.nightMix > 0.12) {
      ctx.save();
      for (const ff of this.fireflies) {
        const fu = ff.u + Math.sin(this.time * ff.spd + ff.phase) * 0.02 + ff.driftU * Math.sin(this.time * 0.6);
        const fv = ff.v + Math.cos(this.time * ff.spd * 0.8 + ff.phase) * 0.018;
        const p = this.uvToCanvas(fu, fv);
        const glow = 0.35 + 0.65 * Math.abs(Math.sin(this.time * ff.spd * 1.4 + ff.phase));
        ctx.globalAlpha = this.nightMix * glow * 0.9;
        const g = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, ff.r * 4.2);
        g.addColorStop(0, "#fff8b8");
        g.addColorStop(0.45, "rgba(255, 224, 92, 0.55)");
        g.addColorStop(1, "rgba(255, 224, 92, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, ff.r * 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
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

    const s = viewport.getEntityScale(w, 0.58, 1.12);
    for (const cp of this.comicPops) {
      const t = cp.age / cp.life;
      const bounce = t < 0.16 ? 0.5 + (t / 0.16) * 0.72 : 1.0 + Math.sin(t * 14) * 0.06;
      const alpha = t > 0.74 ? Math.max(0, (1 - t) / 0.26) : 1;
      ctx.save();
      ctx.translate(cp.x, cp.y - t * 32 * s);
      ctx.scale(bounce, bounce);
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${Math.round(32 * s)}px "PingFang SC", "Arial Black", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 6 * s;
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#1f2e3d";
      ctx.strokeText(cp.text, 0, 0);
      ctx.fillStyle = cp.color;
      ctx.fillText(cp.text, 0, 0);
      ctx.restore();
    }
  }
}

export class TurtleScene {
  constructor(audio) {
    this.audio = audio;
    this.habitat = new StreamHabitat();
    this.meta = {
      id: "turtle",
      tag: "NAI FIELD GUIDE · NO. 12 · 林间溪石浅滩",
      name: "奶龟",
      latin: "Testudo nailongus",
      desc: "栖息在阳光溪石青苔上的淡定慢半拍小龟！平时爱慢悠悠晒背啃生菜，被温柔摸头会直立揣起条纹大肚腩，一受惊就缩进圆壳弹弹弹。",
      tips: [
        { label: "✋ 互动手掌：", text: "温柔轻抚圆头/背壳看它直立揣起小肚皮；轻戳会受惊缩进圆壳，趁缩壳一推还能在青石上弹弹弹！" },
        { label: "🥬 脆嫩生菜：", text: "丢一片水灵生菜叶到青石上，看它伸长脖子咔嚓慢悠啃菜（啃菜时留意一下右侧草丛动静哦…）" },
      ],
      warn: "⚠️ 警告：别趁它缩壳时反复折腾连戳，小心把它翻个四脚朝天！",
      secondaryToolLabel: "脆嫩生菜叶",
      secondaryToolTitle: "脆嫩生菜叶：投喂青石上看奶龟伸脖子慢悠啃菜",
      sizeTitle: "奶龟体型调节",
      scaleLabel: "体型大小",
      plumpLabel: "龟壳圆度",
    };

    this.sprites = {
      idle: new Image(),
      shell: new Image(),
      stand: new Image(),
      laugh: new Image(),
      lettuce: new Image(),
      rabbitPeek: new Image(),
    };
    this.loaded = {};
    const manifest = {
      idle: "assets/images/turtle-idle.webp",
      shell: "assets/images/turtle-shell.webp",
      stand: "assets/images/turtle-stand.webp",
      laugh: "assets/images/turtle-laugh.webp",
      lettuce: "assets/images/prop-lettuce.webp",
      rabbitPeek: "assets/images/rabbit-idle.webp",
    };
    for (const [k, src] of Object.entries(manifest)) {
      loadImageWithRetry(this.sprites[k], src, {
        priority: k === "idle" || k === "shell" ? "high" : "auto",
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

    // 奶龟实体状态
    this.turtle = {
      x: 540,
      y: 450,
      vx: 0,
      vy: 0,
      facing: -1, // 贴图默认朝左
      state: "idle", // idle | walk | stand | shell | shell_slide | eat | flipped
      stateTimer: 0,
      walkTargetX: 540,
      walkTargetY: 450,
      walkPause: 1.8,
      rot: 0,
      scaleX: 1,
      scaleY: 1,
      petRubAccum: 0,
      petCooldown: 0,
      shellPokeCount: 0,
      shellTeaseDecay: 0,
      crunchCooldown: 0,
      eatLureTimer: 0, // 刚吃过生菜后的草丛诱兔倒计时
    };

    this.pointerDrag = {
      active: false,
      startX: 0,
      startY: 0,
      lastX: 0,
      lastY: 0,
      holdTime: 0,
      movedDist: 0,
      pushedShell: false,
    };

    // 青石上的脆嫩生菜叶
    this.lettuces = [];
    this.lettuceCooldown = 0;

    // 🐰 掩体后探头观察的奶兔（触发《🐢×🐰 龟兔赛跑》Day 1 & Day 2！）
    const savedProg = loadRaceProgress();
    this.raceProgress = savedProg; // { day1Won, day2Won }
    this.rabbitPeek = {
      visible: false,
      progress: 0, // 0 隐藏 -> 1 探出头
      day: 1,      // 1 = 吃菜引出（奶龟发起挑战） | 2 = 第一天赢后自动出现带红「❗」（奶兔主动挑战）
      hover: false,
      bobPhase: 0,
    };
    this.raceQuestReady = null;

    this.shakeTimer = 0;
    this.shakeIntensity = 0;

    // 图鉴标记
    this.didPetFlag = false;
    this.didShellFlag = false;
    this.didEatFlag = false;
  }

  _getSceneScale(w = this._lastCanvasW) {
    return viewport.getEntityScale(w, 0.50, 1.14);
  }

  _getBaseHeight(w = this._lastCanvasW) {
    return 134 * this._getSceneScale(w) * this.sizeScale;
  }

  init(w, h) {
    this._lastCanvasW = w;
    this._lastCanvasH = h;
    this.habitat.computeDrawRect(w, h);
    const p = this.habitat.uvToCanvas(0.56, 0.75);
    const c = this.habitat.clampToRock(p.x, p.y, w, h);
    this.turtle.x = c.x;
    this.turtle.y = c.y;
    this.turtle.walkTargetX = c.x;
    this.turtle.walkTargetY = c.y;
  }

  onResize(prevW, prevH, w, h) {
    this._lastCanvasW = w;
    this._lastCanvasH = h;
    const rx = prevW > 0 ? this.turtle.x / prevW : 0.56;
    const ry = prevH > 0 ? this.turtle.y / prevH : 0.75;
    this.habitat.computeDrawRect(w, h);
    const c = this.habitat.clampToRock(rx * w, ry * h, w, h);
    this.turtle.x = c.x;
    this.turtle.y = c.y;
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
    return { x: this.turtle.x, y: this.turtle.y };
  }

  getAmbienceMetric() {
    return clamp(0.45 + Math.sin(this.habitat.time * 0.5) * 0.15, 0, 1);
  }

  getExtraCameraShake() {
    if (this.shakeTimer <= 0) return { x: 0, y: 0 };
    const mag = this.shakeIntensity * (this.shakeTimer / 0.35);
    return {
      x: (Math.random() - 0.5) * 2 * mag,
      y: (Math.random() - 0.5) * 2 * mag,
    };
  }

  /** 由 main.js 在第一天 / 第二天龟兔赛跑结束后调用：
   * - Day 1 赢 → 立刻在草丛探出带红「❗」的复仇奶兔（Day 2）
   * - Day 2 赢 → 退出后恢复原始未开始第一关状态（图鉴仍永久保留，方便随时重玩两日彩蛋！）
   */
  onRaceFinished(day, won) {
    if (won && day === 1) {
      this.raceProgress.day1Won = true;
      this.raceProgress.day2Won = false;
      saveRaceProgress(this.raceProgress);
    } else if (won && day === 2) {
      this.raceProgress.day1Won = false;
      this.raceProgress.day2Won = false;
      saveRaceProgress(this.raceProgress);
    }
    this.raceQuestReady = null;
    this.turtle.state = "idle";
    this.turtle.vx = 0;
    this.turtle.vy = 0;
    this.turtle.rot = 0;
    this.lettuces = [];
    // 若第一天刚赢且第二天未赢，立即在原掩体位置探出带红色「❗」的不服气奶兔！
    if (this.raceProgress.day1Won && !this.raceProgress.day2Won) {
      this.rabbitPeek.visible = true;
      this.rabbitPeek.day = 2;
      this.rabbitPeek.progress = 0.25;
    } else {
      this.rabbitPeek.visible = false;
      this.rabbitPeek.day = 1;
      this.rabbitPeek.progress = 0;
      this.turtle.eatLureTimer = 0;
    }
  }

  onToolChange() {
    this.pointerDrag.active = false;
  }

  isHoveringEasterHotspot() {
    return Boolean(this.rabbitPeek.visible && this.rabbitPeek.progress > 0.35 && this.rabbitPeek.hover);
  }

  onKeyAction(w) {
    const t = this.turtle;
    if (t.state === "flipped") return;
    t.state = "stand";
    t.stateTimer = 1.6;
    t.scaleX = 1.1;
    t.scaleY = 0.92;
    this.didPetFlag = true;
    this.audio.playSquish(0.5);
    this.habitat.spawnParticles(t.x, t.y - this._getBaseHeight(w) * 0.95, 4, "happy");
  }

  /** 增大点击奶兔触发龟兔赛跑的点击热区（完整覆盖兔头长耳 + 偷看气泡 / 红色感叹号！） */
  _getRabbitPeekHit(w) {
    const bp = this.habitat.getBushPeekPoint();
    const s = this._getSceneScale(w);
    return {
      x: bp.x + 12 * s,
      y: bp.y - 36 * s,
      r: 96 * s * viewport.hitMult(),
    };
  }

  _hitTestTurtle(x, y, extraMult = 1.0) {
    const t = this.turtle;
    if (t.state === "flipped") return false;
    const baseH = this._getBaseHeight(this._lastCanvasW);
    const mult = viewport.hitMult() * extraMult;
    const isStand = t.state === "stand";
    const cy = t.y - baseH * (isStand ? 0.56 : 0.42);
    const rx = baseH * (isStand ? 0.46 : 0.64) * this.plumpScale * mult;
    const ry = baseH * (isStand ? 0.62 : 0.48) * mult;
    const dx = (x - t.x) / (rx || 1);
    const dy = (y - cy) / (ry || 1);
    return dx * dx + dy * dy <= 1.08;
  }

  _triggerFlipLaugh(w) {
    const t = this.turtle;
    t.state = "flipped";
    t.stateTimer = 1.65;
    t.vx = 0;
    t.vy = 0;
    t.shellPokeCount = 0;
    t.scaleX = 1.18;
    t.scaleY = 0.84;
    this.shakeTimer = 0.35;
    this.shakeIntensity = 9 * this._getSceneScale(w);
    this.audio.playShellClack(true);
    this.habitat.spawnParticles(t.x, t.y - 20 * this._getSceneScale(w), 12, "sweat");
    this.habitat.spawnComicPop(t.x, t.y - this._getBaseHeight(w) * 0.95, "翻壳啦!!", "#ff8a4c", 1.3);
  }

  onPointerDown(pt, input, w = this._lastCanvasW, h = this._lastCanvasH) {
    this._lastCanvasW = w || this._lastCanvasW;
    this._lastCanvasH = h || this._lastCanvasH;
    const x = pt?.x ?? 0;
    const y = pt?.y ?? 0;
    const tool = input?.tool || "primary";
    const t = this.turtle;

    // 1. 任何工具下点击草丛探头的 🐰 奶兔 → 立即触发《🐢×🐰 龟兔赛跑》第 1 天 / 第 2 天！
    if (this.rabbitPeek.visible && this.rabbitPeek.progress > 0.32) {
      const rh = this._getRabbitPeekHit(this._lastCanvasW);
      if (Math.hypot(x - rh.x, y - rh.y) <= rh.r) {
        const bp = this.habitat.getBushPeekPoint();
        this.audio.playRabbitSqueak();
        this.habitat.spawnParticles(bp.x, bp.y - 20, 12, "spark");
        this.raceQuestReady = {
          day: this.rabbitPeek.day,
          bushX: bp.x,
          bushY: bp.y,
          turtleX: t.x,
          turtleY: t.y,
        };
        return;
      }
    }

    if (tool === "primary") {
      if (this._hitTestTurtle(x, y, 1.15)) {
        this.pointerDrag.active = true;
        this.pointerDrag.startX = x;
        this.pointerDrag.startY = y;
        this.pointerDrag.lastX = x;
        this.pointerDrag.lastY = y;
        this.pointerDrag.holdTime = 0;
        this.pointerDrag.movedDist = 0;
        this.pointerDrag.pushedShell = false;
        t.petRubAccum = 0;
        this.audio.playSquish(0.4);
      }
      return;
    }

    if (tool === "secondary") {
      if (this.lettuceCooldown <= 0) {
        const clamped = this.habitat.clampToRock(x, y, this._lastCanvasW, this._lastCanvasH);
        this.lettuces.push({
          x: clamped.x,
          y: clamped.y,
          dropY: clamped.y - 44 * this._getSceneScale(this._lastCanvasW),
          vy: 0,
          landed: false,
          bitesLeft: 5,
          maxBites: 5,
          beingEaten: false,
          age: 0,
        });
        if (this.lettuces.length > 5) this.lettuces.shift();
        this.lettuceCooldown = 0.25;
        this.audio.playSeedDrop();
      }
    }
  }

  onPointerMove(pt, input, w = this._lastCanvasW, h = this._lastCanvasH, dist = 0) {
    this._lastCanvasW = w || this._lastCanvasW;
    this._lastCanvasH = h || this._lastCanvasH;
    if (!pt) return;

    // 悬停检测草丛探头奶兔（给桌面端手型提示）
    if (this.rabbitPeek.visible && this.rabbitPeek.progress > 0.32) {
      const rh = this._getRabbitPeekHit(this._lastCanvasW);
      this.rabbitPeek.hover = Math.hypot(pt.x - rh.x, pt.y - rh.y) <= rh.r;
    } else {
      this.rabbitPeek.hover = false;
    }

    if (input?.tool === "primary" && input.down && this.pointerDrag.active) {
      const t = this.turtle;
      const s = this._getSceneScale(this._lastCanvasW);
      this.pointerDrag.movedDist += dist;

      // 若处于缩壳态并快速横划推动 → 冰壶弹弹弹！
      if ((t.state === "shell" || t.state === "shell_slide") && !this.pointerDrag.pushedShell) {
        const dx = pt.x - this.pointerDrag.startX;
        const dy = pt.y - this.pointerDrag.startY;
        if (Math.hypot(dx, dy) >= 24 * s) {
          this.pointerDrag.pushedShell = true;
          const mag = Math.hypot(dx, dy) || 1;
          const spd = clamp(380 + Math.hypot(dx, dy) * 3.5, 420, 740) * s;
          t.vx = (dx / mag) * spd;
          t.vy = (dy / mag) * spd * 0.65;
          t.state = "shell_slide";
          t.stateTimer = 3.6;
          this.didShellFlag = true;
          t.shellPokeCount += 1;
          t.shellTeaseDecay = 0;
          this.audio.playShellClack(true);
          this.habitat.spawnParticles(t.x, t.y - 10 * s, 8, "spark");
          if (t.shellPokeCount >= 4) {
            this._triggerFlipLaugh(this._lastCanvasW);
          }
          return;
        }
      }

      // 平时轻柔左右搓摸头/龟壳 → 开心直立双爪揣肚皮（「直立揣肚」pet）！
      if (t.state !== "shell" && t.state !== "shell_slide" && t.state !== "flipped") {
        if (dist > 0.5 && dist < 38 * s) {
          t.petRubAccum += Math.min(0.18, dist * 0.009);
        }
      }
      this.pointerDrag.lastX = pt.x;
      this.pointerDrag.lastY = pt.y;
    }
  }

  _finishPointerDrag() {
    const d = this.pointerDrag;
    const t = this.turtle;
    const s = this._getSceneScale(this._lastCanvasW);
    const wasQuickTap = d.holdTime < 0.26 && d.movedDist < 22 * s;
    d.active = false;

    if (!wasQuickTap || t.state === "flipped") return;

    // 轻戳触发缩壳（或缩壳状态下连戳 4 次直接翻壳四脚朝天破防爆笑！）
    if (t.state === "shell" || t.state === "shell_slide") {
      t.shellPokeCount += 1;
      t.shellTeaseDecay = 0;
      t.state = "shell";
      t.stateTimer = Math.max(t.stateTimer, 3.2);
      t.scaleX = 1.18;
      t.scaleY = 0.84;
      this.didShellFlag = true;
      this.audio.playShellClack(true);
      this.habitat.spawnParticles(t.x, t.y - 18 * s, 6, "spark");
      if (t.shellPokeCount >= 4) {
        this._triggerFlipLaugh(this._lastCanvasW);
      } else {
        this.habitat.spawnComicPop(t.x, t.y - this._getBaseHeight(this._lastCanvasW) * 0.78, "咚!", "#ffe45e", 0.75);
      }
    } else {
      t.state = "shell";
      t.stateTimer = 3.4;
      t.vx = 0;
      t.vy = 0;
      t.shellPokeCount = 1;
      t.shellTeaseDecay = 0;
      t.scaleX = 1.16;
      t.scaleY = 0.86;
      this.didShellFlag = true;
      this.audio.playShellClack(false);
      this.habitat.spawnParticles(t.x, t.y - 16 * s, 5, "dust");
    }
  }

  update(dt, input, w, h, isNight, easterEgg) {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    this._lastCanvasW = w;
    this._lastCanvasH = h;
    this.lastIsNight = Boolean(isNight);
    this.habitat.setNightMode(this.lastIsNight);
    this.habitat.update(safeDt, w, h);

    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - safeDt);
    if (this.lettuceCooldown > 0) this.lettuceCooldown = Math.max(0, this.lettuceCooldown - safeDt);

    const t = this.turtle;
    const s = this._getSceneScale(w);
    const baseH = this._getBaseHeight(w);

    t.scaleX += (1 - t.scaleX) * Math.min(1, safeDt * 9);
    t.scaleY += (1 - t.scaleY) * Math.min(1, safeDt * 9);
    if (t.petCooldown > 0) t.petCooldown = Math.max(0, t.petCooldown - safeDt);
    if (t.crunchCooldown > 0) t.crunchCooldown = Math.max(0, t.crunchCooldown - safeDt);
    if (t.eatLureTimer > 0) t.eatLureTimer = Math.max(0, t.eatLureTimer - safeDt);

    if (t.shellPokeCount > 0 && t.state !== "shell" && t.state !== "shell_slide") {
      t.shellTeaseDecay += safeDt;
      if (t.shellTeaseDecay > 4.5) {
        t.shellPokeCount = 0;
        t.shellTeaseDecay = 0;
      }
    }

    // 破防大笑演出期间暂停日常物理
    if (easterEgg && easterEgg.active) {
      return;
    }

    // === 1. 控制右侧草丛掩体后探头的 🐰 奶兔 ===
    // - Day 1（未赢第一关）：严格仅在奶龟正在进食（t.state === "eat"）时偷看，奶龟一停止吃立刻快速缩回消失！
    // - Day 2（第一关已赢、第二关未赢）：无论奶龟干嘛，奶兔都在原掩体常驻探头并挂红「❗」
    const needDay2Rematch = this.raceProgress.day1Won && !this.raceProgress.day2Won;
    if (needDay2Rematch) {
      this.rabbitPeek.visible = true;
      this.rabbitPeek.day = 2;
    } else if (t.state === "eat") {
      this.rabbitPeek.visible = true;
      this.rabbitPeek.day = 1;
    } else {
      this.rabbitPeek.visible = false;
      this.rabbitPeek.day = 1;
    }
    const targetProg = this.rabbitPeek.visible ? 1 : 0;
    // 出现利落，奶龟不吃时快速缩回消失！
    const peekSpeed = this.rabbitPeek.visible ? 6.2 : 12.5;
    this.rabbitPeek.progress += (targetProg - this.rabbitPeek.progress) * Math.min(1, safeDt * peekSpeed);
    if (!this.rabbitPeek.visible && this.rabbitPeek.progress < 0.02) {
      this.rabbitPeek.progress = 0;
    }
    this.rabbitPeek.bobPhase += safeDt * (this.rabbitPeek.day === 2 ? 4.8 : 2.8);

    // === 2. 手掌按住轻抚推进 ===
    if (input.tool === "primary" && input.down && this.pointerDrag.active) {
      this.pointerDrag.holdTime += safeDt;
      if (t.state !== "shell" && t.state !== "shell_slide" && t.state !== "flipped") {
        t.petRubAccum += safeDt * (input.speed > 10 ? 2.4 : 1.1);
        if (t.petRubAccum > 0.28) {
          t.state = "stand";
          t.stateTimer = 1.45;
          this.didPetFlag = true;
          if (t.petCooldown <= 0) {
            this.audio.playSquish(0.45);
            this.habitat.spawnParticles(t.x, t.y - baseH * 0.92, 3, "happy");
            t.scaleX = 1.07;
            t.scaleY = 0.94;
            t.petCooldown = 0.62;
          }
        }
      }
    } else if (this.pointerDrag.active && (!input.down || input.tool !== "primary")) {
      this._finishPointerDrag();
    }

    // === 3. 更新青石上的脆嫩生菜叶 ===
    for (let i = this.lettuces.length - 1; i >= 0; i--) {
      const lf = this.lettuces[i];
      lf.age += safeDt;
      if (lf.bitesLeft <= 0 || lf.age > 24) {
        this.lettuces.splice(i, 1);
        continue;
      }
      if (!lf.landed) {
        lf.vy += 420 * s * safeDt;
        lf.dropY += lf.vy * safeDt;
        if (lf.dropY >= lf.y) {
          lf.dropY = lf.y;
          lf.landed = true;
          this.habitat.spawnParticles(lf.x, lf.y, 4, "leaf");
        }
      }
    }

    // 若青石上有落地生菜叶，引导奶龟慢悠悠爬到生菜旁边，嘴巴刚好对准菜叶一口叼住啃食！
    const targetLettuce = this.lettuces.find((lf) => lf.landed && lf.bitesLeft > 0);
    if (targetLettuce && (t.state === "idle" || t.state === "walk" || t.state === "stand")) {
      const dx = targetLettuce.x - t.x;
      const dy = targetLettuce.y - t.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 74 * s) {
        t.state = "eat";
        t.stateTimer = 3.4;
        t.facing = dx >= 0 ? 1 : -1;
        targetLettuce.beingEaten = true;
      } else {
        t.state = "walk";
        // 走到生菜旁微微错开，避免踩到生菜叶上
        const dir = dx >= 0 ? 1 : -1;
        t.walkTargetX = targetLettuce.x - dir * 48 * s;
        t.walkTargetY = targetLettuce.y;
      }
    }

    // === 4. 奶龟状态机 ===
    switch (t.state) {
      case "idle": {
        t.rot *= Math.max(0, 1 - safeDt * 10);
        t.walkPause -= safeDt;
        if (t.walkPause <= 0) {
          const b = this.habitat.getRockBounds(w, h);
          t.walkTargetX = b.minX + Math.random() * (b.maxX - b.minX);
          t.walkTargetY = b.minY + Math.random() * (b.maxY - b.minY);
          t.state = "walk";
        }
        break;
      }

      case "walk": {
        const dx = t.walkTargetX - t.x;
        const dy = t.walkTargetY - t.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 10 * s) {
          t.state = "idle";
          t.walkPause = 2.0 + Math.random() * 2.4;
          t.rot = 0;
        } else {
          // 慢悠悠可爱的乌龟步速（追生菜稍微积极一点！）
          const spd = (targetLettuce ? 78 : 48) * s;
          t.x += (dx / dist) * spd * safeDt;
          t.y += (dy / dist) * spd * safeDt;
          t.facing = dx >= 0 ? 1 : -1;
          t.rot = Math.sin(this.habitat.time * 7) * 0.04;
          const c = this.habitat.clampToRock(t.x, t.y, w, h);
          t.x = c.x;
          t.y = c.y;
        }
        break;
      }

      case "stand": {
        t.stateTimer -= safeDt;
        t.rot = Math.sin(this.habitat.time * 5.2) * 0.04;
        if (t.stateTimer <= 0 && !this.pointerDrag.active) {
          t.state = "idle";
          t.walkPause = 1.6;
          t.rot = 0;
        }
        break;
      }

      case "eat": {
        t.stateTimer -= safeDt;
        if (targetLettuce) {
          targetLettuce.beingEaten = true;
          const dx = targetLettuce.x - t.x;
          if (Math.abs(dx) > 6 * s) {
            t.facing = dx >= 0 ? 1 : -1;
          }
          if (t.crunchCooldown <= 0) {
            targetLettuce.bitesLeft -= 1;
            this.didEatFlag = true;
            t.scaleX = 1.07;
            t.scaleY = 0.93;
            t.crunchCooldown = 0.62;
            this.audio.playCarrotCrunch();
            // 脆嫩菜叶碎屑直接从奶龟嘴边飞出！
            const mouthX = t.x + t.facing * 26 * s * this.sizeScale * this.plumpScale;
            const mouthY = t.y - baseH * 0.66;
            this.habitat.spawnParticles(mouthX, mouthY, 7, "leaf");
          }
          if (targetLettuce.bitesLeft <= 0) {
            t.state = "stand";
            t.stateTimer = 1.05;
            this.habitat.spawnParticles(t.x, t.y - baseH * 0.88, 5, "happy");
          }
        } else {
          t.state = "idle";
          t.walkPause = 1.5;
        }
        break;
      }

      case "shell": {
        t.stateTimer -= safeDt;
        t.rot *= Math.max(0, 1 - safeDt * 8);
        if (t.stateTimer <= 0) {
          t.state = "idle";
          t.walkPause = 1.5;
          t.shellPokeCount = 0;
          t.scaleX = 1.08;
          t.scaleY = 0.94;
        }
        break;
      }

      case "shell_slide": {
        t.stateTimer -= safeDt;
        t.x += t.vx * safeDt;
        t.y += t.vy * safeDt;
        // 青石低摩擦滑动阻尼
        const damp = Math.pow(0.42, safeDt);
        t.vx *= damp;
        t.vy *= damp;
        t.rot += (t.vx * 0.012) * safeDt;

        // 撞到青石台四边弹性反冲「咚哐！」
        const b = this.habitat.getRockBounds(w, h);
        let bounced = false;
        if (t.x < b.minX) {
          t.x = b.minX;
          t.vx = Math.abs(t.vx) * 0.82;
          bounced = true;
          this.habitat.spawnParticles(t.x - 10 * s, t.y, 8, "splash");
        } else if (t.x > b.maxX) {
          t.x = b.maxX;
          t.vx = -Math.abs(t.vx) * 0.82;
          bounced = true;
        }
        if (t.y < b.minY) {
          t.y = b.minY;
          t.vy = Math.abs(t.vy) * 0.82;
          bounced = true;
        } else if (t.y > b.maxY) {
          t.y = b.maxY;
          t.vy = -Math.abs(t.vy) * 0.82;
          bounced = true;
        }
        if (bounced) {
          this.audio.playShellClack(true);
          this.habitat.spawnParticles(t.x, t.y - 8 * s, 8, "spark");
          t.scaleX = 1.2;
          t.scaleY = 0.82;
        }

        if (Math.hypot(t.vx, t.vy) < 28 * s || t.stateTimer <= 0) {
          t.vx = 0;
          t.vy = 0;
          t.rot = 0;
          t.state = "shell";
          t.stateTimer = 1.8;
        }
        break;
      }

      case "flipped": {
        // 四脚朝天在龟背壳上疯狂摇晃乱划 1.65 秒 → 猛然挺身站立触发破防爆笑！
        t.stateTimer -= safeDt;
        if (Math.random() < 0.2) {
          this.habitat.spawnParticles(t.x + (Math.random() - 0.5) * 44 * s, t.y - 30 * s, 1, "sweat");
        }
        if (t.stateTimer <= 0) {
          t.state = "idle";
          t.walkPause = 2.0;
          t.rot = 0;
          if (easterEgg && !easterEgg.active) {
            easterEgg.trigger(t.x, t.y - baseH * 0.48, () => {
              this.habitat.spawnParticles(t.x, t.y - 20 * s, 14, "spark");
            });
          }
        }
        break;
      }

      default:
        break;
    }
  }

  drawBackground(ctx, w, h) {
    this.habitat.drawBackground(ctx, w, h);

    // 绘制右侧树丛掩体后探出脑袋的 🐰 奶兔（Day 1 偷看吃菜 / Day 2 带跳动红色「❗」发起复仇挑战！）
    if (this.rabbitPeek.progress > 0.03 && this.loaded.rabbitPeek) {
      const bp = this.habitat.getBushPeekPoint();
      const s = this._getSceneScale(w);
      const prog = this.rabbitPeek.progress;
      const rbImg = this.sprites.rabbitPeek;
      const rw = 94 * s;
      const rh = rw * (rbImg.naturalHeight / (rbImg.naturalWidth || 1));
      const peekRise = (1 - prog) * rh * 0.55;
      const bob = Math.sin(this.rabbitPeek.bobPhase) * 3.5 * s;

      ctx.save();
      // 柔和裁剪下方，让奶兔像真正藏在三叶草绿丛掩体后面只露出长耳和圆脑袋！
      ctx.beginPath();
      ctx.rect(bp.x - rw * 0.72, bp.y - rh * 1.12, rw * 1.44, rh * 0.78);
      ctx.clip();
      ctx.translate(bp.x, bp.y + peekRise + bob);
      ctx.rotate(Math.sin(this.rabbitPeek.bobPhase * 0.7) * 0.05);
      ctx.drawImage(rbImg, -rw * 0.5, -rh * 0.95, rw, rh);
      ctx.restore();

      // 柔和的提示交互光晕 / 气泡
      if (prog > 0.65) {
        const isDay2 = this.rabbitPeek.day === 2;
        ctx.save();
        if (isDay2) {
          // Day 2：醒目跳动的红色感叹号「❗」引导玩家点击接受奶兔复仇挑战！
          const exX = bp.x + 36 * s;
          const exY = bp.y - rh * 0.76 + Math.abs(Math.sin(this.habitat.time * 7.5)) * -10 * s;
          const pulse = 1 + Math.sin(this.habitat.time * 8) * 0.12;
          ctx.translate(exX, exY);
          ctx.scale(pulse, pulse);
          ctx.fillStyle = "#ef3b2d";
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 3.2 * s;
          ctx.beginPath();
          ctx.arc(0, 0, 17 * s, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#ffffff";
          ctx.font = `900 ${Math.round(22 * s)}px "PingFang SC", sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("!", 0, 1);
        } else {
          // Day 1：灵动偷看气泡（点奶兔触发赛跑挑战！）
          const bX = bp.x + 34 * s;
          const bY = bp.y - rh * 0.78 + Math.sin(this.habitat.time * 4) * 3 * s;
          ctx.font = `800 ${Math.round(13 * Math.max(0.85, s))}px "PingFang SC", sans-serif`;
          ctx.textAlign = "center";
          const txt = "👀 偷看中…";
          const tw = ctx.measureText(txt).width + 18;
          ctx.fillStyle = this.lastIsNight ? "rgba(18, 28, 46, 0.86)" : "rgba(255, 252, 240, 0.92)";
          ctx.strokeStyle = "rgba(232, 168, 42, 0.72)";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.roundRect(bX - tw * 0.5, bY - 12, tw, 24, 12);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = this.lastIsNight ? "#ffe89e" : "#5c3d10";
          ctx.fillText(txt, bX, bY + 4);
        }
        ctx.restore();
      }
    }
  }

  drawEntity(ctx, w) {
    const s = this._getSceneScale(w);
    const t = this.turtle;

    // 1. 绘制青石上的水灵脆嫩生菜叶（已被奶龟叼进嘴里啃食的菜叶改在嘴边贴合绘制，避免踩脚下穿帮！）
    if (this.loaded.lettuce) {
      const img = this.sprites.lettuce;
      const lw = 52 * s;
      const lh = lw * (img.naturalHeight / (img.naturalWidth || 1));
      for (const lf of this.lettuces) {
        if (lf.beingEaten && t.state === "eat") continue;
        const maxB = lf.maxBites || 5;
        const biteScale = 0.55 + (lf.bitesLeft / maxB) * 0.45;
        ctx.save();
        ctx.fillStyle = "rgba(32, 48, 20, 0.24)";
        ctx.beginPath();
        ctx.ellipse(lf.x, lf.y + 4 * s, 22 * s * biteScale, 7 * s * biteScale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.translate(lf.x, lf.dropY);
        ctx.rotate(-0.42);
        ctx.scale(biteScale, biteScale);
        ctx.drawImage(img, -lw * 0.5, -lh * 0.5, lw, lh);
        ctx.restore();
      }
    }

    // 2. 绘制主角奶龟（进食态沿用原版呆萌 turtle-idle + 嘴叼脆嫩生菜叶 + 腮红嚼嚼动效，100% 还原原画质感！）
    const baseH = this._getBaseHeight(w);
    let key = "idle";
    if (t.state === "stand") key = "stand";
    else if (t.state === "shell" || t.state === "shell_slide") key = "shell";
    else key = "idle";

    const img = this.loaded[key] ? this.sprites[key] : this.sprites.idle;
    if (!img || !img.naturalWidth || !img.naturalHeight) return;

    // 柔和青石接地阴影
    ctx.save();
    ctx.fillStyle = this.lastIsNight ? "rgba(6, 12, 20, 0.46)" : "rgba(42, 34, 20, 0.30)";
    ctx.beginPath();
    const shadowRx = (key === "stand" ? 42 : key === "shell" ? 56 : 62) * s * this.sizeScale * this.plumpScale;
    ctx.ellipse(t.x, t.y - 2 * s, shadowRx, 12 * s * this.sizeScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const aspect = img.naturalWidth / img.naturalHeight;
    let drawH = baseH;
    if (key === "stand") drawH = baseH * 1.32;
    else if (key === "shell") drawH = baseH * 0.86;
    const drawW = drawH * aspect * this.plumpScale;

    const now = this.habitat.time;
    const isEating = t.state === "eat";
    const chewPhase = Math.sin(now * 16.5);
    const breath = isEating ? 1 - chewPhase * 0.036 : 1 + Math.sin(now * 2.8) * 0.022;
    const eatStretchX = isEating ? 1 + chewPhase * 0.034 : 1;
    const walkBob = t.state === "walk" ? -Math.abs(Math.sin(now * 7.5)) * 5 * s : 0;
    const eatNod = isEating ? -0.045 - Math.abs(chewPhase) * 0.038 : 0;

    ctx.save();
    if (t.state === "flipped") {
      // 四脚朝天翻壳摇晃乱划（用 idle 倒扣 + 左右高频大幅晃动，喜感拉满！）
      const rock = Math.sin(now * 21) * 0.28;
      const bounceY = Math.abs(Math.sin(now * 21)) * -8 * s;
      ctx.translate(t.x, t.y - drawH * 0.48 + bounceY);
      ctx.rotate(rock);
      ctx.scale(t.facing > 0 ? -t.scaleX : t.scaleX, -t.scaleY);
      ctx.drawImage(img, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
    } else {
      ctx.translate(t.x, t.y + walkBob);
      ctx.rotate(t.rot);
      const flipX = key !== "stand" && key !== "shell" && t.facing > 0 ? -1 : 1;
      ctx.scale(flipX * t.scaleX * eatStretchX, t.scaleY * breath);
      if (isEating) {
        // 微微前倾低头嚼嚼，呆萌自然！
        ctx.rotate(eatNod);
      }
      ctx.drawImage(img, -drawW * 0.5, -drawH + 4 * s, drawW, drawH);

      // 进食态专属：原版微笑嘴角(u=0.305, v=0.295)叼住水灵生菜叶 + 嚼嚼小嘴动效 + 幸福腮红！
      if (isEating) {
        const mouthX = -0.195 * drawW;
        const mouthY = -0.705 * drawH + 4 * s;
        // 1) 幸福淡粉小腮红
        ctx.fillStyle = "rgba(255, 134, 120, 0.34)";
        ctx.beginPath();
        ctx.ellipse(-0.295 * drawW, -0.725 * drawH + 4 * s, drawW * 0.042, drawH * 0.028, 0, 0, Math.PI * 2);
        ctx.ellipse(-0.098 * drawW, -0.725 * drawH + 4 * s, drawW * 0.042, drawH * 0.028, 0, 0, Math.PI * 2);
        ctx.fill();

        // 2) 小巧可爱的嚼动圆嘴缝（绝不张血盆大口！）
        const openAmt = 0.5 + 0.5 * chewPhase;
        ctx.fillStyle = "#8a3626";
        ctx.beginPath();
        ctx.ellipse(mouthX, mouthY + 1 * s, drawW * 0.036, drawH * (0.008 + openAmt * 0.016), 0, 0, Math.PI * 2);
        ctx.fill();

        // 3) 嘴里叼着正在被一口口啃小的脆嫩生菜叶！
        const activeLeaf = this.lettuces.find((lf) => lf.beingEaten && lf.bitesLeft > 0) || this.lettuces[0];
        if (this.loaded.lettuce && activeLeaf) {
          const lImg = this.sprites.lettuce;
          const maxB = activeLeaf.maxBites || 5;
          const ratio = clamp(activeLeaf.bitesLeft / maxB, 0.24, 1);
          const leafScale = 0.48 + ratio * 0.52;
          const lw = 48 * s * this.sizeScale * leafScale;
          const lh = lw * (lImg.naturalHeight / (lImg.naturalWidth || 1));
          ctx.save();
          ctx.translate(mouthX - 4 * s, mouthY + 3 * s);
          ctx.rotate(-0.88 + chewPhase * 0.14);
          ctx.drawImage(lImg, -lw * 0.62, -lh * 0.15, lw, lh);
          ctx.restore();
        }
      }
    }
    ctx.restore();
  }

  drawForeground(ctx, w) {
    this.habitat.drawForeground(ctx, w);
  }

  drawSecondaryCursor(ctx, input) {
    if (!this.loaded.lettuce) return;
    const s = this._getSceneScale(this._lastCanvasW);
    const img = this.sprites.lettuce;
    const lw = 64 * s;
    const lh = lw * (img.naturalHeight / (img.naturalWidth || 1));
    ctx.save();
    ctx.translate(input.x, input.y);
    ctx.rotate(-0.28 + Math.sin(this.habitat.time * 4) * 0.07);
    ctx.drawImage(img, -lw * 0.5, -lh * 0.5, lw, lh);
    ctx.restore();
  }
}
