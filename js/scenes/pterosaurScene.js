import { sizeMultiplier } from "../size.js";
import { loadImageWithRetry } from "../imgLoader.js";
import { viewport } from "../viewport.js?v=2.7.0";

/**
 * 远古奶物 · NO. 11「🦖 奶翼龙」白垩纪火山海崖生态场景（Pteranodon nailongus · v2.6.0）
 *
 * 立体分层空间（1:1 严格对齐 bg-pterosaur-day.webp / bg-pterosaur-night.webp）：
 * - 右下角海蚀岩台 (u: 0.54..0.84, v: 0.82..0.89) + 干草巨巢 (u: 0.875, v: 0.825)
 * - 左侧与上方 70% 开阔白垩纪晴空/星夜与海面，远处活火山 (u: 0.73, v: 0.585) 与满月 (u: 0.877, v: 0.155)
 *
 * 3 槽核心物理玩法 + 6 态图鉴：
 * 1. ✋ 互动手掌：
 *    - 轻抚圆肚皮 → 「举翼求抱」(hug)
 *    - 捏住往高空抛 → 轻盈态优雅「御风滑翔」(glide)；吃撑超重态 (3/3) 抛上高空触发失速螺旋坠机栽进干草巢 → 😈 破防爆笑 (laugh)
 * 2. 🐟 远古小鱼：
 *    - 抛向半空 → 奶翼龙展翼凌空「俯冲叼鱼」(dive)，吃满 3 条进入超重圆肚腩态 (ptero-eat.webp)
 * 3. 🌬️ 史前大芭蕉扇：
 *    - 在奶翼龙下方扇动 → 制造可见上升热气流托举盘旋攀升（超重态强吹至高空再撤风也能触发坠机！）
 *    - 在奶翼龙侧面迎面持续猛吹 → 蓄满抗风条翼膜吹翻，伴随经典灵魂尖叫螺旋飞出屏幕再晕乎乎飞回 → 「逆风翻伞」(blowaway)
 * 4. ✨ 互动奇遇彩蛋「流星伴翼」(egg_meteor)：
 *    - 切至 🌙 星夜 + 轻盈态滑翔 → 高空浮现 3 道星光气流圈，扇风托举连续穿越 → 漫天璀璨白垩纪流星雨 + 满月剪影礼赞！
 */

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function createSeededRandom(seed = 202611) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

class CliffHabitat {
  constructor() {
    this.bgImage = new Image();
    this.bgLoaded = false;
    loadImageWithRetry(this.bgImage, "assets/images/bg-pterosaur-day.webp", {
      priority: "high",
      onLoad: () => {
        this.bgLoaded = true;
      },
    });

    this.nightImage = new Image();
    this.nightLoaded = false;
    loadImageWithRetry(this.nightImage, "assets/images/bg-pterosaur-night.webp", {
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
    this.windRibbons = [];
    this.ripples = [];
    this.comicPops = [];

    const rand = createSeededRandom(1111);
    this.ambientSteam = Array.from({ length: 14 }, (_, i) => ({
      age: (i / 14) * 4.2,
      life: 3.6 + rand() * 1.4,
      drift: 0.015 + rand() * 0.025,
      size: 6 + rand() * 9,
      seed: rand() * Math.PI * 2,
    }));

    this.ambientStars = Array.from({ length: 28 }, () => ({
      u: 0.04 + rand() * 0.92,
      v: 0.04 + rand() * 0.44,
      r: 0.8 + rand() * 1.5,
      phase: rand() * Math.PI * 2,
      spd: 1.6 + rand() * 2.4,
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
    const dx = (w - dw) * 0.5;
    // 稍微偏下锚定，确保手机竖屏/宽屏下海蚀岩台与干草巨巢始终完整可见
    const dy = (h - dh) * 0.58;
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

  /** 干草巨巢精准中心（对应右侧干草鸟巢内凹中心） */
  getNestPoint() {
    return this.uvToCanvas(0.862, 0.868);
  }

  /** 火山口中心（远景活火山） */
  getVolcanoPoint() {
    return this.uvToCanvas(0.731, 0.582);
  }

  /** 满月中心（夜景右上满月） */
  getMoonPoint() {
    return this.uvToCanvas(0.877, 0.155);
  }

  /** 悬崖岩台地面 Y（u 在悬崖区间内，精准踩在平整岩面上！） */
  getCliffGroundY(u) {
    const t = clamp((u - 0.58) / 0.32, 0, 1);
    const v = 0.908 - t * 0.016;
    return this.uvToCanvas(u, v).y;
  }

  /** 判断点是否位于可站立的悬崖岩石平台上方 */
  isOverCliff(x) {
    const uv = this.canvasToUV(x, 0);
    return uv.u >= 0.565 && uv.u <= 0.965;
  }

  /** 将站立点限制在右侧海蚀岩台平整活动区（左脚与影子 100% 稳稳踩在岩石内！） */
  clampToCliff(x, y, canvasW, canvasH) {
    const uv = this.canvasToUV(x, y);
    const u = clamp(uv.u, 0.615, 0.855);
    const v = clamp(uv.v, 0.878, 0.938);
    const p = this.uvToCanvas(u, v);
    const margin = Math.min(36, canvasW * 0.055);
    return {
      x: clamp(p.x, canvasW * 0.58, canvasW - margin),
      y: clamp(p.y, canvasH * 0.84, canvasH - 14),
    };
  }

  spawnParticles(x, y, count = 10, mode = "dust") {
    for (let i = 0; i < count; i++) {
      let vx = (Math.random() - 0.5) * 180;
      let vy = -60 - Math.random() * 140;
      let gravity = 280;
      let size = 3 + Math.random() * 4.5;
      let life = 0.55 + Math.random() * 0.45;
      let color = "#f4d38c";
      let text = null;
      let rot = Math.random() * Math.PI * 2;
      let vRot = (Math.random() - 0.5) * 8;
      let shape = "circle";

      if (mode === "hay") {
        vx = (Math.random() - 0.5) * 280;
        vy = -120 - Math.random() * 210;
        gravity = 380;
        size = 8 + Math.random() * 10;
        life = 0.8 + Math.random() * 0.55;
        color = i % 2 === 0 ? "#e7b952" : "#c98f32";
        shape = "straw";
      } else if (mode === "happy") {
        vx = (Math.random() - 0.5) * 90;
        vy = -65 - Math.random() * 75;
        gravity = -18;
        size = 15 + Math.random() * 5;
        life = 0.85 + Math.random() * 0.4;
        text = Math.random() > 0.42 ? "♥" : "♪";
        color = Math.random() > 0.5 ? "#ff7a99" : "#ffd84d";
      } else if (mode === "splash") {
        vx = (Math.random() - 0.5) * 165;
        vy = -90 - Math.random() * 145;
        gravity = 360;
        color = i % 2 === 0 ? "#dcf8ff" : "#53d6f5";
        size = 2.8 + Math.random() * 4.2;
      } else if (mode === "star") {
        const ang = Math.random() * Math.PI * 2;
        const spd = 45 + Math.random() * 160;
        vx = Math.cos(ang) * spd;
        vy = Math.sin(ang) * spd - 20;
        gravity = -15;
        color = i % 3 === 0 ? "#fff5a8" : i % 3 === 1 ? "#7ce8ff" : "#ffffff";
        size = 3 + Math.random() * 4.2;
        life = 0.7 + Math.random() * 0.6;
        shape = "star";
      } else if (mode === "sweat") {
        vx = (Math.random() - 0.5) * 120;
        vy = -80 - Math.random() * 80;
        gravity = 310;
        color = "#9be7ff";
        size = 4.2 + Math.random() * 2.5;
      } else if (mode === "feather") {
        vx = (Math.random() - 0.5) * 130;
        vy = -50 - Math.random() * 90;
        gravity = 80;
        color = i % 2 === 0 ? "#ffdf78" : "#fff1c2";
        size = 5 + Math.random() * 4;
      }

      this.particles.push({ x, y, vx, vy, gravity, size, age: 0, life, color, text, rot, vRot, shape });
    }
    if (this.particles.length > 260) {
      this.particles.splice(0, this.particles.length - 260);
    }
  }

  spawnWindRibbon(x, y, vx, vy, mode = "thermal") {
    this.windRibbons.push({
      x,
      y,
      vx,
      vy,
      age: 0,
      life: mode === "gale" ? 0.38 + Math.random() * 0.16 : 0.62 + Math.random() * 0.28,
      len: mode === "gale" ? 42 + Math.random() * 34 : 34 + Math.random() * 28,
      amp: mode === "gale" ? 3 + Math.random() * 4 : 6 + Math.random() * 6,
      phase: Math.random() * Math.PI * 2,
      mode,
    });
    if (this.windRibbons.length > 75) this.windRibbons.shift();
  }

  spawnRipple(x, y, maxR = 46, color = "rgba(186, 244, 255, 0.85)") {
    this.ripples.push({ x, y, r: 6, maxR, age: 0, life: 0.72, color });
  }

  spawnComicPop(x, y, text = "?!", color = "#ffe45e", life = 1.25) {
    this.comicPops.push({ x, y, text, color, age: 0, life });
  }

  update(dt, w, h) {
    this.time += dt;
    this.nightMix += (this.targetNight - this.nightMix) * Math.min(1, dt * 3.2);
    this.computeDrawRect(w, h);

    for (const s of this.ambientSteam) {
      s.age += dt;
      if (s.age >= s.life) s.age = 0;
    }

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
      p.rot += p.vRot * dt;
    }

    for (let i = this.windRibbons.length - 1; i >= 0; i--) {
      const wr = this.windRibbons[i];
      wr.age += dt;
      if (wr.age >= wr.life) {
        this.windRibbons.splice(i, 1);
        continue;
      }
      wr.x += wr.vx * dt;
      wr.y += wr.vy * dt;
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.age += dt;
      if (rp.age >= rp.life) {
        this.ripples.splice(i, 1);
        continue;
      }
      rp.r = 6 + (rp.age / rp.life) * (rp.maxR - 6);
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
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, "#2c8cf0");
      grad.addColorStop(0.65, "#92d4ff");
      grad.addColorStop(1, "#a67549");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    if (this.nightMix > 0.01 && this.nightLoaded) {
      ctx.save();
      ctx.globalAlpha = this.nightMix;
      ctx.drawImage(this.nightImage, x, y, dw, dh);
      ctx.restore();
    }

    // 远处火山口柔和动态白烟 / 星夜微光火山火星
    const volc = this.getVolcanoPoint();
    ctx.save();
    for (const s of this.ambientSteam) {
      const t = s.age / s.life;
      const sx = volc.x + t * dw * s.drift + Math.sin(this.time * 1.4 + s.seed) * 4;
      const sy = volc.y - t * dh * 0.14;
      const alpha = Math.sin(t * Math.PI) * (this.nightMix > 0.5 ? 0.24 : 0.34);
      const r = s.size * (0.65 + t * 1.35) * (dw / 1200);
      if (this.nightMix > 0.5) {
        ctx.fillStyle = `rgba(255, 165, 102, ${alpha * 0.72})`;
      } else {
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      }
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(2, r), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 星夜下闪烁的微光星点与满月柔和呼吸光晕
    if (this.nightMix > 0.08) {
      ctx.save();
      for (const st of this.ambientStars) {
        const p = this.uvToCanvas(st.u, st.v);
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(this.time * st.spd + st.phase));
        ctx.globalAlpha = this.nightMix * tw * 0.85;
        ctx.fillStyle = "#fff8dc";
        ctx.beginPath();
        ctx.arc(p.x, p.y, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
      const moon = this.getMoonPoint();
      const moonPulse = 1 + Math.sin(this.time * 1.6) * 0.08;
      const mg = ctx.createRadialGradient(moon.x, moon.y, 10, moon.x, moon.y, 92 * moonPulse * (dw / 1100));
      mg.addColorStop(0, `rgba(218, 236, 255, ${0.24 * this.nightMix})`);
      mg.addColorStop(0.55, `rgba(148, 198, 255, ${0.09 * this.nightMix})`);
      mg.addColorStop(1, "rgba(148, 198, 255, 0)");
      ctx.globalAlpha = 1;
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(moon.x, moon.y, 96 * moonPulse * (dw / 1100), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 海面水花涟漪
    for (const rp of this.ripples) {
      const alpha = Math.max(0, 1 - rp.age / rp.life);
      ctx.save();
      ctx.globalAlpha = alpha * 0.85;
      ctx.strokeStyle = rp.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.35, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawForeground(ctx, w) {
    // 芭蕉扇风带（热气流暖金青丝带 / 迎面强风白色锐风线）
    for (const wr of this.windRibbons) {
      const t = wr.age / wr.life;
      const alpha = Math.sin(t * Math.PI) * (wr.mode === "gale" ? 0.78 : 0.62);
      const ang = Math.atan2(wr.vy, wr.vx);
      ctx.save();
      ctx.translate(wr.x, wr.y);
      ctx.rotate(ang);
      ctx.globalAlpha = alpha;
      ctx.lineCap = "round";
      if (wr.mode === "gale") {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.6;
      } else if (this.nightMix > 0.5) {
        ctx.strokeStyle = "#8ff3ff";
        ctx.lineWidth = 2.4;
      } else {
        ctx.strokeStyle = "rgba(255, 252, 224, 0.92)";
        ctx.lineWidth = 2.4;
      }
      ctx.beginPath();
      ctx.moveTo(-wr.len * 0.5, 0);
      ctx.quadraticCurveTo(0, Math.sin(wr.phase + this.time * 12) * wr.amp, wr.len * 0.5, 0);
      ctx.stroke();
      ctx.restore();
    }

    // 粒子（干草屑、水花、星尘、开心音符、汗滴）
    for (const p of this.particles) {
      const alpha = Math.max(0, 1 - p.age / p.life);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.text) {
        ctx.font = `700 ${Math.round(p.size)}px "PingFang SC", sans-serif`;
        ctx.fillStyle = p.color;
        ctx.textAlign = "center";
        ctx.fillText(p.text, p.x, p.y);
      } else if (p.shape === "straw") {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2.4;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-p.size * 0.5, 0);
        ctx.lineTo(p.size * 0.5, 0);
        ctx.stroke();
      } else if (p.shape === "star") {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        const r = p.size;
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2;
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          ctx.lineTo(Math.cos(a + Math.PI / 4) * r * 0.34, Math.sin(a + Math.PI / 4) * r * 0.34);
        }
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 加粗加大冷幽默漫画问号 / 惊叹号（与双奶企鹅同款醒目喜剧风格）
    const s = viewport.getEntityScale(w, 0.58, 1.12);
    for (const cp of this.comicPops) {
      const t = cp.age / cp.life;
      const bounce = t < 0.16 ? 0.5 + (t / 0.16) * 0.72 : 1.0 + Math.sin(t * 14) * 0.06;
      const alpha = t > 0.74 ? Math.max(0, (1 - t) / 0.26) : 1;
      const py = cp.y - t * 34 * s;
      ctx.save();
      ctx.translate(cp.x, py);
      ctx.scale(bounce, bounce);
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${Math.round(34 * s)}px "PingFang SC", "Arial Black", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 6.5 * s;
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#1f2e3d";
      ctx.strokeText(cp.text, 0, 0);
      ctx.fillStyle = cp.color;
      ctx.fillText(cp.text, 0, 0);
      ctx.restore();
    }
  }
}

export class PterosaurScene {
  constructor(audio) {
    this.audio = audio;
    this.habitat = new CliffHabitat();
    this.meta = {
      id: "pterosaur",
      tag: "远古奶物 · NO. 11 · 白垩纪火山海崖",
      name: "奶翼龙",
      latin: "Pteranodon nailongus",
      desc: "远古奶物宇宙首位空中霸主！顶着尖头冠却揣着一颗圆滚滚大肚腩，最喜欢迎着白垩纪海风振翼滑翔，但也常常因为吃太饱而起飞困难。",
      tips: [
        { label: "互动手掌", text: "轻摸圆肚皮看它高举双翼求抱抱；捏住往天上抛，放飞它迎风滑翔" },
        { label: "远古小鱼", text: "把史前小银鱼抛向半空，看它从悬崖纵身俯冲凌空叼食（小心喂撑！）" },
        { label: "史前大芭蕉扇", text: "在它身下扇出上升热气流托举盘旋，或者试试迎面对着它猛吹" },
        { label: "昼夜切换", text: "切到白垩纪满月星夜，高空海风似乎藏着神秘的史前奇遇" },
      ],
      warn: "⚠️ 警告：别把它喂撑了还硬往高空送，也别一直迎面狂扇大芭蕉扇！",
      secondaryToolLabel: "远古小鱼",
      secondaryToolTitle: "远古小鱼：抛向半空引奶翼龙俯冲叼食",
      tertiaryToolLabel: "史前大芭蕉扇",
      tertiaryToolTitle: "史前大芭蕉扇：下方扇风托举滑翔 / 侧面迎面猛吹",
      sizeTitle: "奶翼龙体型调节",
      scaleLabel: "翼展大小",
      plumpLabel: "肚腩圆度",
    };

    // 加载 6 张角色立绘 + 2 张 3D 写实道具
    this.sprites = {
      idle: new Image(),
      hug: new Image(),
      glide: new Image(),
      eat: new Image(),
      crash: new Image(),
      laugh: new Image(),
      fish: new Image(),
      fan: new Image(),
    };
    this.loaded = {};
    const manifest = {
      idle: "assets/images/ptero-idle.webp",
      hug: "assets/images/ptero-hug.webp",
      glide: "assets/images/ptero-glide.webp",
      eat: "assets/images/ptero-eat.webp",
      crash: "assets/images/ptero-crash.webp",
      laugh: "assets/images/ptero-laugh.webp",
      fish: "assets/images/prop-ancient-fish.webp",
      fan: "assets/images/prop-palm-fan.webp",
    };
    for (const [key, src] of Object.entries(manifest)) {
      loadImageWithRetry(this.sprites[key], src, {
        priority: key === "idle" || key === "glide" ? "high" : "auto",
        onLoad: () => {
          this.loaded[key] = true;
        },
      });
    }

    this.sizeScale = 1.0;
    this.plumpScale = 1.0;
    this.lastIsNight = false;
    this._lastCanvasW = 960;
    this._lastCanvasH = 600;

    // 主体奶翼龙状态
    this.ptero = {
      x: 680,
      y: 500,
      vx: 0,
      vy: 0,
      facing: -1, // -1 朝左（贴图默认朝左），+1 朝右
      state: "idle", // idle | walk | hug | grabbed | glide | dive | stall | crash_fall | crashed | blown_away | blown_return | meteor_hero
      stateTimer: 0,
      walkTargetX: 680,
      walkTargetY: 500,
      walkPause: 1.5,
      glideTime: 0,
      rot: 0,
      scaleX: 1,
      scaleY: 1,
      squashVel: 0,
      hugRubAccum: 0,
      petCooldown: 0,
      chirpCooldown: 0,
      dizzyTimer: 0,
      // 超重圆肚腩系统（吃满 4 条鱼进入超重；触发其他姿态自动刷新回空腹！）
      fullness: 0,
      maxFullness: 4,
      overweightDecayTimer: 0,
      // 迎面猛吹蓄力条（满 1.0 触发「逆风翻伞」螺旋飞出！）
      headwindCharge: 0,
      headwindDir: -1,
      blownSpinSpeed: 14,
      blownReturnTimer: 0,
      // 超重垂直掉落状态
      crashStartX: 0,
      crashStartY: 0,
      crashTargetY: 0,
      crashIntoNest: false,
      seaSplashed: false,
      seaReturnTimer: 0,
    };

    // 手掌抓取/抛投速度采样
    this.grab = {
      active: false,
      startX: 0,
      startY: 0,
      offsetX: 0,
      offsetY: 0,
      dragDist: 0,
      holdTime: 0,
      samples: [],
    };

    // 抛向半空的远古小鱼列表
    this.fishes = [];
    this.fishCooldown = 0;

    // 史前大芭蕉扇状态
    this.fan = {
      swingPhase: 0,
      swingAmp: 0,
      whooshCooldown: 0,
      ribbonCooldown: 0,
      prevX: 0,
      prevY: 0,
      waveSpeed: 0,
    };

    // 滑翔尾迹
    this.wingTrails = [];

    // ✨ 星夜互动奇遇「流星伴翼」(egg_meteor)
    this.starRings = [];
    this.ringsCleared = 0;
    this.meteorShow = {
      active: false,
      elapsed: 0,
      duration: 6.8,
      meteors: [],
      meteorSpawnTimer: 0,
      heroTrail: [],
      moonHaloPulse: 0,
    };

    // 额外镜头抖动（坠机一头栽进干草巢！）
    this.shakeTimer = 0;
    this.shakeIntensity = 0;

    // 图鉴发现标记（由 main.js pollSpeciesStates 实时捕获）
    this.didHugFlag = false;
    this.didGlideFlag = false;
    this.didDiveFlag = false;
    this.didBlowAwayFlag = false;
    this.didMeteorEggFlag = false;

    this.fullnessBarFade = 0;
  }

  _getSceneScale(w = this._lastCanvasW) {
    return viewport.getEntityScale(w, 0.50, 1.14);
  }

  _getBaseSpriteHeight(w = this._lastCanvasW) {
    return 154 * this._getSceneScale(w) * this.sizeScale;
  }

  init(w, h) {
    this._lastCanvasW = w;
    this._lastCanvasH = h;
    this.habitat.computeDrawRect(w, h);
    const startPos = this.habitat.uvToCanvas(0.70, 0.906);
    const clamped = this.habitat.clampToCliff(startPos.x, startPos.y, w, h);
    this.ptero.x = clamped.x;
    this.ptero.y = clamped.y;
    this.ptero.walkTargetX = this.ptero.x;
    this.ptero.walkTargetY = this.ptero.y;
    this._resetStarRings(w, h);
  }

  isHoveringEasterHotspot() {
    return false;
  }

  onKeyAction(w) {
    if (this.meteorShow.active) return;
    const p = this.ptero;
    if (p.state === "idle" || p.state === "walk" || p.state === "hug") {
      this._resetFullnessIfOverweight();
      p.state = "hug";
      p.stateTimer = 0.95;
      p.scaleX = 1.12;
      p.scaleY = 0.9;
      this.didHugFlag = true;
      this.audio.playPteroChirp("happy");
      this.habitat.spawnParticles(p.x, p.y - this._getBaseSpriteHeight(w) * 0.72, 4, "happy");
    }
  }

  /** 饱腹超重状态下，一旦触发其他姿态/互动，立即刷新回空腹状态 */
  _resetFullnessIfOverweight() {
    if (this.ptero.fullness >= this.ptero.maxFullness) {
      this.ptero.fullness = 0;
      this.ptero.overweightDecayTimer = 0;
    }
  }

  onResize(prevW, prevH, w, h) {
    this._lastCanvasW = w;
    this._lastCanvasH = h;
    const rx = prevW > 0 ? this.ptero.x / prevW : 0.71;
    const ry = prevH > 0 ? this.ptero.y / prevH : 0.905;
    this.habitat.computeDrawRect(w, h);
    if (this.ptero.state === "idle" || this.ptero.state === "walk" || this.ptero.state === "hug") {
      const clamped = this.habitat.clampToCliff(rx * w, ry * h, w, h);
      this.ptero.x = clamped.x;
      this.ptero.y = clamped.y;
    } else if (this.ptero.state === "crashed") {
      const nest = this.habitat.getNestPoint();
      this.ptero.x = nest.x;
      this.ptero.y = nest.y;
    } else {
      this.ptero.x = clamp(rx * w, 30, w - 30);
      this.ptero.y = clamp(ry * h, 30, h - 30);
    }
    this._updateStarRingPositions(w, h);
  }

  setNightMode(isNight) {
    this.lastIsNight = Boolean(isNight);
    this.habitat.setNightMode(this.lastIsNight);
    if (!this.lastIsNight) {
      this.ringsCleared = 0;
      for (const r of this.starRings) r.cleared = false;
    }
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
    return { x: this.ptero.x, y: this.ptero.y };
  }

  getAmbienceMetric() {
    const flyBoost = this.ptero.state === "glide" || this.ptero.state === "dive" || this.meteorShow.active ? 0.35 : 0;
    return clamp(0.42 + flyBoost + Math.sin(this.habitat.time * 0.45) * 0.14, 0, 1);
  }

  getExtraCameraShake() {
    if (this.shakeTimer <= 0) return { x: 0, y: 0 };
    const mag = this.shakeIntensity * (this.shakeTimer / 0.42);
    return {
      x: (Math.random() - 0.5) * 2 * mag,
      y: (Math.random() - 0.5) * 2 * mag,
    };
  }

  onToolChange() {
    this.grab.active = false;
    if (this.ptero.state === "grabbed") {
      this._releasePterosaur(0, 0, this._lastCanvasW, this._lastCanvasH);
    }
  }

  _resetStarRings(w, h) {
    const specs = [
      { u: 0.25, v: 0.44 },
      { u: 0.50, v: 0.26 },
      { u: 0.74, v: 0.21 },
    ];
    this.starRings = specs.map((sp, idx) => {
      const p = this.habitat.uvToCanvas(sp.u, sp.v);
      return {
        index: idx,
        u: sp.u,
        v: sp.v,
        x: p.x,
        y: p.y,
        cleared: false,
        pulse: idx * 1.4,
        burstTimer: 0,
      };
    });
    this.ringsCleared = 0;
  }

  _updateStarRingPositions() {
    for (const r of this.starRings) {
      const p = this.habitat.uvToCanvas(r.u, r.v);
      r.x = p.x;
      r.y = p.y;
    }
  }

  _hitTestPtero(x, y, extraMult = 1.0) {
    const p = this.ptero;
    if (
      p.state === "blown_away" ||
      p.state === "crashed" ||
      p.state === "crash_fall" ||
      p.state === "sea_fall" ||
      p.state === "meteor_hero"
    ) {
      return false;
    }
    const baseH = this._getBaseSpriteHeight(this._lastCanvasW);
    const hitMult = viewport.hitMult() * extraMult;
    const isFlying = p.state === "glide" || p.state === "dive" || p.state === "stall";
    const cy = isFlying ? p.y : p.y - baseH * 0.46;
    const rx = (isFlying ? baseH * 0.78 : baseH * 0.48) * this.plumpScale * hitMult;
    const ry = (isFlying ? baseH * 0.48 : baseH * 0.56) * hitMult;
    const dx = (x - p.x) / (rx || 1);
    const dy = (y - cy) / (ry || 1);
    return dx * dx + dy * dy <= 1.05;
  }

  _spawnFish(targetX, targetY, w, h) {
    const startX = clamp(w * 0.36 + (targetX - w * 0.5) * 0.35, w * 0.14, w * 0.86);
    const startY = h + 28;
    const clampedTargetX = clamp(targetX, w * 0.08, w * 0.92);
    const clampedTargetY = clamp(targetY, h * 0.12, h * 0.84);
    const duration = 0.74;
    const peakY = Math.min(startY, clampedTargetY) - Math.max(85, h * 0.16);
    this.fishes.push({
      phase: "arc", // arc -> hang -> falling -> landed
      t: 0,
      duration,
      startX,
      startY,
      peakY,
      targetX: clampedTargetX,
      targetY: clampedTargetY,
      x: startX,
      y: startY,
      vx: (clampedTargetX - startX) * 0.35,
      vy: 0,
      rot: -0.4,
      hangTimer: 0.72, // 在空中略作滞空，让奶翼龙有充足时间帅气展翼俯冲凌空叼住！
      eaten: false,
      age: 0,
    });
    if (this.fishes.length > 6) this.fishes.shift();
    this.audio.playFrisbeeThrow();
  }

  onPointerDown(pt, input, w = this._lastCanvasW, h = this._lastCanvasH) {
    this._lastCanvasW = w || this._lastCanvasW;
    this._lastCanvasH = h || this._lastCanvasH;
    const x = pt?.x ?? 0;
    const y = pt?.y ?? 0;
    const tool = input?.tool || "primary";
    const p = this.ptero;

    if (this.meteorShow.active) return;

    if (tool === "primary") {
      if (this._hitTestPtero(x, y, 1.18)) {
        const isFlying = p.state === "glide" || p.state === "dive";
        const anchorY = isFlying ? p.y : p.y - this._getBaseSpriteHeight(this._lastCanvasW) * 0.45;
        this.grab.active = true;
        this.grab.startX = x;
        this.grab.startY = y;
        this.grab.offsetX = p.x - x;
        this.grab.offsetY = anchorY - y;
        this.grab.dragDist = 0;
        this.grab.holdTime = 0;
        this.grab.samples = [{ x, y, t: performance.now() }];
        p.hugRubAccum = 0;
        p.headwindCharge = 0;
        if (isFlying) {
          p.state = "grabbed";
          p.vx = 0;
          p.vy = 0;
        }
        this.audio.playSquish(0.45);
      }
      return;
    }

    if (tool === "secondary") {
      if (this.fishCooldown <= 0) {
        this._spawnFish(x, y, this._lastCanvasW, this._lastCanvasH);
        this.fishCooldown = 0.24;
      }
      return;
    }

    if (tool === "tertiary") {
      this.fan.prevX = x;
      this.fan.prevY = y;
      this.fan.swingAmp = 1.0;
      if (this.fan.whooshCooldown <= 0) {
        this.audio.playFanWhoosh(false);
        this.fan.whooshCooldown = 0.26;
      }
    }
  }

  onPointerMove(pt, input, w = this._lastCanvasW, h = this._lastCanvasH, dist = 0) {
    this._lastCanvasW = w || this._lastCanvasW;
    this._lastCanvasH = h || this._lastCanvasH;
    if (!pt || !input) return;

    // 柔和轻抚肚皮实时累计（即使拖动幅度很小也能丝滑触发「举翼求抱」！）
    if (input.tool === "primary" && input.down && this.grab.active && this.ptero.state !== "grabbed") {
      const s = this._getSceneScale(this._lastCanvasW);
      const moveFromStart = Math.hypot(pt.x - this.grab.startX, pt.y - this.grab.startY);
      const draggedUp = this.grab.startY - pt.y > 32 * s;
      if (!draggedUp && moveFromStart <= 52 * s && dist > 0.5) {
        this.ptero.hugRubAccum += Math.min(0.18, dist * 0.008);
      }
    }
  }

  onPointerUp() {
    if (this.grab.active) {
      const now = performance.now();
      const samples = this.grab.samples;
      let vx = 0;
      let vy = 0;
      if (samples.length >= 2) {
        let ref = samples[0];
        for (let i = samples.length - 1; i >= 0; i--) {
          if (now - samples[i].t >= 45) {
            ref = samples[i];
            break;
          }
        }
        const last = samples[samples.length - 1];
        const dtMs = Math.max(16, last.t - ref.t);
        vx = ((last.x - ref.x) / dtMs) * 1000;
        vy = ((last.y - ref.y) / dtMs) * 1000;
      }
      this.grab.active = false;
      if (this.ptero.state === "grabbed") {
        this._releasePterosaur(vx, vy, this._lastCanvasW, this._lastCanvasH);
      } else if (this.ptero.state === "hug") {
        this.ptero.stateTimer = Math.max(this.ptero.stateTimer, 0.65);
      }
    }
  }

  _releasePterosaur(throwVx, throwVy, w, h) {
    const p = this.ptero;
    const s = this._getSceneScale(w);
    const uv = this.habitat.canvasToUV(p.x, p.y);
    const isOverweight = p.fullness >= p.maxFullness;

    // 1. 超重圆肚腩态（4/4）：
    //    - 若松手在悬崖左侧海面上空（无悬崖承接），直接触发垂直坠海掉出屏幕（配奶鼠惨叫音效）！
    //    - 若在悬崖上方高空松手或向上猛抛，触发严格垂直下坠一头栽进悬崖/干草巢 → 破防爆笑！
    if (isOverweight) {
      const overCliff = this.habitat.isOverCliff(p.x);
      const highAltitude = uv.v < 0.62;
      const strongUpThrow = throwVy < -240 * s && uv.v < 0.78;
      if (!overCliff || highAltitude || strongUpThrow) {
        this._enterOverweightStall(throwVx, throwVy, s);
        return;
      }
      // 仅在悬崖贴地轻轻放下：原地重重一坐 + 大问号
      const landed = this.habitat.clampToCliff(p.x, p.y, w, h);
      p.x = landed.x;
      p.y = landed.y;
      p.vx = 0;
      p.vy = 0;
      p.state = "idle";
      p.scaleX = 1.24;
      p.scaleY = 0.76;
      this.audio.playThud();
      this.habitat.spawnParticles(p.x, p.y, 10, "dust");
      this.habitat.spawnComicPop(p.x, p.y - this._getBaseSpriteHeight(w) * 0.92, "?!", "#ffe45e", 1.35);
      return;
    }

    // 2. 轻盈态：如果松手位置在空中（或向上/向左抛）→ 优雅展翼滑翔！
    if (uv.v < 0.74 || throwVy < -140 * s || uv.u < 0.52) {
      p.state = "glide";
      p.glideTime = 0;
      p.vx = clamp(throwVx * 0.42, -320 * s, 320 * s);
      if (Math.abs(p.vx) < 75 * s) p.vx = (p.x > w * 0.5 ? -1 : 1) * 145 * s;
      p.vy = clamp(throwVy * 0.28, -220 * s, 40 * s);
      p.facing = p.vx >= 0 ? 1 : -1;
      p.rot = 0;
      this.audio.playWingFlap();
      this.habitat.spawnParticles(p.x, p.y, 6, "feather");
      return;
    }

    // 3. 就在悬崖地面附近松手：稳稳落回岩台
    const landed = this.habitat.clampToCliff(p.x, p.y, w, h);
    p.x = landed.x;
    p.y = landed.y;
    p.vx = 0;
    p.vy = 0;
    p.state = "idle";
  }

  _enterOverweightStall(throwVx, throwVy, s) {
    const p = this.ptero;
    p.state = "stall";
    p.stateTimer = 0.68;
    // 失速时尽量稳在当前 X 垂线，确保随后严格垂直下坠！
    p.vx = clamp(throwVx * 0.05, -28 * s, 28 * s);
    p.vy = clamp(throwVy * 0.10, -70 * s, -10 * s);
    p.headwindCharge = 0;
    this.audio.playPteroChirp("panic");
    this.audio.playWingFlap();
    this.habitat.spawnParticles(p.x, p.y - 24 * s, 8, "sweat");
    this.habitat.spawnComicPop(p.x, p.y - 54 * s, "!!", "#ff785a", 0.9);
  }

  _triggerMeteorShower(w, h) {
    const ms = this.meteorShow;
    ms.active = true;
    ms.elapsed = 0;
    ms.meteors = [];
    ms.heroTrail = [];
    ms.meteorSpawnTimer = 0;

    // 预生成首波震撼白垩纪流星雨！
    for (let i = 0; i < 10; i++) {
      this._spawnMeteor(w, h, true);
    }

    const p = this.ptero;
    p.state = "meteor_hero";
    p.stateTimer = 0;
    p.vx = 0;
    p.vy = 0;
    p.rot = 0;

    this.didMeteorEggFlag = true;
    this.audio.playMeteorShow();
    this.audio.playSparkleChime(true);
    const moon = this.habitat.getMoonPoint();
    this.habitat.spawnParticles(moon.x, moon.y, 26, "star");
  }

  _spawnMeteor(w, h, stagger = false) {
    const startX = w * (0.18 + Math.random() * 0.95);
    const startY = -20 - Math.random() * h * 0.18;
    const speed = (540 + Math.random() * 440) * this._getSceneScale(w);
    const angle = Math.PI * (0.64 + Math.random() * 0.14); // 右上向左下斜划长空！
    const life = 0.72 + Math.random() * 0.65;
    this.meteorShow.meteors.push({
      x: startX,
      y: startY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      len: (95 + Math.random() * 145) * this._getSceneScale(w),
      width: (2.2 + Math.random() * 3.0) * this._getSceneScale(w),
      hue: Math.random() > 0.35 ? "gold" : "cyan",
      age: stagger ? Math.random() * life * 0.6 : 0,
      life,
    });
  }

  update(dt, input, w, h, isNight, easterEgg) {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    this._lastCanvasW = w;
    this._lastCanvasH = h;
    this.lastIsNight = Boolean(isNight);
    this.habitat.setNightMode(this.lastIsNight);
    this.habitat.update(safeDt, w, h);

    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - safeDt);
    if (this.fishCooldown > 0) this.fishCooldown = Math.max(0, this.fishCooldown - safeDt);
    if (this.fan.whooshCooldown > 0) this.fan.whooshCooldown = Math.max(0, this.fan.whooshCooldown - safeDt);
    if (this.fan.ribbonCooldown > 0) this.fan.ribbonCooldown = Math.max(0, this.fan.ribbonCooldown - safeDt);

    const p = this.ptero;
    const s = this._getSceneScale(w);
    const baseH = this._getBaseSpriteHeight(w);

    // 弹性果冻形变回弹
    p.scaleX += (1 - p.scaleX) * Math.min(1, safeDt * 9);
    p.scaleY += (1 - p.scaleY) * Math.min(1, safeDt * 9);
    if (p.petCooldown > 0) p.petCooldown = Math.max(0, p.petCooldown - safeDt);
    if (p.chirpCooldown > 0) p.chirpCooldown = Math.max(0, p.chirpCooldown - safeDt);
    if (p.dizzyTimer > 0) p.dizzyTimer = Math.max(0, p.dizzyTimer - safeDt);

    // 超重饱腹进度条柔和淡入淡出
    const wantBar = p.fullness > 0 && !this.meteorShow.active;
    this.fullnessBarFade += ((wantBar ? 1 : 0) - this.fullnessBarFade) * Math.min(1, safeDt * 6);

    // 超重状态自然消化（28 秒后恢复轻盈；触发任意其他姿态也会立即刷新回空腹）
    if (
      p.fullness >= p.maxFullness &&
      p.state !== "stall" &&
      p.state !== "crash_fall" &&
      p.state !== "sea_fall" &&
      p.state !== "crashed"
    ) {
      p.overweightDecayTimer += safeDt;
      if (p.overweightDecayTimer >= 28) {
        p.fullness = 0;
        p.overweightDecayTimer = 0;
      }
    } else if (p.fullness < p.maxFullness) {
      p.overweightDecayTimer = 0;
    }

    // 破防大笑演出期间暂停常规状态机，等笑完优雅落回悬崖
    if (easterEgg && easterEgg.active) {
      p.headwindCharge = 0;
      return;
    }

    // === 1. 更新「流星伴翼」史诗奇遇演出 ===
    if (this.meteorShow.active) {
      this._updateMeteorShow(safeDt, w, h, s);
      return;
    }

    // === 2. 更新空中/地面远古小鱼 ===
    this._updateFishes(safeDt, w, h, s);

    // === 3. 处理手掌交互（轻抚求抱 vs 捏起拖拽抛飞） ===
    if (input.tool === "primary" && input.down && this.grab.active) {
      this.grab.holdTime += safeDt;
      const moveFromStart = Math.hypot(input.x - this.grab.startX, input.y - this.grab.startY);
      this.grab.dragDist += input.speed * safeDt;
      this.grab.samples.push({ x: input.x, y: input.y, t: performance.now() });
      if (this.grab.samples.length > 8) this.grab.samples.shift();

      const liftThreshold = 56 * s;
      const draggedUp = this.grab.startY - input.y > 36 * s;
      const draggedFar = moveFromStart > liftThreshold;

      if (p.state !== "grabbed") {
        if (draggedUp || draggedFar) {
          // 进入拖拽抓取态！
          p.state = "grabbed";
          p.vx = 0;
          p.vy = 0;
        } else {
          // 原地温柔轻抚圆肚皮 → 「举翼求抱」(hug)！若此前吃撑，触发其他姿态立即刷新回空腹！
          p.hugRubAccum += safeDt * (input.speed > 12 ? 2.8 : 1.45);
          if (p.hugRubAccum > 0.20) {
            this._resetFullnessIfOverweight();
            p.state = "hug";
            p.stateTimer = 0.85;
            this.didHugFlag = true;
            if (p.petCooldown <= 0) {
              this.audio.playPteroChirp("happy");
              this.habitat.spawnParticles(p.x, p.y - baseH * 0.72, 3, "happy");
              p.scaleX = 1.08;
              p.scaleY = 0.94;
              p.petCooldown = 0.55;
            }
          }
        }
      }

      if (p.state === "grabbed") {
        const targetX = clamp(input.x + this.grab.offsetX, 34, w - 34);
        const targetY = clamp(input.y + this.grab.offsetY, 38, h - 34);
        p.vx = (targetX - p.x) * 14;
        p.vy = (targetY - p.y) * 14;
        p.x += (targetX - p.x) * Math.min(1, safeDt * 18);
        p.y += (targetY - p.y) * Math.min(1, safeDt * 18);
        p.facing = p.vx > 20 ? 1 : p.vx < -20 ? -1 : p.facing;
        p.rot = clamp(p.vx * 0.0007, -0.35, 0.35);
      }
    } else if (this.grab.active && (!input.down || input.tool !== "primary")) {
      this.onPointerUp();
    }

    // === 4. 处理史前大芭蕉扇交互（下方上升热气流 vs 侧面迎面猛吹蓄力） ===
    let isBlowingHeadwind = false;
    let isFanningThermal = false;
    if (
      input.tool === "tertiary" &&
      input.down &&
      p.state !== "blown_away" &&
      p.state !== "blown_return" &&
      p.state !== "crash_fall" &&
      p.state !== "sea_fall" &&
      p.state !== "crashed"
    ) {
      const moveD = Math.hypot(input.x - this.fan.prevX, input.y - this.fan.prevY);
      this.fan.waveSpeed = this.fan.waveSpeed * 0.8 + (moveD / Math.max(0.016, safeDt)) * 0.2;
      this.fan.prevX = input.x;
      this.fan.prevY = input.y;
      this.fan.swingAmp = Math.min(1.5, 0.78 + this.fan.waveSpeed * 0.0014);
      this.fan.swingPhase += safeDt * (10 + Math.min(12, this.fan.waveSpeed * 0.02));

      const isFlying = p.state === "glide" || p.state === "dive" || p.state === "stall";
      const pCy = isFlying ? p.y : p.y - baseH * 0.45;
      const dx = p.x - input.x;
      const dy = pCy - input.y; // 负值表示扇子在奶翼龙下方
      const dist = Math.hypot(dx, dy);
      const waveBoost = 1 + Math.min(0.65, this.fan.waveSpeed / 580);
      const hitMult = viewport.hitMult();

      // 判断模式 A：扇子在奶翼龙正下方锥形区 → 制造上升热气流托举！
      const belowDist = input.y - pCy; // 正值表示扇子在奶翼龙下方
      const fanBelow =
        belowDist > 34 * s &&
        belowDist < 340 * s * hitMult &&
        Math.abs(dx) < Math.max(88 * s * hitMult, belowDist * 1.05);
      // 判断模式 B：扇子在奶翼龙左右侧面迎面猛吹 → 蓄满触发「逆风翻伞」螺旋吹飞！
      const fanSide = !fanBelow && Math.abs(dx) < 255 * s * hitMult && Math.abs(dy) < 110 * s * hitMult;

      if (fanBelow) {
        isFanningThermal = true;
        if (this.fan.whooshCooldown <= 0) {
          this.audio.playFanWhoosh(false);
          this.fan.whooshCooldown = 0.34;
        }
        if (this.fan.ribbonCooldown <= 0) {
          for (let k = 0; k < 2; k++) {
            this.habitat.spawnWindRibbon(
              input.x + (Math.random() - 0.5) * 62 * s,
              input.y - 10 * s,
              (Math.random() - 0.5) * 45 * s + dx * 0.35,
              -(220 + Math.random() * 140) * s,
              "thermal"
            );
          }
          this.fan.ribbonCooldown = 0.065;
        }

        const isOverweight = p.fullness >= p.maxFullness;
        if (!isFlying && (p.state === "idle" || p.state === "walk" || p.state === "hug")) {
          // 在悬崖上从下方扇风：轻盈态直接起飞滑翔；超重态被强行吹起挣扎！
          p.state = "glide";
          p.glideTime = 0;
          p.y = pCy;
          p.vy = isOverweight ? -135 * s : -210 * s;
          p.vx = (dx >= 0 ? 1 : -1) * 85 * s;
          this.audio.playWingFlap();
        } else if (p.state === "glide" || p.state === "dive") {
          const liftAccel = (isOverweight ? 320 : 480) * s * waveBoost;
          p.vy = clamp(p.vy - liftAccel * safeDt, -260 * s, 220 * s);
          // 轻微朝向风源中心偏上方引导，方便精准穿星光圈！
          p.vx += clamp(dx * 1.15, -160 * s, 160 * s) * safeDt;
          p.vx = clamp(p.vx, -260 * s, 260 * s);
          if (Math.abs(p.vx) > 20) p.facing = p.vx >= 0 ? 1 : -1;
        }
      } else if (fanSide && dist < 275 * s * hitMult) {
        isBlowingHeadwind = true;
        const blowDir = dx >= 0 ? 1 : -1; // 风往右吹 (+1) 还是往左吹 (-1)
        p.headwindDir = blowDir;
        p.facing = -blowDir; // 奶翼龙顶风面向强风苦撑！

        if (this.fan.whooshCooldown <= 0) {
          this.audio.playFanWhoosh(true);
          this.fan.whooshCooldown = 0.28;
        }
        if (this.fan.ribbonCooldown <= 0) {
          for (let k = 0; k < 2; k++) {
            this.habitat.spawnWindRibbon(
              input.x + blowDir * 24 * s,
              input.y + (Math.random() - 0.5) * 54 * s,
              blowDir * (440 + Math.random() * 190) * s,
              (Math.random() - 0.5) * 45 * s,
              "gale"
            );
          }
          this.fan.ribbonCooldown = 0.05;
        }

        // 迎面猛吹蓄力：约 1.25 秒充满触发「逆风翻伞」螺旋飞出！
        p.headwindCharge = Math.min(1, p.headwindCharge + safeDt * 0.78 * waveBoost);
        p.scaleX = 0.92 + Math.sin(this.habitat.time * 28) * 0.04;
        p.scaleY = 1.06;
        // 微微顶风打滑抖动
        if (!isFlying) {
          const next = this.habitat.clampToCliff(p.x + blowDir * 28 * s * safeDt, p.y, w, h);
          p.x = next.x;
        } else {
          p.vx += blowDir * 240 * s * safeDt;
        }

        if (p.headwindCharge >= 1) {
          // 🌪️ 触发「逆风翻伞」螺旋吹飞出屏幕 + 经典灵魂尖叫音效（与奶蟹/奶企鹅一致！）
          this._resetFullnessIfOverweight();
          p.headwindCharge = 0;
          p.state = "blown_away";
          p.stateTimer = 0;
          p.blownReturnTimer = 3.1;
          p.y = pCy;
          p.vx = blowDir * (640 + Math.random() * 120) * s;
          p.vy = -(220 + Math.random() * 110) * s;
          p.blownSpinSpeed = blowDir * 15.5;
          this.didBlowAwayFlag = true;
          this.audio.playCrabScream();
          this.habitat.spawnParticles(p.x, p.y, 14, "feather");
          this.habitat.spawnComicPop(p.x, p.y - 46 * s, "啊——!", "#ffffff", 0.95);
        }
      } else {
        // 空白处挥扇依然吹出美观的风带反馈
        if (this.fan.ribbonCooldown <= 0) {
          this.habitat.spawnWindRibbon(
            input.x + (Math.random() - 0.5) * 32 * s,
            input.y,
            (Math.random() - 0.5) * 60 * s,
            -(190 + Math.random() * 110) * s,
            "thermal"
          );
          this.fan.ribbonCooldown = 0.09;
        }
      }
    } else {
      this.fan.swingAmp *= Math.max(0, 1 - safeDt * 8);
      this.fan.waveSpeed *= Math.max(0, 1 - safeDt * 8);
    }

    if (!isBlowingHeadwind && p.headwindCharge > 0) {
      p.headwindCharge = Math.max(0, p.headwindCharge - safeDt * 0.55);
    }

    // === 5. 检查是否有空中/悬崖小鱼吸引奶翼龙主动俯冲叼食 ===
    if (
      this.fishes.length > 0 &&
      (p.state === "idle" || p.state === "walk" || p.state === "hug" || p.state === "glide")
    ) {
      const targetFish = this.fishes.find((f) => !f.eaten && (f.phase === "hang" || f.phase === "falling" || f.phase === "landed" || (f.phase === "arc" && f.t > 0.45)));
      if (targetFish) {
        const isOverweight = p.fullness >= p.maxFullness;
        const fishOverCliff = this.habitat.isOverCliff(targetFish.x) && targetFish.y > h * 0.72;
        if (!isOverweight || fishOverCliff) {
          if (p.state !== "glide" && p.state !== "dive") {
            p.y = p.y - baseH * 0.45;
            this.audio.playWingFlap();
          }
          p.state = "dive";
        } else if (isOverweight && targetFish.phase === "hang" && p.chirpCooldown <= 0) {
          // 吃撑了还丢高空鱼：原地扑棱跳不起来，一脸懵逼！
          p.scaleX = 1.18;
          p.scaleY = 0.84;
          p.chirpCooldown = 1.2;
          this.audio.playPteroChirp("panic");
          this.habitat.spawnComicPop(p.x, p.y - baseH * 0.94, "吃撑飞不动!", "#ffe45e", 1.1);
        }
      }
    }

    // === 6. 状态机物理更新 ===
    switch (p.state) {
      case "idle":
      case "walk": {
        p.rot *= Math.max(0, 1 - safeDt * 10);
        const speedMult = p.fullness >= p.maxFullness ? 0.52 : 1.0;
        if (p.state === "idle") {
          p.walkPause -= safeDt;
          if (p.walkPause <= 0) {
            const targetUV_U = 0.62 + Math.random() * 0.22;
            const targetUV_V = 0.884 + Math.random() * 0.044;
            const tp = this.habitat.uvToCanvas(targetUV_U, targetUV_V);
            const clamped = this.habitat.clampToCliff(tp.x, tp.y, w, h);
            p.walkTargetX = clamped.x;
            p.walkTargetY = clamped.y;
            p.state = "walk";
          }
        } else {
          const dx = p.walkTargetX - p.x;
          const dy = p.walkTargetY - p.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 8 * s) {
            p.state = "idle";
            p.walkPause = 1.6 + Math.random() * 2.2;
          } else {
            const spd = 72 * s * speedMult;
            p.x += (dx / dist) * spd * safeDt;
            p.y += (dy / dist) * spd * safeDt;
            p.facing = dx >= 0 ? 1 : -1;
            const c = this.habitat.clampToCliff(p.x, p.y, w, h);
            p.x = c.x;
            p.y = c.y;
          }
        }
        break;
      }

      case "hug": {
        p.stateTimer -= safeDt;
        p.rot = Math.sin(this.habitat.time * 9) * 0.05;
        if (p.stateTimer <= 0 && !this.grab.active) {
          p.state = "idle";
          p.walkPause = 1.4;
          p.rot = 0;
        }
        break;
      }

      case "glide": {
        p.glideTime += safeDt;
        const isOverweight = p.fullness >= p.maxFullness;
        const uv = this.habitat.canvasToUV(p.x, p.y);

        // 轻盈态连续滑翔满 0.65 秒解锁「御风滑翔」
        if (!isOverweight && p.glideTime >= 0.65) {
          this.didGlideFlag = true;
        }

        // 若超重态被大芭蕉扇硬吹到高空 (v < 0.54) 或吹到了悬崖左边上空且撤风 → 触发垂直下坠！
        if (isOverweight && !isFanningThermal && (uv.v < 0.54 || !this.habitat.isOverCliff(p.x))) {
          this._enterOverweightStall(p.vx, -50 * s, s);
          break;
        }

        // 远景活火山星夜柔和上升热气流（辅助玩家穿第 3 圈！）
        if (this.lastIsNight && !isOverweight) {
          const volc = this.habitat.getVolcanoPoint();
          if (Math.abs(p.x - volc.x) < 72 * s && p.y < volc.y + 30 * s && p.y > h * 0.14) {
            p.vy -= 145 * s * safeDt;
          }
        }

        // 重力与升力物理
        const gravity = isOverweight ? 265 * s : 44 * s;
        p.vy += gravity * safeDt;
        // 轻盈滑翔自带翼面柔和托举阻尼；无人扇风托举超过 3.2 秒后自然朝右侧悬崖岩台收翼返航
        if (!isOverweight) {
          p.vy = clamp(p.vy, -240 * s, 96 * s);
          if (!isFanningThermal && p.glideTime > 3.2) {
            const cliffHome = this.habitat.uvToCanvas(0.72, 0.85);
            const dirHome = cliffHome.x - p.x;
            p.vx += clamp(dirHome * 1.4, -180 * s, 180 * s) * safeDt;
            p.vx *= Math.max(0, 1 - safeDt * 0.55);
          } else if (!isFanningThermal && Math.abs(p.vx) < 88 * s) {
            p.vx += (p.facing || -1) * 78 * s * safeDt;
          }
        } else {
          p.vy = clamp(p.vy, -220 * s, 260 * s);
        }

        p.x += p.vx * safeDt;
        p.y += p.vy * safeDt;

        // 屏幕左右边界丝滑盘旋折返（绝不卡死在边上）
        const padX = Math.max(46 * s, 32);
        if (p.x < padX) {
          p.x = padX;
          p.vx = Math.abs(p.vx) * 0.88 + 72 * s;
          p.facing = 1;
        } else if (p.x > w - padX) {
          p.x = w - padX;
          p.vx = -Math.abs(p.vx) * 0.88 - 72 * s;
          p.facing = -1;
        }
        // 天花板柔和限高
        if (p.y < h * 0.10) {
          p.y = h * 0.10;
          p.vy = Math.max(0, p.vy * 0.25);
        }

        p.facing = p.vx >= 0 ? 1 : -1;
        const targetRot = clamp((p.vy / (280 * s)) * 0.34 * p.facing, -0.36, 0.36);
        p.rot += (targetRot - p.rot) * Math.min(1, safeDt * 8);

        // 翼尖微风尾迹
        if (Math.random() < 0.45) {
          this.wingTrails.push({ x: p.x - p.facing * 26 * s, y: p.y + 4 * s, age: 0, life: 0.42 });
          if (this.wingTrails.length > 42) this.wingTrails.shift();
        }

        // === 检查星夜 3 道星光气流圈（✨ 流星伴翼奇遇） ===
        if (this.lastIsNight && !isOverweight) {
          this._updateStarRingPositions(w, h);
          const nextRing = this.starRings[this.ringsCleared];
          if (nextRing && !nextRing.cleared) {
            const ringHitR = 62 * s * viewport.hitMult();
            if (Math.hypot(p.x - nextRing.x, p.y - nextRing.y) <= ringHitR) {
              nextRing.cleared = true;
              nextRing.burstTimer = 0.7;
              this.ringsCleared += 1;
              this.audio.playRingChime(this.ringsCleared - 1);
              this.habitat.spawnParticles(nextRing.x, nextRing.y, 18, "star");
              // 过圈自带小小加速托举爽感
              p.vy = Math.min(p.vy, -110 * s);
              if (this.ringsCleared >= this.starRings.length) {
                this._triggerMeteorShower(w, h);
                break;
              }
            }
          }
        }

        // 海面防溺水自动拉升返回悬崖 + 悬崖岩台平稳降落
        const groundY = this.habitat.getCliffGroundY(uv.u);
        if (this.habitat.isOverCliff(p.x) && p.y + baseH * 0.35 >= groundY && p.vy > 0 && !isFanningThermal) {
          const landed = this.habitat.clampToCliff(p.x, groundY, w, h);
          p.x = landed.x;
          p.y = landed.y;
          p.vx = 0;
          p.vy = 0;
          p.rot = 0;
          p.state = "idle";
          p.walkPause = 1.2;
          p.scaleX = 1.15;
          p.scaleY = 0.86;
          this.audio.playThud();
          this.habitat.spawnParticles(p.x, p.y, 6, "dust");
          // 降落后若没集齐 3 圈则温和重置圈数，鼓励一气呵成御风连穿
          if (this.ringsCleared > 0 && this.ringsCleared < this.starRings.length) {
            this.ringsCleared = 0;
            for (const r of this.starRings) r.cleared = false;
          }
        } else if (!this.habitat.isOverCliff(p.x) && p.y > h * 0.72) {
          if (isOverweight) {
            // 超重态飞到悬崖左边海面：绝不弹起，直接失速垂直掉出屏幕！
            this._enterOverweightStall(0, 0, s);
          } else {
            // 轻盈态飞近左侧海面时自动振翼拉高并朝悬崖方向飞回！
            p.vy = -195 * s;
            p.vx = Math.max(p.vx, 165 * s);
            p.facing = 1;
            this.audio.playWingFlap();
            this.habitat.spawnRipple(p.x, h * 0.82, 42 * s);
          }
        }
        break;
      }

      case "dive": {
        // 凌空俯冲追踪最近的未吃远古小鱼！
        const target = this.fishes.find((f) => !f.eaten);
        if (!target) {
          p.state = "glide";
          p.glideTime = Math.max(p.glideTime, 0.3);
          break;
        }
        const dx = target.x - p.x;
        const dy = target.y - p.y;
        const dist = Math.hypot(dx, dy) || 1;
        const diveSpeed = 410 * s;
        p.vx = (dx / dist) * diveSpeed;
        p.vy = (dy / dist) * diveSpeed;
        p.x += p.vx * safeDt;
        p.y += p.vy * safeDt;
        p.facing = p.vx >= 0 ? 1 : -1;
        p.rot = clamp(Math.atan2(p.vy, Math.abs(p.vx)) * 0.55 * p.facing, -0.5, 0.5);

        if (dist <= 44 * s * viewport.hitMult()) {
          target.eaten = true;
          this.didDiveFlag = true;
          p.fullness = Math.min(p.maxFullness, p.fullness + 1);
          p.overweightDecayTimer = 0;
          p.scaleX = 1.22;
          p.scaleY = 0.84;
          this.audio.playPteroChirp("gulp");
          this.habitat.spawnParticles(target.x, target.y, 10, "splash");
          this.habitat.spawnParticles(p.x, p.y - 24 * s, 3, "happy");

          if (p.fullness >= p.maxFullness) {
            // 吃满第 4 条瞬间变超重圆肚腩：绝不瞬移！
            // - 若正在悬崖岩面上低空吃鱼：原地站稳展示大肚腩
            // - 若在半空叼鱼（无论悬崖上空还是悬崖左侧海面上空）：立刻原地失速并严格垂直掉落！
            const uvNow = this.habitat.canvasToUV(p.x, p.y);
            const cliffY = this.habitat.getCliffGroundY(uvNow.u);
            const alreadyOnCliffGround = this.habitat.isOverCliff(p.x) && p.y >= cliffY - 46 * s;
            if (alreadyOnCliffGround) {
              const landed = this.habitat.clampToCliff(p.x, cliffY, w, h);
              p.x = landed.x;
              p.y = landed.y;
              p.vx = 0;
              p.vy = 0;
              p.rot = 0;
              p.state = "idle";
              p.walkPause = 2.0;
              this.habitat.spawnParticles(p.x, p.y, 9, "dust");
              this.habitat.spawnComicPop(p.x, p.y - baseH * 0.92, "嗝~!", "#ffe45e", 1.2);
            } else {
              this.habitat.spawnComicPop(p.x, p.y - 46 * s, "嗝~!", "#ffe45e", 0.95);
              this._enterOverweightStall(0, -30 * s, s);
            }
          } else {
            // 继续保持轻盈优雅滑翔，无缝衔接后续抓鱼或热气流！
            p.state = "glide";
            p.vy = -125 * s;
            p.vx = p.facing * 155 * s;
          }
        }
        break;
      }

      case "stall": {
        // 超重半空失速：几乎原地疯狂扑棱小翅膀，随后按当前 X 严格垂直掉落！
        p.stateTimer -= safeDt;
        p.vx *= Math.max(0, 1 - safeDt * 6);
        p.x = clamp(p.x + p.vx * safeDt, 34, w - 34);
        p.y += p.vy * safeDt;
        p.vy += 65 * s * safeDt;
        p.rot = Math.sin(this.habitat.time * 38) * 0.24;
        if (Math.random() < 0.28) {
          this.habitat.spawnParticles(p.x + (Math.random() - 0.5) * 40 * s, p.y - 18 * s, 1, "sweat");
        }
        if (p.stateTimer <= 0) {
          p.crashStartX = p.x;
          p.crashStartY = p.y;
          p.vx = 0;
          p.vy = 140 * s;

          if (this.habitat.isOverCliff(p.x)) {
            // 在悬崖上方：严格垂直下坠，直直一头栽进下方悬崖/干草巢 → 破防爆笑！
            const uv = this.habitat.canvasToUV(p.x, p.y);
            const nest = this.habitat.getNestPoint();
            const nearNest = Math.abs(p.x - nest.x) < 92 * s;
            p.crashIntoNest = nearNest;
            p.crashTargetY = nearNest ? nest.y : this.habitat.getCliffGroundY(uv.u);
            p.state = "crash_fall";
            this.audio.playPteroChirp("panic");
          } else {
            // 在悬崖左边（海面上空）：严格垂直掉出屏幕底部 + 奶鼠被砸惨叫音效！
            p.state = "sea_fall";
            p.seaSplashed = false;
            p.seaReturnTimer = 2.6;
            this._resetFullnessIfOverweight();
            if (this.audio?.playQuestBallBonk) this.audio.playQuestBallBonk();
            this.habitat.spawnComicPop(p.x, p.y - 44 * s, "啊——!!", "#ffe45e", 1.05);
          }
        }
        break;
      }

      case "crash_fall": {
        // 严格垂直重力下坠（X 锁在 crashStartX，仅轻微颤抖），直直一头栽进下方岩台或干草巢！
        p.vy = Math.min(1320 * s, p.vy + 1480 * s * safeDt);
        p.y += p.vy * safeDt;
        p.x = p.crashStartX + Math.sin(this.habitat.time * 28) * 3.5 * s;
        p.rot += 11.5 * safeDt;

        if (p.y >= p.crashTargetY) {
          const landed = p.crashIntoNest
            ? { x: p.crashStartX, y: p.crashTargetY }
            : this.habitat.clampToCliff(p.crashStartX, p.crashTargetY, w, h);
          p.x = landed.x;
          p.y = landed.y;
          p.vx = 0;
          p.vy = 0;
          p.rot = 0;
          p.state = "crashed";
          p.stateTimer = 1.9;
          p.scaleX = 1.28;
          p.scaleY = 0.72;
          this.shakeTimer = 0.42;
          this.shakeIntensity = 12 * s;
          this.audio.playThud();
          this.audio.playSnowPoof(true);
          this.habitat.spawnParticles(p.x, p.y - 8 * s, p.crashIntoNest ? 26 : 14, p.crashIntoNest ? "hay" : "dust");
          this.habitat.spawnParticles(p.x, p.y, 12, "dust");
          this.habitat.spawnComicPop(p.x, p.y - baseH * 0.85, "哐当!!", "#ff9f43", 1.35);
        }
        break;
      }

      case "sea_fall": {
        // 悬崖左边吃撑垂直掉出屏幕底部（不拐回悬崖），入海瞬间溅起水花，随后垂直跌出画面！
        if (p.y <= h + baseH * 1.15) {
          p.vy = Math.min(1380 * s, p.vy + 1520 * s * safeDt);
          p.y += p.vy * safeDt;
          p.x = p.crashStartX;
          p.rot += 12.5 * safeDt;

          if (!p.seaSplashed && p.y >= h * 0.82) {
            p.seaSplashed = true;
            this.audio.playWaterSplash();
            this.habitat.spawnParticles(p.x, h * 0.82, 22, "splash");
            this.habitat.spawnRipple(p.x, h * 0.82, 76 * s);
          }
        } else {
          // 已完全掉出屏幕底部，倒计时后从左侧高空湿漉漉晕乎乎扑棱飞回悬崖（空腹状态）
          p.seaReturnTimer -= safeDt;
          if (p.seaReturnTimer <= 0) {
            p.state = "blown_return";
            p.stateTimer = 0;
            p.dizzyTimer = 3.0;
            p.x = clamp(p.crashStartX, 40, w * 0.45);
            p.y = h + 30;
            p.facing = 1;
            p.rot = 0;
          }
        }
        break;
      }

      case "crashed": {
        // 头朝下栽在干草巢里，两只小短腿朝天乱蹬 1.9 秒 → 爬出来触发破防爆笑！
        p.stateTimer -= safeDt;
        if (Math.random() < 0.14) {
          this.habitat.spawnParticles(p.x + (Math.random() - 0.5) * 48 * s, p.y - 6 * s, 1, "hay");
        }
        if (p.stateTimer <= 0) {
          // 消化清零，就地爬起（绝不瞬移）并触发破防大笑（ptero-laugh.webp + 解锁 laugh 图鉴！）
          p.fullness = 0;
          p.overweightDecayTimer = 0;
          const standSpot = this.habitat.clampToCliff(p.x, p.y, w, h);
          p.x = standSpot.x;
          p.y = standSpot.y;
          p.vx = 0;
          p.vy = 0;
          p.rot = 0;
          p.state = "idle";
          p.walkPause = 2.0;
          if (easterEgg && !easterEgg.active) {
            easterEgg.trigger(p.x, p.y - baseH * 0.46, () => {
              this.habitat.spawnParticles(p.x, p.y - baseH * 0.5, 18, "hay");
            });
          }
        }
        break;
      }

      case "blown_away": {
        // 逆风翻伞：高速螺旋飞出屏幕，3.1 秒后晕乎乎从天空飞回！
        p.stateTimer += safeDt;
        p.x += p.vx * safeDt;
        p.y += p.vy * safeDt;
        p.vy += 120 * s * safeDt;
        p.rot += p.blownSpinSpeed * safeDt;
        p.blownReturnTimer -= safeDt;

        if (p.blownReturnTimer <= 0) {
          p.state = "blown_return";
          p.stateTimer = 0;
          p.dizzyTimer = 3.2;
          // 从对侧高空摇摇晃晃飞回悬崖
          const fromLeft = p.headwindDir > 0;
          p.x = fromLeft ? -40 : w + 40;
          p.y = h * 0.34;
          p.facing = fromLeft ? 1 : -1;
          p.rot = 0;
        }
        break;
      }

      case "blown_return": {
        const home = this.habitat.uvToCanvas(0.71, 0.905);
        const dx = home.x - p.x;
        const dy = home.y - baseH * 0.42 - p.y;
        const dist = Math.hypot(dx, dy) || 1;
        const spd = 250 * s;
        p.x += (dx / dist) * spd * safeDt;
        p.y += (dy / dist) * spd * safeDt + Math.sin(this.habitat.time * 9) * 32 * s * safeDt;
        p.facing = dx >= 0 ? 1 : -1;
        p.rot = Math.sin(this.habitat.time * 11) * 0.18;

        if (dist < 24 * s) {
          const landed = this.habitat.clampToCliff(home.x, home.y, w, h);
          p.x = landed.x;
          p.y = landed.y;
          p.vx = 0;
          p.vy = 0;
          p.rot = 0;
          p.state = "idle";
          p.walkPause = 1.6;
          p.scaleX = 1.16;
          p.scaleY = 0.85;
          this.audio.playThud();
          this.habitat.spawnComicPop(p.x, p.y - baseH * 0.92, "晕~", "#9be7ff", 1.25);
        }
        break;
      }

      default:
        break;
    }

    // 更新翼尖尾迹衰减
    for (let i = this.wingTrails.length - 1; i >= 0; i--) {
      this.wingTrails[i].age += safeDt;
      if (this.wingTrails[i].age >= this.wingTrails[i].life) {
        this.wingTrails.splice(i, 1);
      }
    }

    // 更新星光圈脉冲
    for (const r of this.starRings) {
      r.pulse += safeDt * 3.0;
      if (r.burstTimer > 0) r.burstTimer = Math.max(0, r.burstTimer - safeDt);
    }
  }

  _updateFishes(dt, w, h, s) {
    for (let i = this.fishes.length - 1; i >= 0; i--) {
      const f = this.fishes[i];
      f.age += dt;
      if (f.eaten || f.age > 9) {
        this.fishes.splice(i, 1);
        continue;
      }
      if (f.phase === "arc") {
        f.t += dt / f.duration;
        const t = Math.min(1, f.t);
        const oneMinus = 1 - t;
        // 二次贝塞尔优美抛物线
        const ctrlX = (f.startX + f.targetX) * 0.5;
        const ctrlY = f.peakY;
        const nx = oneMinus * oneMinus * f.startX + 2 * oneMinus * t * ctrlX + t * t * f.targetX;
        const ny = oneMinus * oneMinus * f.startY + 2 * oneMinus * t * ctrlY + t * t * f.targetY;
        f.vx = (nx - f.x) / dt;
        f.vy = (ny - f.y) / dt;
        f.x = nx;
        f.y = ny;
        f.rot = Math.atan2(f.vy, Math.abs(f.vx) + 40) * (f.vx >= 0 ? 0.5 : -0.5);
        if (t >= 1) {
          f.phase = "hang";
          f.vx *= 0.16;
          f.vy = -12 * s;
        }
      } else if (f.phase === "hang") {
        // 空中短暂轻盈滞空（像慢动作抛鱼！），让玩家清晰欣赏奶翼龙展翼俯冲叼鱼！
        f.hangTimer -= dt;
        f.x = clamp(f.x + f.vx * dt, 24, w - 24);
        f.y += Math.sin(f.age * 10) * 14 * s * dt;
        f.rot = Math.sin(f.age * 12) * 0.22;
        if (f.hangTimer <= 0) {
          f.phase = "falling";
          f.vy = 20 * s;
        }
      } else if (f.phase === "falling") {
        f.vy += 420 * s * dt;
        f.y += f.vy * dt;
        f.rot += 2.6 * dt;
        const uv = this.habitat.canvasToUV(f.x, f.y);
        if (this.habitat.isOverCliff(f.x) && f.y >= this.habitat.getCliffGroundY(uv.u)) {
          f.y = this.habitat.getCliffGroundY(uv.u);
          f.phase = "landed";
          f.rot = 0;
          this.audio.playThud();
        } else if (!this.habitat.isOverCliff(f.x) && f.y >= h * 0.80) {
          // 掉进史前大海溅起漂亮水花
          this.habitat.spawnParticles(f.x, h * 0.80, 10, "splash");
          this.habitat.spawnRipple(f.x, h * 0.80, 44 * s);
          this.audio.playWaterSplash();
          this.fishes.splice(i, 1);
        }
      }
    }
  }

  _updateMeteorShow(dt, w, h, s) {
    const ms = this.meteorShow;
    ms.elapsed += dt;
    ms.moonHaloPulse += dt * 2.4;

    // 持续源源不断生成白垩纪璀璨长尾流星
    ms.meteorSpawnTimer -= dt;
    if (ms.elapsed < ms.duration - 1.3 && ms.meteorSpawnTimer <= 0) {
      this._spawnMeteor(w, h, false);
      if (Math.random() < 0.45) this._spawnMeteor(w, h, false);
      ms.meteorSpawnTimer = 0.14 + Math.random() * 0.14;
    }

    for (let i = ms.meteors.length - 1; i >= 0; i--) {
      const m = ms.meteors[i];
      m.age += dt;
      if (m.age >= m.life) {
        ms.meteors.splice(i, 1);
        continue;
      }
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (Math.random() < 0.22) {
        this.habitat.spawnParticles(m.x, m.y, 1, "star");
      }
    }

    // 奶翼龙高空大回环掠过满月，最后优雅降落悬崖！
    const p = this.ptero;
    const t = clamp(ms.elapsed / ms.duration, 0, 1);
    const moon = this.habitat.getMoonPoint();
    const home = this.habitat.uvToCanvas(0.74, 0.905);

    if (t < 0.78) {
      // 0..0.78：从左中空昂首攀升，划出大弧线掠过右上满月正前方！
      const k = t / 0.78;
      const cx = w * 0.54;
      const cy = h * 0.34;
      const ang = Math.PI * 1.15 - k * Math.PI * 1.72;
      const rx = w * 0.36;
      const ry = h * 0.21;
      const nx = cx + Math.cos(ang) * rx;
      const ny = cy + Math.sin(ang) * ry;
      // 在 k≈0.48 附近轻轻拉向满月中心，成就绝美满月剪影！
      const moonPull = Math.exp(-Math.pow((k - 0.5) / 0.16, 2)) * 0.55;
      const fx = nx * (1 - moonPull) + moon.x * moonPull;
      const fy = ny * (1 - moonPull) + moon.y * moonPull;

      p.facing = fx >= p.x ? 1 : -1;
      p.rot = clamp(((fy - p.y) / Math.max(1, Math.abs(fx - p.x) + 12)) * 0.4 * p.facing, -0.32, 0.32);
      p.x = fx;
      p.y = fy;

      ms.heroTrail.push({ x: p.x, y: p.y, age: 0, life: 0.95 });
      if (ms.heroTrail.length > 65) ms.heroTrail.shift();
    } else {
      // 0.78..1.0：星尘礼赞收尾，滑翔优雅降落回悬崖岩台
      const k = (t - 0.78) / 0.22;
      const ease = 1 - Math.pow(1 - k, 2);
      p.x += (home.x - p.x) * Math.min(1, dt * (4 + ease * 6));
      p.y += (home.y - p.y) * Math.min(1, dt * (4 + ease * 6));
      p.facing = home.x >= p.x ? 1 : -1;
      p.rot *= Math.max(0, 1 - dt * 6);
    }

    for (let i = ms.heroTrail.length - 1; i >= 0; i--) {
      ms.heroTrail[i].age += dt;
      if (ms.heroTrail[i].age >= ms.heroTrail[i].life) ms.heroTrail.splice(i, 1);
    }

    if (ms.elapsed >= ms.duration) {
      ms.active = false;
      const landed = this.habitat.clampToCliff(home.x, home.y, w, h);
      p.x = landed.x;
      p.y = landed.y;
      p.vx = 0;
      p.vy = 0;
      p.rot = 0;
      p.state = "idle";
      p.walkPause = 1.8;
      this._resetStarRings(w, h);
      this.habitat.spawnParticles(p.x, p.y - 36 * s, 16, "star");
    }
  }

  drawBackground(ctx, w, h) {
    this.habitat.drawBackground(ctx, w, h);

    // 1. 「流星伴翼」奇遇激活时的宇宙星云幕布 + 满月光晕 + 璀璨流星雨
    if (this.meteorShow.active) {
      this._drawMeteorShowBackdrop(ctx, w, h);
    }

    // 2. 星夜 + 轻盈滑翔时显示 3 道星光气流圈（未解锁也不剧透，但画面美到自然引导穿越！）
    if (this.lastIsNight && !this.meteorShow.active && this.ptero.fullness < this.ptero.maxFullness && (this.ptero.state === "glide" || this.ptero.state === "dive")) {
      this._drawStarRings(ctx, w);
    }
  }

  _drawMeteorShowBackdrop(ctx, w, h) {
    const ms = this.meteorShow;
    const fadeIn = clamp(ms.elapsed / 0.65, 0, 1);
    const fadeOut = clamp((ms.duration - ms.elapsed) / 1.1, 0, 1);
    const masterAlpha = fadeIn * fadeOut;
    const s = this._getSceneScale(w);

    ctx.save();
    // 梦幻星云极光幕布
    const neb = ctx.createLinearGradient(0, 0, w, h * 0.65);
    neb.addColorStop(0, `rgba(62, 118, 255, ${0.18 * masterAlpha})`);
    neb.addColorStop(0.5, `rgba(148, 86, 255, ${0.16 * masterAlpha})`);
    neb.addColorStop(1, `rgba(92, 232, 255, ${0.12 * masterAlpha})`);
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, w, h * 0.72);

    // 满月史诗多重光环
    const moon = this.habitat.getMoonPoint();
    const pulse = 1 + Math.sin(ms.moonHaloPulse) * 0.08;
    const mg = ctx.createRadialGradient(moon.x, moon.y, 14 * s, moon.x, moon.y, 175 * s * pulse);
    mg.addColorStop(0, `rgba(255, 252, 224, ${0.56 * masterAlpha})`);
    mg.addColorStop(0.32, `rgba(176, 224, 255, ${0.28 * masterAlpha})`);
    mg.addColorStop(0.68, `rgba(130, 165, 255, ${0.10 * masterAlpha})`);
    mg.addColorStop(1, "rgba(130, 165, 255, 0)");
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(moon.x, moon.y, 180 * s * pulse, 0, Math.PI * 2);
    ctx.fill();

    // 流星雨主绘制（高光拖尾 + 等离子亮核 + 十字星芒）
    for (const m of ms.meteors) {
      const t = m.age / m.life;
      const a = Math.sin(t * Math.PI) * masterAlpha;
      const spd = Math.hypot(m.vx, m.vy) || 1;
      const ux = m.vx / spd;
      const uy = m.vy / spd;
      const tailX = m.x - ux * m.len;
      const tailY = m.y - uy * m.len;

      const grad = ctx.createLinearGradient(m.x, m.y, tailX, tailY);
      if (m.hue === "gold") {
        grad.addColorStop(0, `rgba(255, 255, 255, ${a})`);
        grad.addColorStop(0.22, `rgba(255, 234, 142, ${a * 0.92})`);
        grad.addColorStop(0.62, `rgba(128, 226, 255, ${a * 0.42})`);
        grad.addColorStop(1, "rgba(128, 226, 255, 0)");
      } else {
        grad.addColorStop(0, `rgba(255, 255, 255, ${a})`);
        grad.addColorStop(0.25, `rgba(148, 242, 255, ${a * 0.9})`);
        grad.addColorStop(0.65, `rgba(178, 138, 255, ${a * 0.38})`);
        grad.addColorStop(1, "rgba(178, 138, 255, 0)");
      }

      ctx.strokeStyle = grad;
      ctx.lineWidth = m.width;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(tailX, tailY);
      ctx.stroke();

      // 亮核光球
      ctx.fillStyle = `rgba(255, 255, 255, ${a})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.width * 1.15, 0, Math.PI * 2);
      ctx.fill();
    }

    // 奶翼龙身后星尘丝带尾迹
    if (ms.heroTrail.length >= 2) {
      for (let i = 1; i < ms.heroTrail.length; i++) {
        const prev = ms.heroTrail[i - 1];
        const curr = ms.heroTrail[i];
        const a = Math.max(0, 1 - curr.age / curr.life) * masterAlpha;
        ctx.strokeStyle = i % 2 === 0 ? `rgba(255, 236, 152, ${a * 0.72})` : `rgba(130, 234, 255, ${a * 0.65})`;
        ctx.lineWidth = Math.max(1.5, a * 9 * s);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(curr.x, curr.y);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _drawStarRings(ctx, w) {
    const s = this._getSceneScale(w);
    const activeIdx = this.ringsCleared;

    for (const r of this.starRings) {
      if (r.cleared && r.burstTimer <= 0) continue;
      const isCurrent = r.index === activeIdx;
      const radius = (isCurrent ? 44 : 34) * s * (1 + Math.sin(r.pulse) * 0.06);

      ctx.save();
      ctx.translate(r.x, r.y);
      if (r.cleared) {
        const k = 1 - r.burstTimer / 0.7;
        ctx.globalAlpha = Math.max(0, 1 - k);
        ctx.scale(1 + k * 0.9, 1 + k * 0.9);
      } else {
        ctx.globalAlpha = isCurrent ? 0.92 : 0.36;
      }

      // 外圈星辉柔和光晕
      const g = ctx.createRadialGradient(0, 0, radius * 0.45, 0, 0, radius * 1.45);
      g.addColorStop(0, "rgba(130, 238, 255, 0)");
      g.addColorStop(0.65, isCurrent ? "rgba(255, 235, 140, 0.34)" : "rgba(130, 238, 255, 0.16)");
      g.addColorStop(1, "rgba(130, 238, 255, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 1.45, 0, Math.PI * 2);
      ctx.fill();

      // 旋转虚线星环
      ctx.rotate(r.pulse * 0.35);
      ctx.strokeStyle = isCurrent ? "#ffe985" : "#8ceeff";
      ctx.lineWidth = (isCurrent ? 3.2 : 2) * s;
      ctx.setLineDash([10 * s, 7 * s]);
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // 环上 3 颗绕行小星点
      if (isCurrent) {
        for (let k = 0; k < 3; k++) {
          const a = r.pulse * 0.9 + (k * Math.PI * 2) / 3;
          ctx.fillStyle = k === 0 ? "#ffffff" : "#ffe680";
          ctx.beginPath();
          ctx.arc(Math.cos(a) * radius, Math.sin(a) * radius, 3.6 * s, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  drawEntity(ctx, w, h) {
    const s = this._getSceneScale(w);
    const p = this.ptero;

    // 1. 滑翔柔和气旋尾迹
    if (this.wingTrails.length >= 2) {
      ctx.save();
      for (let i = 1; i < this.wingTrails.length; i++) {
        const a = this.wingTrails[i - 1];
        const b = this.wingTrails[i];
        const alpha = Math.max(0, 1 - b.age / b.life) * 0.38;
        ctx.strokeStyle = this.lastIsNight ? `rgba(154, 236, 255, ${alpha})` : `rgba(255, 255, 255, ${alpha})`;
        ctx.lineWidth = Math.max(1.2, alpha * 8 * s);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. 抛投中 / 悬空的 3D 远古小银鱼
    if (this.loaded.fish) {
      const fishImg = this.sprites.fish;
      const fw = 62 * s;
      const fh = fw * (fishImg.naturalHeight / (fishImg.naturalWidth || 1));
      for (const f of this.fishes) {
        ctx.save();
        ctx.translate(f.x, f.y);
        if (f.vx > 20) ctx.scale(-1, 1);
        ctx.rotate(f.rot);
        ctx.drawImage(fishImg, -fw * 0.5, -fh * 0.5, fw, fh);
        ctx.restore();
      }
    }

    // 3. 绘制主角奶翼龙
    this._drawPterosaur(ctx, w, h, s);

    // 4. 迎面猛吹蓄力环（清晰反馈「逆风翻伞」即将吹飞！）
    if (p.headwindCharge > 0.04 && p.state !== "blown_away") {
      const isFlying = p.state === "glide" || p.state === "dive" || p.state === "stall";
      const cy = isFlying ? p.y : p.y - this._getBaseSpriteHeight(w) * 0.52;
      const r = 46 * s;
      ctx.save();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.32)";
      ctx.lineWidth = 5 * s;
      ctx.beginPath();
      ctx.arc(p.x, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = p.headwindCharge > 0.72 ? "#ff6b6b" : "#5ce1ff";
      ctx.lineWidth = 5.5 * s;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(p.x, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.headwindCharge);
      ctx.stroke();

      ctx.font = `800 ${Math.round(12 * Math.max(0.85, s))}px "PingFang SC", sans-serif`;
      ctx.textAlign = "center";
      ctx.strokeStyle = "rgba(18, 34, 52, 0.85)";
      ctx.lineWidth = 3.2;
      const lbl = p.headwindCharge > 0.72 ? "🌪️ 顶不住啦!!" : "🌪️ 迎风硬撑中…";
      ctx.strokeText(lbl, p.x, cy - r - 10 * s);
      ctx.fillStyle = p.headwindCharge > 0.72 ? "#ffe45e" : "#e8fbff";
      ctx.fillText(lbl, p.x, cy - r - 10 * s);
      ctx.restore();
    }
  }

  _drawPterosaur(ctx, w, h, s) {
    const p = this.ptero;
    const baseH = this._getBaseSpriteHeight(w);
    const isOverweight = p.fullness >= p.maxFullness;

    let spriteKey = "idle";
    let isCenterAnchor = false;

    if (p.state === "hug") {
      spriteKey = "hug";
    } else if (p.state === "crashed") {
      spriteKey = "crash";
    } else if (p.state === "glide" || p.state === "dive" || p.state === "meteor_hero" || p.state === "blown_return") {
      spriteKey = "glide";
      isCenterAnchor = true;
    } else if (p.state === "stall" || p.state === "crash_fall" || p.state === "sea_fall") {
      spriteKey = p.state === "sea_fall" || isOverweight ? "eat" : "glide";
      isCenterAnchor = true;
    } else if (p.state === "blown_away") {
      spriteKey = "hug"; // 翼膜向上翻折，配合高速螺旋超级搞笑！
      isCenterAnchor = true;
    } else if (p.state === "grabbed") {
      spriteKey = isOverweight ? "eat" : "hug";
      isCenterAnchor = true;
    } else {
      spriteKey = isOverweight ? "eat" : "idle";
    }

    const img = this.loaded[spriteKey] ? this.sprites[spriteKey] : this.sprites.idle;
    if (!img || !img.naturalWidth || !img.naturalHeight) return;

    // 站立/跌落时在岩石台或干草巢绘制柔和自然接地阴影
    if (!isCenterAnchor && p.state !== "blown_away") {
      ctx.save();
      ctx.fillStyle = this.lastIsNight ? "rgba(6, 12, 24, 0.42)" : "rgba(56, 36, 16, 0.28)";
      ctx.beginPath();
      const shadowRx = (spriteKey === "crash" ? 66 : isOverweight ? 52 : 42) * s * this.sizeScale * this.plumpScale;
      ctx.ellipse(p.x, p.y - 2 * s, shadowRx, 11 * s * this.sizeScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 不同姿态的精准宽高映射，确保视觉体量自然一致
    const aspect = img.naturalWidth / img.naturalHeight;
    let drawH = baseH;
    if (spriteKey === "glide") {
      drawH = baseH * 0.88;
    } else if (spriteKey === "crash") {
      drawH = baseH * 0.92;
    } else if (spriteKey === "eat") {
      drawH = baseH * 1.04;
    }
    const drawW = drawH * aspect * this.plumpScale;

    // 呼吸与生动微动作
    const t = this.habitat.time;
    const breath = 1 + Math.sin(t * 3.1) * 0.022;
    let bobY = 0;
    let kickRot = 0;
    if (p.state === "walk") {
      bobY = -Math.abs(Math.sin(t * 11)) * 7 * s;
      kickRot = Math.sin(t * 11) * 0.06;
    } else if (p.state === "crashed") {
      // 头埋在巢里，圆屁股和小短腿拼命左右乱蹬！
      kickRot = Math.sin(t * 22) * 0.11;
      bobY = Math.sin(t * 28) * 2.5 * s;
    } else if (p.state === "glide" || p.state === "meteor_hero") {
      bobY = Math.sin(t * 6.5) * 4 * s;
    }

    ctx.save();
    ctx.translate(p.x, p.y + bobY);

    // 「流星伴翼」满月剪影魔法外发光
    if (p.state === "meteor_hero") {
      const moon = this.habitat.getMoonPoint();
      const nearMoon = Math.hypot(p.x - moon.x, p.y - moon.y) < 110 * s;
      ctx.shadowColor = nearMoon ? "rgba(255, 244, 180, 0.95)" : "rgba(140, 230, 255, 0.72)";
      ctx.shadowBlur = (nearMoon ? 28 : 16) * s;
    }

    ctx.rotate(p.rot + kickRot);

    // 贴图默认朝左；facing === 1 时水平翻转朝右（hug / crash 对称不翻）
    const flipX = spriteKey !== "hug" && spriteKey !== "crash" && p.facing > 0 ? -1 : 1;
    const flapStretchY = p.state === "glide" || p.state === "dive" || p.state === "meteor_hero"
      ? 1 + Math.sin(t * 10.5) * 0.065
      : 1;

    ctx.scale(flipX * p.scaleX, p.scaleY * breath * flapStretchY);

    if (isCenterAnchor) {
      ctx.drawImage(img, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
    } else {
      const footLift = spriteKey === "crash" ? drawH * 0.06 : 0;
      ctx.drawImage(img, -drawW * 0.5, -drawH + footLift, drawW, drawH);
    }
    ctx.restore();

    // 被吹飞返回后头顶转圈圈晕星
    if (p.dizzyTimer > 0 && p.state !== "blown_away") {
      const cy = isCenterAnchor ? p.y - drawH * 0.55 : p.y - drawH * 0.96;
      ctx.save();
      for (let k = 0; k < 3; k++) {
        const a = t * 5.2 + (k * Math.PI * 2) / 3;
        const sx = p.x + Math.cos(a) * 26 * s;
        const sy = cy + Math.sin(a) * 8 * s;
        ctx.fillStyle = k === 0 ? "#ffe45e" : "#8feaff";
        ctx.font = `700 ${Math.round(14 * s)}px sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText("★", sx, sy);
      }
      ctx.restore();
    }
  }

  drawForeground(ctx, w, h) {
    this.habitat.drawForeground(ctx, w);

    // 底部直观「🐟 体重/饱腹进度条」
    if (this.fullnessBarFade > 0.02) {
      const s = this._getSceneScale(w);
      const isFull = this.ptero.fullness >= this.ptero.maxFullness;
      const pillW = Math.min(w * 0.66, (isFull ? 210 : 186) * Math.max(0.84, s));
      const pillH = 26;
      const px = (w - pillW) * 0.5;
      const py = h - 38;
      const ratio = Math.min(1, this.ptero.fullness / this.ptero.maxFullness);

      ctx.save();
      ctx.globalAlpha = this.fullnessBarFade * 0.94;
      ctx.fillStyle = this.lastIsNight ? "rgba(12, 24, 46, 0.80)" : "rgba(255, 253, 246, 0.88)";
      ctx.strokeStyle = isFull ? "#ff8a3d" : "rgba(92, 152, 206, 0.42)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(px, py, pillW, pillH, 13);
      ctx.fill();
      ctx.stroke();

      ctx.font = `700 11.5px "PingFang SC", sans-serif`;
      ctx.fillStyle = isFull ? (this.lastIsNight ? "#ffd166" : "#c8550b") : this.lastIsNight ? "#eaf7ff" : "#2b4258";
      ctx.textAlign = "left";
      ctx.fillText(
        isFull ? `⚠️ 超重圆肚 ${this.ptero.fullness}/${this.ptero.maxFullness}` : `🐟 体重 ${this.ptero.fullness}/${this.ptero.maxFullness}`,
        px + 10,
        py + 17
      );

      const barX = px + (isFull ? 112 : 84);
      const barW = pillW - (isFull ? 122 : 94);
      const barY = py + 9;
      const barH = 8;
      ctx.fillStyle = this.lastIsNight ? "rgba(255,255,255,0.16)" : "rgba(43, 66, 88, 0.14)";
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW, barH, 4);
      ctx.fill();

      const fillGrad = ctx.createLinearGradient(barX, barY, barX + barW, barY);
      if (isFull) {
        fillGrad.addColorStop(0, "#ff9f43");
        fillGrad.addColorStop(1, "#ff5757");
      } else {
        fillGrad.addColorStop(0, "#46b6f5");
        fillGrad.addColorStop(1, "#62e2b6");
      }
      ctx.fillStyle = fillGrad;
      ctx.beginPath();
      ctx.roundRect(barX, barY, Math.max(8, barW * ratio), barH, 4);
      ctx.fill();
      ctx.restore();
    }
  }

  drawSecondaryCursor(ctx, input) {
    if (!this.loaded.fish) return;
    const s = this._getSceneScale(this._lastCanvasW);
    const img = this.sprites.fish;
    const fw = 76 * s;
    const fh = fw * (img.naturalHeight / (img.naturalWidth || 1));
    ctx.save();
    ctx.translate(input.x, input.y);
    ctx.rotate(-0.18 + Math.sin(this.habitat.time * 4.5) * 0.08);
    ctx.drawImage(img, -fw * 0.45, -fh * 0.5, fw, fh);
    ctx.restore();
  }

  drawTertiaryCursor(ctx, input) {
    if (!this.loaded.fan) return;
    const s = this._getSceneScale(this._lastCanvasW);
    const img = this.sprites.fan;
    const fw = 116 * s;
    const fh = fw * (img.naturalHeight / (img.naturalWidth || 1));
    const swing = input.down ? Math.sin(this.fan.swingPhase) * 0.34 * this.fan.swingAmp : Math.sin(this.habitat.time * 2.4) * 0.05;
    ctx.save();
    ctx.translate(input.x, input.y);
    ctx.rotate(swing);
    // 手柄在右下方，让扇面居中对准指尖上方
    ctx.drawImage(img, -fw * 0.62, -fh * 0.62, fw, fh);
    ctx.restore();
  }
}
