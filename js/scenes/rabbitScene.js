import { loadImageWithRetry } from "../imgLoader.js";

/**
 * 奶兔三叶草花田生态场景（Oryctolagus nailongus · NO. 04）：
 * - 100% 真实 3D 奶兔手办级多姿态贴图驱动（站立 / 凌空蹦跳 / 长耳垂地趴平 / 双手捂脸害羞 / 坐地抱啃胡萝卜）
 * - 搭配高清写实暖阳三叶草草地底图 (meadow-day.webp) + 丁达尔暖阳 + 月夜微光蒲公英飘舞
 * - 左下角鲜红野生小草莓（隐藏彩蛋双击热区）
 * - 专属副工具：新鲜大胡萝卜（点击投喂即刻坐地“咔嚓咔嚓”狂啃、按住悬空晃动可疯狂逗兔触发 4 秒奶龙原声大笑！）
 */

class MeadowHabitat {
  constructor() {
    this.bgImage = new Image();
    this.bgLoaded = false;
    loadImageWithRetry(this.bgImage, "assets/images/meadow-day.webp", {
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

    this.berryHover = false;
    this.berryGlow = 0;

    // 飘浮的花粉（白天）与微光蒲公英绒毛（月夜）
    this.dandelions = Array.from({ length: 18 }, (_, i) => ({
      u: (i * 0.173 + 0.04) % 1,
      v: (i * 0.241 + 0.08) % 0.85,
      r: 3 + (i % 3) * 1.4,
      spd: 0.012 + (i % 4) * 0.004,
      phase: i * 1.35,
    }));

    // 踩出的草地浅印、蹦跳扬起的三叶草微屑、啃胡萝卜飞溅的橘红碎屑
    this.grassPrints = [];
    this.particles = [];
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

  /** 左下角野生红草莓隐藏彩蛋热区（对齐裁切后的 meadow-day.webp） */
  getBerryHitCircle() {
    const p = this.uvToCanvas(0.236, 0.695);
    return { x: p.x, y: p.y, r: Math.min(this.drawRect.w, this.drawRect.h) * 0.052 };
  }

  /** 限制奶兔在开阔的三叶草坪中下舞台蹦跳 */
  clampToMeadow(x, y, canvasW, canvasH, margin = 80) {
    const uv = this.canvasToUV(x, y);
    let u = Math.max(0.18, Math.min(0.84, uv.u));
    let v = Math.max(0.56, Math.min(0.87, uv.v));
    // 尽量绕开红草莓正上方
    if (Math.hypot(u - 0.236, v - 0.695) < 0.075) {
      u = u >= 0.236 ? 0.31 : 0.16;
    }
    const p = this.uvToCanvas(u, v);
    return {
      x: Math.max(margin, Math.min(canvasW - margin, p.x)),
      y: Math.max(canvasH * 0.54, Math.min(canvasH - 34, p.y)),
    };
  }

  addGrassPrint(x, y, scale = 1) {
    this.grassPrints.push({ x, y, r: 10 * scale, age: 0, life: 7.5 });
    if (this.grassPrints.length > 65) this.grassPrints.shift();
  }

  spawnCloverBurst(x, y, count = 10) {
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * 0.12 - Math.random() * Math.PI * 0.76;
      const spd = 45 + Math.random() * 98;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 34,
        y: y + (Math.random() - 0.5) * 10,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        r: 2.2 + Math.random() * 3.0,
        age: 0,
        life: 0.55 + Math.random() * 0.35,
        color: Math.random() > 0.35 ? "#7CB63E" : "#D6E872",
      });
    }
  }

  spawnCarrotCrumbs(x, y, count = 6) {
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
      const spd = 42 + Math.random() * 88;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 10,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 16,
        r: 2.2 + Math.random() * 2.4,
        age: 0,
        life: 0.45 + Math.random() * 0.3,
        color: Math.random() > 0.25 ? "#FF8A2B" : "#FFBE5C",
      });
    }
  }

  update(dt, pointerX, pointerY) {
    this.time += dt;
    this.breezePhase = 0.5 + 0.5 * Math.sin(this.time * 0.68);
    this.nightMix += (this.targetNight - this.nightMix) * Math.min(1, dt * 4.5);

    const berry = this.getBerryHitCircle();
    this.berryHover = Math.hypot(pointerX - berry.x, pointerY - berry.y) <= berry.r;
    this.berryGlow += ((this.berryHover ? 1 : 0) - this.berryGlow) * Math.min(1, dt * 8);

    for (const d of this.dandelions) {
      d.u += d.spd * dt;
      if (d.u > 1.06) d.u = -0.06;
    }

    for (let i = this.grassPrints.length - 1; i >= 0; i--) {
      this.grassPrints[i].age += dt;
      if (this.grassPrints[i].age >= this.grassPrints[i].life) this.grassPrints.splice(i, 1);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 320 * dt;
      if (p.age >= p.life) this.particles.splice(i, 1);
    }
  }

  _computeCoverRect(w, h) {
    const imgW = this.bgLoaded ? this.bgImage.naturalWidth : 1228;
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
      g.addColorStop(0, "#a8c76c");
      g.addColorStop(1, "#4e7a2b");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }

    if (this.grassPrints.length > 0) {
      ctx.save();
      for (const gp of this.grassPrints) {
        const t = 1 - gp.age / gp.life;
        ctx.fillStyle = `rgba(34, 62, 16, ${t * t * 0.26})`;
        ctx.beginPath();
        ctx.ellipse(gp.x, gp.y, gp.r * 1.2, gp.r * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 野生红草莓悬停柔和微光提示
    if (this.berryGlow > 0.02) {
      const b = this.getBerryHitCircle();
      ctx.save();
      const rg = ctx.createRadialGradient(b.x, b.y, 4, b.x, b.y, b.r * 1.45);
      rg.addColorStop(0, `rgba(255, 244, 198, ${0.46 * this.berryGlow})`);
      rg.addColorStop(1, "rgba(255, 244, 198, 0)");
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * 1.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawForegroundLighting(ctx, w, h) {
    if (this.particles.length > 0) {
      ctx.save();
      for (const p of this.particles) {
        ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 白昼暖阳微光与漂浮花粉
    const dayAlpha = Math.max(0, 1 - this.nightMix * 1.2);
    if (dayAlpha > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const sun = ctx.createRadialGradient(w * 0.34, h * 0.14, 12, w * 0.38, h * 0.24, w * 0.56);
      sun.addColorStop(0, `rgba(255, 250, 208, ${0.18 * dayAlpha})`);
      sun.addColorStop(1, "rgba(255, 250, 208, 0)");
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, w, h);

      for (const d of this.dandelions) {
        const px = d.u * w;
        const py = (d.v + Math.sin(this.time * 1.1 + d.phase) * 0.03) * h;
        const a = (0.28 + 0.22 * Math.sin(this.time * 1.8 + d.phase)) * dayAlpha;
        ctx.fillStyle = `rgba(255, 252, 224, ${a})`;
        ctx.beginPath();
        ctx.arc(px, py, d.r * 0.52, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 月夜温柔草坪月光 + 漂浮微光蒲公英绒毛！
    if (this.nightMix > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = `rgba(42, 72, 108, ${this.nightMix * 0.74})`;
      ctx.fillRect(0, 0, w, h);

      ctx.globalCompositeOperation = "source-over";
      const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.24, w * 0.5, h * 0.5, w * 0.74);
      vig.addColorStop(0, "rgba(8, 16, 28, 0)");
      vig.addColorStop(1, `rgba(6, 12, 24, ${this.nightMix * 0.44})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);

      // 随夜风悠然飘过的微光蒲公英绒伞
      ctx.globalCompositeOperation = "screen";
      for (const d of this.dandelions) {
        const px = d.u * w;
        const py = (d.v + Math.sin(this.time * 0.95 + d.phase) * 0.04) * h;
        const glow = (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(this.time * 1.6 + d.phase))) * this.nightMix;

        const rg = ctx.createRadialGradient(px, py, 0.5, px, py, d.r * 3.8);
        rg.addColorStop(0, `rgba(242, 252, 255, ${glow * 0.85})`);
        rg.addColorStop(0.45, `rgba(182, 228, 255, ${glow * 0.35})`);
        rg.addColorStop(1, "rgba(150, 210, 255, 0)");
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(px, py, d.r * 3.8, 0, Math.PI * 2);
        ctx.fill();

        // 精致的小蒲公英绒丝十字点缀
        ctx.strokeStyle = `rgba(255, 255, 255, ${glow * 0.65})`;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - 2, py + d.r * 1.6);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}

/**
 * 真实 3D 5 态驱动奶兔实体（Oryctolagus nailongus）
 */
class NaiRabbit {
  constructor(habitat, audio) {
    this.habitat = habitat;
    this.audio = audio;

    // 加载全部 5 张高精抠图 3D 奶兔原图（总计仅 74 KB！）
    this.sprites = {};
    const names = ["idle", "hop", "lie", "shy", "carrot"];
    for (const n of names) {
      const img = new Image();
      img.src = `assets/images/rabbit-${n}.webp`;
      this.sprites[n] = img;
    }

    this.x = 520;
    this.y = 435;
    this.targetX = null;
    this.targetY = null;

    this.sizeLevel = 5;
    this.plumpLevel = 5;

    // 原图 5 张均面向左侧 (-1)，支持丝滑水平翻转面向右侧 (+1)
    this.facing = -1;
    this.facingScale = -1;

    // 状态机: idle | hopping | petted | shy | eating | teasing | nightSleep
    this.state = "idle";
    this.stateTimer = 0;
    this.idleNextAction = 3.2;

    this.time = 0;
    this.jumpHeight = 0;
    this.hopPhase = 0;
    this.crunchTimer = 0;
    this.shyDuration = 1.9;

    // 软胶弹性物理弹簧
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
    if (this.state === "hopping" || this.state === "teasing") return "hop";
    if (this.state === "petted" || this.state === "nightSleep") return "lie";
    if (this.state === "shy") return "shy";
    if (this.state === "eating") return "carrot";
    return "idle";
  }

  getBodyCenter(s) {
    const isLying = this.state === "petted" || this.state === "nightSleep";
    return {
      x: this.x,
      y: this.y - (isLying ? 44 : 92) * s - this.jumpHeight * s,
    };
  }

  hitTestBody(px, py, canvasW) {
    const s = this.getScale(canvasW);
    const isLying = this.state === "petted" || this.state === "nightSleep";
    const c = this.getBodyCenter(s);
    const rx = (isLying ? 96 : 68) * s;
    const ry = (isLying ? 56 : 102) * s;
    const dx = (px - c.x) / rx;
    const dy = (py - c.y) / ry;
    return dx * dx + dy * dy <= 1.05;
  }

  onPoke(px, py, canvasW) {
    const now = performance.now();
    this.recentPokes.push(now);
    this.recentPokes = this.recentPokes.filter((t) => now - t < 1600);

    this.squishVx += 2.6;
    this.squishVy -= 2.8;

    // 轻戳脸颊/圆肚皮 -> 切入超可爱的「双手捂脸害羞歪头态」!
    if (this.state !== "eating") {
      this.state = "shy";
      this.stateTimer = 0;
      this.targetX = null;
      this.targetY = null;
      this.jumpHeight = 0;
      if (this.soundCd <= 0) {
        this.audio.playRabbitSqueak();
        this.soundCd = 0.42;
      }
    }

    return this.recentPokes.length >= 3 ? 22 : 7;
  }

  startEatCarrot() {
    this.state = "eating";
    this.stateTimer = 0;
    this.crunchTimer = 0.1;
    this.targetX = null;
    this.targetY = null;
    this.jumpHeight = 0;
    this.squishVx += 1.8;
    this.squishVy -= 2.0;
    this.audio.playCarrotCrunch();
  }

  hopTo(px, py, canvasW, canvasH, isUserGuided = false) {
    if (this.state === "eating") return;
    const clamped = this.habitat.clampToMeadow(px, py, canvasW, canvasH);
    if (Math.hypot(clamped.x - this.x, clamped.y - this.y) > 26) {
      this.targetX = clamped.x;
      this.targetY = clamped.y;
      if (Math.abs(clamped.x - this.x) > 8) {
        this.facing = clamped.x >= this.x ? 1 : -1;
      }
      this.state = "hopping";
      this.stateTimer = 0;
      this.hopPhase = 0;
      if (isUserGuided) {
        this.audio.playRabbitHop();
        this.habitat.spawnCloverBurst(this.x, this.y, 7);
      }
    }
  }

  update(dt, input, carrots, canvasW, canvasH, isNight) {
    let provGain = 0;
    const s = this.getScale(canvasW);
    this.time += dt;
    this.stateTimer += dt;
    this.soundCd = Math.max(0, this.soundCd - dt);

    // 丝滑水平转身
    this.facingScale += (this.facing - this.facingScale) * Math.min(1, dt * 11);

    // 果冻软胶回弹弹簧
    const k = 150;
    const damp = 12.5;
    this.squishVx += ((1 - this.squishX) * k - this.squishVx * damp) * dt;
    this.squishVy += ((1 - this.squishY) * k - this.squishVy * damp) * dt;
    this.squishX += this.squishVx * dt;
    this.squishY += this.squishVy * dt;

    const bodyC = this.getBodyCenter(s);

    // === 状态：坐地双手抱啃大胡萝卜（“咔嚓咔嚓”碎屑四溅！）===
    if (this.state === "eating") {
      this.crunchTimer -= dt;
      this.tilt = Math.sin(this.time * 14) * 0.035;
      if (this.crunchTimer <= 0) {
        this.crunchTimer = 0.34 + Math.random() * 0.14;
        this.audio.playCarrotCrunch();
        this.squishVx += 1.25;
        this.squishVy -= 1.35;
        this.habitat.spawnCarrotCrumbs(this.x + this.facing * 26 * s, this.y - 102 * s, 5);
      }
      if (this.stateTimer > 2.65) {
        this.state = "idle";
        this.stateTimer = 0;
        this.audio.playRabbitSqueak();
      }
      return provGain;
    }

    // === 副工具：按住大胡萝卜悬空在奶兔头顶/眼前晃（疯狂逗兔连环起跳！）===
    const isTeasing =
      input.tool === "secondary" &&
      input.down &&
      input.active &&
      input.y < this.y - 75 * s &&
      Math.hypot(input.x - this.x, input.y - bodyC.y) < 250 * s;

    if (isTeasing) {
      this.state = "teasing";
      this.facing = input.x >= this.x ? 1 : -1;
      const prevSin = Math.sin(this.hopPhase);
      this.hopPhase += dt * 11.5;
      const curSin = Math.sin(this.hopPhase);
      this.jumpHeight = Math.abs(curSin) * 46;
      this.tilt = Math.sin(this.hopPhase) * 0.08;
      if (prevSin * curSin <= 0) {
        this.audio.playRabbitHop();
        this.squishVx += 1.8;
        this.squishVy -= 2.1;
        this.habitat.spawnCloverBurst(this.x, this.y, 4);
      }
      const next = this.habitat.clampToMeadow(
        this.x + (input.x - this.x) * Math.min(1, dt * 2.5),
        this.y,
        canvasW,
        canvasH
      );
      this.x = next.x;
      provGain += dt * 36;
      return provGain;
    } else if (this.state === "teasing") {
      this.jumpHeight = 0;
      this.state = "idle";
    }

    // === 写实人手长按轻抚 -> 瞬间切入「长耳垂地趴平撒娇态」! ===
    const onBody = input.active && this.hitTestBody(input.x, input.y, canvasW);
    if (input.tool === "primary" && input.down && onBody) {
      if (this.state !== "petted") {
        this.state = "petted";
        this.stateTimer = 0;
        this.squishVx += 2.2;
        this.squishVy -= 2.4;
        if (this.soundCd <= 0) {
          this.audio.playRabbitSqueak();
          this.soundCd = 0.7;
        }
      }
      this.targetX = null;
      this.jumpHeight += (0 - this.jumpHeight) * Math.min(1, dt * 16);
      this.squishX += (1.09 - this.squishX) * Math.min(1, dt * 10);
      this.squishY += (0.87 - this.squishY) * Math.min(1, dt * 10);
      this.tilt = Math.sin(this.time * 5) * 0.02;

      if (input.speed > 560) {
        provGain += dt * 38;
      } else if (this.soundCd <= 0 && Math.random() < dt * 1.1) {
        this.audio.playRabbitSqueak();
        this.soundCd = 1.4;
      }
      return provGain;
    } else if (this.state === "petted") {
      this.state = "idle";
      this.stateTimer = 0;
      this.squishVy += 1.6;
    }

    // === 害羞捂脸歪头态保持 ~1.9 秒 ===
    if (this.state === "shy") {
      this.tilt = Math.sin(this.time * 4.2) * 0.065;
      if (this.stateTimer > this.shyDuration) {
        this.state = "idle";
        this.stateTimer = 0;
      }
      return provGain;
    }

    // === 追逐草地上丢下的新鲜大胡萝卜！===
    if (carrots.length > 0) {
      const targetC = carrots[0];
      const dx = targetC.x - this.x;
      if (Math.abs(dx) > 10) this.facing = dx >= 0 ? 1 : -1;
      const dist = Math.hypot(targetC.x - this.x, targetC.y - this.y);
      if (dist > 44 * s) {
        this.targetX = targetC.x;
        this.targetY = targetC.y;
        this.state = "hopping";
      } else {
        carrots.shift();
        this.startEatCarrot();
        return provGain;
      }
    }

    // === 凌空抛物线蹦跳移动（切换真实 3D 蹦跳姿态！）===
    if (this.state === "hopping" && this.targetX !== null && this.targetY !== null) {
      const dx = this.targetX - this.x;
      const dy = this.targetY - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 10) {
        this.targetX = null;
        this.targetY = null;
        this.jumpHeight = 0;
        this.state = "idle";
        this.stateTimer = 0;
        this.squishVx += 2.2;
        this.squishVy -= 2.4;
        this.habitat.addGrassPrint(this.x, this.y, s);
        this.habitat.spawnCloverBurst(this.x, this.y, 6);
      } else {
        const speed = (isNight ? 105 : 172) * s;
        const step = Math.min(dist, speed * dt);
        const cl = this.habitat.clampToMeadow(
          this.x + (dx / dist) * step,
          this.y + (dy / dist) * step,
          canvasW,
          canvasH
        );
        this.x = cl.x;
        this.y = cl.y;
        const prevSin = Math.sin(this.hopPhase);
        this.hopPhase += dt * 9.5;
        const curSin = Math.sin(this.hopPhase);
        this.jumpHeight = Math.abs(curSin) * 44;
        this.tilt = (curSin >= 0 ? -0.06 : 0.06) * this.facingScale;
        if (prevSin * curSin <= 0) {
          this.audio.playRabbitHop();
          this.squishVx += 1.6;
          this.squishVy -= 1.8;
          this.habitat.addGrassPrint(this.x, this.y, s);
          this.habitat.spawnCloverBurst(this.x, this.y, 4);
        }
      }
      return provGain;
    }

    // === 闲暇呼吸、月夜自动垂耳趴睡 & 自主轻跳 ===
    this.jumpHeight += (0 - this.jumpHeight) * Math.min(1, dt * 14);
    this.tilt += (0 - this.tilt) * Math.min(1, dt * 8);

    if (isNight && this.stateTimer > 2.2 && !input.active) {
      this.state = "nightSleep";
      return provGain;
    } else if (this.state === "nightSleep" && (!isNight || input.active)) {
      this.state = "idle";
      this.stateTimer = 0;
    }

    this.state = "idle";
    this.idleNextAction -= dt;
    if (this.idleNextAction <= 0) {
      this.idleNextAction = isNight ? 6.5 + Math.random() * 5 : 3.6 + Math.random() * 4.5;
      if (!isNight || Math.random() < 0.28) {
        const nx = this.x + (Math.random() > 0.5 ? 1 : -1) * (75 + Math.random() * 145) * s;
        const ny = this.y + (Math.random() - 0.5) * 50 * s;
        this.hopTo(nx, ny, canvasW, canvasH, false);
      }
    }

    return provGain;
  }

  /** 绘制真实 3D 奶兔手办级精灵 + 动态草地落地影 + 软体果冻形变 */
  draw(ctx, canvasW) {
    const s = this.getScale(canvasW);
    const plump = this.getPlumpFactor();
    const poseKey = this.getCurrentPoseKey();
    const img = this.sprites[poseKey];
    const isLying = poseKey === "lie";
    const breath = Math.sin(this.time * (this.state === "nightSleep" ? 1.6 : 2.7)) * 0.018;
    const liftY = this.jumpHeight * s;

    ctx.save();
    ctx.translate(this.x, this.y);

    // 1. 贴合三叶草坪日光方向的真实柔和落地投影（凌空起跳时自然收小变淡）
    const airFactor = Math.max(0.45, 1 - this.jumpHeight / 105);
    const shRx = (isLying ? 96 : 64) * s * plump * airFactor;
    const shRy = (isLying ? 26 : 19) * s * airFactor;
    ctx.save();
    ctx.translate(8 * s, 4 * s);
    const sg = ctx.createRadialGradient(0, 0, 8 * s, 0, 0, shRx);
    sg.addColorStop(0, `rgba(22, 42, 12, ${0.46 * airFactor})`);
    sg.addColorStop(0.65, `rgba(22, 42, 12, ${0.18 * airFactor})`);
    sg.addColorStop(1, "rgba(22, 42, 12, 0)");
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(0, 0, shRx, shRy, 0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. 3D 奶兔主体（原图朝左，故按 -facingScale 水平翻转实现丝滑左右转身！）
    ctx.save();
    ctx.translate(0, -liftY);
    ctx.rotate(this.tilt);
    ctx.scale(-this.facingScale * this.squishX * plump * (1 + breath), this.squishY * (1 - breath));

    if (img && img.complete && img.naturalWidth > 0) {
      const targetH = (isLying ? 116 : 206) * s;
      const aspect = img.naturalWidth / img.naturalHeight;
      const drawW = targetH * aspect;
      const drawH = targetH;
      ctx.drawImage(img, -drawW * 0.5, -drawH * 0.96, drawW, drawH);
    }

    ctx.restore();
    ctx.restore();
  }
}

/**
 * 奶兔三叶草花田完整场景
 */
export class RabbitScene {
  constructor(audio) {
    this.id = "rabbit";
    this.audio = audio;
    this.habitat = new MeadowHabitat();
    this.rabbit = new NaiRabbit(this.habitat, audio);
    this.carrots = [];
    this.lastBerryTap = 0;

    this.meta = {
      tag: "NAI FIELD GUIDE · NO. 04",
      name: "奶兔",
      latin: "Oryctolagus nailongus",
      desc: "栖息于暖阳三叶草花田。手办级奶黄软胶身躯配粉红长耳与脏脏褐灰小爪，自带 5 种超萌真实 3D 姿态切换。",
      tips: [
        { label: "揉背 / 戳害羞：", text: "按住轻抚它会顺滑切进「垂耳趴平撒娇态」软软回弹；轻戳圆肚皮会触发「双手捂脸害羞歪头态」！" },
        { label: "点草地蹦跳：", text: "点击空三叶草坪，它会切进「凌空蹦跳态」噗嗒噗嗒蹦过去。" },
        { label: "胡萝卜 / 逗兔：", text: "切到胡萝卜工具点击投喂，立刻坐地双手抱啃“咔嚓咔嚓”掉碎屑；按住悬空晃动会急得连环起跳抢食！" },
        { label: "月夜蒲公英：", text: "点右上角月亮切夜晚，微光蒲公英绒毛漫天飘舞，奶兔自动垂耳趴地打盹。" },
      ],
      warn: "景观奇遇：点击左下角鲜红野草莓会滚出爆汁大草莓让奶兔追啃；悬空逗兔或连戳可触发破防爆笑。",
      sizeTitle: "奶兔体格",
      scaleLabel: "体格",
      plumpLabel: "圆滚",
      secondaryToolLabel: "新鲜大胡萝卜投喂与逗兔模式",
      secondaryToolTitle: "投喂胡萝卜 / 逗兔",
      photoCaption: "奶兔 Oryctolagus nailongus · 三叶草花田生态",
      photoLaughCaption: "奶兔 · 罕见第四面墙破功实录",
      dayTag: "CLOVER MEADOW",
      nightTag: "DANDELION NIGHT",
    };
  }

  init(w, h) {
    this.rabbit.setPosition(w * 0.54, h * 0.74);
  }

  onResize(prevW, prevH, w, h) {
    if (prevW > 0 && prevH > 0) {
      this.rabbit.setPosition((this.rabbit.x / prevW) * w, (this.rabbit.y / prevH) * h);
      for (const c of this.carrots) {
        c.x = (c.x / prevW) * w;
        c.y = (c.y / prevH) * h;
      }
    }
  }

  setNightMode(isNight) {
    this.habitat.setNightMode(isNight);
  }

  setSizeParams(scaleLevel, plumpLevel) {
    this.rabbit.sizeLevel = scaleLevel;
    this.rabbit.plumpLevel = plumpLevel;
  }

  getSizeParams() {
    return { scale: this.rabbit.sizeLevel, plump: this.rabbit.plumpLevel };
  }

  onToolChange() {}

  getEntityPosition() {
    return { x: this.rabbit.x, y: this.rabbit.y - 24 };
  }

  isHoveringEasterHotspot() {
    return this.habitat.berryHover;
  }

  getAmbienceMetric() {
    return this.habitat.breezePhase;
  }

  spawnEasterBurst(x, y, isStart) {
    this.habitat.spawnCloverBurst(x, y, isStart ? 20 : 14);
    if (!isStart) {
      this.audio.playRabbitHop();
    }
  }

  onPointerDown(p, input, canvasW, canvasH, easterEgg, propShow) {
    // 左下角野生红草莓：弹出一颗圆滚滚红草莓滚到草地上，奶兔蹦过去追啃！
    const berry = this.habitat.getBerryHitCircle();
    if (Math.hypot(p.x - berry.x, p.y - berry.y) <= berry.r * 1.2) {
      if (easterEgg.active) return;
      const res = propShow?.trigger("rabbit", berry.x, berry.y, canvasW, canvasH, {
        x: this.rabbit.x,
        y: this.rabbit.y,
      });
      this.audio.playRabbitSqueak();
      if (res) {
        this.rabbit.hopTo(res.focusX, res.focusY, canvasW, canvasH, true);
      }
      return;
    }

    if (easterEgg.active) return;

    if (input.tool === "primary") {
      if (this.rabbit.hitTestBody(p.x, p.y, canvasW)) {
        const gain = this.rabbit.onPoke(p.x, p.y, canvasW);
        easterEgg.addProvocation(gain, this.rabbit.x, this.rabbit.y - 18, (bx, by, start) =>
          this.spawnEasterBurst(bx, by, start)
        );
      } else {
        this.rabbit.hopTo(p.x, p.y, canvasW, canvasH, true);
      }
    } else if (input.tool === "secondary") {
      const s = this.rabbit.getScale(canvasW);
      // 直接递到奶兔身边 -> 立刻坐地抱啃大胡萝卜！点在草地 -> 放下胡萝卜吸引它蹦过去啃；点在它头顶空中 -> 悬空逗兔不放下
      if (this.rabbit.hitTestBody(p.x, p.y, canvasW)) {
        this.rabbit.startEatCarrot();
      } else if (p.y >= this.rabbit.y - 75 * s) {
        const drop = this.habitat.clampToMeadow(p.x, p.y, canvasW, canvasH, 64);
        this.carrots.push({ x: drop.x, y: drop.y, rot: (Math.random() - 0.5) * 0.7 });
        if (this.carrots.length > 4) this.carrots.shift();
        this.audio.playSeedDrop();
      }
    }
  }

  onPointerMove() {}

  onKeyAction(canvasW, easterEgg) {
    if (!easterEgg.active) {
      const gain = this.rabbit.onPoke(this.rabbit.x, this.rabbit.y - 80, canvasW);
      easterEgg.addProvocation(gain, this.rabbit.x, this.rabbit.y - 18, (bx, by, start) =>
        this.spawnEasterBurst(bx, by, start)
      );
    }
  }

  update(dt, input, canvasW, canvasH, isNight, easterEgg) {
    this.habitat.update(dt, input.x, input.y);
    if (!easterEgg.active) {
      const provGain = this.rabbit.update(dt, input, this.carrots, canvasW, canvasH, isNight);
      if (provGain > 0) {
        easterEgg.addProvocation(provGain, this.rabbit.x, this.rabbit.y - 18, (bx, by, start) =>
          this.spawnEasterBurst(bx, by, start)
        );
      }
    }
  }

  drawBackground(ctx, w, h) {
    this.habitat.drawBackground(ctx, w, h);

    for (const c of this.carrots) {
      this._drawCarrotGraphic(ctx, c.x, c.y, 0.82, c.rot, true);
    }
  }

  drawEntity(ctx, w) {
    this.rabbit.draw(ctx, w);
  }

  drawSecondaryCursor(ctx, input) {
    // 奶兔正双手抱啃胡萝卜时自动隐藏光标上的重复胡萝卜
    if (this.rabbit.state === "eating") return;
    const tilt = input.down ? -0.35 : -0.14;
    this._drawCarrotGraphic(ctx, input.x, input.y, 1.08, tilt, false);
  }

  /** 绘制鲜亮圆润 3D 橘红大胡萝卜（带嫩绿叶子与柔和阴影） */
  _drawCarrotGraphic(ctx, x, y, scale, rot, onGround) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(scale, scale);

    // 投影
    ctx.save();
    ctx.translate(onGround ? 4 : 10, onGround ? 6 : 14);
    ctx.fillStyle = "rgba(26, 48, 14, 0.26)";
    ctx.beginPath();
    ctx.ellipse(2, 2, 22, 8, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 翠绿三瓣萝卜缨子
    const leaves = [
      { ang: -0.95, len: 16 },
      { ang: -0.5, len: 19 },
      { ang: -0.05, len: 15 },
    ];
    for (const lf of leaves) {
      ctx.save();
      ctx.translate(14, -10);
      ctx.rotate(lf.ang);
      ctx.fillStyle = "#59B338";
      ctx.beginPath();
      ctx.ellipse(lf.len * 0.5, 0, lf.len * 0.55, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 饱满橘红胡萝卜本体
    const cGrad = ctx.createLinearGradient(-20, 14, 16, -12);
    cGrad.addColorStop(0, "#E05A14");
    cGrad.addColorStop(0.5, "#FF7F24");
    cGrad.addColorStop(1, "#FFA642");
    ctx.fillStyle = cGrad;
    ctx.beginPath();
    ctx.moveTo(-22, 16);
    ctx.quadraticCurveTo(-8, -6, 12, -16);
    ctx.quadraticCurveTo(22, -14, 18, -4);
    ctx.quadraticCurveTo(2, 14, -22, 16);
    ctx.closePath();
    ctx.fill();

    // 萝卜表面可爱小横纹
    ctx.strokeStyle = "rgba(176, 62, 12, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(4, -8);
    ctx.lineTo(10, -2);
    ctx.moveTo(-4, 0);
    ctx.lineTo(1, 5);
    ctx.moveTo(-11, 7);
    ctx.lineTo(-7, 10);
    ctx.stroke();

    ctx.restore();
  }

  drawForeground(ctx, w, h) {
    this.habitat.drawForegroundLighting(ctx, w, h);
  }
}
