import { loadImageWithRetry } from "./imgLoader.js";

/**
 * 通用 90% 治愈 → 10% 破功彩蛋演出引擎（全物种共用）
 */
export class NailongEasterEgg {
  constructor(audio, onTrigger = null) {
    this.audio = audio;
    this.onTrigger = onTrigger;

    this.sprite = new Image();
    this.spriteLoaded = false;
    this.spriteRequested = false;
    // 延迟至首屏背景出图后再空闲预加载，不抢占首屏带宽
    setTimeout(() => this.ensureSpriteLoaded(), 1400);

    this.provocation = 0;
    this.active = false;
    this.elapsed = 0;
    this.duration = 4.0;
    this.originX = 480;
    this.originY = 360;
    this.laughWords = [];
    this.cooldown = 0;
    this.onBurst = null;
  }

  reset() {
    this.provocation = 0;
    this.active = false;
    this.elapsed = 0;
    this.cooldown = 0;
    this.audio.setDuck(1.0);
  }

  addProvocation(amount, x, y, onBurst = null) {
    if (this.active || this.cooldown > 0 || amount <= 0) return false;
    this.provocation = Math.min(100, this.provocation + amount);
    if (this.provocation >= 100) {
      this.trigger(x, y, onBurst);
      return true;
    }
    return false;
  }

  getSuspicionLevel() {
    if (this.active || this.provocation < 62) return 0;
    return Math.min(1, (this.provocation - 62) / 36);
  }

  ensureSpriteLoaded() {
    if (this.spriteRequested) return;
    this.spriteRequested = true;
    loadImageWithRetry(this.sprite, "assets/images/nailong-laugh.webp", {
      priority: "low",
      onLoad: () => {
        this.spriteLoaded = true;
      },
    });
  }

  trigger(x, y, onBurst = null) {
    this.ensureSpriteLoaded();
    if (this.active) return;
    this.active = true;
    this.elapsed = 0;
    this.provocation = 0;
    this.originX = x;
    this.originY = y;
    this.onBurst = onBurst;
    this.laughWords = [];

    // 骤停自然白噪音 0.2s 制造喜剧反差
    this.audio.setDuck(0.05);
    if (this.onBurst) this.onBurst(x, y, true);
    if (this.onTrigger) this.onTrigger();

    const soundDur = this.audio.playNailongLaugh();
    this.duration = Math.max(2.65, soundDur + 0.2);

    const tokens = ["哈", "哈哈", "哈哈哈", "噗哈哈", "哈!"];
    const wordCount = Math.max(11, Math.round(this.duration * 4.2));
    for (let i = 0; i < wordCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      this.laughWords.push({
        text: tokens[i % tokens.length],
        delay: 0.2 + i * ((this.duration - 0.85) / wordCount),
        xOff: side * (58 + Math.random() * 76),
        yOff: -54 - Math.random() * 82,
        vx: side * (16 + Math.random() * 24),
        vy: -(28 + Math.random() * 26),
        rot: side * (0.08 + Math.random() * 0.22),
        size: 18 + Math.random() * 14,
      });
    }
  }

  getCameraShake() {
    if (!this.active || this.elapsed < 0.16 || this.elapsed > this.duration - 0.32) {
      return { x: 0, y: 0 };
    }
    const beat = Math.abs(Math.sin((this.elapsed - 0.16) * 18));
    const amp = 3.2 * beat;
    return {
      x: Math.sin(this.elapsed * 58) * amp,
      y: Math.cos(this.elapsed * 49) * amp,
    };
  }

  update(dt) {
    if (this.cooldown > 0) {
      this.cooldown = Math.max(0, this.cooldown - dt);
    }

    if (!this.active) {
      this.provocation = Math.max(0, this.provocation - dt * 5.2);
      return;
    }

    this.elapsed += dt;
    if (this.elapsed >= this.duration) {
      this.active = false;
      this.cooldown = 1.6;
      this.audio.setDuck(1.0);
      if (this.onBurst) this.onBurst(this.originX, this.originY, false);
    }
  }

  draw(ctx, canvasW, canvasH) {
    if (!this.active) return;

    const t = this.elapsed;
    const cx = Math.max(130, Math.min(canvasW - 130, this.originX));
    const cy = Math.max(150, Math.min(canvasH - 70, this.originY + 26));

    let popScale = 1;
    let alpha = 1;
    if (t < 0.14) {
      const p = t / 0.14;
      ctx.save();
      ctx.fillStyle = `rgba(255, 250, 232, ${(1 - p) * 0.72})`;
      ctx.beginPath();
      ctx.arc(cx, cy - 34, 48 + p * 65, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    } else if (t < 0.34) {
      const u = (t - 0.14) / 0.2;
      popScale = 0.25 + 0.92 * Math.sin(u * Math.PI * 0.65) + 0.12 * u;
    } else if (t > this.duration - 0.26) {
      const u = (this.duration - t) / 0.26;
      popScale = Math.max(0.05, u);
      alpha = Math.max(0, u);
    }

    const laughTime = Math.max(0, t - 0.2);
    const bounce = Math.abs(Math.sin(laughTime * 11.5));
    const sx = popScale * (1 + bounce * 0.085);
    const sy = popScale * (1 - bounce * 0.075);
    const tilt = Math.sin(laughTime * 11.5) * 0.075;
    const jumpY = -bounce * 12;

    const targetH = Math.min(canvasH * 0.62, 330);
    const aspect = this.spriteLoaded ? this.sprite.naturalWidth / this.sprite.naturalHeight : 0.71;
    const drawW = targetH * aspect;
    const drawH = targetH;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx, cy);

    const sg = ctx.createRadialGradient(14, 6, 12, 16, 8, drawW * 0.56);
    sg.addColorStop(0, "rgba(44, 34, 18, 0.44)");
    sg.addColorStop(0.65, "rgba(44, 34, 18, 0.18)");
    sg.addColorStop(1, "rgba(44, 34, 18, 0)");
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(14, 8, drawW * 0.56 * popScale, drawW * 0.22 * popScale, 0.06, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(0, jumpY);
    ctx.rotate(tilt);
    ctx.scale(sx, sy);
    if (this.spriteLoaded) {
      ctx.drawImage(this.sprite, -drawW * 0.5, -drawH * 0.92, drawW, drawH);
    }
    ctx.restore();

    for (const w of this.laughWords) {
      const age = t - w.delay;
      if (age < 0 || age > 1.05) continue;
      const p = age / 1.05;
      const wa = p < 0.18 ? p / 0.18 : 1 - (p - 0.18) / 0.82;
      ctx.save();
      ctx.globalAlpha = Math.max(0, wa * alpha);
      ctx.translate(w.xOff + w.vx * age, w.yOff - drawH * 0.42 + w.vy * age);
      ctx.rotate(w.rot);
      ctx.font = `900 ${Math.round(w.size)}px "PingFang SC", "Microsoft YaHei", sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = "rgba(255, 252, 240, 0.94)";
      ctx.strokeText(w.text, 0, 0);
      ctx.fillStyle = "#3E2914";
      ctx.fillText(w.text, 0, 0);
      ctx.restore();
    }

    ctx.restore();
  }
}
