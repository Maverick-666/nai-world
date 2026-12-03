import { loadImageWithRetry } from "../imgLoader.js";

/**
 * 双奶企鹅南极冰原生态场景（Aptenodytes nailongus · NO. 10）：
 * - 实拍微缩南极浮冰：左侧晶蓝缓坡雪道 + 中央光滑反光浮冰面 + 右侧清澈圆形冰窟窿
 * - 日夜双实拍底图无缝渐变：白天晴雪冰原（glacier-day.webp）↔ 夜晚绚丽绿紫极光极夜（glacier-night.webp）
 * - 一大一小双奶企鹅群居物理：低摩擦冰面肚皮滑行（碰撞触发保龄球连锁打滑！）、扎进冰洞潜水叼鱼、滚进 3D 大雪球！
 * - 满编 4 道具全实拍级贴图（零五毛自绘特效）：
 *   1. ✋ 极地绒手套 (primary)：摸头撒娇 / 冰面轻推打滑保龄
 *   2. 🐟 冰鲜银小鱼 (secondary)：丢冰面双鹅肚皮滑行抢鱼 / 丢冰洞潜水叼鱼 / 悬空逗鹅
 *   3. ❄️ 实心雪球 (tertiary)：轻点砸雪花 / 按住冰面搓大雪球滚出 3D「企鹅大雪球」
 *   4. 🎣 极地小冰钓竿 (quaternary)：甩竿进冰洞钓出银鱼或破皮靴，双鹅凑洞口排排站盯浮标
 * - 直观「喂饱进度条」+ 方向 A 极光夜隐藏奇遇：双企鹅合作从极光冰洞顶出 3D 发光极光大冰鱼！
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
    const rimFront = this.uvToCanvas(0.705, 0.805);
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

  /** 限制企鹅在左侧冰坡底至中央平整浮冰面活动（手机/电脑自适应边距，避开直接走入冰洞） */
  clampToIce(x, y, canvasW, canvasH, margin = 56) {
    const safeM = Math.min(margin, canvasW * 0.12);
    const uv = this.canvasToUV(x, y);
    const u = Math.max(0.13, Math.min(0.66, uv.u));
    const v = Math.max(0.60, Math.min(0.91, uv.v));
    const p = this.uvToCanvas(u, v);
    return {
      x: Math.max(safeM, Math.min(canvasW - safeM, p.x)),
      y: Math.max(canvasH * 0.58, Math.min(canvasH - 20, p.y)),
    };
  }

  spawnRipple(x, y, maxR = 46, color = "rgba(185, 246, 255, 0.85)") {
    this.ripples.push({ x, y, r: 6, maxR, age: 0, life: 0.75, color });
  }

  pushIceTrail(x, y) {
    this.iceTrails.push({ x, y, age: 0, life: 0.55 });
    if (this.iceTrails.length > 36) this.iceTrails.shift();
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
        text = i % 2 === 0 ? "?" : "!";
        color = "#FFF8DE";
        gravity = -22;
      }
      this.particles.push({
        x: x + (Math.random() - 0.5) * 20,
        y: y + (Math.random() - 0.5) * 14,
        vx: Math.cos(ang) * spd * (text ? 0.35 : 1),
        vy: text ? -(32 + Math.random() * 32) : Math.sin(ang) * spd - 35,
        r: 2.8 + Math.random() * 4.2,
        age: 0,
        life: text ? 1.05 : 0.52 + Math.random() * 0.38,
        color,
        text,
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
      rp.r += ((rp.maxR - rp.r) * dt * 4.2);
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
        const a = Math.max(0, 1 - tr.age / tr.life) * 0.42;
        ctx.fillStyle = `rgba(255, 255, 255, ${a})`;
        ctx.beginPath();
        ctx.ellipse(tr.x, tr.y, 9, 2.8, 0, 0, Math.PI * 2);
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
    // 柔和小雪花飘落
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

    // 互动粒子（雪屑 / 水花 / 极光星尘 / 表情符号）
    for (const p of this.particles) {
      const a = Math.max(0, 1 - p.age / p.life);
      ctx.globalAlpha = a;
      if (p.text) {
        ctx.font = "800 18px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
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

    // idle | waddle | slide | happy | eat | diveIn | underwater | diveOut | snowball | tease | watchHole
    this.state = "idle";
    this.stateTimer = 0;
    this.phase = Math.random() * Math.PI * 2;
    this.strollTimer = 2.0 + Math.random() * 2.5;
    this.jumpZ = 0;
    this.jumpVz = 0;
    this.squash = 1;
    this.rollAngle = 0;
    this.pendingHoleDive = false;
    this.soundCd = 0;
  }

  getMetrics(canvasW) {
    const baseScale = Math.min(1.10, Math.max(0.46, canvasW / 920));
    const sizeMult = 0.78 + this.scaleParam * 0.046;
    const plumpMult = 0.88 + this.plumpParam * 0.028;
    const baseH = 196 * this.roleScale * baseScale * sizeMult;
    return { baseScale, sizeMult, plumpMult, baseH };
  }

  hitTest(px, py, canvasW) {
    if (this.state === "underwater" || this.state === "diveIn" || this.state === "diveOut") return false;
    const { baseH } = this.getMetrics(canvasW);
    const cy = this.y - baseH * 0.45 - this.jumpZ;
    const rx = baseH * (this.state === "slide" ? 0.62 : 0.44);
    const ry = baseH * (this.state === "slide" ? 0.34 : 0.48);
    const dx = (px - this.x) / rx;
    const dy = (py - cy) / ry;
    return dx * dx + dy * dy <= 1.25;
  }

  startSlide(vx, vy, playSound = true) {
    this.state = "slide";
    this.stateTimer = 1.25;
    this.vx = vx;
    this.vy = vy;
    if (Math.abs(vx) > 8) this.facing = vx >= 0 ? 1 : -1;
    this.squash = 1.12;
    if (playSound && this.soundCd <= 0) {
      if (this.audio?.playIceSlide) this.audio.playIceSlide();
      this.soundCd = 0.45;
    }
  }

  startSnowballRoll(vx, vy) {
    this.state = "snowball";
    this.stateTimer = 2.5;
    this.vx = vx;
    this.vy = vy;
    this.rollAngle = 0;
    this.squash = 1.15;
    this.habitat.spawnParticles(this.x, this.y - 36, 14, "snow");
    if (this.audio?.playSnowPoof) this.audio.playSnowPoof(true);
    if (this.audio?.playPenguinChirp) this.audio.playPenguinChirp(false);
  }

  startEat(onAteCallback = null) {
    this.state = "eat";
    this.stateTimer = 1.55;
    this.vx = 0;
    this.vy = 0;
    this.jumpVz = 140;
    this.squash = 1.14;
    this.habitat.spawnParticles(this.x, this.y - 50, 7, "happy");
    if (this.audio?.playPenguinChirp) this.audio.playPenguinChirp(true);
    if (onAteCallback) onAteCallback(this);
  }

  startHoleDive(hole) {
    this.state = "diveIn";
    this.stateTimer = 0.46;
    this.pendingHoleDive = false;
    this.diveStartX = this.x;
    this.diveStartY = this.y;
    this.diveHoleX = hole.cx;
    this.diveHoleY = hole.cy;
    this.facing = 1;
    if (this.audio?.playPenguinChirp) this.audio.playPenguinChirp(true);
  }

  update(dt, canvasW, canvasH, hole, onFishAte) {
    this.phase += dt * 4.5;
    this.soundCd = Math.max(0, this.soundCd - dt);
    this.squash += (1 - this.squash) * Math.min(1, dt * 10);

    if (this.jumpZ > 0 || this.jumpVz !== 0) {
      this.jumpZ += this.jumpVz * dt;
      this.jumpVz -= 780 * dt;
      if (this.jumpZ <= 0) {
        this.jumpZ = 0;
        this.jumpVz = 0;
        this.squash = 0.88;
      }
    }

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
        this.startEat(onFishAte);
      }
      return;
    }

    if (this.state === "snowball") {
      this.stateTimer -= dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      const fric = Math.pow(0.28, dt);
      this.vx *= fric;
      this.vy *= fric;
      this.rollAngle += this.vx * dt * 0.015;
      const c = this.habitat.clampToIce(this.x, this.y, canvasW, canvasH);
      if (Math.abs(c.x - this.x) > 1) this.vx *= -0.55;
      if (Math.abs(c.y - this.y) > 1) this.vy *= -0.55;
      this.x = c.x;
      this.y = c.y;
      if (Math.hypot(this.vx, this.vy) > 40 && Math.random() < dt * 14) {
        this.habitat.pushIceTrail(this.x, this.y + 4);
      }
      if (this.stateTimer <= 0) {
        this.habitat.spawnParticles(this.x, this.y - 48, 18, "snow");
        if (this.audio?.playSnowPoof) this.audio.playSnowPoof(false);
        this.state = "idle";
        this.jumpVz = 165;
        this.squash = 1.15;
      }
      return;
    }

    if (this.state === "slide") {
      this.stateTimer -= dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      const fric = Math.pow(0.22, dt);
      this.vx *= fric;
      this.vy *= fric;
      const c = this.habitat.clampToIce(this.x, this.y, canvasW, canvasH);
      if (Math.abs(c.x - this.x) > 1) this.vx *= -0.45;
      if (Math.abs(c.y - this.y) > 1) this.vy *= -0.45;
      this.x = c.x;
      this.y = c.y;
      const spd = Math.hypot(this.vx, this.vy);
      if (spd > 36 && Math.random() < dt * 18) {
        this.habitat.pushIceTrail(this.x, this.y + 2);
      }
      if (this.stateTimer <= 0 || spd < 22) {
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

    if (this.state === "tease") {
      this.stateTimer -= dt;
      if (this.jumpZ <= 0.5 && Math.random() < dt * 3.8) {
        this.jumpVz = 185;
      }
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
        const spd = this.pendingHoleDive ? 180 : 108;
        this.facing = dx >= 0 ? 1 : -1;
        this.x += (dx / d) * Math.min(d, spd * dt);
        this.y += (dy / d) * Math.min(d, spd * dt);
      } else {
        this.x = this.targetX;
        this.y = this.targetY;
        if (this.pendingHoleDive) {
          this.startHoleDive(hole);
        } else if (this.state === "watchHole") {
          this.facing = 1; // 面向右侧冰洞紧盯浮标！
        } else {
          this.state = "idle";
          this.strollTimer = 2.4 + Math.random() * 3.2;
        }
      }
      return;
    }

    // 自然呆萌摇摆巡逻
    this.strollTimer -= dt;
    if (this.strollTimer <= 0) {
      this.strollTimer = 3.2 + Math.random() * 3.5;
      const u = 0.19 + Math.random() * 0.42;
      const v = 0.64 + Math.random() * 0.22;
      const p = this.habitat.clampToIce(
        this.habitat.uvToCanvas(u, v).x,
        this.habitat.uvToCanvas(u, v).y,
        canvasW,
        canvasH
      );
      this.targetX = p.x;
      this.targetY = p.y;
      this.state = "waddle";
    }
  }

  draw(ctx, canvasW, isNight) {
    if (this.state === "underwater") return;

    let pose = "idle";
    if (this.state === "slide" || this.state === "diveIn" || this.state === "diveOut") pose = "slide";
    else if (this.state === "happy") pose = "happy";
    else if (this.state === "eat") pose = "eat";
    else if (this.state === "snowball") pose = "snowball";

    const img = this.loaded[pose] ? this.sprites[pose] : this.sprites.idle;
    if (!img || !img.naturalWidth) return;

    const { plumpMult, baseH } = this.getMetrics(canvasW);
    let drawH = baseH;
    if (pose === "slide") drawH = baseH * 0.62;
    else if (pose === "snowball") drawH = baseH * 1.06;

    const drawW = drawH * (img.naturalWidth / img.naturalHeight);
    // penguin-slide 原图朝右 (+1)；其余姿态原图略朝左 (-1)
    const naturalFacing = pose === "slide" ? 1 : -1;
    const flipX = pose === "snowball" ? 1 : this.facing === naturalFacing ? 1 : -1;

    const waddleRock =
      this.state === "waddle"
        ? Math.sin(this.phase * 2.1) * 0.11
        : this.state === "happy"
          ? Math.sin(this.phase * 1.8) * 0.055
          : this.state === "eat"
            ? Math.sin(this.phase * 2.6) * 0.04
            : this.state === "snowball"
              ? this.rollAngle
              : Math.sin(this.phase * 0.6) * 0.016;
    const waddleBob = this.state === "waddle" ? Math.abs(Math.sin(this.phase * 2.1)) * 5 : 0;
    const breath = 1 + Math.sin(this.phase * 0.6) * 0.016;

    ctx.save();
    // 冰面接触投影
    const shScale = Math.max(0.38, 1 - this.jumpZ / 220);
    const sg = ctx.createRadialGradient(this.x, this.y + 4, 6, this.x, this.y + 4, drawW * 0.44 * shScale);
    sg.addColorStop(0, isNight ? "rgba(8, 22, 46, 0.50)" : "rgba(38, 86, 134, 0.30)");
    sg.addColorStop(1, "rgba(38, 86, 134, 0)");
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + 4, drawW * 0.44 * shScale, drawW * 0.14 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(this.x, this.y - this.jumpZ - waddleBob);
    ctx.rotate(waddleRock);
    ctx.scale(flipX * plumpMult * (2 - this.squash), this.squash * breath);
    const anchorY = pose === "snowball" ? 0.88 : pose === "slide" ? 0.86 : 0.94;
    ctx.drawImage(img, -drawW * 0.5, -drawH * anchorY, drawW, drawH);
    ctx.restore();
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

    // 地面/空中真实 3D 银小鱼列表
    this.fishes = [];
    // 滚雪球蓄力与飞行状态
    this.snowballCharge = { active: false, x: 0, y: 0, startX: 0, startY: 0, power: 0, holdTime: 0 };
    this.snowballs = [];
    // 冰钓状态机：idle | casting | waiting | biting | reeling
    this.fishing = {
      state: "idle",
      timer: 0,
      bobberX: 0,
      bobberY: 0,
      catchItem: null, // "fish" | "boot"
    };
    // 钓上来的冷幽默破皮靴展示
    this.boots = [];

    // 直观「喂饱进度条」+ 方向 A 极光奇遇演出
    this.fullness = 0;
    this.maxFullness = 4;
    this.fullnessBarFade = 0;
    this.auroraShow = {
      active: false,
      phase: "idle", // "dive" | "reveal"
      timer: 0,
      originX: 0,
      originY: 0,
    };

    // 图鉴状态标记（供 main.js pollSpeciesStates 轻量捕捉）
    this.didSlideFlag = false;
    this.didSnowballFlag = false;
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
        { label: "✋ 极地绒手套：", text: "轻抚脑门歪头贴翅撒娇；快速轻推它们会在冰面打滑漂移，撞到同伴还会连锁滑倒！" },
        { label: "🐟 冰鲜银小鱼：", text: "丢到冰面看双鹅趴肚皮高速冲刺抢鱼，丢进右侧冰洞还能一头扎进水里潜水叼鱼！" },
        { label: "❄️ 实心雪球：", text: "轻点扔雪球砸头抖雪花；按住冰面来回搓大雪球松手滚过去，能把企鹅整只裹进 3D 大雪球！" },
        { label: "🎣 极地小冰钓竿：", text: "轻点右侧冰洞甩竿，双企鹅会排排站盯浮标——浮标下沉时快点提竿，说不定会钓起神奇东西！" },
      ],
      warn: "",
      secondaryToolLabel: "冰鲜银小鱼投喂模式",
      secondaryToolTitle: "冰鲜银小鱼（丢冰面滑行抢鱼 / 丢冰洞潜水 / 悬空逗鹅）",
      tertiaryToolLabel: "实心雪球滚球模式",
      tertiaryToolTitle: "实心雪球（轻点砸雪 / 按住冰面搓大雪球裹企鹅！）",
      quaternaryToolLabel: "极地小冰钓竿模式",
      quaternaryToolTitle: "极地小冰钓竿（点冰洞甩竿钓鱼 / 浮标下沉提竿）",
      sizeTitle: "双奶企鹅体格",
      scaleLabel: "体型",
      plumpLabel: "圆润",
      dayTag: "南极晴雪",
      nightTag: "极光极夜",
      photoCaption: "南极浮冰上形影不离的双奶企鹅",
      photoLaughCaption: "冰面打滑 · 双企鹅陀螺爆笑名场面",
    };
  }

  init(canvasW, canvasH) {
    this._lastCanvasW = canvasW;
    this._lastCanvasH = canvasH;
    this.habitat.update(0.016, canvasW, canvasH);
    const p1 = this.habitat.clampToIce(canvasW * 0.34, canvasH * 0.76, canvasW, canvasH);
    const p2 = this.habitat.clampToIce(canvasW * 0.50, canvasH * 0.80, canvasW, canvasH);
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
      const c = this.habitat.clampToIce(pg.x, pg.y, newW, newH);
      pg.x = c.x;
      pg.y = c.y;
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

  _handlePenguinAte(pg, canvasW, canvasH, propShow) {
    this.didEatFlag = true;
    this.fullness = Math.min(this.maxFullness, this.fullness + 1);
    this.fullnessBarFade = 1;

    // 方向 A 极光奇遇：极光夜 + 喂饱进度条满 4/4 → 双企鹅钻进极光冰洞合作顶出 3D 发光极光大冰鱼！
    if (this.lastIsNight && this.fullness >= this.maxFullness && !this.auroraShow.active) {
      this._triggerAuroraFinale(canvasW, canvasH, propShow);
    }
  }

  _triggerAuroraFinale(canvasW, canvasH, propShow) {
    const hole = this.habitat.getIceHoleMetrics();
    this.auroraShow = {
      active: true,
      phase: "dive",
      timer: 0,
      originX: hole.cx,
      originY: hole.cy,
    };
    this.fishing.state = "idle";
    this.fishes = [];
    for (const pg of this.penguins) {
      pg.startHoleDive(hole);
    }
    this.habitat.spawnParticles(hole.cx, hole.cy - 20, 22, "aurora");
    if (propShow) {
      propShow.trigger("penguin", hole.cx, hole.cy - 40, canvasW, canvasH, {
        bannerText: "🌌 极光冰洞大丰收！",
      });
    }
  }

  _spawnFishDrop(tx, ty, canvasW, canvasH) {
    const hole = this.habitat.getIceHoleMetrics();
    const inHole = this.habitat.isPointInIceHole(tx, ty, 1.25);
    if (inHole) {
      this.habitat.spawnRipple(hole.cx, hole.cy, hole.rx * 0.86);
      this.habitat.spawnParticles(hole.cx, hole.cy, 12, "splash");
      if (this.audio?.playWaterSplash) this.audio.playWaterSplash();
      // 派最近的一只空闲企鹅奔向冰洞边跳水捞鱼！
      const candidate =
        this.penguins.find((p) => p.state === "idle" || p.state === "waddle" || p.state === "watchHole") ||
        this.penguins[0];
      if (candidate && candidate.state !== "underwater" && candidate.state !== "diveIn") {
        candidate.pendingHoleDive = true;
        candidate.targetX = hole.rimLeftX;
        candidate.targetY = hole.rimLeftY;
        candidate.state = "waddle";
      }
      return;
    }

    const land = this.habitat.clampToIce(tx, ty, canvasW, canvasH, 48);
    this.fishes.push({
      x: land.x,
      y: land.y,
      vx: (Math.random() - 0.5) * 120,
      vy: (Math.random() - 0.5) * 35,
      rot: (Math.random() - 0.5) * 0.4,
      jumpZ: 42,
      jumpVz: 110,
      age: 0,
    });
    if (this.fishes.length > 5) this.fishes.shift();
    if (this.audio?.playLikePop) this.audio.playLikePop(3);

    // 触发双企鹅肚皮滑行冲刺抢鱼！
    for (const pg of this.penguins) {
      if (pg.state === "idle" || pg.state === "waddle" || pg.state === "watchHole") {
        const dx = land.x - pg.x;
        const dy = land.y - pg.y;
        const d = Math.hypot(dx, dy) || 1;
        const spd = Math.min(340, Math.max(195, d * 1.45));
        pg.startSlide((dx / d) * spd, (dy / d) * spd, pg.id === "big");
        this.didSlideFlag = true;
      }
    }
  }

  _launchSnowball(sx, sy, tx, ty, power, canvasW, canvasH) {
    const dx = tx - sx;
    const dy = ty - sy;
    const d = Math.hypot(dx, dy);
    let vx, vy;
    const isBig = power >= 0.42;
    if (d < 36) {
      // 点击直接砸向最近企鹅（移动端超友好！）
      const targetPg = this.penguins[0];
      const pdx = targetPg.x - sx;
      const pdy = targetPg.y - 30 - sy;
      const pd = Math.hypot(pdx, pdy) || 1;
      vx = (pdx / pd) * (isBig ? 340 : 420);
      vy = (pdy / pd) * (isBig ? 220 : 280);
    } else {
      const spd = isBig ? 350 : 430;
      vx = (dx / d) * spd;
      vy = (dy / d) * spd;
    }
    this.snowballs.push({
      x: sx,
      y: sy,
      vx,
      vy,
      isBig,
      scale: isBig ? 1.15 + power * 0.65 : 0.72,
      rot: 0,
      age: 0,
      life: 1.85,
    });
    if (this.audio?.playSnowPoof) this.audio.playSnowPoof(isBig);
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

      // 两只企鹅立刻凑到冰窟窿边排排站盯浮标！
      const spots = [
        this.habitat.clampToIce(hole.rimLeftX - 8, hole.rimLeftY - 12, canvasW, canvasH),
        this.habitat.clampToIce(hole.rimLeftX - 58, hole.rimLeftY + 34, canvasW, canvasH),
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

    // 78% 钓起新鲜大银鱼（两只立刻滑过去狂吃 + 加饱腹条！），22% 钓起冷幽默破皮靴！
    const gotBoot = Math.random() < 0.22 && !(this.lastIsNight && this.fullness >= this.maxFullness - 1);
    if (gotBoot) {
      const land = this.habitat.clampToIce(hole.rimLeftX - 42, hole.rimLeftY + 18, canvasW, canvasH);
      this.boots.push({
        sx: hole.cx,
        sy: hole.cy,
        ex: land.x,
        ey: land.y,
        x: hole.cx,
        y: hole.cy,
        t: 0,
        age: 0,
        life: 3.4,
      });
      for (const pg of this.penguins) {
        if (pg.state === "watchHole" || pg.state === "idle") {
          pg.state = "idle";
          pg.jumpVz = 135;
          this.habitat.spawnParticles(pg.x, pg.y - 68, 4, "confused");
        }
      }
      if (this.audio?.playPenguinChirp) this.audio.playPenguinChirp(false);
    } else {
      const land = this.habitat.clampToIce(hole.rimLeftX - 46, hole.rimLeftY + 14, canvasW, canvasH);
      this._spawnFishDrop(land.x, land.y, canvasW, canvasH);
    }
  }

  onPointerDown(p, input, canvasW, canvasH, easterEgg, propShow) {
    if (easterEgg.active || this.auroraShow.active) return;

    if (input.tool === "secondary") {
      // 点击冰面/冰洞直接投喂写实 3D 银小鱼
      this._spawnFishDrop(p.x, p.y, canvasW, canvasH);
      return;
    }

    if (input.tool === "tertiary") {
      // 开始按住冰面搓雪球（松手短按 = 轻扔小雪球；按住搓动 = 滚大雪球裹企鹅！）
      this.snowballCharge = {
        active: true,
        x: p.x,
        y: p.y,
        startX: p.x,
        startY: p.y,
        power: 0,
        holdTime: 0,
      };
      return;
    }

    if (input.tool === "quaternary") {
      this._handleFishingTap(canvasW, canvasH, propShow);
      return;
    }

    // 工具 1：极地绒手套点击企鹅 -> 撒娇或轻戳打滑
    for (const pg of this.penguins) {
      if (pg.hitTest(p.x, p.y, canvasW)) {
        if (pg.state === "snowball") {
          pg.stateTimer = 0.05;
          return;
        }
        pg.state = "happy";
        pg.stateTimer = 1.1;
        pg.squash = 0.88;
        this.didPetFlag = true;
        this.habitat.spawnParticles(pg.x, pg.y - 58, 6, "happy");
        if (this.audio?.playPenguinChirp) this.audio.playPenguinChirp(true);
        easterEgg.addProvocation(12, pg.x, pg.y - 40);
        return;
      }
    }
  }

  onPointerMove(p, input, canvasW, canvasH, dist, easterEgg) {
    if (easterEgg.active || this.auroraShow.active) return;

    if (input.tool === "tertiary" && this.snowballCharge.active && input.down) {
      this.snowballCharge.x = p.x;
      this.snowballCharge.y = p.y;
      // 搓动距离加速雪球膨胀！
      this.snowballCharge.power = Math.min(1, this.snowballCharge.power + dist * 0.0042);
      return;
    }

    if (input.tool === "primary" && input.down) {
      for (const pg of this.penguins) {
        if (pg.hitTest(p.x, p.y, canvasW)) {
          if (input.speed > 420 && pg.state !== "slide" && pg.state !== "snowball") {
            // 冰面快速轻推 -> 企鹅脚滑整只肚皮漂移滑出去！
            const vx = Math.max(-420, Math.min(420, (p.x - input.lastX) * 24));
            const vy = Math.max(-180, Math.min(180, (p.y - input.lastY) * 18));
            pg.startSlide(vx || pg.facing * 260, vy);
            this.didSlideFlag = true;
            easterEgg.addProvocation(24, pg.x, pg.y - 40);
          } else if (pg.state !== "slide" && pg.state !== "snowball") {
            pg.state = "happy";
            pg.stateTimer = 0.75;
            this.didPetFlag = true;
            if (Math.random() < 0.08) this.habitat.spawnParticles(pg.x, pg.y - 62, 2, "happy");
          }
        }
      }
    }
  }

  onKeyAction(canvasW, easterEgg) {
    if (easterEgg.active || this.auroraShow.active) return;
    const pg = this.penguins[0];
    pg.startSlide(pg.facing * 280, 0);
    this.didSlideFlag = true;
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

    // 已经喂满 4/4 后再切到极光极夜时，极光渐亮完成立刻自动触发极光冰洞大丰收！
    if (isNight && this.habitat.nightMix > 0.72 && this.fullness >= this.maxFullness && !this.auroraShow.active && !easterEgg.active) {
      this._triggerAuroraFinale(canvasW, canvasH, propShow);
      return;
    }

    // 方向 A 极光奇遇演出推进
    if (this.auroraShow.active) {
      this.auroraShow.timer += dt;
      if (this.auroraShow.phase === "dive") {
        for (const pg of this.penguins) {
          pg.update(dt, canvasW, canvasH, hole, null);
        }
        if (this.auroraShow.timer >= 1.15) {
          this.auroraShow.phase = "reveal";
          this.auroraShow.timer = 0;
          this.habitat.spawnRipple(hole.cx, hole.cy, hole.rx * 1.15, "rgba(118, 255, 212, 0.92)");
          this.habitat.spawnParticles(hole.cx, hole.cy - 30, 28, "aurora");
          if (this.audio?.playWaterSplash) this.audio.playWaterSplash();
        }
      } else {
        if (Math.random() < dt * 7) {
          this.habitat.spawnParticles(
            hole.cx + (Math.random() - 0.5) * 140,
            hole.cy - 80 - Math.random() * 80,
            1,
            "aurora"
          );
        }
        if (this.auroraShow.timer >= 4.4) {
          this.auroraShow.active = false;
          this.fullness = 0; // 重置饱腹条以便下次重玩
          const l1 = this.habitat.clampToIce(canvasW * 0.36, canvasH * 0.76, canvasW, canvasH);
          const l2 = this.habitat.clampToIce(canvasW * 0.52, canvasH * 0.80, canvasW, canvasH);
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

    // 悬空高举小鱼逗双企鹅 → 蹦跳够不到 & 积累破防大笑！
    if (input.tool === "secondary" && input.active && input.down && input.y < canvasH * 0.52) {
      for (const pg of this.penguins) {
        if (pg.state === "idle" || pg.state === "waddle" || pg.state === "tease") {
          pg.state = "tease";
          pg.stateTimer = 0.25;
          pg.facing = input.x >= pg.x ? 1 : -1;
        }
      }
      easterEgg.addProvocation(dt * 38, this.penguins[0].x, this.penguins[0].y - 50);
    }

    // 搓雪球按住蓄力 & 松手发射
    if (this.snowballCharge.active) {
      if (input.down && input.tool === "tertiary") {
        this.snowballCharge.holdTime += dt;
        this.snowballCharge.power = Math.min(1, this.snowballCharge.power + dt * 0.52);
        if (this.snowballCharge.power > 0.2 && Math.random() < dt * 10) {
          this.habitat.spawnParticles(this.snowballCharge.x, this.snowballCharge.y, 1, "snow");
        }
      } else {
        // 松手发射！自动瞄向距离最近的一只企鹅或按拖动方向滚出
        const nearest = this.penguins.reduce((best, cur) =>
          Math.hypot(cur.x - this.snowballCharge.x, cur.y - this.snowballCharge.y) <
          Math.hypot(best.x - this.snowballCharge.x, best.y - this.snowballCharge.y)
            ? cur
            : best
        );
        const targetX = this.snowballCharge.power >= 0.35 ? nearest.x : this.snowballCharge.x;
        const targetY = this.snowballCharge.power >= 0.35 ? nearest.y - 25 : this.snowballCharge.y;
        this._launchSnowball(
          this.snowballCharge.x,
          this.snowballCharge.y,
          targetX,
          targetY,
          this.snowballCharge.power,
          canvasW,
          canvasH
        );
        this.snowballCharge.active = false;
      }
    }

    // 冰钓浮标状态推进
    if (this.fishing.state === "waiting") {
      this.fishing.timer -= dt;
      if (this.fishing.timer <= 0) {
        this.fishing.state = "biting";
        this.fishing.timer = 1.85; // 1.85s 内点屏幕秒提竿，超时也会自动帮提防手机卡顿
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

    // 更新冰面银鱼与企鹅吃鱼检测
    for (let i = this.fishes.length - 1; i >= 0; i--) {
      const f = this.fishes[i];
      f.age += dt;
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
      const c = this.habitat.clampToIce(f.x, f.y, canvasW, canvasH, 42);
      f.x = c.x;
      f.y = c.y;

      let eaten = false;
      for (const pg of this.penguins) {
        if (pg.state === "underwater" || pg.state === "diveIn" || pg.state === "snowball") continue;
        if (Math.hypot(pg.x - f.x, pg.y - f.y) < 58 * this._getSceneScale(canvasW)) {
          pg.startEat((p) => this._handlePenguinAte(p, canvasW, canvasH, propShow));
          eaten = true;
          break;
        }
      }
      if (eaten || f.age > 14) this.fishes.splice(i, 1);
    }

    // 更新滚动/飞行雪球并碰撞包裹企鹅成 3D 大雪球！
    for (let i = this.snowballs.length - 1; i >= 0; i--) {
      const sb = this.snowballs[i];
      sb.age += dt;
      sb.x += sb.vx * dt;
      sb.y += sb.vy * dt;
      sb.rot += sb.vx * dt * 0.025;
      let hit = false;
      for (const pg of this.penguins) {
        if (pg.state === "underwater" || pg.state === "diveIn" || pg.state === "snowball") continue;
        if (Math.hypot(pg.x - sb.x, pg.y - 36 - sb.y) < 62 * this._getSceneScale(canvasW)) {
          if (sb.isBig) {
            pg.startSnowballRoll(sb.vx * 0.58, sb.vy * 0.45);
            this.didSnowballFlag = true;
          } else {
            this.habitat.spawnParticles(pg.x, pg.y - 68, 12, "snow");
            pg.startSlide(sb.vx * 0.45, sb.vy * 0.25);
            this.didSnowballFlag = true;
            if (this.audio?.playSnowPoof) this.audio.playSnowPoof(false);
          }
          hit = true;
          break;
        }
      }
      if (hit || sb.age >= sb.life || sb.x < -80 || sb.x > canvasW + 80) {
        this.snowballs.splice(i, 1);
      }
    }

    // 更新冷幽默破皮靴动画
    for (let i = this.boots.length - 1; i >= 0; i--) {
      const b = this.boots[i];
      b.age += dt;
      b.t = Math.min(1, b.age / 0.52);
      b.x = b.sx + (b.ex - b.sx) * b.t;
      b.y = b.sy + (b.ey - b.sy) * b.t - Math.sin(b.t * Math.PI) * 95;
      if (b.age >= b.life) this.boots.splice(i, 1);
    }

    // 更新两只企鹅 + 双鹅冰面保龄球碰撞反弹！
    for (const pg of this.penguins) {
      pg.update(dt, canvasW, canvasH, hole, (p) => this._handlePenguinAte(p, canvasW, canvasH, propShow));
    }
    const [a, b] = this.penguins;
    if (
      a.state !== "underwater" &&
      b.state !== "underwater" &&
      Math.hypot(a.x - b.x, a.y - b.y) < 56 * this._getSceneScale(canvasW)
    ) {
      if ((a.state === "slide" || a.state === "snowball") && b.state !== "slide" && b.state !== "snowball") {
        b.startSlide(a.vx * 0.78 || 180, a.vy * 0.5);
        this.didSlideFlag = true;
        this.habitat.spawnParticles(b.x, b.y - 24, 6, "snow");
      } else if ((b.state === "slide" || b.state === "snowball") && a.state !== "slide" && a.state !== "snowball") {
        a.startSlide(b.vx * 0.78 || -180, b.vy * 0.5);
        this.didSlideFlag = true;
        this.habitat.spawnParticles(a.x, a.y - 24, 6, "snow");
      }
    }
  }

  drawBackground(ctx, w, h) {
    this.habitat.drawBackground(ctx, w, h);
  }

  drawEntity(ctx, w, h) {
    const s = this._getSceneScale(w);
    const hole = this.habitat.getIceHoleMetrics();

    // 1. 方向 A 极光奇遇名场面：双企鹅合作从冰洞顶出 3D 发光极光大冰鱼！
    if (this.auroraShow.active && this.auroraShow.phase === "reveal") {
      const img = this.sprites.auroraFinale;
      if (img && this.loaded.auroraFinale && img.naturalWidth) {
        const riseT = Math.min(1, this.auroraShow.timer / 0.55);
        const easeOut = 1 - Math.pow(1 - riseT, 3);
        const bob = Math.sin(this.habitat.time * 4.5) * 6;
        const drawH = Math.min(h * 0.54, 290 * s);
        const drawW = drawH * (img.naturalWidth / img.naturalHeight);
        const fx = w * 0.56;
        const fy = h * 0.78 + (1 - easeOut) * 140 + bob;

        // 柔和极光背光光晕
        ctx.save();
        const gg = ctx.createRadialGradient(fx, fy - drawH * 0.52, 16, fx, fy - drawH * 0.52, drawW * 0.72);
        gg.addColorStop(0, "rgba(116, 255, 224, 0.42)");
        gg.addColorStop(0.55, "rgba(154, 118, 255, 0.18)");
        gg.addColorStop(1, "rgba(116, 255, 224, 0)");
        ctx.fillStyle = gg;
        ctx.beginPath();
        ctx.arc(fx, fy - drawH * 0.52, drawW * 0.72, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(img, fx - drawW * 0.5, fy - drawH * 0.92, drawW, drawH);
        ctx.restore();
      }
      return;
    }

    // 2. 冰面实拍银鱼
    if (this.loaded.fish) {
      const fw = 76 * s;
      const fh = fw * (this.sprites.fish.naturalHeight / this.sprites.fish.naturalWidth);
      for (const f of this.fishes) {
        ctx.save();
        ctx.fillStyle = "rgba(32, 74, 116, 0.28)";
        ctx.beginPath();
        ctx.ellipse(f.x, f.y + 4, fw * 0.42, fh * 0.35, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.translate(f.x, f.y - f.jumpZ);
        ctx.rotate(f.rot);
        ctx.drawImage(this.sprites.fish, -fw * 0.5, -fh * 0.5, fw, fh);
        ctx.restore();
      }
    }

    // 3. 冷幽默破皮靴
    if (this.loaded.boot) {
      const bw = 72 * s;
      const bh = bw * (this.sprites.boot.naturalHeight / this.sprites.boot.naturalWidth);
      for (const b of this.boots) {
        const a = b.age > b.life - 0.6 ? Math.max(0, (b.life - b.age) / 0.6) : 1;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.drawImage(this.sprites.boot, b.x - bw * 0.5, b.y - bh * 0.85, bw, bh);
        ctx.restore();
      }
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

      // 红白浮标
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

    // 5. 按 Y 深度排序绘制一大一小两只奶企鹅（近遮远自然纵深）
    const ordered = [...this.penguins].sort((a, b) => a.y - b.y);
    for (const pg of ordered) {
      pg.draw(ctx, w, this.lastIsNight);
    }

    // 6. 滚出/飞行中的 3D 实拍雪球
    if (this.loaded.propSnowball) {
      for (const sb of this.snowballs) {
        const sw = 54 * s * sb.scale;
        ctx.save();
        ctx.translate(sb.x, sb.y);
        ctx.rotate(sb.rot);
        ctx.drawImage(this.sprites.propSnowball, -sw * 0.5, -sw * 0.5, sw, sw);
        ctx.restore();
      }
    }

    // 7. 正在冰面按住搓大的 3D 雪球预览
    if (this.snowballCharge.active && this.loaded.propSnowball) {
      const sw = (44 + this.snowballCharge.power * 58) * s;
      ctx.save();
      ctx.translate(this.snowballCharge.x, this.snowballCharge.y);
      ctx.rotate(this.snowballCharge.power * 6);
      ctx.drawImage(this.sprites.propSnowball, -sw * 0.5, -sw * 0.5, sw, sw);
      ctx.restore();
    }
  }

  drawForeground(ctx, w, h) {
    this.habitat.drawForeground(ctx, w, h);

    // 直观「🐟 喂饱进度条」（仅在喂食后浮现，置于底部居中上方，手机/电脑绝不遮挡顶部按钮！）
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

      // 标签 + 进度槽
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
    if (this.snowballCharge.active || !this.loaded.propSnowball) return;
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
    // 锚点对准浮标/竿尖，方便手机电脑一眼瞄准冰窟窿！
    ctx.drawImage(this.sprites.rod, -rw * 0.82, -rh * 0.35, rw, rh);
    ctx.restore();
  }
}
