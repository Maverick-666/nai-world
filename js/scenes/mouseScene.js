import { loadImageWithRetry } from "../imgLoader.js";

/**
 * 奶鼠法式暖阳厨房墙角生态场景（Mus nailongus · NO. 06）：
 * - 观察箱首张室内微缩实拍场景：蜂蜜色复古实木地板 + 右后方踢脚线《猫和老鼠》经典圆拱形小老鼠洞 + 左下角鲜红樱桃番茄（双击彩蛋热区）
 * - 6 态真实 3D 奶鼠手办级贴图驱动：
 *   待机捂肚 (idle) / 小短腿飞奔 (run) / 揉肚眯眼撒娇 (happy) / 鼓腮狂啃瑞士大奶酪 (cheese) / 惊恐抱头 (scared) / 洞口扒爪探头偷看 (peek)
 * - 豪华双专属互动道具：
 *   1. 🧀 经典带孔瑞士大奶酪 (secondary)：投喂或放地板引它出洞飞奔狂啃；按住悬空晃动逗鼠起跳抢奶酪触发奶龙大笑
 *   2. 🔔 猫咪小铃铛 (tertiary)：点击/摇晃发出清脆“叮铃铃”声假装猫来了！吓得奶鼠抱头炸毛一溜烟钻进拱形老鼠洞探头偷看，在洞口狂摇触发奶龙大笑
 */

function createSeededRandom(seed = 6060) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

class KitchenHabitat {
  constructor() {
    this.bgImage = new Image();
    this.bgLoaded = false;
    loadImageWithRetry(this.bgImage, "assets/images/kitchen-day.webp", {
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

    this.tomatoHover = false;
    this.tomatoGlow = 0;

    // 地板奔跑微尘、飞溅奶酪碎屑、铃铛声波光环
    this.particles = [];
    this.soundRings = [];

    const rand = createSeededRandom(6188);
    this.dustMotes = Array.from({ length: 22 }, () => ({
      u: rand(),
      v: 0.08 + rand() * 0.72,
      r: 1.2 + rand() * 1.4,
      spd: 0.008 + rand() * 0.009,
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

  /** 左下角新鲜小红樱桃番茄双击彩蛋热区（精准对齐 kitchen-day.webp） */
  getTomatoHitCircle() {
    const p = this.uvToCanvas(0.252, 0.742);
    return { x: p.x, y: p.y, r: Math.min(this.drawRect.w, this.drawRect.h) * 0.056 };
  }

  /** 右后方踢脚线圆拱形小老鼠洞的精准几何坐标（用于奶鼠钻洞与洞口扒爪探头！） */
  getMouseHoleMetrics() {
    const floor = this.uvToCanvas(0.761, 0.672);
    const holeW = this.drawRect.w * 0.116;
    const holeH = this.drawRect.h * 0.215;
    return {
      cx: floor.x,
      floorY: floor.y,
      w: holeW,
      h: holeH,
      entranceX: floor.x - this.drawRect.w * 0.02,
      entranceY: floor.y + this.drawRect.h * 0.045,
    };
  }

  /** 限制奶鼠在复古蜂蜜色实木地板平面上奔跑（绕开樱桃番茄） */
  clampToFloor(x, y, canvasW, canvasH, margin = 76) {
    const uv = this.canvasToUV(x, y);
    let u = Math.max(0.14, Math.min(0.88, uv.u));
    let v = Math.max(0.68, Math.min(0.92, uv.v));
    if (Math.hypot(u - 0.252, v - 0.742) < 0.088) {
      u = u >= 0.252 ? 0.34 : 0.16;
    }
    const p = this.uvToCanvas(u, v);
    return {
      x: Math.max(margin, Math.min(canvasW - margin, p.x)),
      y: Math.max(canvasH * 0.66, Math.min(canvasH - 28, p.y)),
    };
  }

  spawnParticles(x, y, count = 8, mode = "dust") {
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * 0.12 - Math.random() * Math.PI * 0.76;
      const spd = 40 + Math.random() * 96;
      const color =
        mode === "cheese"
          ? Math.random() > 0.3
            ? "#FFD53D"
            : "#F4AE1E"
          : Math.random() > 0.4
          ? "#F5E2B8"
          : "#D8BA88";
      this.particles.push({
        x: x + (Math.random() - 0.5) * 26,
        y: y + (Math.random() - 0.5) * 10,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 14,
        r: (mode === "cheese" ? 2.6 : 2.1) + Math.random() * 2.4,
        age: 0,
        life: 0.45 + Math.random() * 0.35,
        color,
      });
    }
  }

  spawnBellRing(x, y) {
    this.soundRings.push({ x, y, r: 12, maxR: 118, age: 0, life: 0.52 });
    if (this.soundRings.length > 8) this.soundRings.shift();
  }

  update(dt, pointerX, pointerY) {
    this.time += dt;
    this.breezePhase = 0.5 + 0.5 * Math.sin(this.time * 0.52);
    this.nightMix += (this.targetNight - this.nightMix) * Math.min(1, dt * 4.5);

    const tom = this.getTomatoHitCircle();
    this.tomatoHover = Math.hypot(pointerX - tom.x, pointerY - tom.y) <= tom.r;
    this.tomatoGlow += ((this.tomatoHover ? 1 : 0) - this.tomatoGlow) * Math.min(1, dt * 8);

    for (const m of this.dustMotes) {
      m.u += m.spd * dt;
      if (m.u > 1.06) m.u = -0.06;
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 320 * dt;
      if (p.age >= p.life) this.particles.splice(i, 1);
    }

    for (let i = this.soundRings.length - 1; i >= 0; i--) {
      const sr = this.soundRings[i];
      sr.age += dt;
      sr.r = 12 + (sr.age / sr.life) * sr.maxR;
      if (sr.age >= sr.life) this.soundRings.splice(i, 1);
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

  drawBackground(ctx, w, h) {
    this._computeCoverRect(w, h);
    if (this.bgLoaded) {
      ctx.drawImage(this.bgImage, this.drawRect.x, this.drawRect.y, this.drawRect.w, this.drawRect.h);
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#e8d6b4");
      g.addColorStop(1, "#b48248");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }

    // 樱桃番茄悬停微光提示
    if (this.tomatoGlow > 0.02) {
      const tom = this.getTomatoHitCircle();
      ctx.save();
      const rg = ctx.createRadialGradient(tom.x, tom.y, 4, tom.x, tom.y, tom.r * 1.5);
      rg.addColorStop(0, `rgba(255, 236, 186, ${0.46 * this.tomatoGlow})`);
      rg.addColorStop(1, "rgba(255, 236, 186, 0)");
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(tom.x, tom.y, tom.r * 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawForegroundLighting(ctx, w, h) {
    // 奶酪碎屑与木地板微尘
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

    // 猫咪铃铛“叮铃铃”声波光圈
    if (this.soundRings.length > 0) {
      ctx.save();
      for (const sr of this.soundRings) {
        const a = Math.max(0, 1 - sr.age / sr.life);
        ctx.strokeStyle = `rgba(255, 224, 102, ${a * 0.78})`;
        ctx.lineWidth = 2.6 * a;
        ctx.beginPath();
        ctx.arc(sr.x, sr.y, sr.r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 白昼午后厨房暖阳斜射微尘
    const dayAlpha = Math.max(0, 1 - this.nightMix * 1.25);
    if (dayAlpha > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const sun = ctx.createLinearGradient(w * 0.08, 0, w * 0.56, h * 0.85);
      sun.addColorStop(0, `rgba(255, 246, 206, ${0.18 * dayAlpha})`);
      sun.addColorStop(0.55, `rgba(255, 236, 178, ${0.08 * dayAlpha})`);
      sun.addColorStop(1, "rgba(255, 236, 178, 0)");
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, w, h);

      for (const m of this.dustMotes) {
        const mx = m.u * w;
        const my = (m.v + Math.sin(this.time * 0.9 + m.phase) * 0.025) * h;
        const a = (0.24 + 0.2 * Math.sin(this.time * 1.7 + m.phase)) * dayAlpha;
        ctx.fillStyle = `rgba(255, 250, 220, ${a})`;
        ctx.beginPath();
        ctx.arc(mx, my, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 深夜偷吃厨房月光滤镜：熄灯幽蓝氛围 + 窗外一束温柔银色月光斜洒在木地板与老鼠洞前！
    if (this.nightMix > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = `rgba(34, 52, 92, ${this.nightMix * 0.82})`;
      ctx.fillRect(0, 0, w, h);

      ctx.globalCompositeOperation = "source-over";
      const vig = ctx.createRadialGradient(w * 0.52, h * 0.65, w * 0.2, w * 0.52, h * 0.65, w * 0.72);
      vig.addColorStop(0, "rgba(8, 12, 26, 0)");
      vig.addColorStop(1, `rgba(6, 10, 24, ${this.nightMix * 0.52})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);

      // 窗外斜洒的银蓝月光束
      ctx.globalCompositeOperation = "screen";
      const moonBeam = ctx.createLinearGradient(w * 0.16, 0, w * 0.72, h * 0.92);
      moonBeam.addColorStop(0, `rgba(176, 212, 255, ${0.18 * this.nightMix})`);
      moonBeam.addColorStop(0.55, `rgba(148, 192, 246, ${0.09 * this.nightMix})`);
      moonBeam.addColorStop(1, "rgba(148, 192, 246, 0)");
      ctx.fillStyle = moonBeam;
      ctx.beginPath();
      ctx.moveTo(w * 0.12, 0);
      ctx.lineTo(w * 0.36, 0);
      ctx.lineTo(w * 0.86, h);
      ctx.lineTo(w * 0.38, h);
      ctx.closePath();
      ctx.fill();

      // 月光下缓缓漂浮的微光浮尘
      for (const m of this.dustMotes) {
        const mx = m.u * w;
        const my = (m.v + Math.sin(this.time * 0.8 + m.phase) * 0.025) * h;
        const a = (0.28 + 0.25 * Math.sin(this.time * 1.5 + m.phase)) * this.nightMix;
        ctx.fillStyle = `rgba(216, 236, 255, ${a})`;
        ctx.beginPath();
        ctx.arc(mx, my, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

/**
 * 真实 3D 6 态驱动奶鼠实体（Mus nailongus）
 */
class NaiMouse {
  constructor(habitat, audio) {
    this.habitat = habitat;
    this.audio = audio;

    this.sprites = {};
    for (const name of ["idle", "run", "happy", "cheese", "scared", "peek"]) {
      const img = new Image();
      img.src = `assets/images/mouse-${name}.webp`;
      this.sprites[name] = img;
    }

    this.x = 490;
    this.y = 465;
    this.targetX = null;
    this.targetY = null;

    this.sizeLevel = 5;
    this.plumpLevel = 5;

    // mouse-run 朝右 (+1)，支持丝滑水平转身
    this.facing = 1;
    this.facingScale = 1;

    // 状态机: idle | running | petted | eating | teasing | scared | fleeing | hiding
    this.state = "idle";
    this.stateTimer = 0;
    this.idleNextAction = 3.2;

    this.time = 0;
    this.runPhase = 0;
    this.jumpHeight = 0;
    this.nibbleTimer = 0;
    this.peekDepth = 0; // 0 完全藏在洞深处 -> 1 探出半个脑袋扒爪偷看
    this.holeShudder = 0;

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
    if (this.state === "hiding") return "peek";
    if (this.state === "scared") return "scared";
    if (this.state === "eating") return "cheese";
    if (this.state === "petted") return "happy";
    if (this.state === "running" || this.state === "fleeing" || this.state === "teasing") return "run";
    return "idle";
  }

  getBodyCenter(s) {
    if (this.state === "hiding") {
      const hole = this.habitat.getMouseHoleMetrics();
      return { x: hole.cx, y: hole.floorY - hole.h * 0.35 };
    }
    return { x: this.x, y: this.y - 92 * s - this.jumpHeight * s };
  }

  hitTestBody(px, py, canvasW) {
    const s = this.getScale(canvasW);
    if (this.state === "hiding") {
      const hole = this.habitat.getMouseHoleMetrics();
      return Math.hypot(px - hole.cx, py - (hole.floorY - hole.h * 0.35)) < hole.w * 0.85;
    }
    const c = this.getBodyCenter(s);
    const dx = (px - c.x) / (78 * s);
    const dy = (py - c.y) / (104 * s);
    return dx * dx + dy * dy <= 1.05;
  }

  onPoke(px, py, canvasW) {
    const now = performance.now();
    this.recentPokes.push(now);
    this.recentPokes = this.recentPokes.filter((t) => now - t < 1700);

    // 躲在老鼠洞里被戳 -> 吓得一缩抖一下，再戳就出来！
    if (this.state === "hiding") {
      this.holeShudder = 1;
      if (this.audio.playMouseSqueak) this.audio.playMouseSqueak(false);
      if (this.recentPokes.length >= 2) {
        this.emergeFromHole();
        return 18;
      }
      return 10;
    }

    this.squishVx += 2.5;
    this.squishVy -= 2.8;

    // 1.7 秒内连戳 3 下 -> 惊恐抱头逃进拱形老鼠洞！
    if (this.recentPokes.length >= 3 && this.state !== "fleeing") {
      this.triggerScaredFlee();
      return 22;
    }

    if (this.soundCd <= 0) {
      if (this.audio.playMouseSqueak) this.audio.playMouseSqueak(true);
      this.soundCd = 0.42;
    }
    return 5;
  }

  /** 听到猫铃铛“叮铃铃！”或被连戳惊吓：先抱头吓呆 0.6s，然后一溜烟狂奔钻进拱形老鼠洞！ */
  triggerScaredFlee() {
    if (this.state === "hiding") {
      this.holeShudder = 1;
      this.peekDepth = 0.25;
      if (this.audio.playMouseSqueak) this.audio.playMouseSqueak(false);
      return;
    }
    if (this.state === "fleeing") return;
    this.state = "scared";
    this.stateTimer = 0;
    this.targetX = null;
    this.targetY = null;
    this.jumpHeight = 16;
    this.squishVx -= 2.6;
    this.squishVy += 2.8;
    if (this.audio.playMouseSqueak) this.audio.playMouseSqueak(false);
    this.habitat.spawnParticles(this.x, this.y, 8, "dust");
  }

  emergeFromHole(targetX = null, targetY = null) {
    const hole = this.habitat.getMouseHoleMetrics();
    this.x = hole.entranceX;
    this.y = hole.entranceY;
    this.facing = -1;
    this.facingScale = -1;
    this.peekDepth = 0;
    this.state = "running";
    this.stateTimer = 0;
    this.targetX = targetX !== null ? targetX : hole.entranceX - 110;
    this.targetY = targetY !== null ? targetY : hole.entranceY + 46;
    this.squishVx += 1.6;
    this.squishVy -= 1.8;
    if (this.audio.playMouseSqueak) this.audio.playMouseSqueak(true);
  }

  startEatCheese() {
    if (this.state === "hiding") {
      const hole = this.habitat.getMouseHoleMetrics();
      this.x = hole.entranceX - 36;
      this.y = hole.entranceY + 28;
    }
    this.state = "eating";
    this.stateTimer = 0;
    this.nibbleTimer = 0.1;
    this.targetX = null;
    this.targetY = null;
    this.jumpHeight = 0;
    this.squishVx += 2.0;
    this.squishVy -= 2.2;
    if (this.audio.playCheeseNibble) this.audio.playCheeseNibble();
  }

  runTo(px, py, canvasW, canvasH, isUserGuided = false) {
    if (this.state === "eating" || this.state === "scared" || this.state === "fleeing") return;
    const cl = this.habitat.clampToFloor(px, py, canvasW, canvasH);
    if (this.state === "hiding") {
      this.emergeFromHole(cl.x, cl.y);
      return;
    }
    if (Math.hypot(cl.x - this.x, cl.y - this.y) > 26) {
      this.targetX = cl.x;
      this.targetY = cl.y;
      if (Math.abs(cl.x - this.x) > 8) {
        this.facing = cl.x >= this.x ? 1 : -1;
      }
      this.state = "running";
      this.stateTimer = 0;
      if (isUserGuided && this.soundCd <= 0) {
        if (this.audio.playMousePatter) this.audio.playMousePatter();
        this.soundCd = 0.24;
      }
    }
  }

  update(dt, input, cheeses, canvasW, canvasH, isNight) {
    let provGain = 0;
    const s = this.getScale(canvasW);
    this.time += dt;
    this.stateTimer += dt;
    this.soundCd = Math.max(0, this.soundCd - dt);
    this.holeShudder = Math.max(0, this.holeShudder - dt * 3.0);

    // 丝滑转身
    this.facingScale += (this.facing - this.facingScale) * Math.min(1, dt * 11);

    // 软体弹性弹簧
    const k = 152;
    const damp = 12.2;
    this.squishVx += ((1 - this.squishX) * k - this.squishVx * damp) * dt;
    this.squishVy += ((1 - this.squishY) * k - this.squishVy * damp) * dt;
    this.squishX += this.squishVx * dt;
    this.squishY += this.squishVy * dt;

    // === 状态：躲在拱形小老鼠洞里偷偷扒爪探头！===
    if (this.state === "hiding") {
      // 躲进洞 0.45 秒后，慢慢探出半个可爱圆脑袋和两只小爪子偷瞄外面！
      const targetPeek = this.stateTimer > 0.45 ? 1 : 0.08;
      this.peekDepth += (targetPeek - this.peekDepth) * Math.min(1, dt * 5.2);

      // 只要地板上出现了香喷喷的大奶酪，立刻按捺不住偷偷溜出洞抢吃！
      if (cheeses.length > 0 && this.stateTimer > 0.5) {
        this.emergeFromHole(cheeses[0].x, cheeses[0].y);
        return provGain;
      }

      // 寂静 5.5 秒后确认没猫，大摇大摆走出洞口
      if (this.stateTimer > 5.8 && input.tool !== "tertiary") {
        this.emergeFromHole();
      }
      return provGain;
    }

    // === 状态：惊恐抱头定格 0.6s → 立刻转身狂奔逃进老鼠洞！===
    if (this.state === "scared") {
      this.jumpHeight = Math.max(0, this.jumpHeight - dt * 65);
      this.tilt = Math.sin(this.time * 34) * 0.06;
      if (this.stateTimer > 0.62) {
        const hole = this.habitat.getMouseHoleMetrics();
        this.state = "fleeing";
        this.stateTimer = 0;
        this.targetX = hole.entranceX;
        this.targetY = hole.entranceY;
        this.facing = hole.entranceX >= this.x ? 1 : -1;
      }
      return provGain;
    }

    // === 状态：百米冲刺狂奔钻进拱形老鼠洞！===
    if (this.state === "fleeing") {
      const hole = this.habitat.getMouseHoleMetrics();
      const dx = hole.entranceX - this.x;
      const dy = hole.entranceY - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 18) {
        this.state = "hiding";
        this.stateTimer = 0;
        this.peekDepth = 0;
        this.jumpHeight = 0;
        this.tilt = 0;
        this.habitat.spawnParticles(hole.cx, hole.floorY, 8, "dust");
      } else {
        const speed = 340 * s;
        const step = Math.min(dist, speed * dt);
        this.x += (dx / dist) * step;
        this.y += (dy / dist) * step;
        this.facing = dx >= 0 ? 1 : -1;
        this.runPhase += dt * 22;
        this.jumpHeight = Math.abs(Math.sin(this.runPhase)) * 18;
        this.tilt = Math.sin(this.runPhase) * 0.08;
        if (this.soundCd <= 0) {
          if (this.audio.playMousePatter) this.audio.playMousePatter();
          this.soundCd = 0.14;
        }
      }
      return provGain;
    }

    // === 状态：双手捧瑞士大奶酪鼓腮狂啃！===
    if (this.state === "eating") {
      this.nibbleTimer -= dt;
      this.tilt = Math.sin(this.time * 14) * 0.035;
      if (this.nibbleTimer <= 0) {
        this.nibbleTimer = 0.30 + Math.random() * 0.12;
        if (this.audio.playCheeseNibble) this.audio.playCheeseNibble();
        this.squishVx += 1.25;
        this.squishVy -= 1.35;
        this.habitat.spawnParticles(this.x + this.facing * 12 * s, this.y - 108 * s, 5, "cheese");
      }
      if (this.stateTimer > 2.55) {
        this.state = "idle";
        this.stateTimer = 0;
        if (this.audio.playMouseSqueak) this.audio.playMouseSqueak(true);
      }
      return provGain;
    }

    const bodyC = this.getBodyCenter(s);

    // === 道具 2：按住大奶酪悬空在头顶晃（疯狂逗鼠原地抢食！）===
    const isTeasing =
      input.tool === "secondary" &&
      input.down &&
      input.active &&
      input.y < this.y - 78 * s &&
      Math.hypot(input.x - this.x, input.y - bodyC.y) < 250 * s;

    if (isTeasing) {
      this.state = "teasing";
      this.facing = input.x >= this.x ? 1 : -1;
      const prevSin = Math.sin(this.runPhase);
      this.runPhase += dt * 13;
      const curSin = Math.sin(this.runPhase);
      this.jumpHeight = Math.abs(curSin) * 40;
      this.tilt = Math.sin(this.runPhase) * 0.09;
      if (prevSin * curSin <= 0) {
        if (this.audio.playMousePatter) this.audio.playMousePatter();
        this.squishVx += 1.7;
        this.squishVy -= 1.9;
      }
      const next = this.habitat.clampToFloor(
        this.x + (input.x - this.x) * Math.min(1, dt * 2.6),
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

    // === 道具 1：写实人手按住揉圆肚皮 -> 眯眼脸红撒娇态！===
    const onBody = input.active && this.hitTestBody(input.x, input.y, canvasW);
    if (input.tool === "primary" && input.down && onBody) {
      if (this.state !== "petted") {
        this.state = "petted";
        this.stateTimer = 0;
        this.squishVx += 2.1;
        this.squishVy -= 2.3;
        if (this.soundCd <= 0 && this.audio.playMouseSqueak) {
          this.audio.playMouseSqueak(true);
          this.soundCd = 0.72;
        }
      }
      this.targetX = null;
      this.jumpHeight += (0 - this.jumpHeight) * Math.min(1, dt * 16);
      this.squishX += (1.09 - this.squishX) * Math.min(1, dt * 10);
      this.squishY += (0.88 - this.squishY) * Math.min(1, dt * 10);
      this.tilt = Math.sin(this.time * 5.2) * 0.025;

      if (input.speed > 560) {
        provGain += dt * 38;
      } else if (this.soundCd <= 0 && Math.random() < dt * 1.1) {
        if (this.audio.playMouseSqueak) this.audio.playMouseSqueak(true);
        this.soundCd = 1.4;
      }
      return provGain;
    } else if (this.state === "petted") {
      this.state = "idle";
      this.stateTimer = 0;
      this.squishVy += 1.5;
    }

    // === 追逐地板上掉落的瑞士大奶酪！===
    if (cheeses.length > 0) {
      const targetC = cheeses[0];
      const dx = targetC.x - this.x;
      if (Math.abs(dx) > 10) this.facing = dx >= 0 ? 1 : -1;
      const dist = Math.hypot(targetC.x - this.x, targetC.y - this.y);
      if (dist > 44 * s) {
        this.targetX = targetC.x;
        this.targetY = targetC.y;
        this.state = "running";
      } else {
        cheeses.shift();
        this.startEatCheese();
        return provGain;
      }
    }

    // === 小短腿高频欢快飞奔 ===
    if (this.state === "running" && this.targetX !== null && this.targetY !== null) {
      const dx = this.targetX - this.x;
      const dy = this.targetY - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 10) {
        this.targetX = null;
        this.targetY = null;
        this.jumpHeight = 0;
        this.state = "idle";
        this.stateTimer = 0;
        this.squishVx += 1.8;
        this.squishVy -= 2.0;
      } else {
        const speed = (isNight ? 145 : 196) * s;
        const step = Math.min(dist, speed * dt);
        const cl = this.habitat.clampToFloor(
          this.x + (dx / dist) * step,
          this.y + (dy / dist) * step,
          canvasW,
          canvasH
        );
        this.x = cl.x;
        this.y = cl.y;
        this.runPhase += dt * 15;
        this.jumpHeight = Math.abs(Math.sin(this.runPhase)) * 16;
        this.tilt = Math.sin(this.runPhase) * 0.06;
        if (this.soundCd <= 0) {
          if (this.audio.playMousePatter) this.audio.playMousePatter();
          this.soundCd = 0.22;
          if (Math.random() < 0.45) {
            this.habitat.spawnParticles(this.x, this.y, 2, "dust");
          }
        }
      }
      return provGain;
    }

    // === 闲暇呼吸 & 自主在厨房木地板偷溜巡逻 ===
    this.state = "idle";
    this.jumpHeight += (0 - this.jumpHeight) * Math.min(1, dt * 14);
    this.tilt += (0 - this.tilt) * Math.min(1, dt * 8);
    this.idleNextAction -= dt;
    if (this.idleNextAction <= 0) {
      this.idleNextAction = isNight ? 3.8 + Math.random() * 4.0 : 3.2 + Math.random() * 4.2;
      const nx = this.x + (Math.random() > 0.5 ? 1 : -1) * (80 + Math.random() * 150) * s;
      const ny = this.y + (Math.random() - 0.5) * 44 * s;
      this.runTo(nx, ny, canvasW, canvasH, false);
    }

    return provGain;
  }

  /** 绘制真实 3D 6 态奶鼠（含拱形老鼠洞内扒爪探头裁切！） */
  draw(ctx, canvasW) {
    const s = this.getScale(canvasW);
    const plump = this.getPlumpFactor();
    const breath = Math.sin(this.time * 2.8) * 0.018;

    // 特殊态：躲在右后方拱形小老鼠洞内，用真实 3D 扒爪探头贴图从黑洞里探出半个头偷看！
    if (this.state === "hiding") {
      const peekImg = this.sprites.peek;
      if (!peekImg || !peekImg.complete || peekImg.naturalWidth <= 0) return;
      const hole = this.habitat.getMouseHoleMetrics();
      const shudderX = this.holeShudder > 0 ? Math.sin(this.time * 54) * 4.5 * this.holeShudder : 0;
      const swayX = Math.sin(this.time * 1.9) * hole.w * 0.04;

      ctx.save();
      // 精准裁切在拱形老鼠洞内侧与门槛上方，让两只小褐爪刚好稳稳扒在木地板洞口边缘！
      ctx.beginPath();
      ctx.moveTo(hole.cx - hole.w * 0.52, hole.floorY + 14);
      ctx.lineTo(hole.cx - hole.w * 0.52, hole.floorY - hole.h * 0.58);
      ctx.arc(hole.cx, hole.floorY - hole.h * 0.56, hole.w * 0.52, Math.PI, 0, false);
      ctx.lineTo(hole.cx + hole.w * 0.52, hole.floorY + 14);
      ctx.closePath();
      ctx.clip();

      const drawW = hole.w * 1.06;
      const drawH = drawW * (peekImg.naturalHeight / peekImg.naturalWidth);
      const slideUp = this.peekDepth * drawH * 0.88;
      const bobY = Math.sin(this.time * 2.6) * 2.2;
      ctx.drawImage(
        peekImg,
        hole.cx - drawW * 0.5 + shudderX + swayX,
        hole.floorY + 4 - slideUp + bobY,
        drawW,
        drawH
      );
      ctx.restore();
      return;
    }

    const poseKey = this.getCurrentPoseKey();
    const img = this.sprites[poseKey];
    const liftY = this.jumpHeight * s;

    ctx.save();
    ctx.translate(this.x, this.y);

    // 1. 蜂蜜木地板落地接触投影（起跳时柔和收小）
    const airFactor = Math.max(0.45, 1 - this.jumpHeight / 95);
    const shRx = 66 * s * plump * airFactor;
    const shRy = 18 * s * airFactor;
    ctx.save();
    ctx.translate(10 * s, 4 * s);
    const sg = ctx.createRadialGradient(0, 0, 8 * s, 0, 0, shRx);
    sg.addColorStop(0, `rgba(56, 32, 12, ${0.46 * airFactor})`);
    sg.addColorStop(0.65, `rgba(56, 32, 12, ${0.18 * airFactor})`);
    sg.addColorStop(1, "rgba(56, 32, 12, 0)");
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(0, 0, shRx, shRy, 0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. 真实 3D 奶鼠主体
    ctx.save();
    ctx.translate(0, -liftY);
    ctx.rotate(this.tilt);
    const flipX = poseKey === "run" ? this.facingScale : this.facingScale >= 0 ? 1 : -1;
    const plumpX = 1 + (plump - 1) * 0.34;
    const plumpY = 1 + (plump - 1) * 0.24;
    ctx.scale(
      flipX * this.squishX * plumpX * (1 + breath),
      this.squishY * plumpY * (1 - breath)
    );

    if (img && img.complete && img.naturalWidth > 0) {
      const targetH = (poseKey === "run" ? 194 : 202) * s;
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
 * 奶鼠法式厨房完整场景（豪华双专属工具：🧀瑞士大奶酪 + 🔔猫咪小铃铛）
 */
export class MouseScene {
  constructor(audio) {
    this.id = "mouse";
    this.audio = audio;
    this.habitat = new KitchenHabitat();
    this.mouse = new NaiMouse(this.habitat, audio);
    this.cheeses = [];
    this.lastTomatoTap = 0;
    this.bellShakeAccum = 0;
    this.bellSwing = 0;
    this.bellCooldown = 0;

    this.meta = {
      tag: "NAI FIELD GUIDE · NO. 06",
      name: "奶鼠",
      latin: "Mus nailongus",
      desc: "潜伏于温馨法式老厨房墙角木地板。一对桃粉大圆耳配梨形奶油圆肚皮，最爱趁深夜偷溜出拱形小老鼠洞狂炫瑞士大奶酪。",
      tips: [
        { label: "揉肚 / 钻老鼠洞：", text: "按住轻揉圆肚皮会眯眼脸红撒娇；连续快戳 3 下会抱头吓呆并一溜烟钻进右后方拱形小老鼠洞扒爪偷看！" },
        { label: "瑞士大奶酪：", text: "切到奶酪工具投喂或放地板，即使躲在洞里也会立刻溜出来鼓腮狂啃；按住悬空晃动逗鼠抢食可触发破功大笑。" },
        { label: "猫咪小铃铛：", text: "切到小金铃点击或来回摇晃发出“叮铃铃”声假装猫来了！吓得奶鼠抱头狂奔钻洞，在洞口狂摇铃铛直接破功大笑！" },
        { label: "深夜偷吃月光：", text: "点右上角月亮切夜晚，厨房熄灯洒进窗外银色月光，还原经典《猫和老鼠》深夜潜行氛围。" },
      ],
      warn: "神秘破功：拿奶酪悬空逗鼠、在老鼠洞口狂摇猫铃铛（或双击左下角红樱桃番茄）触发原声魔改奶龙大笑。",
      sizeTitle: "奶鼠体格",
      scaleLabel: "体格",
      plumpLabel: "圆滚",
      secondaryToolLabel: "经典带孔瑞士大奶酪投喂与逗鼠模式",
      secondaryToolTitle: "瑞士大奶酪（投喂 / 逗鼠）",
      tertiaryToolLabel: "猫咪小铃铛摇响吓鼠进洞模式",
      tertiaryToolTitle: "猫咪小铃铛（猫来了！）",
      photoCaption: "奶鼠 Mus nailongus · 法式厨房老鼠洞生态",
      photoLaughCaption: "奶鼠 · 罕见第四面墙破功实录",
      dayTag: "FRENCH KITCHEN",
      nightTag: "MIDNIGHT RAID",
    };
  }

  init(w, h) {
    this.mouse.setPosition(w * 0.50, h * 0.80);
  }

  onResize(prevW, prevH, w, h) {
    if (prevW > 0 && prevH > 0) {
      this.mouse.setPosition((this.mouse.x / prevW) * w, (this.mouse.y / prevH) * h);
      for (const c of this.cheeses) {
        c.x = (c.x / prevW) * w;
        c.y = (c.y / prevH) * h;
      }
    }
  }

  setNightMode(isNight) {
    this.habitat.setNightMode(isNight);
  }

  setSizeParams(scaleLevel, plumpLevel) {
    this.mouse.sizeLevel = scaleLevel;
    this.mouse.plumpLevel = plumpLevel;
  }

  getSizeParams() {
    return { scale: this.mouse.sizeLevel, plump: this.mouse.plumpLevel };
  }

  onToolChange() {
    this.bellShakeAccum = 0;
  }

  getEntityPosition() {
    if (this.mouse.state === "hiding") {
      const hole = this.habitat.getMouseHoleMetrics();
      return { x: hole.cx, y: hole.floorY - 24 };
    }
    return { x: this.mouse.x, y: this.mouse.y - 24 };
  }

  isHoveringEasterHotspot() {
    return this.habitat.tomatoHover;
  }

  getAmbienceMetric() {
    return this.habitat.breezePhase;
  }

  spawnEasterBurst(x, y, isStart) {
    this.habitat.spawnParticles(x, y, isStart ? 20 : 12, isStart ? "cheese" : "dust");
    if (!isStart && this.audio.playMouseSqueak) {
      this.audio.playMouseSqueak(false);
    }
  }

  _ringCatBellAt(x, y, easterEgg) {
    if (this.bellCooldown > 0) return;
    this.bellCooldown = 0.34;
    this.bellSwing = 1.0;
    if (this.audio.playCatBell) this.audio.playCatBell();
    this.habitat.spawnBellRing(x, y);

    const wasHiding = this.mouse.state === "hiding";
    this.mouse.triggerScaredFlee();

    // 在洞口狂摇铃铛或反复吓唬会迅速攒满破功大笑！
    const gain = wasHiding ? 24 : 14;
    const pos = this.getEntityPosition();
    easterEgg.addProvocation(gain, pos.x, pos.y, (bx, by, start) => this.spawnEasterBurst(bx, by, start));
  }

  onPointerDown(p, input, canvasW, canvasH, easterEgg) {
    // 左下角鲜红樱桃番茄双击快捷触发破功大笑
    const tom = this.habitat.getTomatoHitCircle();
    if (Math.hypot(p.x - tom.x, p.y - tom.y) <= tom.r * 1.2) {
      const now = performance.now();
      if (now - this.lastTomatoTap < 460) {
        this.lastTomatoTap = 0;
        const pos = this.getEntityPosition();
        easterEgg.trigger(pos.x, pos.y, (bx, by, start) => this.spawnEasterBurst(bx, by, start));
        return;
      }
      this.lastTomatoTap = now;
      if (this.audio.playMouseSqueak) this.audio.playMouseSqueak(true);
      return;
    }

    if (easterEgg.active) return;

    if (input.tool === "primary") {
      if (this.mouse.hitTestBody(p.x, p.y, canvasW)) {
        const gain = this.mouse.onPoke(p.x, p.y, canvasW);
        const pos = this.getEntityPosition();
        easterEgg.addProvocation(gain, pos.x, pos.y, (bx, by, start) => this.spawnEasterBurst(bx, by, start));
      } else {
        this.mouse.runTo(p.x, p.y, canvasW, canvasH, true);
      }
    } else if (input.tool === "secondary") {
      const s = this.mouse.getScale(canvasW);
      if (this.mouse.state !== "hiding" && this.mouse.hitTestBody(p.x, p.y, canvasW)) {
        this.mouse.startEatCheese();
      } else if (p.y >= this.mouse.y - 78 * s || this.mouse.state === "hiding") {
        const drop = this.habitat.clampToFloor(p.x, p.y, canvasW, canvasH, 64);
        this.cheeses.push({ x: drop.x, y: drop.y, rot: (Math.random() - 0.5) * 0.45 });
        if (this.cheeses.length > 4) this.cheeses.shift();
        this.audio.playSeedDrop();
      }
    } else if (input.tool === "tertiary") {
      // 点击直接摇响猫咪小铃铛“叮铃铃——！”
      this._ringCatBellAt(p.x, p.y, easterEgg);
    }
  }

  onPointerMove(p, input, canvasW, canvasH, dist, easterEgg) {
    if (input.tool === "tertiary" && !easterEgg.active) {
      this.bellShakeAccum += dist;
      if (this.bellShakeAccum > 160 && input.speed > 420) {
        this.bellShakeAccum = 0;
        this._ringCatBellAt(p.x, p.y, easterEgg);
      }
    }
  }

  onKeyAction(canvasW, easterEgg) {
    if (!easterEgg.active) {
      const pos = this.getEntityPosition();
      const gain = this.mouse.onPoke(pos.x, pos.y, canvasW);
      easterEgg.addProvocation(gain, pos.x, pos.y, (bx, by, start) => this.spawnEasterBurst(bx, by, start));
    }
  }

  update(dt, input, canvasW, canvasH, isNight, easterEgg) {
    this.bellCooldown = Math.max(0, this.bellCooldown - dt);
    this.bellSwing *= Math.pow(0.06, dt);
    this.habitat.update(dt, input.x, input.y);

    if (!easterEgg.active) {
      const provGain = this.mouse.update(dt, input, this.cheeses, canvasW, canvasH, isNight);
      if (provGain > 0) {
        const pos = this.getEntityPosition();
        easterEgg.addProvocation(provGain, pos.x, pos.y, (bx, by, start) =>
          this.spawnEasterBurst(bx, by, start)
        );
      }
    }
  }

  drawBackground(ctx, w, h) {
    this.habitat.drawBackground(ctx, w, h);

    // 绘制掉落在木地板上的金黄带孔瑞士大奶酪
    for (const c of this.cheeses) {
      this._drawCheeseGraphic(ctx, c.x, c.y, 0.84, c.rot, true);
    }
  }

  drawEntity(ctx, w) {
    this.mouse.draw(ctx, w);
  }

  /** 绘制瑞士大奶酪光标（正在狂啃时隐藏，避免画面出现双块奶酪） */
  drawSecondaryCursor(ctx, input) {
    if (this.mouse.state === "eating") return;
    const tilt = input.down ? -0.22 : -0.06;
    this._drawCheeseGraphic(ctx, input.x, input.y, 1.06, tilt, false);
  }

  /** 绘制闪亮猫咪金铃铛光标（带小红丝带环，摇晃时剧烈摆动！） */
  drawTertiaryCursor(ctx, input) {
    const x = input.x;
    const y = input.y;
    const swing =
      Math.sin(this.habitat.time * 32) * this.bellSwing * 0.42 +
      (input.down ? Math.sin(this.habitat.time * 24) * 0.25 : 0);

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(swing);

    // 投影
    ctx.fillStyle = "rgba(48, 28, 12, 0.24)";
    ctx.beginPath();
    ctx.arc(8, 14, 15, 0, Math.PI * 2);
    ctx.fill();

    // 顶部可爱小红项圈丝带扣
    ctx.strokeStyle = "#D9382E";
    ctx.lineWidth = 4.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(0, -15, 6.5, Math.PI * 0.85, Math.PI * 2.15);
    ctx.stroke();

    // 金属小吊环
    ctx.strokeStyle = "#C8921E";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, -11, 3.8, 0, Math.PI * 2);
    ctx.stroke();

    // 饱满立体亮金色小铃铛球体
    const g = ctx.createRadialGradient(-5, -5, 2, 0, 2, 18);
    g.addColorStop(0, "#FFF6B4");
    g.addColorStop(0.45, "#F9CB38");
    g.addColorStop(0.85, "#D6941A");
    g.addColorStop(1, "#9E640C");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 2, 15, 0, Math.PI * 2);
    ctx.fill();

    // 铃铛中部凸起腰线
    ctx.strokeStyle = "rgba(146, 88, 12, 0.45)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-14.5, 3);
    ctx.quadraticCurveTo(0, 6.5, 14.5, 3);
    ctx.stroke();

    // 铃铛底部经典十字音孔
    ctx.fillStyle = "#4A2C08";
    ctx.beginPath();
    ctx.arc(0, 11.5, 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#4A2C08";
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-7.5, 11.5);
    ctx.lineTo(7.5, 11.5);
    ctx.stroke();

    // 左上晶亮金属反光点
    ctx.fillStyle = "rgba(255, 255, 255, 0.86)";
    ctx.beginPath();
    ctx.ellipse(-5.5, -3.5, 4.0, 2.2, -0.55, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawCheeseGraphic(ctx, x, y, scale, rot, onGround) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(scale, scale);

    // 柔和落地阴影
    ctx.fillStyle = onGround ? "rgba(62, 36, 14, 0.34)" : "rgba(62, 36, 14, 0.22)";
    ctx.beginPath();
    ctx.ellipse(3, onGround ? 12 : 16, 22, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // 奶酪立体侧面（厚实深金黄）
    ctx.fillStyle = "#E4A31C";
    ctx.beginPath();
    ctx.moveTo(-22, 2);
    ctx.lineTo(22, 10);
    ctx.lineTo(22, -4);
    ctx.lineTo(-22, -8);
    ctx.closePath();
    ctx.fill();

    // 奶酪顶面经典三角楔形
    const topG = ctx.createLinearGradient(-20, -18, 22, 4);
    topG.addColorStop(0, "#FFF082");
    topG.addColorStop(0.55, "#FFD038");
    topG.addColorStop(1, "#F2B01E");
    ctx.fillStyle = topG;
    ctx.beginPath();
    ctx.moveTo(-22, -8);
    ctx.lineTo(6, -20);
    ctx.lineTo(22, -4);
    ctx.closePath();
    ctx.fill();

    // 经典瑞士奶酪圆孔
    const holes = [
      { cx: -5, cy: -8, r: 3.4 },
      { cx: 7, cy: -10, r: 2.6 },
      { cx: 3, cy: 2, r: 3.8 },
      { cx: -11, cy: 1, r: 2.4 },
      { cx: 14, cy: 2.5, r: 2.3 },
    ];
    for (const h of holes) {
      ctx.fillStyle = "#C98212";
      ctx.beginPath();
      ctx.arc(h.cx, h.cy, h.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  drawForeground(ctx, w, h) {
    this.habitat.drawForegroundLighting(ctx, w, h);
  }
}
