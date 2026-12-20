import { loadImageWithRetry } from "../imgLoader.js";
import { viewport } from "../viewport.js?v=2.7.0";

/**
 * 双奶企鹅南极冰原生态场景（Aptenodytes nailongus · NO. 10 · v2.4.1 精修版）：
 * - 实拍微缩南极浮冰（glacier-day.webp ↔ glacier-night.webp 绚丽极光夜），全冰面宽广活动（含冰洞右上/右下及四周！）
 * - 一大一小双奶企鹅群居物理：
 *   1. ✋ 极地绒手套：轻抚撒娇；捏住企鹅朝同一方向持续画圈旋转 → 蓄满「🌀 陀螺蓄力进度条」触发螺旋升天（配奶鼠惨叫音效）再砸回冰面双鹅爆笑！
 *   2. 🐟 冰鲜银小鱼：丢冰面双鹅肚皮滑行抢鱼 / 丢冰洞潜水叼鱼
 *   3. ❄️ 实心雪球：
 *      - 轻点：第一人称从屏幕底部抛投清晰弧线砸倒企鹅 → 超长低摩擦冰面滑行！
 *      - 按住左侧山坡/冰面蓄力大雪球：滚下撞中直接变成 3D「企鹅大雪球」旋转滚出屏幕（配奶蟹尖叫音效），5 秒后从屏幕右下角丝滑滑回！
 *   4. 🎣 极地小冰钓竿：40% 概率钓起冷幽默湿皮靴；钓起大银鱼先从冰洞高抛飞出优美弧线落地，再看双企鹅冲刺开吃！
 * - 直观「🐟 饱腹进度条」+ 方向 A 极光夜奇遇：双企鹅钻入冰洞 → 从冰洞水面真冒出来 → 纵身跳上冰面高举发光极光大冰鱼！
 */

function createSeededRandom(seed = 1010) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

class GlacierHabitat {
  constructor() {
    this.bgImage = new Image();
    this.bgLoaded = false;
    loadImageWithRetry(this.bgImage, "assets/images/glacier-day.webp", {
      priority: "high",
      onLoad: () => {
        this.bgLoaded = true;
      },
    });

    this.nightImage = new Image();
    this.nightLoaded = false;
    loadImageWithRetry(this.nightImage, "assets/images/glacier-night.webp", {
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
    this.ripples = [];
    this.iceTrails = [];

    const rand = createSeededRandom(1024);
    this.snowflakes = Array.from({ length: 34 }, () => ({
      u: rand(),
      v: rand(),
      r: 1.1 + rand() * 2.1,
      spd: 0.032 + rand() * 0.048,
      drift: (rand() - 0.5) * 0.025,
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

  /** 右侧圆形碧蓝冰窟窿精准几何坐标（1:1 对齐 glacier-day / glacier-night） */
  getIceHoleMetrics() {
    const center = this.uvToCanvas(0.805, 0.728);
    const rx = this.drawRect.w * 0.132;
    const ry = this.drawRect.h * 0.072;
    const rimLeft = this.uvToCanvas(0.652, 0.742);
    const rimFront = this.uvToCanvas(0.76, 0.835);
    return {
      cx: center.x,
      cy: center.y,
      rx,
      ry,
      rimLeftX: rimLeft.x,
      rimLeftY: rimLeft.y,
      rimFrontX: rimFront.x,
      rimFrontY: rimFront.y,
    };
  }

  isPointInIceHole(x, y, padMult = 1.12) {
    const h = this.getIceHoleMetrics();
    const dx = (x - h.cx) / (h.rx * padMult || 1);
    const dy = (y - h.cy) / (h.ry * padMult || 1);
    return dx * dx + dy * dy <= 1;
  }

  /**
   * 左侧雪坡区域判定（1:1 严格对齐 glacier-day.webp 左侧可见白雪山坡，平冰面绝不触发蓄力！）：
   * u: 0.00..0.34, v: 0.16..0.63；返回 heightFactor (0=坡脚, 1=坡顶，越高重力加速度越震撼！)
   */
  getSnowSlopeInfo(x, y) {
    const uv = this.canvasToUV(x, y);
    const maxV = 0.63;
    const minV = 0.14 + uv.u * 0.72;
    const onSlope = uv.u >= 0.0 && uv.u <= 0.34 && uv.v >= minV && uv.v <= maxV;
    const heightFactor = Math.max(0, Math.min(1, (maxV - uv.v) / 0.44));
    return { onSlope, heightFactor, u: uv.u, v: uv.v };
  }

  /**
   * 宽广全冰面活动空间（v2.4.1 大幅扩容）：
   * 覆盖左坡脚到最右侧（u: 0.10..0.93, v: 0.56..0.94），完整开放冰洞右上角、右下角与前侧冰面，
   * 仅柔和避开冰洞正中央的水面椭圆，不让企鹅平地走在水面上。
   */
  clampToIce(x, y, canvasW, canvasH, margin = 42) {
    const safeM = Math.min(margin, canvasW * 0.08);
    const uv = this.canvasToUV(x, y);
    let u = Math.max(0.10, Math.min(0.93, uv.u));
    let v = Math.max(0.56, Math.min(0.94, uv.v));

    // 仅避开冰洞内圈水面椭圆（u=0.805, v=0.728），让右上(v<0.65)和右下(v>0.81)完全可走！
    const hu = 0.805;
    const hv = 0.728;
    const hrx = 0.118;
    const hry = 0.062;
    const du = (u - hu) / hrx;
    const dv = (v - hv) / hry;
    const d2 = du * du + dv * dv;
    if (d2 < 1.0) {
      const dist = Math.sqrt(d2) || 0.001;
      u = hu + (du / dist) * hrx * 1.06;
      v = hv + (dv / dist) * hry * 1.06;
      u = Math.max(0.10, Math.min(0.93, u));
      v = Math.max(0.56, Math.min(0.94, v));
    }

    const p = this.uvToCanvas(u, v);
    return {
      x: Math.max(safeM, Math.min(canvasW - safeM, p.x)),
      y: Math.max(canvasH * 0.54, Math.min(canvasH - 18, p.y)),
    };
  }

  spawnRipple(x, y, maxR = 46, color = "rgba(185, 246, 255, 0.85)") {
    this.ripples.push({ x, y, r: 6, maxR, age: 0, life: 0.75, color });
  }

  pushIceTrail(x, y) {
    this.iceTrails.push({ x, y, age: 0, life: 0.78 });
    if (this.iceTrails.length > 52) this.iceTrails.shift();
  }

  spawnParticles(x, y, count = 8, mode = "snow") {
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * 0.1 - Math.random() * Math.PI * 0.8;
      const spd = 42 + Math.random() * 115;
      let color = "#FFFFFF";
      let text = null;
      let gravity = 240;
      if (mode === "splash") {
        color = i % 2 === 0 ? "#D4F8FF" : "#5CE0F5";
        gravity = 320;
      } else if (mode === "aurora") {
        color = i % 3 === 0 ? "#6CF7B8" : i % 3 === 1 ? "#A67CFF" : "#80EEFF";
        gravity = -45;
      } else if (mode === "happy") {
        text = Math.random() > 0.45 ? "♥" : "♪";
        color = Math.random() > 0.5 ? "#FF84A1" : "#FFD452";
        gravity = -28;
      } else if (mode === "confused") {
        text = i % 3 === 0 ? "??" : i % 2 === 0 ? "?" : "?!";
        color = "#FFE652";
        gravity = -18;
      }
      this.particles.push({
        x: x + (Math.random() - 0.5) * (mode === "confused" ? 42 : 20),
        y: y + (Math.random() - 0.5) * 14,
        vx: Math.cos(ang) * spd * (text ? 0.32 : 1),
        vy: text ? -(26 + Math.random() * 26) : Math.sin(ang) * spd - 35,
        r: 2.8 + Math.random() * 4.2,
        age: 0,
        life: mode === "confused" ? 1.45 : text ? 1.05 : 0.55 + Math.random() * 0.38,
        color,
        text,
        bigConfused: mode === "confused",
        gravity,
      });
    }
  }

  update(dt, w, h) {
    this.time += dt;
    this.nightMix += (this.targetNight - this.nightMix) * Math.min(1, dt * 3.8);

    const img = this.bgImage;
    const iw = this.bgLoaded && img.naturalWidth ? img.naturalWidth : 1280;
    const ih = this.bgLoaded && img.naturalHeight ? img.naturalHeight : 720;
    const sc = Math.max(w / iw, h / ih);
    const dw = iw * sc;
    const dh = ih * sc;
    this.drawRect = { x: (w - dw) * 0.5, y: (h - dh) * 0.5, w: dw, h: dh };

    for (const f of this.snowflakes) {
      f.v += f.spd * dt;
      f.u += (f.drift + Math.sin(this.time * 1.4 + f.phase) * 0.012) * dt;
      if (f.v > 1.02) {
        f.v = -0.02;
        f.u = Math.random();
      }
      if (f.u < -0.02) f.u = 1.02;
      if (f.u > 1.02) f.u = -0.02;
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.age += dt;
      rp.r += (rp.maxR - rp.r) * dt * 4.2;
      if (rp.age >= rp.life) this.ripples.splice(i, 1);
    }

    for (let i = this.iceTrails.length - 1; i >= 0; i--) {
      this.iceTrails[i].age += dt;
      if (this.iceTrails[i].age >= this.iceTrails[i].life) this.iceTrails.splice(i, 1);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      if (p.age >= p.life) this.particles.splice(i, 1);
    }
  }

  drawBackground(ctx, w, h) {
    const r = this.drawRect;
    if (this.bgLoaded) {
      ctx.drawImage(this.bgImage, r.x, r.y, r.w, r.h);
    } else {
      ctx.fillStyle = "#b8dcf2";
      ctx.fillRect(0, 0, w, h);
    }
    if (this.nightLoaded && this.nightMix > 0.01) {
      ctx.save();
      ctx.globalAlpha = this.nightMix;
      ctx.drawImage(this.nightImage, r.x, r.y, r.w, r.h);
      ctx.restore();
    }

    // 冰面滑痕微光
    if (this.iceTrails.length > 0) {
      ctx.save();
      for (const tr of this.iceTrails) {
        const a = Math.max(0, 1 - tr.age / tr.life) * 0.52;
        ctx.fillStyle = `rgba(255, 255, 255, ${a})`;
        ctx.beginPath();
        ctx.ellipse(tr.x, tr.y, 11, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 冰洞水面微光波纹
    const hole = this.getIceHoleMetrics();
    ctx.save();
    const shimmer = 0.14 + 0.08 * Math.sin(this.time * 2.4);
    ctx.strokeStyle = this.nightMix > 0.5
      ? `rgba(110, 255, 206, ${shimmer})`
      : `rgba(210, 252, 255, ${shimmer})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(hole.cx, hole.cy, hole.rx * 0.62, hole.ry * 0.56, 0, 0, Math.PI * 2);
    ctx.stroke();

    for (const rp of this.ripples) {
      const a = Math.max(0, 1 - rp.age / rp.life);
      ctx.strokeStyle = rp.color;
      ctx.globalAlpha = a;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.44, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawForeground(ctx, w, h) {
    ctx.save();
    for (const f of this.snowflakes) {
      const x = f.u * w;
      const y = f.v * h;
      ctx.fillStyle = this.nightMix > 0.5
        ? "rgba(218, 252, 255, 0.58)"
        : "rgba(255, 255, 255, 0.72)";
      ctx.beginPath();
      ctx.arc(x, y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const p of this.particles) {
      const a = Math.max(0, 1 - p.age / p.life);
      ctx.globalAlpha = a;
      if (p.text) {
        if (p.bigConfused) {
          const fs = Math.round(Math.max(26, Math.min(38, w * 0.038)));
          ctx.font = `900 ${fs}px "PingFang SC", system-ui, sans-serif`;
          ctx.textAlign = "center";
          ctx.lineWidth = 5.5;
          ctx.strokeStyle = "#142A44";
          ctx.strokeText(p.text, p.x, p.y);
          ctx.fillStyle = p.color;
          ctx.fillText(p.text, p.x, p.y);
        } else {
          ctx.font = "800 18px system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.fillStyle = p.color;
          ctx.fillText(p.text, p.x, p.y);
        }
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (0.45 + 0.55 * a), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

class PenguinEntity {
  constructor(id, roleScale, sprites, loaded, audio, habitat) {
    this.id = id; // "big" | "small"
    this.roleScale = roleScale; // 1.0 vs 0.76
    this.sprites = sprites;
    this.loaded = loaded;
    this.audio = audio;
    this.habitat = habitat;

    this.x = 360;
    this.y = 430;
    this.vx = 0;
    this.vy = 0;
    this.targetX = 360;
    this.targetY = 430;
    this.facing = 1; // +1 right, -1 left

    this.scaleParam = 5;
    this.plumpParam = 5;

    // idle | waddle | slide | happy | eat | diveIn | underwater | diveOut
    // snowballRollOff | snowballGone | slideReturn | spinCharge | spinAscend | spinGone | spinFall | watchHole
    this.state = "idle";
    this.stateTimer = 0;
    this.phase = Math.random() * Math.PI * 2;
    this.strollTimer = 2.0 + Math.random() * 2.5;
    this.jumpZ = 0;
    this.jumpVz = 0;
    this.squash = 1;
    this.rollAngle = 0;
    this.spinPhase = 0;
    this.spinProgress = 0; // 0..1 旋转蓄力进度
    this.pendingHoleDive = false;
    this.soundCd = 0;
    this.onSpinReturnLaugh = null;
  }

  getMetrics(canvasW) {
    const baseScale = viewport.getEntityScale(canvasW, 0.46, 1.10);
    const sizeMult = 0.78 + this.scaleParam * 0.046;
    const plumpMult = 0.88 + this.plumpParam * 0.028;
    const baseH = 196 * this.roleScale * baseScale * sizeMult;
    return { baseScale, sizeMult, plumpMult, baseH };
  }

  isInteractable() {
    return ![
      "underwater",
      "diveIn",
      "diveOut",
      "snowballRollOff",
      "snowballGone",
      "spinAscend",
      "spinGone",
      "spinFall",
    ].includes(this.state);
  }

  hitTest(px, py, canvasW) {
    if (!this.isInteractable()) return false;
    const { baseH } = this.getMetrics(canvasW);
    const m = viewport.hitMult();
    const cy = this.y - baseH * 0.45 - this.jumpZ;
    const rx = baseH * (this.state === "slide" ? 0.65 : 0.48) * m;
    const ry = baseH * (this.state === "slide" ? 0.36 : 0.50) * m;
    const dx = (px - this.x) / rx;
    const dy = (py - cy) / ry;
    return dx * dx + dy * dy <= 1.3;
  }

  /** 低摩擦超远冰面滑行（v2.4.1 大幅延长滑行距离与留痕！） */
  startSlide(vx, vy, playSound = true, duration = 2.15) {
    this.state = "slide";
    this.stateTimer = duration;
    this.vx = vx;
    this.vy = vy;
    if (Math.abs(vx) > 8) this.facing = vx >= 0 ? 1 : -1;
    this.squash = 1.15;
    if (playSound && this.soundCd <= 0) {
      if (this.audio?.playIceSlide) this.audio.playIceSlide();
      this.soundCd = 0.42;
    }
  }

  /** 山坡大雪球撞中：直接变 3D 企鹅大雪球旋转滚出屏幕 + 奶蟹同款惨叫，5 秒后从右下角滑回！ */
  startSnowballRollOff(vx, vy) {
    this.state = "snowballRollOff";
    this.stateTimer = 0;
    const dir = vx >= 0 ? 1 : -1;
    this.vx = dir * Math.max(300, Math.abs(vx));
    this.vy = Math.max(-55, Math.min(75, vy));
    this.rollAngle = 0;
    this.squash = 1.16;
    this.habitat.spawnParticles(this.x, this.y - 36, 18, "snow");
    if (this.audio?.playSnowPoof) this.audio.playSnowPoof(true);
    if (this.audio?.playCrabScream) this.audio.playCrabScream();
  }

  /** 捏住同方向高速旋转蓄满 → 螺旋升天！（奶鼠惨叫音效；原位正下方降落，砸中同伴才爆笑！） */
  startSpiralAscend(onLandCallback) {
    this.state = "spinAscend";
    this.stateTimer = 0;
    this.spinProgress = 1;
    this.ascendOriginX = this.x;
    this.ascendOriginY = this.y;
    this.vx = 0;
    this.vy = 0;
    this.jumpZ = 0;
    this.onSpinLand = onLandCallback;
    this.habitat.spawnParticles(this.x, this.y - 24, 22, "snow");
    if (this.audio?.playQuestBallBonk) this.audio.playQuestBallBonk();
  }

  startEat(onAteCallback = null, isFished = false) {
    this.state = "eat";
    this.stateTimer = 1.5;
    this.vx = 0;
    this.vy = 0;
    this.jumpVz = 140;
    this.squash = 1.14;
    this.habitat.spawnParticles(this.x, this.y - 50, 7, "happy");
    if (this.audio?.playPenguinChirp) this.audio.playPenguinChirp(true);
    if (onAteCallback) onAteCallback(this, isFished);
  }

  startHoleDive(hole) {
    this.state = "diveIn";
    this.stateTimer = 0.46;
    this.pendingHoleDive = false;
    this.diveStartX = this.x;
    this.diveStartY = this.y;
    this.diveHoleX = hole.cx;
    this.diveHoleY = hole.cy;
    this.facing = hole.cx >= this.x ? 1 : -1;
    if (this.audio?.playPenguinChirp) this.audio.playPenguinChirp(true);
  }

  update(dt, canvasW, canvasH, hole, onFishAte, sibling = null) {
    this.phase += dt * 4.5;
    this.soundCd = Math.max(0, this.soundCd - dt);
    this.squash += (1 - this.squash) * Math.min(1, dt * 10);

    if (this.jumpZ > 0 || this.jumpVz !== 0) {
      if (this.state !== "spinAscend" && this.state !== "spinFall") {
        this.jumpZ += this.jumpVz * dt;
        this.jumpVz -= 780 * dt;
        if (this.jumpZ <= 0) {
          this.jumpZ = 0;
          this.jumpVz = 0;
          this.squash = 0.88;
        }
      }
    }

    // === 螺旋升天三段式：原地冲出顶部 → 滞空 1.6s（地面出现落点阴影！）→ 从天而降，砸中另一只企鹅才触发爆笑！===
    if (this.state === "spinAscend") {
      this.stateTimer += dt;
      this.spinPhase += dt * (28 + this.stateTimer * 26);
      this.jumpZ += (440 + this.stateTimer * 920) * dt;
      this.x += Math.sin(this.spinPhase * 0.45) * 24 * dt;
      if (Math.random() < dt * 26) {
        this.habitat.spawnParticles(this.x, this.y - this.jumpZ, 1, "snow");
      }
      if (this.y - this.jumpZ < -180) {
        this.state = "spinGone";
        this.stateTimer = 1.75;
        this.spinProgress = 0;
        // 严格垂直落回自己升空的原位置（绝不会自动瞬移追踪另一只企鹅！）
        const drop = this.habitat.clampToIce(this.ascendOriginX ?? this.x, this.ascendOriginY ?? this.y, canvasW, canvasH);
        this.x = drop.x;
        this.y = drop.y;
      }
      return;
    }

    if (this.state === "spinGone") {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        this.jumpZ = canvasH + 120;
        this.state = "spinFall";
        this.stateTimer = 0;
      }
      return;
    }

    if (this.state === "spinFall") {
      this.stateTimer += dt;
      this.spinPhase += dt * 18;
      this.jumpZ -= (680 + this.stateTimer * 820) * dt;
      if (this.jumpZ <= 0) {
        this.jumpZ = 0;
        this.squash = 0.74;
        this.state = "idle";
        this.habitat.spawnParticles(this.x, this.y - 12, 22, "snow");
        if (this.audio?.playSnowPoof) this.audio.playSnowPoof(true);
        const cb = this.onSpinLand;
        this.onSpinLand = null;
        if (cb) cb(this);
      }
      return;
    }

    if (this.state === "spinCharge") {
      // 原地旋转加速中（由 PenguinScene 根据手指画圈持续充能，松手后迅速衰减恢复）
      this.spinPhase += dt * (8 + this.spinProgress * 26);
      if (this.spinProgress > 0.25 && Math.random() < dt * 14) {
        this.habitat.spawnParticles(this.x, this.y - 10, 1, "snow");
      }
      return;
    }

    // === 大雪球撞中：旋转滚出屏幕 → 消失 5 秒 → 从屏幕右下角丝滑滑回冰面！===
    if (this.state === "snowballRollOff") {
      this.stateTimer += dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.rollAngle += (this.vx >= 0 ? 1 : -1) * dt * 8.2;
      if (Math.random() < dt * 20) {
        this.habitat.pushIceTrail(this.x, this.y + 4);
        this.habitat.spawnParticles(this.x, this.y - 14, 1, "snow");
      }
      if (this.x > canvasW + 140 || this.x < -140) {
        this.state = "snowballGone";
        this.stateTimer = 5.0; // 严格 5 秒后从屏幕右下角滑进来！
      }
      return;
    }

    if (this.state === "snowballGone") {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        // 从屏幕右下角丝滑俯冲滑回冰面！
        this.x = canvasW + 76;
        this.y = canvasH * 0.87;
        this.facing = -1;
        this.state = "slideReturn";
        this.stateTimer = 1.45;
        this.vx = -Math.max(360, canvasW * 0.44);
        this.vy = -42;
        this.squash = 1.12;
        if (this.audio?.playIceSlide) this.audio.playIceSlide();
      }
      return;
    }

    if (this.state === "slideReturn") {
      this.stateTimer -= dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      const fric = Math.pow(0.32, dt);
      this.vx *= fric;
      this.vy *= fric;
      if (Math.random() < dt * 20) {
        this.habitat.pushIceTrail(this.x, this.y + 2);
      }
      if (this.x < canvasW - 56) {
        const c = this.habitat.clampToIce(this.x, this.y, canvasW, canvasH);
        this.x = c.x;
        this.y = c.y;
      }
      if (this.stateTimer <= 0 || Math.hypot(this.vx, this.vy) < 30) {
        const c = this.habitat.clampToIce(this.x, this.y, canvasW, canvasH);
        this.x = c.x;
        this.y = c.y;
        this.vx = 0;
        this.vy = 0;
        this.state = "idle";
        this.jumpVz = 135;
        if (this.audio?.playPenguinChirp) this.audio.playPenguinChirp(true);
      }
      return;
    }

    // === 冰洞跳水 & 破水而出 ===
    if (this.state === "diveIn") {
      this.stateTimer -= dt;
      const t = Math.min(1, 1 - this.stateTimer / 0.46);
      this.x = this.diveStartX + (this.diveHoleX - this.diveStartX) * t;
      this.y = this.diveStartY + (this.diveHoleY - this.diveStartY) * t;
      this.jumpZ = Math.sin(t * Math.PI) * 58;
      if (this.stateTimer <= 0) {
        this.state = "underwater";
        this.stateTimer = 1.45;
        this.jumpZ = 0;
        this.habitat.spawnRipple(hole.cx, hole.cy, hole.rx * 0.92);
        this.habitat.spawnParticles(hole.cx, hole.cy, 14, "splash");
        if (this.audio?.playWaterSplash) this.audio.playWaterSplash();
      }
      return;
    }

    if (this.state === "underwater") {
      this.stateTimer -= dt;
      if (Math.random() < dt * 4.5) {
        this.habitat.spawnRipple(
          hole.cx + (Math.random() - 0.5) * hole.rx * 0.5,
          hole.cy + (Math.random() - 0.5) * hole.ry * 0.4,
          24
        );
      }
      if (this.stateTimer <= 0) {
        this.state = "diveOut";
        this.stateTimer = 0.45;
        this.diveStartX = hole.cx;
        this.diveStartY = hole.cy;
        const land = this.habitat.clampToIce(
          hole.rimLeftX - (this.id === "small" ? 44 : 10),
          hole.rimLeftY + (this.id === "small" ? 28 : 0),
          canvasW,
          canvasH
        );
        this.targetX = land.x;
        this.targetY = land.y;
        this.facing = -1;
        this.habitat.spawnRipple(hole.cx, hole.cy, hole.rx * 0.95);
        this.habitat.spawnParticles(hole.cx, hole.cy, 15, "splash");
        if (this.audio?.playWaterSplash) this.audio.playWaterSplash();
      }
      return;
    }

    if (this.state === "diveOut") {
      this.stateTimer -= dt;
      const t = Math.min(1, 1 - this.stateTimer / 0.45);
      this.x = this.diveStartX + (this.targetX - this.diveStartX) * t;
      this.y = this.diveStartY + (this.targetY - this.diveStartY) * t;
      this.jumpZ = Math.sin(t * Math.PI) * 66;
      if (this.stateTimer <= 0) {
        this.x = this.targetX;
        this.y = this.targetY;
        this.jumpZ = 0;
        // 丢进冰洞的普通小鱼不算钓鱼饱腹度（isFished = false）
        this.startEat(onFishAte, false);
      }
      return;
    }

    // === 超丝滑长距离冰面滑行 ===
    if (this.state === "slide") {
      this.stateTimer -= dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      const fric = Math.pow(0.42, dt);
      this.vx *= fric;
      this.vy *= fric;
      const c = this.habitat.clampToIce(this.x, this.y, canvasW, canvasH);
      if (Math.abs(c.x - this.x) > 1.5) this.vx *= -0.58;
      if (Math.abs(c.y - this.y) > 1.5) this.vy *= -0.58;
      this.x = c.x;
      this.y = c.y;
      const spd = Math.hypot(this.vx, this.vy);
      if (spd > 28 && Math.random() < dt * 22) {
        this.habitat.pushIceTrail(this.x, this.y + 2);
      }
      if (this.stateTimer <= 0 || spd < 18) {
        this.vx = 0;
        this.vy = 0;
        this.state = "idle";
        this.squash = 0.9;
      }
      return;
    }

    if (this.state === "eat" || this.state === "happy") {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        this.state = "idle";
      }
      return;
    }

    if (this.state === "waddle" || this.state === "watchHole") {
      const dx = this.targetX - this.x;
      const dy = this.targetY - this.y;
      const d = Math.hypot(dx, dy);
      if (d > 10) {
        const spd = this.pendingHoleDive ? 180 : 112;
        this.facing = dx >= 0 ? 1 : -1;
        this.x += (dx / d) * Math.min(d, spd * dt);
        this.y += (dy / d) * Math.min(d, spd * dt);
      } else {
        this.x = this.targetX;
        this.y = this.targetY;
        if (this.pendingHoleDive) {
          this.startHoleDive(hole);
        } else if (this.state === "watchHole") {
          this.facing = hole.cx >= this.x ? 1 : -1;
        } else {
          this.state = "idle";
          this.strollTimer = 2.4 + Math.random() * 3.0;
        }
      }
      return;
    }

    // 自然巡逻：两只企鹅平时各自偏向不同领地并保持距离分开活动（需要玩家主动引导聚到一块！）
    this.strollTimer -= dt;
    if (this.strollTimer <= 0) {
      this.strollTimer = 2.6 + Math.random() * 2.8;
      const minSep = Math.max(150, canvasW * 0.24);
      let chosen = null;
      for (let attempt = 0; attempt < 8; attempt++) {
        // 大企鹅偏左中（u 0.14..0.52），小企鹅偏中右含冰洞右上/右下（u 0.50..0.90）
        const u =
          this.id === "big"
            ? 0.14 + Math.random() * 0.38
            : 0.50 + Math.random() * 0.40;
        const v = 0.58 + Math.random() * 0.33;
        const cand = this.habitat.clampToIce(
          this.habitat.uvToCanvas(u, v).x,
          this.habitat.uvToCanvas(u, v).y,
          canvasW,
          canvasH
        );
        if (!sibling || Math.hypot(cand.x - sibling.x, cand.y - sibling.y) >= minSep) {
          chosen = cand;
          break;
        }
        chosen = cand;
      }
      if (chosen) {
        this.targetX = chosen.x;
        this.targetY = chosen.y;
        this.state = "waddle";
      }
    }
  }

  draw(ctx, canvasW, isNight) {
    // 升空滞空期：在冰面落点绘制逐渐缩紧的柔和降落阴影，方便玩家看清落点！
    if (this.state === "spinGone") {
      const p = Math.max(0, Math.min(1, 1 - this.stateTimer / 1.55));
      const r = 18 + p * 26;
      ctx.save();
      ctx.fillStyle = `rgba(24, 58, 96, ${0.14 + p * 0.22})`;
      ctx.beginPath();
      ctx.ellipse(this.x, this.y + 4, r, r * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 240, 170, ${0.32 + p * 0.45})`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.restore();
      return;
    }
    if (this.state === "underwater" || this.state === "snowballGone") return;

    let pose = "idle";
    if (this.state === "slide" || this.state === "slideReturn" || this.state === "diveIn" || this.state === "diveOut") {
      pose = "slide";
    } else if (this.state === "happy") {
      pose = "happy";
    } else if (this.state === "eat") {
      pose = "eat";
    } else if (this.state === "snowballRollOff") {
      pose = "snowball";
    }

    const img = this.loaded[pose] ? this.sprites[pose] : this.sprites.idle;
    if (!img || !img.naturalWidth) return;

    const { plumpMult, baseH } = this.getMetrics(canvasW);
    let drawH = baseH;
    if (pose === "slide") drawH = baseH * 0.62;
    else if (pose === "snowball") drawH = baseH * 1.12;

    const drawW = drawH * (img.naturalWidth / img.naturalHeight);
    const naturalFacing = pose === "slide" ? 1 : -1;
    let flipX = pose === "snowball" ? 1 : this.facing === naturalFacing ? 1 : -1;
    let spinSquashX = 1;

    // 陀螺旋转蓄力 & 螺旋升天视觉：高速水平翻转拉伸旋转 + 冰面漩涡圈！
    if (this.state === "spinCharge" || this.state === "spinAscend" || this.state === "spinFall") {
      const cosVal = Math.cos(this.spinPhase);
      flipX = cosVal >= 0 ? 1 : -1;
      spinSquashX = 0.35 + Math.abs(cosVal) * 0.72;
    }

    const waddleRock =
      this.state === "waddle"
        ? Math.sin(this.phase * 2.1) * 0.11
        : this.state === "happy"
          ? Math.sin(this.phase * 1.8) * 0.055
          : this.state === "eat"
            ? Math.sin(this.phase * 2.6) * 0.04
            : this.state === "snowballRollOff"
              ? this.rollAngle
              : this.state === "spinCharge" || this.state === "spinAscend"
                ? Math.sin(this.spinPhase * 0.5) * 0.14
                : Math.sin(this.phase * 0.6) * 0.016;
    const waddleBob = this.state === "waddle" ? Math.abs(Math.sin(this.phase * 2.1)) * 5 : 0;
    const breath = 1 + Math.sin(this.phase * 0.6) * 0.016;

    ctx.save();
    // 冰面接触投影
    const shScale = Math.max(0.18, 1 - this.jumpZ / 360);
    const sg = ctx.createRadialGradient(this.x, this.y + 4, 6, this.x, this.y + 4, drawW * 0.44 * shScale);
    sg.addColorStop(0, isNight ? "rgba(8, 22, 46, 0.50)" : "rgba(38, 86, 134, 0.30)");
    sg.addColorStop(1, "rgba(38, 86, 134, 0)");
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + 4, drawW * 0.44 * shScale, drawW * 0.14 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // 陀螺蓄力 / 螺旋升天脚下高速旋转气流环
    if ((this.state === "spinCharge" && this.spinProgress > 0.06) || this.state === "spinAscend") {
      ctx.save();
      ctx.strokeStyle = isNight ? "rgba(130, 248, 255, 0.72)" : "rgba(70, 178, 236, 0.68)";
      ctx.lineWidth = 2.2;
      const ringR = drawW * (0.45 + this.spinProgress * 0.35);
      ctx.beginPath();
      ctx.ellipse(this.x, this.y - this.jumpZ * 0.3, ringR, ringR * 0.3, 0, this.spinPhase, this.spinPhase + Math.PI * 1.35);
      ctx.stroke();
      ctx.restore();
    }

    ctx.translate(this.x, this.y - this.jumpZ - waddleBob);
    ctx.rotate(waddleRock);
    ctx.scale(flipX * spinSquashX * plumpMult * (2 - this.squash), this.squash * breath);
    const anchorY = pose === "snowball" ? 0.56 : pose === "slide" ? 0.86 : 0.94;
    ctx.drawImage(img, -drawW * 0.5, -drawH * anchorY, drawW, drawH);
    ctx.restore();

    // 旋转蓄力进度条（紧跟旋转中的企鹅头顶，超直观！）
    if (this.state === "spinCharge" && this.spinProgress > 0.04) {
      const barW = Math.max(72, Math.min(116, drawW * 0.95));
      const barH = 10;
      const bx = this.x - barW * 0.5;
      const by = this.y - drawH - 22;
      ctx.save();
      ctx.fillStyle = "rgba(22, 34, 52, 0.76)";
      ctx.beginPath();
      ctx.roundRect(bx - 3, by - 3, barW + 6, barH + 6, 8);
      ctx.fill();
      const grad = ctx.createLinearGradient(bx, by, bx + barW, by);
      grad.addColorStop(0, "#5cd6ff");
      grad.addColorStop(0.6, "#ffd449");
      grad.addColorStop(1, "#ff5b4d");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(bx, by, Math.max(6, barW * this.spinProgress), barH, 5);
      ctx.fill();
      ctx.font = "800 10.5px 'PingFang SC', sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#fff9e6";
      ctx.strokeStyle = "rgba(20, 32, 48, 0.8)";
      ctx.lineWidth = 3;
      const lbl = `🌀 旋转加速 ${Math.round(this.spinProgress * 100)}%`;
      ctx.strokeText(lbl, this.x, by - 7);
      ctx.fillText(lbl, this.x, by - 7);
      ctx.restore();
    }
  }
}

export class PenguinScene {
  constructor(audio) {
    this.audio = audio;
    this.habitat = new GlacierHabitat();

    this.sprites = {};
    this.loaded = {};
    const manifest = {
      idle: "assets/images/penguin-idle.webp",
      slide: "assets/images/penguin-slide.webp",
      happy: "assets/images/penguin-happy.webp",
      eat: "assets/images/penguin-eat.webp",
      snowball: "assets/images/penguin-snowball.webp",
      auroraFinale: "assets/images/penguin-aurora-finale.webp",
      fish: "assets/images/prop-fish.webp",
      propSnowball: "assets/images/prop-snowball.webp",
      rod: "assets/images/prop-rod.webp",
      boot: "assets/images/prop-boot.webp",
      bike: "assets/images/prop-bike.webp",
    };
    for (const [k, src] of Object.entries(manifest)) {
      const img = new Image();
      this.sprites[k] = img;
      this.loaded[k] = false;
      loadImageWithRetry(img, src, {
        priority: k === "idle" ? "high" : "auto",
        onLoad: () => {
          this.loaded[k] = true;
        },
      });
    }

    this.penguins = [
      new PenguinEntity("big", 1.0, this.sprites, this.loaded, audio, this.habitat),
      new PenguinEntity("small", 0.76, this.sprites, this.loaded, audio, this.habitat),
    ];

    // 手捏同方向旋转蓄力追踪器
    this.spinGrab = {
      active: false,
      penguin: null,
      lastAngle: null,
      direction: 0, // +1 顺时针 / -1 逆时针
      progress: 0,
      idleDecay: 0,
    };

    // 地面/空中真实 3D 银小鱼列表（支持冰钓空中高抛弧线！）
    this.fishes = [];
    // 滚雪球蓄力与底部抛投/山坡滚落队列
    this.snowballCharge = { active: false, x: 0, y: 0, power: 0, holdTime: 0 };
    this.snowballs = [];
    // 冰钓状态机
    this.fishing = { state: "idle", timer: 0, bobberX: 0, bobberY: 0 };
    // 冷幽默破皮靴展示
    this.boots = [];

    // 直观「🐟 饱腹进度条」+ 方向 A 极光冰洞三段式出场（潜入 → 冰洞冒头 → 跃上冰面！）
    this.fullness = 0;
    this.maxFullness = 4;
    this.fullnessBarFade = 0;
    this.auroraShow = {
      active: false,
      phase: "idle", // "dive" | "emerge" | "hopToIce" | "showcase"
      timer: 0,
      sx: 0,
      sy: 0,
      ex: 0,
      ey: 0,
      x: 0,
      y: 0,
    };

    this.didSlideFlag = false;
    this.didSnowballFlag = false;
    this.didGiantSnowballFlag = false;
    this.didFishFlag = false;
    this.didPetFlag = false;
    this.didEatFlag = false;

    this.lastIsNight = false;
    this._lastCanvasW = 960;
    this._lastCanvasH = 600;

    this.meta = {
      id: "penguin",
      name: "双奶企鹅",
      latin: "Aptenodytes nailongus",
      tag: "NAI FIELD GUIDE · NO. 10",
      desc: "南极浮冰上形影不离的一大一小两只圆滚滚奶企鹅！脚底打滑爱用圆肚皮当雪橇，一见银鱼就全员冲刺，还会挤在冰窟窿边排队看你冰钓。",
      tips: [
        { label: "✋ 极地绒手套：", text: "轻抚脑门歪头贴翅撒娇；捏住企鹅朝同一方向画圈旋转，转快了会有神奇大场面！" },
        { label: "🐟 冰鲜银小鱼：", text: "丢到冰面看双鹅趴肚皮高速冲刺抢鱼，丢进右侧冰洞还能一头扎进水里潜水叼鱼！" },
        { label: "❄️ 实心雪球：", text: "轻点从屏幕底部甩雪球砸倒滑冰；在山坡或冰面按住蓄力搓大雪球松手滚下，可以把企鹅滚成大雪球！" },
        { label: "🎣 极地小冰钓竿：", text: "轻点右侧冰洞甩竿，双企鹅排排站盯浮标——浮标下沉提竿，说不定钓出大银鱼或湿漉漉破皮靴！" },
      ],
      warn: "",
      secondaryToolLabel: "冰鲜银小鱼投喂模式",
      secondaryToolTitle: "冰鲜银小鱼（丢冰面滑行抢鱼 / 丢冰洞潜水）",
      tertiaryToolLabel: "实心雪球抛投/滚球模式",
      tertiaryToolTitle: "实心雪球（轻点底部抛砸 / 山坡冰面按住蓄力大雪球！）",
      quaternaryToolLabel: "极地小冰钓竿模式",
      quaternaryToolTitle: "极地小冰钓竿（点冰洞甩竿钓鱼 / 浮标下沉提竿）",
      sizeTitle: "双奶企鹅体格",
      scaleLabel: "体型",
      plumpLabel: "圆润",
      dayTag: "南极晴雪",
      nightTag: "极光极夜",
      photoCaption: "南极浮冰上形影不离的双奶企鹅",
      photoLaughCaption: "螺旋升天回冰面 · 双企鹅陀螺爆笑名场面",
    };
  }

  init(canvasW, canvasH) {
    this._lastCanvasW = canvasW;
    this._lastCanvasH = canvasH;
    this.habitat.update(0.016, canvasW, canvasH);
    // 开场两只企鹅保持自然拉开距离（大鹅在左中，小鹅在右下/冰洞旁）
    const p1 = this.habitat.clampToIce(canvasW * 0.28, canvasH * 0.76, canvasW, canvasH);
    const p2 = this.habitat.clampToIce(canvasW * 0.68, canvasH * 0.84, canvasW, canvasH);
    this.penguins[0].x = p1.x;
    this.penguins[0].y = p1.y;
    this.penguins[0].targetX = p1.x;
    this.penguins[0].targetY = p1.y;
    this.penguins[0].facing = 1;
    this.penguins[1].x = p2.x;
    this.penguins[1].y = p2.y;
    this.penguins[1].targetX = p2.x;
    this.penguins[1].targetY = p2.y;
    this.penguins[1].facing = -1;
  }

  onResize(prevW, prevH, newW, newH) {
    this._lastCanvasW = newW;
    this._lastCanvasH = newH;
    this.habitat.update(0.016, newW, newH);
    for (const pg of this.penguins) {
      if (prevW > 0 && prevH > 0) {
        pg.x = (pg.x / prevW) * newW;
        pg.y = (pg.y / prevH) * newH;
      }
      if (pg.isInteractable()) {
        const c = this.habitat.clampToIce(pg.x, pg.y, newW, newH);
        pg.x = c.x;
        pg.y = c.y;
      }
    }
  }

  setNightMode(isNight) {
    this.lastIsNight = isNight;
    this.habitat.setNightMode(isNight);
  }

  setSizeParams(scaleParam, plumpParam) {
    for (const pg of this.penguins) {
      pg.scaleParam = scaleParam;
      pg.plumpParam = plumpParam;
    }
  }

  getSizeParams() {
    return {
      scale: this.penguins[0].scaleParam,
      plump: this.penguins[0].plumpParam,
    };
  }

  onToolChange(tool) {
    this.snowballCharge.active = false;
    this._releaseSpinGrab();
    if (tool !== "quaternary" && this.fishing.state !== "idle") {
      this.fishing.state = "idle";
      for (const pg of this.penguins) {
        if (pg.state === "watchHole") pg.state = "idle";
      }
    }
  }

  getAmbienceMetric() {
    return 0.5 + Math.sin(this.habitat.time * 0.7) * 0.3;
  }

  isHoveringEasterHotspot() {
    return false;
  }

  getEntityPosition() {
    const pg = this.penguins[0];
    return { x: pg.x, y: pg.y - 60 };
  }

  _getSceneScale(canvasW) {
    return Math.min(1.08, Math.max(0.46, canvasW / 960));
  }

  _releaseSpinGrab() {
    if (this.spinGrab.penguin && this.spinGrab.penguin.state === "spinCharge") {
      this.spinGrab.penguin.state = "idle";
      this.spinGrab.penguin.spinProgress = 0;
    }
    this.spinGrab.active = false;
    this.spinGrab.penguin = null;
    this.spinGrab.lastAngle = null;
    this.spinGrab.direction = 0;
    this.spinGrab.progress = 0;
  }

  _handlePenguinAte(pg, canvasW, canvasH, propShow, isFished = false) {
    this.didEatFlag = true;
    // 严格规则：只有冰钓钓出来的鱼才增加饱腹进度条！直接手喂鱼只解馋不涨饱腹度
    if (!isFished) return;

    this.fullness = Math.min(this.maxFullness, this.fullness + 1);
    this.fullnessBarFade = 1;

    if (this.lastIsNight && this.fullness >= this.maxFullness && !this.auroraShow.active) {
      this._triggerAuroraFinale(canvasW, canvasH, propShow);
    }
  }

  _triggerAuroraFinale(canvasW, canvasH, propShow) {
    const hole = this.habitat.getIceHoleMetrics();
    const land = this.habitat.clampToIce(canvasW * 0.48, canvasH * 0.80, canvasW, canvasH);
    this.auroraShow = {
      active: true,
      phase: "dive",
      timer: 0,
      sx: hole.cx,
      sy: hole.cy,
      ex: land.x,
      ey: land.y,
      x: hole.cx,
      y: hole.cy,
    };
    this.fishing.state = "idle";
    this.fishes = [];
    this._releaseSpinGrab();
    for (const pg of this.penguins) {
      if (pg.isInteractable()) {
        pg.startHoleDive(hole);
      } else {
        pg.state = "underwater";
        pg.stateTimer = 2.0;
      }
    }
    this.habitat.spawnParticles(hole.cx, hole.cy - 20, 22, "aurora");
    if (propShow) {
      propShow.trigger("penguin", hole.cx, hole.cy - 40, canvasW, canvasH, {
        bannerText: "🌌 极光冰洞大丰收！",
      });
    }
  }

  _spawnFishDrop(tx, ty, canvasW, canvasH, fromHoleArc = false) {
    const hole = this.habitat.getIceHoleMetrics();
    if (!fromHoleArc && this.habitat.isPointInIceHole(tx, ty, 1.22)) {
      this.habitat.spawnRipple(hole.cx, hole.cy, hole.rx * 0.86);
      this.habitat.spawnParticles(hole.cx, hole.cy, 12, "splash");
      if (this.audio?.playWaterSplash) this.audio.playWaterSplash();
      const candidate =
        this.penguins.find((p) => p.state === "idle" || p.state === "waddle" || p.state === "watchHole") ||
        this.penguins.find((p) => p.isInteractable());
      if (candidate) {
        candidate.pendingHoleDive = true;
        candidate.targetX = hole.rimLeftX;
        candidate.targetY = hole.rimLeftY;
        candidate.state = "waddle";
      }
      return;
    }

    const land = this.habitat.clampToIce(tx, ty, canvasW, canvasH, 42);
    if (fromHoleArc) {
      // 冰钓钓出的大银鱼（fromFishing: true）：先从冰洞优美高抛飞到冰面（0.82s），落地弹一下后再让双企鹅滑过去吃！
      this.fishes.push({
        kind: "arc",
        fromFishing: true,
        sx: hole.cx,
        sy: hole.cy,
        ex: land.x,
        ey: land.y,
        x: hole.cx,
        y: hole.cy,
        vx: 0,
        vy: 0,
        flightT: 0,
        flightDur: 0.82,
        rot: 0,
        jumpZ: 0,
        jumpVz: 0,
        eatDelay: 0.92,
        chased: false,
        age: 0,
      });
    } else {
      this.fishes.push({
        kind: "drop",
        fromFishing: false,
        x: land.x,
        y: land.y,
        vx: (Math.random() - 0.5) * 110,
        vy: (Math.random() - 0.5) * 35,
        rot: (Math.random() - 0.5) * 0.35,
        jumpZ: 48,
        jumpVz: 115,
        eatDelay: 0.32,
        chased: false,
        age: 0,
      });
      if (this.audio?.playLikePop) this.audio.playLikePop(3);
      this._dispatchPenguinsToFish(land.x, land.y);
    }
    if (this.fishes.length > 5) this.fishes.shift();
  }

  _dispatchPenguinsToFish(fx, fy) {
    for (const pg of this.penguins) {
      if (pg.state === "idle" || pg.state === "waddle" || pg.state === "watchHole") {
        const dx = fx - pg.x;
        const dy = fy - pg.y;
        const d = Math.hypot(dx, dy) || 1;
        const spd = Math.min(390, Math.max(230, d * 1.65));
        pg.startSlide((dx / d) * spd, (dy / d) * spd, pg.id === "big", 1.85);
        this.didSlideFlag = true;
      }
    }
  }

  /** 第一人称底部抛出轻雪球（清晰弧线飞行 0.72s，跟飞盘手感一致！） */
  _throwSmallSnowballFromBottom(tx, ty, canvasW, canvasH) {
    const sx = canvasW * 0.5;
    const sy = canvasH - 18;
    const ex = Math.max(36, Math.min(canvasW - 36, tx));
    const ey = Math.max(canvasH * 0.42, Math.min(canvasH - 22, ty));
    this.snowballs.push({
      mode: "throwArc",
      sx,
      sy,
      ex,
      ey,
      x: sx,
      y: sy,
      flightT: 0,
      flightDur: 0.72, // 放慢到清晰可见：底部出手 → 空中抛物线 → 啪叽砸倒滑冰！
      scale: 0.92,
      rot: 0,
      age: 0,
    });
    if (this.audio?.playFrisbeeThrow) this.audio.playFrisbeeThrow();
    else if (this.audio?.playSnowPoof) this.audio.playSnowPoof(false);
  }

  /** 真实雪坡重力物理滚落大雪球：起点越高、势能与重力加速度反差越震撼（坡脚缓滚 vs 坡顶雪崩极速！） */
  _rollGiantSnowball(sx, sy, power, heightFactor, canvasW, canvasH) {
    const slopeBottomY = this.habitat.uvToCanvas(0.34, 0.68).y;
    const hf = Math.max(0, Math.min(1, heightFactor));
    // 强重力反差：坡脚(hf=0)初速仅 55、加速度 110；坡顶(hf=1)初速 195、加速度 1150 极速俯冲！
    const baseSpeed = 55 + hf * 140;
    const gravityAccel = 110 + hf * hf * 1040;
    const targetPg = this.penguins
      .filter((p) => p.isInteractable())
      .sort((a, b) => Math.hypot(a.x - sx, a.y - sy) - Math.hypot(b.x - sx, b.y - sy))[0];
    const flatAimY = targetPg ? Math.max(canvasH * 0.62, Math.min(canvasH * 0.90, targetPg.y - 14)) : canvasH * 0.76;

    this.snowballs.push({
      mode: "giantRoll",
      x: sx,
      y: sy,
      vx: baseSpeed * 0.76,
      vy: baseSpeed * 0.65,
      gravityAccel,
      heightFactor: hf,
      slopeBottomY,
      flatAimY,
      onFlatIce: sy >= slopeBottomY,
      scale: 1.08 + power * 0.48,
      rot: 0,
      age: 0,
      life: 5.8,
    });
    if (this.audio?.playSnowPoof) this.audio.playSnowPoof(true);
  }

  _handleFishingTap(canvasW, canvasH, propShow) {
    const hole = this.habitat.getIceHoleMetrics();
    if (this.fishing.state === "idle") {
      this.fishing.state = "waiting";
      this.fishing.timer = 1.15 + Math.random() * 0.75;
      this.fishing.bobberX = hole.cx;
      this.fishing.bobberY = hole.cy;
      this.habitat.spawnRipple(hole.cx, hole.cy, hole.rx * 0.75);
      this.habitat.spawnParticles(hole.cx, hole.cy, 8, "splash");
      if (this.audio?.playWaterSplash) this.audio.playWaterSplash();

      const spots = [
        this.habitat.clampToIce(hole.rimLeftX - 8, hole.rimLeftY - 12, canvasW, canvasH),
        this.habitat.clampToIce(hole.rimFrontX + 12, hole.rimFrontY + 8, canvasW, canvasH),
      ];
      this.penguins.forEach((pg, idx) => {
        if (pg.state === "idle" || pg.state === "waddle") {
          pg.targetX = spots[idx].x;
          pg.targetY = spots[idx].y;
          pg.state = "watchHole";
        }
      });
      return;
    }

    if (this.fishing.state === "biting") {
      this._reelInCatch(canvasW, canvasH, propShow);
    }
  }

  _reelInCatch(canvasW, canvasH, propShow) {
    const hole = this.habitat.getIceHoleMetrics();
    this.didFishFlag = true;
    this.fishing.state = "idle";
    this.habitat.spawnRipple(hole.cx, hole.cy, hole.rx * 0.95);
    this.habitat.spawnParticles(hole.cx, hole.cy, 16, "splash");
    if (this.audio?.playWaterSplash) this.audio.playWaterSplash();

    // 钓鱼趣味池：25% 湿皮靴、20% 复古自行车、55% 大银鱼（极光夜 3/4 临门一脚保底出鱼防卡关！）
    const roll = Math.random();
    const forceFish = this.lastIsNight && this.fullness >= this.maxFullness - 1;
    const catchJunk = !forceFish && roll < 0.45 ? (roll < 0.25 ? "boot" : "bike") : null;
    if (catchJunk) {
      const land = this.habitat.clampToIce(hole.rimLeftX - 64, hole.rimLeftY + 14, canvasW, canvasH);
      this.boots.push({
        kind: catchJunk, // "boot" | "bike"
        sx: hole.cx,
        sy: hole.cy,
        ex: land.x,
        ey: land.y,
        x: hole.cx,
        y: hole.cy,
        t: 0,
        age: 0,
        life: catchJunk === "bike" ? 4.2 : 3.6,
      });
      if (catchJunk === "bike") {
        this.habitat.spawnParticles(hole.cx, hole.cy, 24, "splash");
      }
      for (const pg of this.penguins) {
        if (pg.state === "watchHole" || pg.state === "idle") {
          pg.state = "idle";
          pg.jumpVz = catchJunk === "bike" ? 175 : 135;
          this.habitat.spawnParticles(pg.x, pg.y - 76, 4, "confused");
        }
      }
      if (this.audio?.playPenguinChirp) this.audio.playPenguinChirp(false);
    } else {
      // 钓起大银鱼：高抛飞到冰面中左侧，让玩家清晰看到鱼在空中飞完再开吃！
      const land = this.habitat.clampToIce(
        canvasW * (0.34 + Math.random() * 0.16),
        canvasH * (0.72 + Math.random() * 0.12),
        canvasW,
        canvasH
      );
      this._spawnFishDrop(land.x, land.y, canvasW, canvasH, true);
    }
  }

  // 两只挨得很近时，按画面上的身体中心选中一只。
  _penguinAt(p, canvasW, petting = false) {
    let closest = null, distance = Infinity;
    for (const pg of this.penguins) {
      if (petting && (pg.state === "slide" || pg.state === "spinCharge")) continue;
      if (!pg.hitTest(p.x, p.y, canvasW)) continue;
      const cy = pg.y - pg.getMetrics(canvasW).baseH * .45 - pg.jumpZ;
      const d = Math.hypot(p.x - pg.x, p.y - cy);
      if (d < distance) { closest = pg; distance = d; }
    }
    return closest;
  }

  onPointerDown(p, input, canvasW, canvasH, easterEgg, propShow) {
    if (easterEgg.active || this.auroraShow.active) return;

    if (input.tool === "secondary") {
      this._spawnFishDrop(p.x, p.y, canvasW, canvasH, false);
      return;
    }

    if (input.tool === "tertiary") {
      // 严格物理：只有在左侧雪坡上才能按住蓄力搓大雪球！平冰/右侧直接从底部抛出轻雪球！
      const slopeInfo = this.habitat.getSnowSlopeInfo(p.x, p.y);
      if (slopeInfo.onSlope) {
        this.snowballCharge = {
          active: true,
          x: p.x,
          y: p.y,
          heightFactor: slopeInfo.heightFactor,
          power: 0,
          holdTime: 0,
        };
      } else {
        this._throwSmallSnowballFromBottom(p.x, p.y, canvasW, canvasH);
      }
      return;
    }

    if (input.tool === "quaternary") {
      this._handleFishingTap(canvasW, canvasH, propShow);
      return;
    }

    // 工具 1：极地绒手套按住企鹅 -> 轻点撒娇；持续按住绕同方向画圈旋转 -> 陀螺蓄力螺旋升天！
    const pg = this._penguinAt(p, canvasW);
    if (pg) {
      pg.state = "happy";
      pg.stateTimer = 1.05;
      pg.squash = 0.88;
      this.didPetFlag = true;
      this.habitat.spawnParticles(pg.x, pg.y - 58, 5, "happy");
      if (this.audio?.playPenguinChirp) this.audio.playPenguinChirp(true);

      // 开始捏住企鹅准备检测同方向旋转！
      this.spinGrab = {
        active: true,
        penguin: pg,
        lastAngle: Math.atan2(p.y - (pg.y - 56), p.x - pg.x),
        direction: 0,
        progress: 0,
        idleDecay: 0,
      };
    }
  }

  onPointerMove(p, input, canvasW, canvasH, dist, easterEgg) {
    if (easterEgg.active || this.auroraShow.active) return;

    if (input.tool === "tertiary" && this.snowballCharge.active && input.down) {
      const slopeInfo = this.habitat.getSnowSlopeInfo(p.x, p.y);
      if (slopeInfo.onSlope) {
        this.snowballCharge.x = p.x;
        this.snowballCharge.y = p.y;
        this.snowballCharge.heightFactor = slopeInfo.heightFactor;
      }
      this.snowballCharge.power = Math.min(1, this.snowballCharge.power + dist * 0.0042);
      return;
    }

    if (input.tool === "primary" && input.down) {
      // 正在捏住企鹅画圈旋转蓄力！
      if (this.spinGrab.active && this.spinGrab.penguin && this.spinGrab.penguin.isInteractable()) {
        const pg = this.spinGrab.penguin;
        const cy = pg.y - 56 * this._getSceneScale(canvasW);
        const rad = Math.hypot(p.x - pg.x, p.y - cy);
        if (rad > 10) {
          const ang = Math.atan2(p.y - cy, p.x - pg.x);
          if (this.spinGrab.lastAngle !== null) {
            let dAng = ang - this.spinGrab.lastAngle;
            while (dAng > Math.PI) dAng -= Math.PI * 2;
            while (dAng < -Math.PI) dAng += Math.PI * 2;
            if (Math.abs(dAng) > 0.03 && Math.abs(dAng) < 1.35) {
              const dir = dAng > 0 ? 1 : -1;
              if (this.spinGrab.direction === 0) {
                this.spinGrab.direction = dir;
              }
              if (dir === this.spinGrab.direction) {
                // 同一方向连续旋转 -> 蓄力条稳步飙升（桌面约 3.6 圈，手机单拇指更丝滑约 2.8 圈触发螺旋升天！）
                const radNeeded = Math.PI * (input.isTouch ? 5.6 : 7.2);
                this.spinGrab.progress = Math.min(1, this.spinGrab.progress + Math.abs(dAng) / radNeeded);
                this.spinGrab.idleDecay = 0;
                if (this.spinGrab.progress >= 0.08) {
                  pg.state = "spinCharge";
                  pg.spinProgress = this.spinGrab.progress;
                }
                if (this.spinGrab.progress >= 1) {
                  // 蓄力满 100% -> 螺旋升天！落地时必须严格砸中另一只企鹅身体才触发破防爆笑！
                  this.spinGrab.active = false;
                  this.spinGrab.penguin = null;
                  pg.startSpiralAscend((landedPg) => {
                    const other = this.penguins.find((o) => o !== landedPg);
                    const hitRadius = 64 * this._getSceneScale(canvasW);
                    if (
                      other &&
                      other.isInteractable() &&
                      Math.hypot(landedPg.x - other.x, landedPg.y - other.y) <= hitRadius
                    ) {
                      easterEgg.trigger(
                        (landedPg.x + other.x) * 0.5,
                        (landedPg.y + other.y) * 0.5 - 45
                      );
                    } else {
                      // 砸空了：头顶冒出超大号懵逼问号，绝不触发爆笑！
                      landedPg.jumpVz = 130;
                      this.habitat.spawnParticles(landedPg.x, landedPg.y - 78, 4, "confused");
                      if (this.audio?.playPenguinChirp) this.audio.playPenguinChirp(false);
                    }
                  });
                }
              } else {
                // 反向转会迅速减速卸力（严格遵循“往同一个方向旋转”！）
                this.spinGrab.progress = Math.max(0, this.spinGrab.progress - Math.abs(dAng) * 0.25);
                pg.spinProgress = this.spinGrab.progress;
                if (this.spinGrab.progress < 0.05) this.spinGrab.direction = dir;
              }
            }
          }
          this.spinGrab.lastAngle = ang;
        }
        return;
      }

      // 普通轻抚摸头（不触发爆笑，温和治愈）
      const pg = this._penguinAt(p, canvasW, true);
      if (pg) {
        pg.state = "happy";
        pg.stateTimer = 0.75;
        this.didPetFlag = true;
        if (Math.random() < 0.08) this.habitat.spawnParticles(pg.x, pg.y - 62, 2, "happy");
      }
    }
  }

  onKeyAction(canvasW, easterEgg) {
    if (easterEgg.active || this.auroraShow.active) return;
    const pg = this.penguins[0];
    if (pg.isInteractable()) {
      pg.startSlide(pg.facing * 380, 0);
      this.didSlideFlag = true;
    }
  }

  update(dt, input, canvasW, canvasH, isNight, easterEgg, propShow) {
    this._lastCanvasW = canvasW;
    this._lastCanvasH = canvasH;
    this.lastIsNight = isNight;
    this.habitat.update(dt, canvasW, canvasH);
    const hole = this.habitat.getIceHoleMetrics();

    if (this.fullness > 0) {
      this.fullnessBarFade = Math.min(1, this.fullnessBarFade + dt * 4);
    }

    // 已经喂满 4/4 后切到极光极夜时自动触发极光冰洞大丰收！
    if (isNight && this.habitat.nightMix > 0.72 && this.fullness >= this.maxFullness && !this.auroraShow.active && !easterEgg.active) {
      this._triggerAuroraFinale(canvasW, canvasH, propShow);
      return;
    }

    // === 方向 A 极光冰洞大丰收三段式演出：钻冰洞 → 冰洞水面真冒出来 → 纵身跳上冰面展示 ===
    if (this.auroraShow.active) {
      this.auroraShow.timer += dt;
      if (this.auroraShow.phase === "dive") {
        for (const pg of this.penguins) {
          pg.update(dt, canvasW, canvasH, hole, null);
        }
        if (this.auroraShow.timer >= 1.15) {
          this.auroraShow.phase = "emerge";
          this.auroraShow.timer = 0;
          this.auroraShow.x = hole.cx;
          this.auroraShow.y = hole.cy;
          this.habitat.spawnRipple(hole.cx, hole.cy, hole.rx * 1.2, "rgba(118, 255, 212, 0.94)");
          this.habitat.spawnParticles(hole.cx, hole.cy, 24, "splash");
          this.habitat.spawnParticles(hole.cx, hole.cy - 20, 20, "aurora");
          if (this.audio?.playWaterSplash) this.audio.playWaterSplash();
        }
      } else if (this.auroraShow.phase === "emerge") {
        this.auroraShow.x = hole.cx;
        this.auroraShow.y = hole.cy;
        if (this.auroraShow.timer >= 0.78) {
          this.auroraShow.phase = "hopToIce";
          this.auroraShow.timer = 0;
          this.auroraShow.sx = hole.cx;
          this.auroraShow.sy = hole.cy;
          const land = this.habitat.clampToIce(canvasW * 0.48, canvasH * 0.80, canvasW, canvasH);
          this.auroraShow.ex = land.x;
          this.auroraShow.ey = land.y;
          this.habitat.spawnParticles(hole.cx, hole.cy, 16, "splash");
          if (this.audio?.playPenguinChirp) this.audio.playPenguinChirp(true);
        }
      } else if (this.auroraShow.phase === "hopToIce") {
        const t = Math.min(1, this.auroraShow.timer / 0.62);
        const ease = 1 - Math.pow(1 - t, 2.2);
        this.auroraShow.x = this.auroraShow.sx + (this.auroraShow.ex - this.auroraShow.sx) * ease;
        this.auroraShow.y = this.auroraShow.sy + (this.auroraShow.ey - this.auroraShow.sy) * ease - Math.sin(t * Math.PI) * 115;
        if (t >= 1) {
          this.auroraShow.phase = "showcase";
          this.auroraShow.timer = 0;
          this.auroraShow.x = this.auroraShow.ex;
          this.auroraShow.y = this.auroraShow.ey;
          this.habitat.spawnParticles(this.auroraShow.x, this.auroraShow.y - 14, 24, "aurora");
          if (this.audio?.playSnowPoof) this.audio.playSnowPoof(false);
        }
      } else if (this.auroraShow.phase === "showcase") {
        if (Math.random() < dt * 7) {
          this.habitat.spawnParticles(
            this.auroraShow.x + (Math.random() - 0.5) * 150,
            this.auroraShow.y - 90 - Math.random() * 80,
            1,
            "aurora"
          );
        }
        if (this.auroraShow.timer >= 3.4) {
          this.auroraShow.active = false;
          this.fullness = 0;
          const l1 = this.habitat.clampToIce(this.auroraShow.x - 45, this.auroraShow.y, canvasW, canvasH);
          const l2 = this.habitat.clampToIce(this.auroraShow.x + 52, this.auroraShow.y + 8, canvasW, canvasH);
          this.penguins[0].state = "happy";
          this.penguins[0].stateTimer = 1.2;
          this.penguins[0].x = l1.x;
          this.penguins[0].y = l1.y;
          this.penguins[1].state = "happy";
          this.penguins[1].stateTimer = 1.2;
          this.penguins[1].x = l2.x;
          this.penguins[1].y = l2.y;
        }
      }
      return;
    }

    if (easterEgg.active) return;

    // 捏住旋转蓄力松手检测与静置衰减
    if (this.spinGrab.active) {
      if (!input.down || input.tool !== "primary") {
        this._releaseSpinGrab();
      } else {
        this.spinGrab.idleDecay += dt;
        if (this.spinGrab.idleDecay > 0.25 && this.spinGrab.progress > 0) {
          this.spinGrab.progress = Math.max(0, this.spinGrab.progress - dt * 0.45);
          if (this.spinGrab.penguin) this.spinGrab.penguin.spinProgress = this.spinGrab.progress;
        }
      }
    }

    // 左侧雪坡按住蓄力大雪球（越高重力加速度越快！松手短按 < 0.26s 仍按轻抛雪球处理）
    if (this.snowballCharge.active) {
      if (input.down && input.tool === "tertiary") {
        this.snowballCharge.holdTime += dt;
        if (this.snowballCharge.holdTime >= 0.14) {
          this.snowballCharge.power = Math.min(1, this.snowballCharge.power + dt * 0.65);
          if (Math.random() < dt * 10) {
            this.habitat.spawnParticles(this.snowballCharge.x, this.snowballCharge.y, 1, "snow");
          }
        }
      } else {
        if (this.snowballCharge.holdTime >= 0.28 || this.snowballCharge.power >= 0.25) {
          this._rollGiantSnowball(
            this.snowballCharge.x,
            this.snowballCharge.y,
            this.snowballCharge.power,
            this.snowballCharge.heightFactor ?? 0.5,
            canvasW,
            canvasH
          );
        } else {
          this._throwSmallSnowballFromBottom(
            this.snowballCharge.x,
            this.snowballCharge.y,
            canvasW,
            canvasH
          );
        }
        this.snowballCharge.active = false;
      }
    }

    // 冰钓浮标状态推进
    if (this.fishing.state === "waiting") {
      this.fishing.timer -= dt;
      if (this.fishing.timer <= 0) {
        this.fishing.state = "biting";
        this.fishing.timer = 1.85;
        this.habitat.spawnRipple(hole.cx, hole.cy, hole.rx * 0.88);
        if (this.audio?.playLikePop) this.audio.playLikePop(5);
      }
    } else if (this.fishing.state === "biting") {
      this.fishing.timer -= dt;
      if (Math.random() < dt * 7) {
        this.habitat.spawnRipple(hole.cx, hole.cy, 28);
      }
      if (this.fishing.timer <= 0) {
        this._reelInCatch(canvasW, canvasH, propShow);
      }
    }

    // 更新冰面/空中银鱼（冰钓出的鱼飞完弧线落地后再派企鹅冲刺吃，绝不秒吃！）
    for (let i = this.fishes.length - 1; i >= 0; i--) {
      const f = this.fishes[i];
      f.age += dt;
      f.eatDelay = Math.max(0, (f.eatDelay || 0) - dt);

      if (f.kind === "arc") {
        f.flightT += dt;
        const t = Math.min(1, f.flightT / f.flightDur);
        const arcH = Math.max(125, canvasH * 0.28);
        f.x = f.sx + (f.ex - f.sx) * t;
        f.y = f.sy + (f.ey - f.sy) * t;
        f.jumpZ = Math.sin(t * Math.PI) * arcH;
        f.rot = -0.35 + t * Math.PI * 1.85;
        if (t >= 1) {
          f.kind = "drop";
          f.x = f.ex;
          f.y = f.ey;
          f.jumpZ = 0;
          f.jumpVz = 95; // 落地轻轻弹一下！
          f.vx = -65;
          f.vy = 12;
          f.rot = 0;
          this.habitat.spawnParticles(f.x, f.y, 7, "snow");
          if (this.audio?.playLikePop) this.audio.playLikePop(3);
          if (!f.chased) {
            f.chased = true;
            this._dispatchPenguinsToFish(f.x, f.y);
          }
        }
        continue;
      }

      if (f.jumpZ > 0 || f.jumpVz !== 0) {
        f.jumpZ += f.jumpVz * dt;
        f.jumpVz -= 680 * dt;
        if (f.jumpZ <= 0) {
          f.jumpZ = 0;
          f.jumpVz = 0;
        }
      }
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vx *= Math.pow(0.18, dt);
      f.vy *= Math.pow(0.18, dt);
      const c = this.habitat.clampToIce(f.x, f.y, canvasW, canvasH, 40);
      f.x = c.x;
      f.y = c.y;

      if (f.eatDelay <= 0) {
        let eaten = false;
        for (const pg of this.penguins) {
          if (!pg.isInteractable()) continue;
          if (Math.hypot(pg.x - f.x, pg.y - f.y) < 56 * this._getSceneScale(canvasW)) {
            pg.startEat(
              (p, fished) => this._handlePenguinAte(p, canvasW, canvasH, propShow, fished),
              Boolean(f.fromFishing)
            );
            eaten = true;
            break;
          }
        }
        if (eaten) {
          this.fishes.splice(i, 1);
          continue;
        }
      }
      if (f.age > 14) this.fishes.splice(i, 1);
    }

    // 更新雪球（底部抛投弧线清晰砸倒长距离滑行 vs 山坡大雪球滚出屏幕！）
    for (let i = this.snowballs.length - 1; i >= 0; i--) {
      const sb = this.snowballs[i];
      sb.age += dt;
      if (sb.mode === "throwArc") {
        sb.flightT += dt;
        const t = Math.min(1, sb.flightT / sb.flightDur);
        const arcH = Math.max(110, canvasH * 0.24);
        sb.x = sb.sx + (sb.ex - sb.sx) * t;
        sb.y = sb.sy + (sb.ey - sb.sy) * t - Math.sin(t * Math.PI) * arcH;
        sb.groundY = sb.sy + (sb.ey - sb.sy) * t;
        sb.scale = 1.25 - t * 0.45; // 近大远小真实透视！
        sb.rot += dt * 9;
        if (t >= 1) {
          // 落地/砸中判定！
          this.habitat.spawnParticles(sb.ex, sb.ey, 14, "snow");
          if (this.audio?.playSnowPoof) this.audio.playSnowPoof(false);
          let hitPg = null;
          for (const pg of this.penguins) {
            if (!pg.isInteractable()) continue;
            if (Math.hypot(pg.x - sb.ex, pg.y - 42 - sb.ey) < 88 * this._getSceneScale(canvasW)) {
              hitPg = pg;
              break;
            }
          }
          if (hitPg) {
            const dir = hitPg.x >= canvasW * 0.5 ? -1 : 1;
            const slideVx = (sb.ex - sb.sx >= 0 ? 1 : -1) * 440 || dir * 440;
            const slideVy = (Math.random() - 0.5) * 90;
            hitPg.startSlide(slideVx, slideVy, true, 2.35);
            this.didSlideFlag = true;
            this.didSnowballFlag = true;
            if (this.audio?.playPenguinChirp) this.audio.playPenguinChirp(false);
          }
          this.snowballs.splice(i, 1);
        }
        continue;
      }

      // giantRoll：真实雪坡重力物理滚落（坡上持续重力加速 + 滚雪变大 → 落入平冰高速冲锋撞中企鹅滚出屏幕！）
      if (!sb.onFlatIce) {
        sb.vx += sb.gravityAccel * 0.72 * dt;
        sb.vy += sb.gravityAccel * 0.85 * dt;
        sb.scale = Math.min(2.15, sb.scale + dt * (0.14 + (sb.heightFactor || 0.5) * 0.25));
        if (sb.y >= sb.slopeBottomY) {
          sb.onFlatIce = true;
          // 冲出坡脚进入平冰：严格保留坡上重力积累的真实动能（高坡极速冲刺，低坡缓慢滚行！）
          const speed = Math.hypot(sb.vx, sb.vy);
          const dyToAim = sb.flatAimY - sb.y;
          const flatVy = Math.max(-130, Math.min(130, dyToAim * 0.65));
          const minFlatVx = 95 + (sb.heightFactor || 0) * 280;
          sb.vx = Math.max(minFlatVx, Math.sqrt(Math.max(10000, speed * speed - flatVy * flatVy)));
          sb.vy = flatVy;
          this.habitat.spawnParticles(sb.x, sb.y + 8, 10, "snow");
        }
      } else {
        // 平冰低摩擦：低坡雪球滚一段自然停下，高坡雪球狂飙横穿全屏！
        const drag = 0.76 + (sb.heightFactor || 0) * 0.21;
        sb.vx *= Math.pow(drag, dt);
        sb.vy *= Math.pow(0.84, dt);
        if (Math.hypot(sb.vx, sb.vy) < 28) {
          this.habitat.spawnParticles(sb.x, sb.y, 10, "snow");
          this.snowballs.splice(i, 1);
          continue;
        }
      }
      sb.x += sb.vx * dt;
      sb.y += sb.vy * dt;
      sb.rot += (sb.vx >= 0 ? 1 : -1) * dt * (4.5 + Math.hypot(sb.vx, sb.vy) * 0.012);
      if (Math.random() < dt * 16) {
        this.habitat.pushIceTrail(sb.x, sb.y + 8);
      }
      let hit = false;
      for (const pg of this.penguins) {
        if (!pg.isInteractable()) continue;
        if (Math.hypot(pg.x - sb.x, pg.y - 38 - sb.y) < 76 * this._getSceneScale(canvasW)) {
          pg.startSnowballRollOff(sb.vx, sb.vy);
          this.didGiantSnowballFlag = true;
          hit = true;
          break;
        }
      }
      if (hit || sb.age >= sb.life || sb.x < -120 || sb.x > canvasW + 140) {
        this.snowballs.splice(i, 1);
      }
    }

    // 更新冷幽默破皮靴动画
    for (let i = this.boots.length - 1; i >= 0; i--) {
      const b = this.boots[i];
      b.age += dt;
      b.t = Math.min(1, b.age / 0.62);
      b.x = b.sx + (b.ex - b.sx) * b.t;
      b.y = b.sy + (b.ey - b.sy) * b.t - Math.sin(b.t * Math.PI) * 110;
      if (b.age >= b.life) this.boots.splice(i, 1);
    }

    // 更新两只企鹅（传入同伴引用保持平时分开巡逻！）+ 双鹅冰面保龄球碰撞反弹
    this.penguins[0].update(
      dt,
      canvasW,
      canvasH,
      hole,
      (p, fished) => this._handlePenguinAte(p, canvasW, canvasH, propShow, fished),
      this.penguins[1]
    );
    this.penguins[1].update(
      dt,
      canvasW,
      canvasH,
      hole,
      (p, fished) => this._handlePenguinAte(p, canvasW, canvasH, propShow, fished),
      this.penguins[0]
    );
    const [a, b] = this.penguins;
    if (
      a.isInteractable() &&
      b.isInteractable() &&
      Math.hypot(a.x - b.x, a.y - b.y) < 58 * this._getSceneScale(canvasW)
    ) {
      if (a.state === "slide" && b.state !== "slide") {
        b.startSlide(a.vx * 0.85 || 280, a.vy * 0.55, true, 2.0);
        this.didSlideFlag = true;
        this.habitat.spawnParticles(b.x, b.y - 24, 8, "snow");
      } else if (b.state === "slide" && a.state !== "slide") {
        a.startSlide(b.vx * 0.85 || -280, b.vy * 0.55, true, 2.0);
        this.didSlideFlag = true;
        this.habitat.spawnParticles(a.x, a.y - 24, 8, "snow");
      }
    }
  }

  drawBackground(ctx, w, h) {
    this.habitat.drawBackground(ctx, w, h);
  }

  drawEntity(ctx, w, h) {
    const s = this._getSceneScale(w);
    const hole = this.habitat.getIceHoleMetrics();

    // 1. 方向 A 极光奇遇名场面：严格先从冰洞水面里冒出来（冰洞裁剪），再纵身跳到冰面上展示！
    if (this.auroraShow.active && this.auroraShow.phase !== "dive") {
      const img = this.sprites.auroraFinale;
      if (img && this.loaded.auroraFinale && img.naturalWidth) {
        const drawH = Math.min(h * 0.52, 284 * s);
        const drawW = drawH * (img.naturalWidth / img.naturalHeight);

        if (this.auroraShow.phase === "emerge") {
          const riseT = Math.min(1, this.auroraShow.timer / 0.65);
          const easeOut = 1 - Math.pow(1 - riseT, 2.6);
          const fx = hole.cx;
          const fy = hole.cy + hole.ry * 0.45 + (1 - easeOut) * drawH * 0.92;
          ctx.save();
          // 精准裁切在冰洞水面之上，真实演出「从冰洞水下冒出来」！
          ctx.beginPath();
          ctx.rect(0, 0, w, hole.cy + hole.ry * 0.52);
          ctx.clip();
          ctx.drawImage(img, fx - drawW * 0.5, fy - drawH * 0.92, drawW, drawH);
          ctx.restore();
        } else {
          const fx = this.auroraShow.x;
          const fy = this.auroraShow.y;
          const bob = this.auroraShow.phase === "showcase" ? Math.sin(this.habitat.time * 4.5) * 6 : 0;
          ctx.save();
          // 柔和极光背光与接地阴影
          const gg = ctx.createRadialGradient(fx, fy - drawH * 0.52, 16, fx, fy - drawH * 0.52, drawW * 0.72);
          gg.addColorStop(0, "rgba(116, 255, 224, 0.42)");
          gg.addColorStop(0.55, "rgba(154, 118, 255, 0.18)");
          gg.addColorStop(1, "rgba(116, 255, 224, 0)");
          ctx.fillStyle = gg;
          ctx.beginPath();
          ctx.arc(fx, fy - drawH * 0.52, drawW * 0.72, 0, Math.PI * 2);
          ctx.fill();
          ctx.drawImage(img, fx - drawW * 0.5, fy - drawH * 0.92 + bob, drawW, drawH);
          ctx.restore();
        }
      }
      return;
    }

    // 2. 冰面与空中飞跃的实拍银鱼
    if (this.loaded.fish) {
      const fw = 76 * s;
      const fh = fw * (this.sprites.fish.naturalHeight / this.sprites.fish.naturalWidth);
      for (const f of this.fishes) {
        ctx.save();
        const shScale = Math.max(0.35, 1 - (f.jumpZ || 0) / 240);
        ctx.fillStyle = "rgba(32, 74, 116, 0.28)";
        ctx.beginPath();
        ctx.ellipse(f.x, f.y + 4, fw * 0.42 * shScale, fh * 0.35 * shScale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.translate(f.x, f.y - (f.jumpZ || 0));
        ctx.rotate(f.rot);
        ctx.drawImage(this.sprites.fish, -fw * 0.5, -fh * 0.5, fw, fh);
        ctx.restore();
      }
    }

    // 3. 冰钓冷幽默杂物：湿漉漉破皮靴 & 复古自行车！
    for (const b of this.boots) {
      const isBike = b.kind === "bike";
      const key = isBike ? "bike" : "boot";
      if (!this.loaded[key]) continue;
      const img = this.sprites[key];
      const bw = (isBike ? 128 : 74) * s;
      const bh = bw * (img.naturalHeight / img.naturalWidth);
      const a = b.age > b.life - 0.6 ? Math.max(0, (b.life - b.age) / 0.6) : 1;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.drawImage(img, b.x - bw * 0.5, b.y - bh * 0.85, bw, bh);
      ctx.restore();
    }

    // 4. 冰钓水面红白浮标与丝滑钓线
    if (this.fishing.state === "waiting" || this.fishing.state === "biting") {
      const dip = this.fishing.state === "biting" ? Math.sin(this.habitat.time * 28) * 7 + 8 : Math.sin(this.habitat.time * 3.5) * 2.5;
      const bx = hole.cx;
      const by = hole.cy + dip;
      ctx.save();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(w - 28 * s, Math.max(40, hole.cy - 180 * s));
      ctx.quadraticCurveTo(bx + 24 * s, by - 75 * s, bx, by);
      ctx.stroke();

      ctx.fillStyle = "#e63946";
      ctx.beginPath();
      ctx.arc(bx, by - 4, 6.5 * s, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(bx, by - 4, 6.5 * s, 0, Math.PI);
      ctx.fill();

      if (this.fishing.state === "biting") {
        ctx.font = `800 ${Math.round(14 * s)}px "PingFang SC", sans-serif`;
        ctx.textAlign = "center";
        ctx.fillStyle = "#ffe45e";
        ctx.strokeStyle = "#18334c";
        ctx.lineWidth = 3.5;
        ctx.strokeText("咬钩啦！快点提竿！", bx, by - 26 * s);
        ctx.fillText("咬钩啦！快点提竿！", bx, by - 26 * s);
      }
      ctx.restore();
    }

    // 5. 按 Y 深度排序绘制一大一小两只奶企鹅
    const ordered = [...this.penguins].sort((a, b) => a.y - b.y);
    for (const pg of ordered) {
      pg.draw(ctx, w, this.lastIsNight);
    }

    // 6. 抛投中 / 滚落中的 3D 实拍雪球（带柔和地面阴影更立体！）
    if (this.loaded.propSnowball) {
      for (const sb of this.snowballs) {
        const sw = 54 * s * sb.scale;
        ctx.save();
        if (sb.mode === "throwArc") {
          ctx.fillStyle = "rgba(32, 72, 112, 0.22)";
          ctx.beginPath();
          ctx.ellipse(sb.x, sb.groundY, sw * 0.34, sw * 0.12, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.translate(sb.x, sb.y);
        ctx.rotate(sb.rot);
        ctx.drawImage(this.sprites.propSnowball, -sw * 0.5, -sw * 0.5, sw, sw);
        ctx.restore();
      }
    }

    // 7. 左侧雪坡按住蓄力搓大的 3D 雪球预览（实时提示高度重力势能！）
    if (this.snowballCharge.active && this.snowballCharge.holdTime >= 0.14 && this.loaded.propSnowball) {
      const sw = (46 + this.snowballCharge.power * 64) * s;
      const hf = this.snowballCharge.heightFactor ?? 0.5;
      ctx.save();
      ctx.translate(this.snowballCharge.x, this.snowballCharge.y);
      ctx.rotate(this.snowballCharge.power * 6);
      ctx.drawImage(this.sprites.propSnowball, -sw * 0.5, -sw * 0.5, sw, sw);
      ctx.restore();

      const lbl = hf >= 0.66 ? "❄️ 坡顶蓄力 · 极速俯冲！" : hf >= 0.34 ? "❄️ 坡腰蓄力 · 中速滚落" : "❄️ 坡脚蓄力 · 缓速滚出";
      ctx.save();
      ctx.font = `800 ${Math.round(12 * Math.max(0.85, s))}px "PingFang SC", sans-serif`;
      ctx.textAlign = "center";
      ctx.strokeStyle = "rgba(18, 40, 68, 0.84)";
      ctx.lineWidth = 3.5;
      ctx.strokeText(lbl, this.snowballCharge.x, this.snowballCharge.y - sw * 0.62 - 8);
      ctx.fillStyle = hf >= 0.66 ? "#ffe45e" : "#eaf7ff";
      ctx.fillText(lbl, this.snowballCharge.x, this.snowballCharge.y - sw * 0.62 - 8);
      ctx.restore();
    }
  }

  drawForeground(ctx, w, h) {
    this.habitat.drawForeground(ctx, w, h);

    // 直观「🐟 饱腹进度条」
    if (this.fullness > 0 && !this.auroraShow.active) {
      const s = this._getSceneScale(w);
      const pillW = Math.min(w * 0.62, 186 * Math.max(0.84, s));
      const pillH = 26;
      const px = (w - pillW) * 0.5;
      const py = h - 38;
      const ratio = Math.min(1, this.fullness / this.maxFullness);

      ctx.save();
      ctx.globalAlpha = this.fullnessBarFade * 0.94;
      ctx.fillStyle = this.lastIsNight ? "rgba(12, 26, 46, 0.78)" : "rgba(255, 253, 246, 0.86)";
      ctx.strokeStyle = ratio >= 1 ? "#63f5be" : "rgba(92, 152, 206, 0.42)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(px, py, pillW, pillH, 13);
      ctx.fill();
      ctx.stroke();

      ctx.font = `700 11.5px "PingFang SC", sans-serif`;
      ctx.fillStyle = this.lastIsNight ? "#eaf7ff" : "#2b4258";
      ctx.textAlign = "left";
      ctx.fillText(`🐟 饱腹 ${this.fullness}/${this.maxFullness}`, px + 10, py + 17);

      const barX = px + 84;
      const barW = pillW - 94;
      const barY = py + 9;
      const barH = 8;
      ctx.fillStyle = this.lastIsNight ? "rgba(255,255,255,0.16)" : "rgba(43, 66, 88, 0.14)";
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW, barH, 4);
      ctx.fill();

      const fillGrad = ctx.createLinearGradient(barX, barY, barX + barW, barY);
      if (ratio >= 1) {
        fillGrad.addColorStop(0, "#4ce8b2");
        fillGrad.addColorStop(1, "#a77bff");
      } else {
        fillGrad.addColorStop(0, "#48b8f0");
        fillGrad.addColorStop(1, "#66e3c4");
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
    const fw = 76 * s;
    const fh = fw * (this.sprites.fish.naturalHeight / this.sprites.fish.naturalWidth);
    ctx.save();
    ctx.translate(input.x, input.y);
    ctx.rotate(-0.18 + Math.sin(this.habitat.time * 4) * 0.06);
    ctx.drawImage(this.sprites.fish, -fw * 0.45, -fh * 0.5, fw, fh);
    ctx.restore();
  }

  drawTertiaryCursor(ctx, input) {
    if ((this.snowballCharge.active && this.snowballCharge.holdTime >= 0.16) || !this.loaded.propSnowball) return;
    const s = this._getSceneScale(this._lastCanvasW);
    const sw = 48 * s;
    ctx.save();
    ctx.translate(input.x, input.y);
    ctx.drawImage(this.sprites.propSnowball, -sw * 0.5, -sw * 0.5, sw, sw);
    ctx.restore();
  }

  drawQuaternaryCursor(ctx, input) {
    if (!this.loaded.rod) return;
    const s = this._getSceneScale(this._lastCanvasW);
    const rw = 112 * s;
    const rh = rw * (this.sprites.rod.naturalHeight / this.sprites.rod.naturalWidth);
    ctx.save();
    ctx.translate(input.x, input.y);
    ctx.rotate(this.fishing.state === "biting" ? -0.14 : 0);
    ctx.drawImage(this.sprites.rod, -rw * 0.82, -rh * 0.35, rw, rh);
    ctx.restore();
  }
}
