import { loadImageWithRetry } from "../imgLoader.js";
import { viewport } from "../viewport.js?v=2.5.0";

/**
 * 奶猫午后阳光飘窗生态场景（Felis nailongus · NO. 08 · 首届全网票选冠军）：
 * - 实拍微缩飘窗：温暖原木窗台 + 米白羊羔绒软垫 + 右侧敞开牛皮纸箱（可钻箱探头！）+ 左后角迷你剑麻猫抓柱与小猫草（双击彩蛋）
 * - 7 态真实 3D 奶猫手办贴图驱动：
 *   乖巧站立 (idle) / 短腿追跑 (walk) / 黄金猫面包打呼噜 (purr) / 四脚朝天翻肚皮 (belly) /
 *   猛虎腾空扑跃 (pounce) / 飞机耳鸡毛掸子尾炸毛 (hiss) / 钻进右侧快递纸箱只露圆脑袋 (box)
 * - 豪华双猫奴神级道具：
 *   1. 🪶 羽毛逗猫棒 (secondary)：带物理软绳摆动的彩色羽毛棒，引诱奶猫伏低蓄力猛虎扑跃
 *   2. 🔴 红外线激光笔 (tertiary)：高亮红点光斑指哪追哪，疯狂绕圈把奶猫转晕直接触发 4 秒奶龙大笑破功
 */

function createSeededRandom(seed = 8088) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

class WindowHabitat {
  constructor() {
    this.bgImage = new Image();
    this.bgLoaded = false;
    loadImageWithRetry(this.bgImage, "assets/images/window-day.webp", {
      priority: "high",
      onLoad: () => {
        this.bgLoaded = true;
      },
    });

    this.drawRect = { x: 0, y: 0, w: 1, h: 1 };
    this.time = 0;
    this.breezePhase = 0.5;
    this.targetNight = 0;
    this.nightMix = 0;

    this.grassHover = false;
    this.grassGlow = 0;
    this.boxHover = false;
    this.boxShake = 0;

    this.particles = [];
    this.laserTrail = [];

    const rand = createSeededRandom(8201);
    this.dustMotes = Array.from({ length: 24 }, () => ({
      u: 0.12 + rand() * 0.78,
      v: 0.08 + rand() * 0.72,
      r: 1.1 + rand() * 1.6,
      spd: 0.006 + rand() * 0.008,
      phase: rand() * Math.PI * 2,
    }));

    this.stars = Array.from({ length: 22 }, () => ({
      u: 0.16 + rand() * 0.72,
      v: 0.04 + rand() * 0.36,
      r: 0.9 + rand() * 1.4,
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

  /** 左后方小猫草盆栽双击彩蛋热区（精准对齐 window-day.webp） */
  getCatGrassHitCircle() {
    const p = this.uvToCanvas(0.163, 0.495);
    return { x: p.x, y: p.y, r: Math.min(this.drawRect.w, this.drawRect.h) * 0.055 };
  }

  /** 右侧敞开牛皮纸箱的精准几何坐标（用于奶猫钻进纸箱只露脑袋与爪子！） */
  getBoxMetrics() {
    const rim = this.uvToCanvas(0.818, 0.548);
    const boxW = this.drawRect.w * 0.165;
    const boxH = this.drawRect.h * 0.215;
    const entry = this.uvToCanvas(0.668, 0.695);
    return {
      cx: rim.x,
      rimY: rim.y,
      w: boxW,
      h: boxH,
      hitX: rim.x,
      hitY: rim.y + boxH * 0.26,
      hitR: boxW * 0.58,
      entryX: entry.x,
      entryY: entry.y,
    };
  }

  /** 限制奶猫在温暖原木飘窗与米白羊羔绒垫平面活动（避开左侧猫抓柱与右侧纸箱实心区域） */
  clampToSill(x, y, canvasW, canvasH, margin = 74) {
    const safeMargin = Math.min(margin, canvasW * 0.14);
    const uv = this.canvasToUV(x, y);
    let u = Math.max(0.16, Math.min(0.71, uv.u));
    let v = Math.max(0.62, Math.min(0.89, uv.v));
    const p = this.uvToCanvas(u, v);
    return {
      x: Math.max(safeMargin, Math.min(canvasW - safeMargin, p.x)),
      y: Math.max(canvasH * 0.6, Math.min(canvasH - 22, p.y)),
    };
  }

  spawnParticles(x, y, count = 7, mode = "spark") {
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * 0.1 - Math.random() * Math.PI * 0.8;
      const spd = 34 + Math.random() * 82;
      let color = "#FFD658";
      let text = null;
      if (mode === "purr") {
        text = Math.random() > 0.45 ? "♥" : "♪";
        color = Math.random() > 0.5 ? "#FF849B" : "#F5B82E";
      } else if (mode === "zzz") {
        text = "z";
        color = "#FFF4CE";
      } else if (mode === "dizzy") {
        text = Math.random() > 0.5 ? "✦" : "◎";
        color = "#FF4B6B";
      } else if (mode === "feather") {
        color = Math.random() > 0.5 ? "#5EEAD4" : "#FFB347";
      } else if (mode === "box") {
        color = Math.random() > 0.4 ? "#D4A36A" : "#F0CA94";
      }
      this.particles.push({
        x: x + (Math.random() - 0.5) * 34,
        y: y + (Math.random() - 0.5) * 14,
        vx: text ? (Math.random() - 0.5) * 18 : Math.cos(ang) * spd,
        vy: text ? -(26 + Math.random() * 22) : Math.sin(ang) * spd - 12,
        r: 2.2 + Math.random() * 2.2,
        age: 0,
        life: text ? 0.9 + Math.random() * 0.4 : 0.45 + Math.random() * 0.3,
        color,
        text,
      });
    }
  }

  pushLaserTrail(x, y) {
    this.laserTrail.push({ x, y, age: 0, life: 0.18 });
    if (this.laserTrail.length > 18) this.laserTrail.shift();
  }

  update(dt, canvasW, canvasH) {
    this.time += dt;
    this.breezePhase = (Math.sin(this.time * 0.45) + 1) * 0.5;
    this.nightMix += (this.targetNight - this.nightMix) * Math.min(1, dt * 3.0);
    this.grassGlow += ((this.grassHover ? 1 : 0) - this.grassGlow) * Math.min(1, dt * 8);
    if (this.boxShake > 0) this.boxShake = Math.max(0, this.boxShake - dt * 3.8);

    if (this.bgLoaded && this.bgImage.naturalWidth > 0) {
      const iw = this.bgImage.naturalWidth;
      const ih = this.bgImage.naturalHeight;
      const scale = Math.max(canvasW / iw, canvasH / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      this.drawRect = {
        x: (canvasW - dw) * 0.5,
        y: (canvasH - dh) * 0.5,
        w: dw,
        h: dh,
      };
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (!p.text) p.vy += 155 * dt;
      if (p.age >= p.life) this.particles.splice(i, 1);
    }

    for (let i = this.laserTrail.length - 1; i >= 0; i--) {
      this.laserTrail[i].age += dt;
      if (this.laserTrail[i].age >= this.laserTrail[i].life) {
        this.laserTrail.splice(i, 1);
      }
    }
  }

  drawBackground(ctx, canvasW, canvasH) {
    if (this.bgLoaded) {
      ctx.drawImage(this.bgImage, this.drawRect.x, this.drawRect.y, this.drawRect.w, this.drawRect.h);
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, canvasH);
      g.addColorStop(0, "#cde6f7");
      g.addColorStop(0.55, "#f2dec0");
      g.addColorStop(1, "#b47c44");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, canvasW, canvasH);
    }

    // 月光夜色滤镜 + 窗外繁星 + 飘窗左侧暖橘小夜灯光晕
    if (this.nightMix > 0.01) {
      const nm = this.nightMix;
      ctx.save();
      ctx.fillStyle = `rgba(10, 22, 46, ${0.62 * nm})`;
      ctx.fillRect(0, 0, canvasW, canvasH);

      // 窗玻璃区域闪烁微弱星光
      for (const st of this.stars) {
        const sp = this.uvToCanvas(st.u, st.v);
        const tw = 0.45 + 0.55 * Math.sin(this.time * 2.4 + st.phase);
        ctx.fillStyle = `rgba(226, 240, 255, ${0.68 * tw * nm})`;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, st.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 左侧小夜灯柔和暖橘光晕（洒在米白羊羔绒垫与窗台上）
      const lamp = this.uvToCanvas(0.14, 0.42);
      const lg = ctx.createRadialGradient(lamp.x, lamp.y, 12, lamp.x, lamp.y, canvasW * 0.56);
      lg.addColorStop(0, `rgba(255, 198, 108, ${0.44 * nm})`);
      lg.addColorStop(0.42, `rgba(255, 168, 76, ${0.18 * nm})`);
      lg.addColorStop(1, "rgba(255, 168, 76, 0)");
      ctx.globalCompositeOperation = "screen";
      ctx.fillStyle = lg;
      ctx.fillRect(0, 0, canvasW, canvasH);
      ctx.restore();
    }

    // 白昼午后丁达尔斜阳微尘
    if (this.nightMix < 0.85) {
      const dayAlpha = 1 - this.nightMix;
      ctx.save();
      for (const d of this.dustMotes) {
        const u = (d.u + Math.sin(this.time * 0.35 + d.phase) * 0.025 + this.time * d.spd) % 1;
        const v = d.v + Math.cos(this.time * 0.55 + d.phase) * 0.015;
        const p = this.uvToCanvas(u, v);
        const tw = 0.45 + 0.55 * Math.sin(this.time * 1.9 + d.phase);
        ctx.fillStyle = `rgba(255, 248, 214, ${0.36 * tw * dayAlpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 悬停猫草盆栽时的柔光提示
    if (this.grassGlow > 0.02) {
      const gh = this.getCatGrassHitCircle();
      ctx.save();
      const gg = ctx.createRadialGradient(gh.x, gh.y, 4, gh.x, gh.y, gh.r * 1.45);
      gg.addColorStop(0, `rgba(170, 255, 130, ${0.35 * this.grassGlow})`);
      gg.addColorStop(1, "rgba(170, 255, 130, 0)");
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.arc(gh.x, gh.y, gh.r * 1.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 悬停快递纸箱时的柔和暖黄描边提示
    if (this.boxHover) {
      const bm = this.getBoxMetrics();
      ctx.save();
      const bg = ctx.createRadialGradient(bm.hitX, bm.hitY, 8, bm.hitX, bm.hitY, bm.hitR * 1.18);
      bg.addColorStop(0, "rgba(255, 224, 148, 0.28)");
      bg.addColorStop(1, "rgba(255, 224, 148, 0)");
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(bm.hitX, bm.hitY, bm.hitR * 1.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawForeground(ctx) {
    // 绘制飘浮爱心 / 呼噜音符 / 羽毛星屑 / Zzz
    for (const p of this.particles) {
      const a = Math.max(0, 1 - p.age / p.life);
      ctx.save();
      ctx.globalAlpha = a;
      if (p.text) {
        ctx.font = '700 16px -apple-system, "PingFang SC", sans-serif';
        ctx.textAlign = "center";
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 激光红点拖尾残影
    for (const tr of this.laserTrail) {
      const a = Math.max(0, 1 - tr.age / tr.life);
      ctx.save();
      ctx.fillStyle = `rgba(255, 42, 72, ${0.42 * a})`;
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, 4.5 * a + 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

class CatEntity {
  constructor(audio, habitat) {
    this.audio = audio;
    this.habitat = habitat;

    this.sprites = {};
    this.loaded = {};
    const names = ["idle", "walk", "purr", "belly", "pounce", "hiss", "box"];
    for (const name of names) {
      const img = new Image();
      img.onload = () => {
        this.loaded[name] = true;
      };
      img.src = `assets/images/cat-${name}.webp`;
      this.sprites[name] = img;
    }

    this.x = 400;
    this.y = 430;
    this.vx = 0;
    this.vy = 0;
    this.facing = -1; // -1 朝左, 1 朝右
    this.targetX = 400;
    this.targetY = 430;

    this.scaleParam = 5;
    this.plumpParam = 5;

    // idle | walk | purr | belly | pounce | hiss | box
    this.state = "idle";
    this.stateTimer = 0;
    this.idleSeconds = 0;
    this.strollTimer = 2.6;
    this.jumpZ = 0;
    this.jumpVz = 0;
    this.squash = 1;
    this.wigglePhase = 0;

    this.petMeter = 0;
    this.bellyTickleMeter = 0;
    this.purrAudioCooldown = 0;
    this.meowCooldown = 0;
    this.laserSpinEnergy = 0;
    this.lastLaserAngle = null;
    this.pounceCooldown = 0;
    this.wantBoxAfterWalk = false;
  }

  init(canvasW, canvasH) {
    const p = this.habitat.clampToSill(canvasW * 0.42, canvasH * 0.72, canvasW, canvasH);
    this.x = p.x;
    this.y = p.y;
    this.targetX = p.x;
    this.targetY = p.y;
    this.facing = -1;
    this.state = "idle";
    this.idleSeconds = 0;
  }

  getDrawMetrics(canvasW) {
    const baseScale = viewport.getEntityScale(canvasW, 0.48, 1.16);
    const sizeMult = 0.78 + this.scaleParam * 0.048;
    const plumpMult = 0.88 + this.plumpParam * 0.028;
    const baseH = 192 * baseScale * sizeMult;
    return { baseScale, sizeMult, plumpMult, baseH };
  }

  hitTest(px, py, canvasW) {
    const m = viewport.hitMult();
    if (this.state === "box") {
      const bm = this.habitat.getBoxMetrics();
      const d = Math.hypot(px - bm.cx, py - (bm.rimY - 14));
      return d <= bm.w * 0.62 * m ? "box" : null;
    }
    const { baseH } = this.getDrawMetrics(canvasW);
    const cy = this.y - baseH * 0.44 - this.jumpZ;
    const dx = px - this.x;
    const dy = py - cy;
    const rx = baseH * 0.56 * m;
    const ry = baseH * 0.5 * m;
    if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) > 1.18) return null;
    if (dy > baseH * 0.08) return "belly";
    if (dx * -this.facing > baseH * 0.25 && dy < -baseH * 0.02) return "tail";
    return "head";
  }

  enterBox(immediate = false) {
    const bm = this.habitat.getBoxMetrics();
    if (immediate) {
      this.state = "box";
      this.stateTimer = 0;
      this.x = bm.cx;
      this.y = bm.rimY;
      this.jumpZ = 0;
      this.jumpVz = 0;
      this.wantBoxAfterWalk = false;
      this.habitat.boxShake = 1;
      this.habitat.spawnParticles(bm.cx, bm.rimY - 10, 6, "box");
      this.audio.playBoxRustle();
      return;
    }
    this.wantBoxAfterWalk = true;
    this.targetX = bm.entryX;
    this.targetY = bm.entryY;
    this.state = "walk";
    this.stateTimer = 0;
  }

  exitBox(canvasW, canvasH, targetX = null, targetY = null) {
    if (this.state !== "box") return;
    const bm = this.habitat.getBoxMetrics();
    const p = this.habitat.clampToSill(bm.entryX, bm.entryY, canvasW, canvasH);
    this.x = p.x;
    this.y = p.y;
    this.facing = -1;
    this.jumpZ = 18;
    this.jumpVz = 220;
    this.state = "pounce";
    this.stateTimer = 0.45;
    this.habitat.boxShake = 1;
    this.habitat.spawnParticles(bm.cx, bm.rimY - 12, 8, "box");
    this.audio.playBoxRustle();
    if (targetX != null && targetY != null) {
      const clamped = this.habitat.clampToSill(targetX, targetY, canvasW, canvasH);
      this.targetX = clamped.x;
      this.targetY = clamped.y;
      this.facing = clamped.x >= this.x ? 1 : -1;
    }
  }

  triggerPounce(tx, ty, canvasW, canvasH, isFeather = false) {
    if (this.state === "box") {
      this.exitBox(canvasW, canvasH, tx, ty);
      return;
    }
    const clamped = this.habitat.clampToSill(tx, ty, canvasW, canvasH);
    this.targetX = clamped.x;
    this.targetY = clamped.y;
    this.facing = tx >= this.x ? 1 : -1;
    this.state = "pounce";
    this.stateTimer = 0.56;
    this.jumpVz = isFeather ? 345 : 275;
    this.squash = 1.15;
    this.pounceCooldown = 0.65;
    this.idleSeconds = 0;
    if (isFeather) {
      this.audio.playFeatherSwish();
      this.habitat.spawnParticles(tx, ty, 7, "feather");
    } else {
      this.audio.playCatMeow(true);
    }
  }

  triggerHiss() {
    this.state = "hiss";
    this.stateTimer = 0.9;
    this.jumpVz = 145;
    this.squash = 0.9;
    this.audio.playCatHiss();
    this.habitat.spawnParticles(this.x, this.y - 80, 6, "dizzy");
  }

  update(dt, input, canvasW, canvasH, easterEgg, wandTip) {
    this.wigglePhase += dt * 7;
    this.purrAudioCooldown = Math.max(0, this.purrAudioCooldown - dt);
    this.meowCooldown = Math.max(0, this.meowCooldown - dt);
    this.pounceCooldown = Math.max(0, this.pounceCooldown - dt);
    this.laserSpinEnergy = Math.max(0, this.laserSpinEnergy - dt * 1.45);
    this.bellyTickleMeter = Math.max(0, this.bellyTickleMeter - dt * 1.1);
    this.squash += (1 - this.squash) * Math.min(1, dt * 10);

    // 跳跃重力
    if (this.jumpZ > 0 || this.jumpVz > 0) {
      this.jumpZ += this.jumpVz * dt;
      this.jumpVz -= 1050 * dt;
      if (this.jumpZ <= 0) {
        this.jumpZ = 0;
        this.jumpVz = 0;
        this.squash = 0.86;
      }
    }

    if (easterEgg.active) return;

    // 工具 2：羽毛逗猫棒持续吸引奶猫追踪并猛扑！
    if (input.tool === "secondary" && input.active && (!input.isTouch || input.down)) {
      this.idleSeconds = 0;
      const fx = wandTip.x;
      const fy = wandTip.y;
      if (this.state === "box") {
        if (Math.hypot(fx - this.habitat.getBoxMetrics().cx, fy - this.habitat.getBoxMetrics().rimY) < 280) {
          this.exitBox(canvasW, canvasH, fx, fy);
        }
      } else if (this.state !== "hiss") {
        const dist = Math.hypot(fx - this.x, fy - (this.y - 75));
        this.facing = fx >= this.x ? 1 : -1;
        if (dist < 175 && fy < this.y - 45 && this.pounceCooldown <= 0 && (input.speed > 55 || input.down)) {
          this.triggerPounce(fx, fy, canvasW, canvasH, true);
        } else if (dist > 68 && this.state !== "pounce") {
          const clamped = this.habitat.clampToSill(fx, Math.max(canvasH * 0.65, fy + 70), canvasW, canvasH);
          this.targetX = clamped.x;
          this.targetY = clamped.y;
          this.state = "walk";
        }
      }
    }

    // 工具 3：红点激光笔疯狂追逐、纸箱埋伏「箱中刺客」与绕晕破功！
    if (input.tool === "tertiary" && input.active && (!input.isTouch || input.down)) {
      this.idleSeconds = 0;
      this.habitat.pushLaserTrail(input.x, input.y);
      const bm = this.habitat.getBoxMetrics();

      if (this.state === "box") {
        // 如果已在埋伏中，持续更新目标红点位置（倒计时在下方状态机自动推进，手机松手也不会冻住！）
        if ((this.ambushTimer || 0) > 0) {
          this.ambushTargetX = input.x;
          this.ambushTargetY = input.y;
          return;
        }
        this.exitBox(canvasW, canvasH, input.x, input.y);
      } else if (this.state !== "hiss") {
        this.ambushCooldown = Math.max(0, (this.ambushCooldown || 0) - dt);
        const laserNearBox = Math.hypot(input.x - bm.hitX, input.y - bm.hitY) < bm.hitR * 1.72 * viewport.hitMult(input.isTouch);
        const catNearBox = Math.hypot(this.x - bm.entryX, this.y - bm.entryY) < Math.max(150 * viewport.getPropScale(canvasW), canvasW * 0.27);
        if (laserNearBox && catNearBox && this.ambushCooldown <= 0) {
          this.enterBox(true);
          this.ambushTimer = 0.58;
          this.ambushTargetX = input.x;
          this.ambushTargetY = input.y;
          this.habitat.boxShake = 1.0;
          this.audio.playCatMeow(true);
          return;
        }

        const clamped = this.habitat.clampToSill(input.x, input.y, canvasW, canvasH);
        const dist = Math.hypot(clamped.x - this.x, clamped.y - this.y);
        this.facing = clamped.x >= this.x ? 1 : -1;

        // 隐藏跨图彩蛋触发点：仅限红点激光笔，把激光红点引到木窗台最下沿边缘 -> 奶猫跃下窗台开启跨图追鼠！
        const sillThreshold = input.isTouch ? 0.81 : 0.855;
        if (input.y >= canvasH * sillThreshold) {
          this.sillEdgeChaseTimer = (this.sillEdgeChaseTimer || 0) + dt * (input.down ? 2.4 : 1.0);
          this.facing = input.x >= this.x ? 1 : -1;
          this.targetX = clamped.x;
          this.targetY = Math.max(clamped.y, canvasH * 0.80);
          if (this.state !== "pounce") this.state = "walk";
          if (this.sillEdgeChaseTimer >= 0.38) {
            this.sillEdgeChaseTimer = 0;
            this.catMouseChaseReady = {
              catX: this.x,
              catY: this.y,
              dropX: input.x,
              facing: this.facing,
            };
            return;
          }
        } else {
          this.sillEdgeChaseTimer = Math.max(0, (this.sillEdgeChaseTimer || 0) - dt * 2.5);
        }

        // 检测玩家绕奶猫高速画圈转晕它（仅触发可爱哈气炸毛，不触发单人爆笑；雷霆大笑留给猫鼠追捕终局！）
        const ang = Math.atan2(input.y - (this.y - 50), input.x - this.x);
        if (this.lastLaserAngle !== null && input.speed > 110) {
          let dAng = ang - this.lastLaserAngle;
          while (dAng > Math.PI) dAng -= Math.PI * 2;
          while (dAng < -Math.PI) dAng += Math.PI * 2;
          this.laserSpinEnergy += Math.abs(dAng) * 0.62;
          if (this.laserSpinEnergy > 4.2) {
            this.laserSpinEnergy = 0;
            this.triggerHiss();
            return;
          }
        }
        this.lastLaserAngle = ang;

        if (!laserNearBox && dist < 62 && this.pounceCooldown <= 0 && input.speed < 280) {
          this.triggerPounce(clamped.x, clamped.y, canvasW, canvasH, false);
        } else if (dist > 22 && this.state !== "pounce") {
          this.targetX = laserNearBox ? bm.entryX : clamped.x;
          this.targetY = laserNearBox ? bm.entryY : clamped.y;
          this.state = "walk";
        }
      }
    } else {
      this.lastLaserAngle = null;
      this.sillEdgeChaseTimer = 0;
    }

    // 各状态机推进（纸箱埋伏倒计时独立推进，手机松手后依然丝滑跃出触发成就！）
    if (this.state === "box") {
      this.stateTimer += dt;
      if ((this.ambushTimer || 0) > 0) {
        this.ambushTimer -= dt;
        this.habitat.boxShake = 0.85;
        if (this.ambushTimer <= 0) {
          const tx = this.ambushTargetX ?? canvasW * 0.56;
          const ty = this.ambushTargetY ?? canvasH * 0.72;
          this.exitBox(canvasW, canvasH, tx, ty);
          this.triggerPounce(tx, ty, canvasW, canvasH, true);
          this.boxAmbushReady = true;
          this.ambushCooldown = 4.2;
        }
      }
      return;
    }

    if (this.state === "pounce") {
      this.stateTimer -= dt;
      const dx = this.targetX - this.x;
      const dy = this.targetY - this.y;
      this.x += dx * Math.min(1, dt * 6.2);
      this.y += dy * Math.min(1, dt * 5.2);
      if (this.stateTimer <= 0 && this.jumpZ <= 0.5) {
        this.state = "idle";
      }
      return;
    }

    if (this.state === "hiss") {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        this.state = "idle";
      }
      return;
    }

    if (this.state === "purr" || this.state === "belly") {
      this.stateTimer -= dt;
      if (this.state === "purr" && this.purrAudioCooldown <= 0 && this.stateTimer > 0.4) {
        this.audio.playCatPurr();
        this.habitat.spawnParticles(this.x, this.y - 96, 1, this.idleSeconds > 5 ? "zzz" : "purr");
        this.purrAudioCooldown = 1.15;
      }
      if (this.stateTimer <= 0) {
        this.state = "idle";
      }
      return;
    }

    if (this.state === "walk") {
      const dx = this.targetX - this.x;
      const dy = this.targetY - this.y;
      const dist = Math.hypot(dx, dy);
      const isChasing = input.tool === "tertiary" && input.active && (!input.isTouch || input.down);
      const spd = isChasing ? 320 : 155;
      if (dist < 10) {
        this.x = this.targetX;
        this.y = this.targetY;
        if (this.wantBoxAfterWalk) {
          this.enterBox(true);
        } else {
          this.state = "idle";
          this.strollTimer = 2.6 + Math.random() * 2.8;
        }
      } else {
        this.facing = dx >= 0 ? 1 : -1;
        this.x += (dx / dist) * Math.min(dist, spd * dt);
        this.y += (dy / dist) * Math.min(dist, spd * dt);
      }
      return;
    }

    // idle 自然生态行为：偶发慢悠悠巡逻、缩成猫面包打盹，或自己钻进右侧纸箱暗中观察！
    this.idleSeconds += dt;
    this.strollTimer -= dt;
    if (this.idleSeconds > 10.5 && Math.random() < 0.55) {
      this.idleSeconds = 0;
      this.enterBox(false);
    } else if (this.strollTimer <= 0) {
      const roll = Math.random();
      if (roll < 0.34) {
        this.state = "purr";
        this.stateTimer = 3.2;
      } else if (roll < 0.52) {
        this.enterBox(false);
      } else {
        const next = this.habitat.clampToSill(
          canvasW * (0.22 + Math.random() * 0.42),
          canvasH * (0.65 + Math.random() * 0.2),
          canvasW,
          canvasH
        );
        this.targetX = next.x;
        this.targetY = next.y;
        this.state = "walk";
      }
      this.strollTimer = 3.0 + Math.random() * 3.0;
    }
  }

  draw(ctx, canvasW, isNight) {
    // 1. 钻纸箱探头专属绘制（精准落位在 window-day.webp 右侧真实快递纸箱开口中！）
    if (this.state === "box") {
      const img = this.loaded.box ? this.sprites.box : this.sprites.idle;
      if (!img) return;
      const bm = this.habitat.getBoxMetrics();
      const bob = Math.sin(this.wigglePhase * 0.45) * 3.2;
      const shakeX = this.habitat.boxShake > 0 ? Math.sin(this.wigglePhase * 6) * 4 * this.habitat.boxShake : 0;
      const drawW = bm.w * (0.76 + this.scaleParam * 0.03);
      const drawH = drawW * (img.naturalHeight / img.naturalWidth);

      ctx.save();
      ctx.translate(bm.cx + shakeX, bm.rimY + bob + 4);
      ctx.rotate(0.11); // 贴合纸箱前侧沿的真实透视倾角
      ctx.shadowColor = "rgba(42, 26, 12, 0.36)";
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 5;
      // 底部稍微藏入纸箱口，两只短爪搭在纸箱边沿上方
      ctx.drawImage(img, -drawW * 0.5, -drawH * 0.84, drawW, drawH);
      ctx.restore();
      return;
    }

    // 2. 常规 6 态窗台绘制
    const pose = this.loaded[this.state] ? this.state : "idle";
    const img = this.sprites[pose];
    if (!img || !this.loaded[pose]) return;

    const { plumpMult, baseH } = this.getDrawMetrics(canvasW);
    let poseScale = 1;
    if (pose === "purr") poseScale = 0.84;
    else if (pose === "belly") poseScale = 0.94;
    else if (pose === "pounce") poseScale = 1.06;
    else if (pose === "hiss") poseScale = 1.04;

    const drawH = baseH * poseScale;
    const drawW = drawH * (img.naturalWidth / img.naturalHeight);

    // 确定每个姿态原始朝向（idle 朝左；walk/pounce/hiss 朝右；purr/belly 基本居中）
    const naturalFacing = pose === "idle" ? -1 : 1;
    const flipX = pose === "purr" || pose === "belly" ? 1 : this.facing === naturalFacing ? 1 : -1;

    const breath = 1 + Math.sin(this.wigglePhase * 0.48) * 0.018;
    const walkBob = pose === "walk" ? Math.abs(Math.sin(this.wigglePhase * 1.9)) * 7 : 0;
    const bellyRock = pose === "belly" ? Math.sin(this.wigglePhase * 1.4) * 0.12 : 0;
    const hissJitter = pose === "hiss" ? Math.sin(this.wigglePhase * 6) * 2.5 : 0;

    ctx.save();
    // 真实落地柔和阴影（随跳跃高度自然缩放淡出）
    const shScale = Math.max(0.45, 1 - this.jumpZ / 220);
    const sg = ctx.createRadialGradient(this.x, this.y + 4, 8, this.x, this.y + 4, drawW * 0.44 * shScale);
    sg.addColorStop(0, isNight ? "rgba(8, 12, 24, 0.52)" : "rgba(74, 46, 20, 0.34)");
    sg.addColorStop(1, "rgba(74, 46, 20, 0)");
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + 4, drawW * 0.44 * shScale, drawW * 0.14 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(this.x + hissJitter, this.y - this.jumpZ - walkBob);
    ctx.rotate(bellyRock);
    ctx.scale(flipX * plumpMult * (2 - this.squash), this.squash * breath);
    ctx.drawImage(img, -drawW * 0.5, -drawH * 0.92, drawW, drawH);
    ctx.restore();
  }
}

export class CatScene {
  constructor(audio) {
    this.audio = audio;
    this.habitat = new WindowHabitat();
    this.cat = new CatEntity(audio, this.habitat);

    // 羽毛逗猫棒物理摆动末端位置
    this.wandTip = { x: 480, y: 260, vx: 0, vy: 0 };
    this.lastGrassClick = 0;

    this.meta = {
      id: "cat",
      name: "奶猫",
      latin: "Felis nailongus",
      tag: "NAI FIELD GUIDE · NO. 08",
      desc: "首届全网票选冠军！盘踞在午后暖阳飘窗上的圆润黄金猫面包，对羊羔绒垫、快递纸箱、羽毛棒和红点激光毫无抵抗力。",
      tips: [
        { label: "✋ 轻抚撸猫：", text: "摸头背瞬间化成猫面包发出低频咕噜呼噜声；挠圆肚皮会四脚朝天撒娇，挠太猛触发飞机耳炸毛！" },
        { label: "📦 纸箱引力：", text: "点击右侧牛皮纸箱（或发呆一会），奶猫会钻进去只露圆脑袋和两只小爪偷看！" },
        { label: "🪶 羽毛逗猫棒：", text: "在空中晃动彩色羽毛，引诱奶猫猛虎扑跃！" },
        { label: "🔴 红点激光笔：", text: "指哪追哪疯狂冲刺；在它身边快速画圈绕晕它，直接触发 4 秒奶龙破功大笑！" },
      ],
      warn: "",
      secondaryToolLabel: "羽毛逗猫棒模式",
      secondaryToolTitle: "羽毛逗猫棒（晃动引猫猛扑）",
      tertiaryToolLabel: "红外线激光笔模式",
      tertiaryToolTitle: "红点激光笔（指哪追哪/绕晕破功）",
      sizeTitle: "奶猫体格",
      scaleLabel: "体型",
      plumpLabel: "圆润",
      dayTag: "午后飘窗",
      nightTag: "星夜小夜灯",
      photoCaption: "阳光羊羔绒垫上的黄金猫面包",
      photoLaughCaption: "红点绕晕 · 破功大笑现场",
    };
  }

  init(canvasW, canvasH) {
    this.habitat.update(0.016, canvasW, canvasH);
    this.cat.init(canvasW, canvasH);
  }

  onResize(prevW, prevH, newW, newH) {
    if (prevW > 0 && prevH > 0) {
      this.cat.x = (this.cat.x / prevW) * newW;
      this.cat.y = (this.cat.y / prevH) * newH;
    }
    this.habitat.update(0.016, newW, newH);
    if (this.cat.state !== "box") {
      const p = this.habitat.clampToSill(this.cat.x, this.cat.y, newW, newH);
      this.cat.x = p.x;
      this.cat.y = p.y;
    }
  }

  setNightMode(isNight) {
    this.habitat.setNightMode(isNight);
  }

  getSizeParams() {
    return { scale: this.cat.scaleParam, plump: this.cat.plumpParam };
  }

  setSizeParams(scale, plump) {
    this.cat.scaleParam = scale;
    this.cat.plumpParam = plump;
  }

  onToolChange(tool) {
    if (tool === "secondary") {
      this.audio.playFeatherSwish();
    }
  }

  isHoveringEasterHotspot() {
    return this.habitat.boxHover;
  }

  getAmbienceMetric() {
    return this.habitat.breezePhase;
  }

  onPointerDown(p, input, canvasW, canvasH, easterEgg) {
    // 1. 点击右侧纸箱：呼唤奶猫钻进纸箱或从纸箱扑出来！
    const bm = this.habitat.getBoxMetrics();
    if (input.tool === "primary" && Math.hypot(p.x - bm.hitX, p.y - bm.hitY) <= bm.hitR) {
      if (this.cat.state === "box") {
        this.cat.exitBox(canvasW, canvasH, canvasW * 0.44, canvasH * 0.72);
      } else {
        this.cat.enterBox(false);
        this.audio.playCatMeow(true);
      }
      return;
    }

    // 3. 手掌抚摸模式
    if (input.tool === "primary") {
      const zone = this.cat.hitTest(p.x, p.y, canvasW);
      if (zone === "box") {
        this.habitat.boxShake = 0.85;
        this.habitat.spawnParticles(bm.cx, bm.rimY - 26, 3, "purr");
        this.audio.playCatPurr();
        return;
      }
      if (zone === "belly") {
        this.cat.idleSeconds = 0;
        this.cat.bellyTickleMeter += 1.25;
        if (this.cat.bellyTickleMeter >= 3.2) {
          this.cat.bellyTickleMeter = 0;
          this.cat.triggerHiss(easterEgg, 38);
        } else {
          this.cat.state = "belly";
          this.cat.stateTimer = 2.4;
          this.cat.squash = 0.92;
          this.habitat.spawnParticles(this.cat.x, this.cat.y - 80, 4, "purr");
          this.audio.playCatMeow(true);
        }
        return;
      }
      if (zone === "tail") {
        this.cat.triggerHiss(easterEgg, 34);
        return;
      }
      if (zone === "head") {
        this.cat.idleSeconds = 0;
        this.cat.state = "purr";
        this.cat.stateTimer = 2.6;
        this.cat.squash = 0.9;
        this.habitat.spawnParticles(this.cat.x, this.cat.y - 95, 4, "purr");
        this.audio.playCatPurr();
        return;
      }

      // 点空窗台：喊奶猫走过来
      if (this.cat.state === "box") {
        this.cat.exitBox(canvasW, canvasH, p.x, p.y);
      } else {
        const dst = this.habitat.clampToSill(p.x, p.y, canvasW, canvasH);
        this.cat.targetX = dst.x;
        this.cat.targetY = dst.y;
        this.cat.state = "walk";
        this.cat.wantBoxAfterWalk = false;
        this.cat.idleSeconds = 0;
      }
    } else if (input.tool === "secondary") {
      this.cat.triggerPounce(p.x, p.y, canvasW, canvasH, true);
    } else if (input.tool === "tertiary") {
      this.cat.triggerPounce(p.x, p.y, canvasW, canvasH, false);
    }
  }

  onPointerMove(p, input, canvasW, canvasH, dist, easterEgg) {
    const gh = this.habitat.getCatGrassHitCircle();
    this.habitat.grassHover = Math.hypot(p.x - gh.x, p.y - gh.y) <= gh.r * 1.15;
    const bm = this.habitat.getBoxMetrics();
    this.habitat.boxHover = Math.hypot(p.x - bm.hitX, p.y - bm.hitY) <= bm.hitR;

    if (input.tool === "primary" && input.down && dist > 2) {
      const zone = this.cat.hitTest(p.x, p.y, canvasW);
      if (zone === "head") {
        this.cat.idleSeconds = 0;
        this.cat.state = "purr";
        this.cat.stateTimer = 2.0;
        this.cat.petMeter += dist * 0.015;
        if (this.cat.petMeter > 1.2) {
          this.cat.petMeter = 0;
          this.habitat.spawnParticles(this.cat.x, this.cat.y - 96, 2, "purr");
          if (this.cat.purrAudioCooldown <= 0) {
            this.audio.playCatPurr();
            this.cat.purrAudioCooldown = 0.9;
          }
        }
      } else if (zone === "belly") {
        this.cat.idleSeconds = 0;
        this.cat.bellyTickleMeter += dist * 0.016;
        if (this.cat.bellyTickleMeter > 3.6) {
          this.cat.bellyTickleMeter = 0;
          this.cat.triggerHiss();
        } else if (this.cat.state !== "hiss") {
          this.cat.state = "belly";
          this.cat.stateTimer = 1.9;
        }
      }
    }
  }

  onKeyAction(canvasW) {
    this.cat.triggerPounce(this.cat.x + this.cat.facing * 40, this.cat.y - 70, canvasW, 560, true);
  }

  update(dt, input, canvasW, canvasH, isNight, easterEgg, propShow) {
    this.habitat.update(dt, canvasW, canvasH);

    // 羽毛逗猫棒物理软绳模拟（末端羽毛滞后摆动）
    const anchorX = input.x - 24;
    const anchorY = input.y + 42;
    const k = 42;
    const damp = 6.5;
    this.wandTip.vx += ((anchorX - this.wandTip.x) * k - this.wandTip.vx * damp) * dt;
    this.wandTip.vy += ((anchorY - this.wandTip.y) * k - this.wandTip.vy * damp) * dt;
    this.wandTip.x += this.wandTip.vx * dt;
    this.wandTip.y += this.wandTip.vy * dt;

    this.cat.update(dt, input, canvasW, canvasH, easterEgg, this.wandTip);
    if (this.cat.boxAmbushReady) {
      this.cat.boxAmbushReady = false;
      propShow?.trigger("cat", this.cat.x, this.cat.y, canvasW, canvasH, { force: true });
    }
  }

  drawBackground(ctx, canvasW, canvasH) {
    this.habitat.drawBackground(ctx, canvasW, canvasH);
  }

  drawEntity(ctx, canvasW) {
    this.cat.draw(ctx, canvasW, this.habitat.nightMix > 0.45);
  }

  drawForeground(ctx) {
    this.habitat.drawForeground(ctx);
  }

  /** 副工具 1：羽毛逗猫棒（竹木杆 + 物理软绳 + 彩色蓬松羽毛 + 金色小铃铛，统一等比缩放） */
  drawSecondaryCursor(ctx, input) {
    const cs = viewport.cursorScale;
    const tipX = input.x;
    const tipY = input.y;
    const handleX = tipX + 122 * cs;
    const handleY = tipY + 116 * cs;
    const fx = this.wandTip.x;
    const fy = this.wandTip.y;

    ctx.save();
    // 软绳弧线
    ctx.strokeStyle = "rgba(255, 245, 224, 0.9)";
    ctx.lineWidth = 1.8 * cs;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.quadraticCurveTo((tipX + fx) * 0.5, (tipY + fy) * 0.5 + 14 * cs, fx, fy);
    ctx.stroke();

    // 竹木棒身
    const grad = ctx.createLinearGradient(tipX, tipY, handleX, handleY);
    grad.addColorStop(0, "#E3B874");
    grad.addColorStop(1, "#9E6A30");
    ctx.strokeStyle = grad;
    ctx.lineWidth = 5 * cs;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(handleX, handleY);
    ctx.stroke();

    // 末端彩色羽毛丛 + 小铃铛
    ctx.translate(fx, fy);
    ctx.scale(cs, cs);
    const sway = Math.max(-0.55, Math.min(0.55, -this.wandTip.vx * 0.002));
    ctx.rotate(sway);

    const feathers = [
      { ang: -0.45, len: 30, w: 7, color: "#38C8B8" },
      { ang: 0.0, len: 35, w: 8, color: "#FF9F43" },
      { ang: 0.42, len: 28, w: 7, color: "#FF6B81" },
    ];
    for (const f of feathers) {
      ctx.save();
      ctx.rotate(f.ang);
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.ellipse(0, f.len * 0.52, f.w, f.len * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.45)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.lineTo(0, f.len * 0.9);
      ctx.stroke();
      ctx.restore();
    }

    // 迷你小金铃铛
    ctx.fillStyle = "#F8D147";
    ctx.beginPath();
    ctx.arc(0, 2, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#B58214";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  /** 副工具 2：高逼真红外线激光红点（含发光白芯 + 柔和红晕，月光模式下超显眼！） */
  drawTertiaryCursor(ctx, input) {
    const x = input.x;
    const y = input.y;
    const pulse = 1 + Math.sin(this.habitat.time * 24) * 0.12;
    const nightBoost = 1 + this.habitat.nightMix * 0.55;

    ctx.save();
    // 外层漫反射红光晕
    const g = ctx.createRadialGradient(x, y, 1, x, y, 22 * pulse * nightBoost);
    g.addColorStop(0, "rgba(255, 40, 70, 0.92)");
    g.addColorStop(0.32, "rgba(255, 22, 56, 0.45)");
    g.addColorStop(1, "rgba(255, 16, 48, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, 22 * pulse * nightBoost, 0, Math.PI * 2);
    ctx.fill();

    // 极亮白红激光核心点
    ctx.fillStyle = "#FFF4F6";
    ctx.beginPath();
    ctx.arc(x, y, 3.6 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
