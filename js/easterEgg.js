import { loadImageWithRetry } from "./imgLoader.js";

/**
 * 物种专属「原地果冻变脸破功大笑」演出引擎（v1.6）：
 * - 告别突兀白光闪切变身恐龙，保留每个物种原本的身体形态，原地弹性变脸长出经典奶龙狂笑大白牙！
 * - 按物种按需懒加载 `${speciesId}-laugh.webp`，未提供专属图时平滑兜底回原版 `nailong-laugh.webp`（零 404）
 * - 奶虾水草缸支持「一大一小双虾同步原地狂笑 + 满缸冒泡」！
 */
const SPECIES_LAUGH_CONFIG = {
  crab: { src: "assets/images/crab-laugh.webp", heightRatio: 0.34, maxH: 205, yShift: 18 },
  bird: { src: "assets/images/bird-laugh.webp", heightRatio: 0.42, maxH: 235, yShift: 26 },
  elephant: { src: "assets/images/elephant-laugh.webp", heightRatio: 0.45, maxH: 250, yShift: 26 },
  rabbit: { src: "assets/images/rabbit-laugh.webp", heightRatio: 0.48, maxH: 268, yShift: 26 },
  scorpion: { src: "assets/images/scorpion-laugh.webp", heightRatio: 0.45, maxH: 255, yShift: 26 },
  mouse: { src: "assets/images/mouse-laugh.webp", heightRatio: 0.45, maxH: 248, yShift: 26 },
  shrimp: {
    src: "assets/images/shrimp-laugh.webp",
    heightRatio: 0.37,
    maxH: 215,
    yShift: 44,
    floating: true,
    twin: true,
  },
  cat: { src: "assets/images/cat-laugh.webp", heightRatio: 0.41, maxH: 235, yShift: 24 },
  dog: { src: "assets/images/dog-laugh.webp", heightRatio: 0.43, maxH: 245, yShift: 24 },
  penguin: {
    src: "assets/images/penguin-laugh.webp",
    heightRatio: 0.44,
    maxH: 248,
    yShift: 26,
    twin: true,
    iceSpin: true,
  },
  pterosaur: {
    src: "assets/images/ptero-laugh.webp",
    heightRatio: 0.46,
    maxH: 256,
    yShift: 24,
  },
  turtle: {
    src: "assets/images/turtle-laugh.webp",
    heightRatio: 0.46,
    maxH: 256,
    yShift: 22,
  },
  capybara: {
    src: "assets/images/capybara-laugh.webp",
    heightRatio: 0.43,
    maxH: 248,
    yShift: 22,
    floating: true,
  },
  snake: {
    src: "assets/images/snake-laugh.webp",
    heightRatio: 0.45,
    maxH: 255,
    yShift: 22,
  },
};

export class NailongEasterEgg {
  constructor(audio, onTrigger = null) {
    this.audio = audio;
    this.onTrigger = onTrigger;

    this.speciesId = "crab";
    this.sprites = {};
    this.loaded = {};
    this.requested = {};

    this.fallbackSprite = new Image();
    this.fallbackLoaded = false;
    this.fallbackRequested = false;

    this.provocation = 0;
    this.active = false;
    this.elapsed = 0;
    this.duration = 4.0;
    this.originX = 480;
    this.originY = 360;
    this.laughWords = [];
    this.bubbles = [];
    this.cooldown = 0;
    this.onBurst = null;
  }

  setSpecies(speciesId) {
    this.speciesId = speciesId || "crab";
    // 让首屏背景先发请求，250ms 后立刻静默预热当前物种专属破功图，避免秒点触发时未就绪
    setTimeout(() => this.ensureSpeciesLoaded(this.speciesId), 250);
  }

  ensureFallbackLoaded() {
    if (this.fallbackRequested) return;
    this.fallbackRequested = true;
    loadImageWithRetry(this.fallbackSprite, "assets/images/nailong-laugh.webp", {
      priority: "low",
      onLoad: () => {
        this.fallbackLoaded = true;
      },
    });
  }

  ensureSpeciesLoaded(speciesId) {
    const cfg = SPECIES_LAUGH_CONFIG[speciesId];
    if (!cfg || !cfg.src) {
      this.ensureFallbackLoaded();
      return;
    }
    if (this.requested[speciesId]) return;
    this.requested[speciesId] = true;
    const img = new Image();
    this.sprites[speciesId] = img;
    loadImageWithRetry(img, cfg.src, {
      priority: "low",
      onLoad: () => {
        this.loaded[speciesId] = true;
      },
    });
  }

  reset() {
    this.provocation = 0;
    this.active = false;
    this.elapsed = 0;
    this.cooldown = 0;
    this.bubbles = [];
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

  trigger(x, y, onBurst = null) {
    this.ensureSpeciesLoaded(this.speciesId);
    if (this.active) return;
    this.active = true;
    this.elapsed = 0;
    this.provocation = 0;
    this.originX = x;
    this.originY = y;
    this.onBurst = onBurst;
    this.laughWords = [];
    this.bubbles = [];

    // 骤停自然白噪音制造喜剧反差
    this.audio.setDuck(0.05);
    if (this.onBurst) this.onBurst(x, y, true);

    const soundDur = this.audio.playNailongLaugh();
    this.duration = Math.max(2.65, soundDur + 0.2);

    const tokens = ["哈", "哈哈", "哈哈哈", "噗哈哈", "哈!"];
    const wordCount = Math.max(11, Math.round(this.duration * 4.2));
    for (let i = 0; i < wordCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      this.laughWords.push({
        text: tokens[i % tokens.length],
        delay: 0.14 + i * ((this.duration - 0.72) / wordCount),
        xOff: side * (56 + Math.random() * 78),
        yOff: -48 - Math.random() * 80,
        vx: side * (16 + Math.random() * 24),
        vy: -(28 + Math.random() * 26),
        rot: side * (0.08 + Math.random() * 0.22),
        size: 18 + Math.random() * 14,
      });
    }

    // 奶虾水下专属笑到冒泡气泡雨
    if (SPECIES_LAUGH_CONFIG[this.speciesId]?.floating) {
      for (let i = 0; i < 18; i++) {
        this.bubbles.push({
          delay: Math.random() * (this.duration - 0.5),
          xOff: (Math.random() - 0.5) * 160,
          yOff: -20 - Math.random() * 45,
          vy: -(52 + Math.random() * 48),
          r: 3 + Math.random() * 5,
          phase: Math.random() * Math.PI * 2,
        });
      }
    }

    if (this.onTrigger) this.onTrigger();
  }

  getCameraShake() {
    if (!this.active || this.elapsed < 0.08 || this.elapsed > this.duration - 0.24) {
      return { x: 0, y: 0 };
    }
    const beat = Math.abs(Math.sin((this.elapsed - 0.08) * 18));
    const amp = 2.6 * beat;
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

  _drawLaughCreature(ctx, sprite, cx, cy, targetH, t, phaseOffset = 0, flipX = 1, floating = false) {
    // 丝滑原地果冻弹性变脸（告别白屏硬切和缩成针尖消失！）
    let popScale = 1;
    let extraSx = 1;
    let extraSy = 1;
    if (t < 0.16) {
      const u = t / 0.16;
      // 弹性膨胀波：0.88 -> 1.13 -> 1.0
      popScale = 0.88 + 0.25 * Math.sin(u * Math.PI * 0.85) + 0.06 * u;
      extraSx = 1 + Math.sin(u * Math.PI) * 0.12;
      extraSy = 1 - Math.sin(u * Math.PI) * 0.08;
    } else if (t > this.duration - 0.22) {
      const u = (this.duration - t) / 0.22; // 1 -> 0
      popScale = 0.94 + 0.06 * u;
      extraSx = 1 + (1 - u) * 0.05;
      extraSy = 1 - (1 - u) * 0.04;
    }

    const laughTime = Math.max(0, t - 0.08) + phaseOffset;
    const bounce = Math.abs(Math.sin(laughTime * 12));
    const sx = popScale * extraSx * (1 + bounce * 0.085) * flipX;
    const sy = popScale * extraSy * (1 - bounce * 0.075);
    const tilt = Math.sin(laughTime * 12) * 0.075 * flipX;
    const jumpY = floating ? Math.sin(laughTime * 7.5) * 11 - bounce * 6 : -bounce * 11;

    const aspect = sprite.naturalWidth / sprite.naturalHeight;
    const drawW = targetH * aspect;
    const drawH = targetH;

    ctx.save();
    ctx.translate(cx, cy);

    // 陆地物种保留自然柔和接地阴影，水下奶虾不画硬陆地影
    if (!floating) {
      const sg = ctx.createRadialGradient(8, 5, 10, 8, 6, drawW * 0.48);
      sg.addColorStop(0, "rgba(44, 34, 18, 0.36)");
      sg.addColorStop(0.68, "rgba(44, 34, 18, 0.14)");
      sg.addColorStop(1, "rgba(44, 34, 18, 0)");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.ellipse(8, 6, drawW * 0.48 * popScale, drawW * 0.16 * popScale, 0.04, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(0, jumpY);
    ctx.rotate(tilt);
    ctx.scale(sx, sy);
    ctx.drawImage(sprite, -drawW * 0.5, -drawH * 0.92, drawW, drawH);
    ctx.restore();

    ctx.restore();
  }

  draw(ctx, canvasW, canvasH) {
    if (!this.active) return;

    const cfg = SPECIES_LAUGH_CONFIG[this.speciesId] || {
      src: null,
      heightRatio: 0.52,
      maxH: 290,
      yShift: 26,
    };

    const useSpecies = Boolean(cfg.src && this.loaded[this.speciesId]);
    if (cfg.src && !useSpecies) {
      // 专属狂笑图正在解码中，确保已发起请求且绝不误回退成原版站立奶龙
      this.ensureSpeciesLoaded(this.speciesId);
      return;
    }
    const sprite = useSpecies
      ? this.sprites[this.speciesId]
      : this.fallbackLoaded
      ? this.fallbackSprite
      : null;
    if (!sprite) {
      this.ensureFallbackLoaded();
      return;
    }

    const t = this.elapsed;
    const cx = Math.max(120, Math.min(canvasW - 120, this.originX));
    const cy = Math.max(145, Math.min(canvasH - 52, this.originY + cfg.yShift));
    const targetH = Math.min(canvasH * cfg.heightRatio, cfg.maxH);

    // 1. 双胞胎物种彩蛋（双奶虾 / 双奶企鹅）：一大一小原地一起同步破功狂笑！
    const slideShift = cfg.iceSpin ? Math.sin(t * 7.5) * Math.min(48, canvasW * 0.06) : 0;
    const spinFlip = cfg.iceSpin ? (Math.cos(t * 7.5) >= 0 ? 1 : -1) : 1;
    if (useSpecies && cfg.twin) {
      const babyX = cx - slideShift * 0.8 + (cx > canvasW * 0.52 ? -targetH * 0.72 : targetH * 0.72);
      const babyY = Math.max(135, Math.min(canvasH - 58, cy + (cfg.floating ? -16 : 10)));
      this._drawLaughCreature(ctx, sprite, babyX, babyY, targetH * 0.72, t, 0.42, -spinFlip, Boolean(cfg.floating));
    }

    // 2. 主角物种原地弹性变脸狂笑（奶企鹅在冰面打滑陀螺转圈狂笑！）
    this._drawLaughCreature(ctx, sprite, cx + slideShift, cy, targetH, t, 0, spinFlip, Boolean(cfg.floating));

    // 3. 奶虾专属水中笑出泡泡雨
    if (cfg.floating && this.bubbles.length > 0) {
      ctx.save();
      for (const b of this.bubbles) {
        const age = t - b.delay;
        if (age < 0 || age > 1.5) continue;
        const p = age / 1.5;
        const bx = cx + b.xOff + Math.sin(age * 6 + b.phase) * 9;
        const by = cy - targetH * 0.55 + b.yOff + b.vy * age;
        ctx.globalAlpha = Math.max(0, (1 - p) * 0.78);
        ctx.strokeStyle = "rgba(232, 252, 255, 0.9)";
        ctx.fillStyle = "rgba(215, 248, 255, 0.25)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(bx, by, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4. 魔性漂浮「哈哈哈」弹幕字
    ctx.save();
    ctx.translate(cx, cy);
    for (const w of this.laughWords) {
      const age = t - w.delay;
      if (age < 0 || age > 1.05) continue;
      const p = age / 1.05;
      const wa = p < 0.18 ? p / 0.18 : 1 - (p - 0.18) / 0.82;
      ctx.save();
      ctx.globalAlpha = Math.max(0, wa);
      ctx.translate(w.xOff + w.vx * age, w.yOff - targetH * 0.45 + w.vy * age);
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
