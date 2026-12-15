import { sizeMultiplier } from "../size.js";
import { loadImageWithRetry } from "../imgLoader.js";
import { viewport } from "../viewport.js?v=3.3.4";
import { SnakeArcadeGame } from "./snakeArcade.js?v=4.3.5";

export const FLUTE_SONGS = [
  {
    id: "twinkle",
    title: "小星星",
    icon: "⭐",
    notes: [0, 0, 4, 4, 5, 5, 4, 3, 3, 2, 2, 1, 1, 0],
  },
  {
    id: "jasmine",
    title: "茉莉花",
    icon: "🌸",
    notes: [2, 2, 4, 5, 7, 7, 5, 4, 4, 5, 4],
  },
  {
    id: "ode",
    title: "欢乐颂",
    icon: "🎵",
    notes: [2, 2, 3, 4, 4, 3, 2, 1, 0, 0, 1, 2, 2, 1, 1],
  },
  {
    id: "farewell",
    title: "送别",
    icon: "🌙",
    notes: [4, 2, 4, 7, 5, 7, 4, 4, 0, 1, 2, 1, 0, 1],
  },
];

export const FLUTE_MELODY = FLUTE_SONGS[0].notes;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function createSeededRandom(seed = 202616) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

class BambooHabitat {
  constructor() {
    this.bgImage = new Image();
    this.bgLoaded = false;
    loadImageWithRetry(this.bgImage, "assets/images/bg-snake-day.webp", {
      priority: "high",
      onLoad: () => {
        this.bgLoaded = true;
      },
    });

    this.nightImage = new Image();
    this.nightLoaded = false;
    loadImageWithRetry(this.nightImage, "assets/images/bg-snake-night.webp", {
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

    const rand = createSeededRandom(1616);
    this.sunMotes = Array.from({ length: 18 }, () => ({
      u: 0.1 + rand() * 0.8,
      v: 0.12 + rand() * 0.62,
      r: 1.4 + rand() * 2.1,
      phase: rand() * Math.PI * 2,
      spd: 0.45 + rand() * 0.65,
      drift: (rand() - 0.5) * 0.025,
    }));

    this.fireflies = Array.from({ length: 16 }, () => ({
      u: 0.12 + rand() * 0.78,
      v: 0.15 + rand() * 0.56,
      r: 1.6 + rand() * 2.1,
      phase: rand() * Math.PI * 2,
      spd: 1.1 + rand() * 1.4,
      du: (rand() - 0.5) * 0.028,
      dv: (rand() - 0.5) * 0.022,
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
    this.drawRect = {
      x: (w - dw) * 0.5,
      y: (h - dh) * 0.5,
      w: dw,
      h: dh,
    };
    return this.drawRect;
  }

  uvToCanvas(u, v) {
    return {
      x: this.drawRect.x + u * this.drawRect.w,
      y: this.drawRect.y + v * this.drawRect.h,
    };
  }

  spawnParticle(x, y, mode = "sparkle", count = 1, label = "") {
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 110) this.particles.shift();
      let vx = (Math.random() - 0.5) * 70;
      let vy = -45 - Math.random() * 55;
      let gravity = 35;
      let size = 5 + Math.random() * 4;
      let life = 0.85 + Math.random() * 0.4;
      let color = "#ffe57f";

      if (mode === "heart") {
        vx = (Math.random() - 0.5) * 38;
        vy = -52 - Math.random() * 34;
        gravity = -12;
        size = 7 + Math.random() * 3;
        life = 0.95;
        color = "#ff7c96";
      } else if (mode === "burp") {
        vx = 18 + (Math.random() - 0.5) * 26;
        vy = -44 - Math.random() * 26;
        gravity = -22;
        size = 5 + Math.random() * 4.5;
        life = 0.9;
        color = "rgba(255, 250, 235, 0.88)";
      } else if (mode === "note") {
        vx = (Math.random() - 0.5) * 48;
        vy = -56 - Math.random() * 30;
        gravity = -8;
        size = 15 + Math.random() * 4;
        life = 1.05;
        color = label === "★" ? "#ffd23f" : "#a3ee9e";
      } else if (mode === "crumb") {
        vx = (Math.random() - 0.5) * 90;
        vy = -55 - Math.random() * 65;
        gravity = 320;
        size = 3 + Math.random() * 2.5;
        life = 0.55;
        color = "#ef7e6d";
      }

      this.particles.push({ x, y, vx, vy, gravity, size, life, t: 0, mode, color, label });
    }
  }

  update(dt) {
    this.time += dt;
    this.nightMix += (this.targetNight - this.nightMix) * Math.min(1, dt * 4.2);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.t += dt;
      if (p.t >= p.life) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  drawBackground(ctx, w, h) {
    this.computeDrawRect(w, h);
    const { x, y, w: dw, h: dh } = this.drawRect;

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    if (this.nightMix > 0.5) {
      grad.addColorStop(0, "#0b1a17");
      grad.addColorStop(1, "#132923");
    } else {
      grad.addColorStop(0, "#759f5c");
      grad.addColorStop(1, "#4e6d40");
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    if (this.bgLoaded) {
      ctx.save();
      ctx.globalAlpha = 1 - (this.nightLoaded ? this.nightMix : 0);
      ctx.drawImage(this.bgImage, x, y, dw, dh);
      ctx.restore();
    }

    if (this.nightLoaded && this.nightMix > 0.01) {
      ctx.save();
      ctx.globalAlpha = this.nightMix;
      ctx.drawImage(this.nightImage, x, y, dw, dh);
      ctx.restore();
    } else if (!this.nightLoaded && this.nightMix > 0.01) {
      ctx.fillStyle = `rgba(10, 24, 34, ${(this.nightMix * 0.45).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    // 白昼竹林暖阳微尘
    if (this.nightMix < 0.85) {
      const dayAlpha = (1 - this.nightMix) * 0.45;
      ctx.save();
      for (const m of this.sunMotes) {
        const u = m.u + Math.sin(this.time * m.spd + m.phase) * m.drift;
        const v = m.v + Math.cos(this.time * m.spd * 0.7 + m.phase) * 0.014;
        const p = this.uvToCanvas(u, v);
        const pulse = 0.45 + 0.55 * Math.sin(this.time * 1.6 + m.phase);
        ctx.fillStyle = `rgba(255, 245, 195, ${(dayAlpha * pulse).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 月夜萤火虫微光
    if (this.nightMix > 0.08) {
      ctx.save();
      for (const f of this.fireflies) {
        const u = f.u + Math.sin(this.time * f.spd * 0.55 + f.phase) * f.du;
        const v = f.v + Math.cos(this.time * f.spd * 0.45 + f.phase) * f.dv;
        const p = this.uvToCanvas(u, v);
        const pulse = Math.max(0, Math.sin(this.time * f.spd + f.phase));
        const a = this.nightMix * (0.28 + 0.72 * pulse);
        const g = ctx.createRadialGradient(p.x, p.y, 0.4, p.x, p.y, f.r * 5.2);
        g.addColorStop(0, `rgba(232, 255, 152, ${a.toFixed(3)})`);
        g.addColorStop(0.5, `rgba(176, 236, 118, ${(a * 0.35).toFixed(3)})`);
        g.addColorStop(1, "rgba(176, 236, 118, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, f.r * 5.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawForeground(ctx) {
    ctx.save();
    for (const p of this.particles) {
      const alpha = clamp(1 - p.t / p.life, 0, 1);
      ctx.globalAlpha = alpha;
      if (p.mode === "heart") {
        ctx.fillStyle = p.color;
        const r = p.size * 0.42;
        ctx.beginPath();
        ctx.arc(p.x - r * 0.6, p.y, r * 0.7, 0, Math.PI * 2);
        ctx.arc(p.x + r * 0.6, p.y, r * 0.7, 0, Math.PI * 2);
        ctx.moveTo(p.x - r * 1.28, p.y + r * 0.15);
        ctx.lineTo(p.x, p.y + r * 1.45);
        ctx.lineTo(p.x + r * 1.28, p.y + r * 0.15);
        ctx.fill();
      } else if (p.mode === "burp") {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.mode === "note") {
        ctx.fillStyle = p.color;
        ctx.font = `700 ${Math.round(p.size)}px -apple-system, BlinkMacSystemFont, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(p.label || "♪", p.x, p.y);
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

export class SnakeScene {
  constructor(audio) {
    this.audio = audio;
    this.habitat = new BambooHabitat();
    this.onArcadeRunEnd = null;
    this.arcade = new SnakeArcadeGame(audio, {
      onWin: () => {
        this.didArcadeWinFlag = true;
      },
      onRunEnd: (info) => {
        this.onArcadeRunEnd?.(info);
      },
    });

    this.meta = {
      id: "snake",
      tag: "NAI · NO. 16",
      name: "奶蛇",
      latin: "Elaphe nailongus",
      dayTag: "暖阳竹林",
      nightTag: "萤火竹夜",
      secondaryToolLabel: "鲜嫩小肉块",
      secondaryToolTitle: "投喂小肉块",
      tertiaryToolLabel: "催蛇小木笛",
      tertiaryToolTitle: "催蛇小木笛（经典曲目八孔连奏）",
      sizeTitle: "调整奶蛇体格",
      scaleLabel: "小蛇大小",
      plumpLabel: "圆润肥美度",
      desc: "盘在暖阳竹林大苔石上的 3D 奶黄软胶小蛇。摸摸圆脑袋会惬意吐出粉红小信子，点空地会贴地扭着 S 型游动，喂肉时会俯身大口咬住再鼓起圆肚皮，还能吹响八孔催蛇小木笛弹奏经典名曲！",
      tips: [
        { label: "✋ 抚摸", text: "轻抚圆脑袋吐出粉红小信子；点击苔石空地引导奶蛇扭动游走；连戳尾巴触发大笑。" },
        { label: "🥩 投喂", text: "抛投鲜嫩小肉块，奶蛇会游过去俯身咬住吃掉，再把肚皮撑得圆滚滚打小嗝。" },
        { label: "🪈 吹笛", text: "切催蛇小木笛后点击下方圆形音孔（或键盘 1~8 / A~K）按亮奏响经典名曲，可点「换曲」切歌。" },
      ],
      warn: "",
      photoCaption: "奶蛇栖息观察 · 暖阳竹林苔石",
      photoLaughCaption: "奶蛇破功名场面 · 笑到盘不住",
    };

    this.sprites = {
      idle: new Image(),
      eat: new Image(),
      slither: new Image(),
      tongue: new Image(),
      bulge: new Image(),
      dance: new Image(),
      meat: new Image(),
      goldMeat: new Image(),
      flute: new Image(),
    };
    this._loadSprites();

    this.snake = {
      u: 0.50,
      v: 0.71,
      homeU: 0.50,
      homeV: 0.71,
      x: 480,
      y: 380,
      scale: 1.0,
      plump: 1.0,
      facing: 1,
      pose: "idle",
      poseTimer: 0,
      squish: 0,
      squishVel: 0,
      coilTight: 0,
      swayPhase: 0,
      swayAmp: 0,
      swayTarget: 0,
      slitherTarget: null,
      hoverProvokeAcc: 0,
      soundCooldown: 0,
      time: 0,
    };

    this.meatDrops = [];
    this.eatingDrop = null;
    this.pendingBulge = false;
    this.slitherStepAcc = 0;
    this.songIndex = 0;
    this.melodyStep = 0;
    this.portalTransition = null;
    this.fluteShake = 0;

    this.didPetFlag = false;
    this.didEatFlag = false;
    this.didDanceFlag = false;
    this.didArcadeWinFlag = false;

    this._lastCanvasW = 960;
    this._lastCanvasH = 600;
  }

  _loadSprites() {
    loadImageWithRetry(this.sprites.idle, "assets/images/snake-idle.webp", { priority: "high" });
    loadImageWithRetry(this.sprites.eat, "assets/images/snake-eat.webp", { priority: "auto" });
    loadImageWithRetry(this.sprites.slither, "assets/images/snake-slither.webp", { priority: "auto" });
    loadImageWithRetry(this.sprites.tongue, "assets/images/snake-tongue.webp", { priority: "auto" });
    loadImageWithRetry(this.sprites.bulge, "assets/images/snake-bulge.webp", { priority: "auto" });
    loadImageWithRetry(this.sprites.dance, "assets/images/snake-dance.webp", { priority: "auto" });
    loadImageWithRetry(this.sprites.meat, "assets/images/prop-meat.webp", { priority: "auto" });
    loadImageWithRetry(this.sprites.goldMeat, "assets/images/prop-gold-meat.webp", { priority: "auto" });
    loadImageWithRetry(this.sprites.flute, "assets/images/prop-flute.webp", { priority: "auto" });
  }

  get arcadeActive() {
    return Boolean(this.arcade.active);
  }

  get arcadePhase() {
    return this.arcade.phase;
  }

  get portalActive() {
    return Boolean(this.portalTransition);
  }

  getArcadeSnapshot() {
    return this.arcade.getSnapshot();
  }

  queueArcadeDirection(dx, dy) {
    return this.arcade.queueDirection(dx, dy);
  }

  continueArcadeEndless() {
    return this.arcade.continueEndless();
  }

  retryArcade() {
    this.arcade.retry();
  }

  exitArcade() {
    this.arcade.exit();
    this.portalTransition = null;
    this.snake.pose = "idle";
    this.snake.poseTimer = 0;
  }

  nextSong() {
    this.songIndex = (this.songIndex + 1) % FLUTE_SONGS.length;
    this.melodyStep = 0;
    return FLUTE_SONGS[this.songIndex];
  }

  getFluteState() {
    const song = FLUTE_SONGS[this.songIndex] || FLUTE_SONGS[0];
    return {
      songIndex: this.songIndex,
      songId: song.id,
      songTitle: song.title,
      songIcon: song.icon,
      melodyStep: this.melodyStep,
      melodyTotal: song.notes.length,
      nextHole: song.notes[this.melodyStep] ?? 0,
      arcadeReady: Boolean(this.portalTransition) || this.arcade.active,
    };
  }

  init(w, h) {
    this._lastCanvasW = w;
    this._lastCanvasH = h;
    this.habitat.computeDrawRect(w, h);
    const p = this.habitat.uvToCanvas(this.snake.u, this.snake.v);
    this.snake.x = p.x;
    this.snake.y = p.y;
  }

  onResize(_prevW, _prevH, w, h) {
    if (w !== _prevW || h !== _prevH) this.arcade.onPointerUp();
    this.init(w, h);
  }

  setNightMode(isNight, immediate = false) {
    this.habitat.setNightMode(isNight);
    if (immediate) {
      this.habitat.nightMix = isNight ? 1 : 0;
    }
  }

  setSizeParams(scale, plump) {
    this.sizeLevels = { scale, plump };
    this.snake.scale = sizeMultiplier(scale, 0.65, 1.45);
    this.snake.plump = sizeMultiplier(plump, 0.72, 1.42);
  }

  getSizeParams() {
    return this.sizeLevels ?? { scale: 5, plump: 5 };
  }

  getEntityPosition() {
    return { x: this.snake.x, y: this.snake.y };
  }

  getAmbienceMetric() {
    return 0.48 + 0.16 * Math.sin(this.snake.time * 0.7);
  }

  isHoveringEasterHotspot() {
    return false;
  }

  onToolChange() {
    this.snake.hoverProvokeAcc = 0;
    this.snake.swayAmp *= 0.4;
  }

  _getMetrics(w, h) {
    const es = viewport.getEntityScale(w, 0.50, 1.12);
    // 短画布按石面上方的空间分配放大区间，保留高档之间的差异。
    const neutralH = clamp(Math.min(h * 0.49, w * 0.34), Math.min(150, h * 0.60), 295) * (0.94 + 0.06 * es);
    const maxScale = Math.min(1.45, h * 0.69 / neutralH);
    const baseH = neutralH * (this.snake.scale <= 1 ? this.snake.scale : 1 + (this.snake.scale - 1) * (maxScale - 1) / 0.45);
    const spr = this.sprites.idle;
    const aspect = spr.naturalWidth && spr.naturalHeight ? spr.naturalWidth / spr.naturalHeight : 0.94;
    const bodyW = baseH * aspect * this.snake.plump;
    const headX = this.snake.x + bodyW * 0.10 * this.snake.facing;
    const headY = this.snake.y - baseH * 0.66;
    return { baseH, bodyW, headX, headY };
  }

  _hitTestSnake(px, py, w, h) {
    const { baseH, bodyW, headX, headY } = this._getMetrics(w, h);
    const hm = viewport.hitMult();
    const headDist = Math.hypot(px - headX, py - headY);
    if (headDist <= Math.max(46, bodyW * 0.32) * hm) return "head";
    const cx = this.snake.x;
    const cy = this.snake.y - baseH * 0.25;
    const dx = (px - cx) / (Math.max(58, bodyW * 0.56) * hm);
    const dy = (py - cy) / (Math.max(44, baseH * 0.36) * hm);
    if (dx * dx + dy * dy <= 1.0) return "tail";
    return null;
  }

  onKeyAction(w, easterEgg) {
    if (this.arcade.active) return;
    if (easterEgg?.active) return;
    this._triggerPetReaction();
  }

  _triggerPetReaction() {
    this.snake.pose = "tongue";
    this.snake.poseTimer = 2.0;
    this.snake.squishVel = -3.4;
    this.didPetFlag = true;
    if (this.snake.soundCooldown <= 0) {
      this.audio.playSnakeHiss();
      this.snake.soundCooldown = 0.42;
    }
    const { headX, headY } = this._getMetrics(this._lastCanvasW, this._lastCanvasH);
    this.habitat.spawnParticle(headX, headY - 12, "heart", 2);
  }

  _triggerTailPoke(px, py, easterEgg) {
    this.snake.coilTight = 1.0;
    this.snake.squishVel = 4.5;
    this.audio.playBubble();
    this.habitat.spawnParticle(px, py, "sparkle", 3);
    if (easterEgg && this.snake.pose !== "dance") {
      easterEgg.addProvocation(24, this.snake.x, this.snake.y - 45, () => {
        this.meatDrops = [];
        this.snake.slitherTarget = null;
      });
    }
  }

  playFluteHole(holeIndex) {
    if (this.arcade.active || this.portalTransition) return;
    const idx = Math.max(0, Math.min(7, Number(holeIndex) || 0));
    this.audio.playFluteNote(idx);
    this.fluteShake = 1.0;

    this.snake.pose = "dance";
    this.snake.poseTimer = 2.3;
    this.snake.swayAmp = 1.0;
    this.snake.swayTarget = (idx - 3.5) * 0.085;
    this.snake.squishVel = -2.2;

    const { headX, headY } = this._getMetrics(this._lastCanvasW, this._lastCanvasH);
    const song = FLUTE_SONGS[this.songIndex] || FLUTE_SONGS[0];
    const expected = song.notes[this.melodyStep];
    if (idx === expected) {
      this.melodyStep++;
      this.habitat.spawnParticle(headX + (Math.random() - 0.5) * 28, headY - 14, "note", 1, "★");
      if (this.melodyStep >= song.notes.length) {
        this.didDanceFlag = true;
        this.melodyStep = 0;
        this.portalTransition = {
          t: 0,
          duration: 1.25,
          startedArcade: false,
          songTitle: song.title,
        };
        this.audio.playSnakePortalTransition?.();
        this.habitat.spawnParticle(this.snake.x, headY - 18, "note", 6, "♫");
      }
    } else {
      this.habitat.spawnParticle(headX + (Math.random() - 0.5) * 28, headY - 14, "note", 1, idx % 2 === 0 ? "♪" : "♫");
    }
  }

  onPointerDown(pt, input, w = this._lastCanvasW, h = this._lastCanvasH, easterEgg) {
    this._lastCanvasW = w;
    this._lastCanvasH = h;
    if (this.arcade.active) {
      if (!this.portalTransition) this.arcade.onPointerDown(pt);
      return;
    }
    if (this.portalTransition || easterEgg?.active) return;

    const hit = this._hitTestSnake(pt.x, pt.y, w, h);

    if (input.tool === "primary") {
      if (hit === "head") {
        this._triggerPetReaction();
      } else if (hit === "tail") {
        this._triggerTailPoke(pt.x, pt.y, easterEgg);
      } else {
        // 点空苔石引导奶蛇贴地游动过去
        const dr = this.habitat.drawRect;
        const tu = clamp((pt.x - dr.x) / Math.max(1, dr.w), 0.24, 0.76);
        const tv = clamp((pt.y - dr.y) / Math.max(1, dr.h), 0.61, 0.79);
        this.snake.slitherTarget = { u: tu, v: tv };
        this.snake.facing = tu >= this.snake.u ? 1 : -1;
        if (this.snake.pose !== "eat" && this.snake.pose !== "bulge") {
          this.snake.pose = "idle";
          this.snake.poseTimer = 0;
        }
        this.audio.playSandShuffle(0.18);
      }
      return;
    }

    if (input.tool === "secondary") {
      // 投喂鲜嫩小肉块到苔石或直接递给蛇嘴
      const dr = this.habitat.drawRect;
      const du = clamp((pt.x - dr.x) / Math.max(1, dr.w), 0.24, 0.76);
      const dv = clamp((pt.y - dr.y) / Math.max(1, dr.h), 0.58, 0.80);
      const landing = this.habitat.uvToCanvas(du, dv);
      if (this.meatDrops.length >= 4) this.meatDrops.shift();
      this.meatDrops.push({
        u: du,
        v: dv,
        x: pt.x,
        y: Math.min(landing.y - 36, pt.y),
        targetX: landing.x,
        targetY: landing.y,
        vy: -110,
        landed: hit === "head",
        age: 0,
      });
      if (hit === "head") {
        this._consumeMeatAt(this.meatDrops.pop());
      } else {
        this.audio.playBubble();
      }
      return;
    }

    // 吹笛模式下禁止点空白处触发音符，必须精准点击底部圆形音孔或按对应琴键
    if (input.tool === "tertiary") {
      return;
    }
  }

  onPointerMove(pt, input, w = this._lastCanvasW, h = this._lastCanvasH, dist = 0, easterEgg) {
    this._lastCanvasW = w;
    this._lastCanvasH = h;
    if (this.arcade.active) {
      this.arcade.onPointerMove(pt);
      return;
    }
    if (easterEgg?.active) return;

    const hit = this._hitTestSnake(pt.x, pt.y, w, h);

    if (input.tool === "primary" && input.down && dist > 3) {
      if (hit === "head") {
        this._triggerPetReaction();
      } else if (hit === "tail") {
        this.snake.coilTight = Math.min(1, this.snake.coilTight + 0.16);
        if (easterEgg) {
          easterEgg.addProvocation(dist * 0.16, this.snake.x, this.snake.y - 40, () => {
            this.meatDrops = [];
          });
        }
      }
    } else if (input.tool === "secondary") {
      const { headX, headY } = this._getMetrics(w, h);
      const d = Math.hypot(pt.x - headX, pt.y - headY);
      const triggerR = viewport.scaledHit(145, w);
      if (d <= triggerR) {
        this.snake.swayAmp = Math.max(this.snake.swayAmp, 0.45);
        this.snake.swayTarget = clamp((pt.x - this.snake.x) / 260, -0.22, 0.22);
        if (easterEgg && dist > 1.5) {
          this.snake.hoverProvokeAcc += dist * 0.14;
          if (this.snake.hoverProvokeAcc >= 6) {
            const add = this.snake.hoverProvokeAcc;
            this.snake.hoverProvokeAcc = 0;
            easterEgg.addProvocation(add, this.snake.x, this.snake.y - 45, () => {
              this.meatDrops = [];
            });
          }
        }
      }
    }
  }

  onPointerUp(p) {
    if (this.arcade.active) {
      this.arcade.onPointerUp(p, this._lastCanvasW, this._lastCanvasH);
    }
  }

  _consumeMeatAt(drop) {
    if (!drop) return;
    if (drop.u < this.snake.u - 0.01) this.snake.facing = -1;
    else if (drop.u > this.snake.u + 0.01) this.snake.facing = 1;
    this.snake.pose = "eat";
    this.snake.poseTimer = 0.62;
    this.pendingBulge = true;
    this.eatingDrop = { ...drop, elapsed: 0 };
    this.snake.squishVel = -2.4;
    this.snake.slitherTarget = null;
    this.didEatFlag = true;
    this.audio.playSnakeChomp?.();
    const { headX, headY } = this._getMetrics(this._lastCanvasW, this._lastCanvasH);
    this.habitat.spawnParticle(headX + 14 * this.snake.facing, headY + 18, "crumb", 7);
  }

  update(dt, input, w, h, isNight, easterEgg) {
    this._lastCanvasW = w;
    this._lastCanvasH = h;
    this.habitat.setNightMode(isNight);
    this.habitat.update(dt);
    this.habitat.computeDrawRect(w, h);

    if (this.portalTransition) {
      this.portalTransition.t += dt;
      if (!this.portalTransition.startedArcade && this.portalTransition.t >= 0.62) {
        this.portalTransition.startedArcade = true;
        this.arcade.start();
      }
      if (this.portalTransition.t >= this.portalTransition.duration) {
        this.portalTransition = null;
      }
    }

    if (this.arcade.active) {
      if (!this.portalTransition) {
        this.arcade.update(dt);
      }
      return;
    }

    const s = this.snake;
    s.time += dt;
    s.soundCooldown = Math.max(0, s.soundCooldown - dt);
    s.coilTight = Math.max(0, s.coilTight - dt * 1.4);
    this.fluteShake = Math.max(0, this.fluteShake - dt * 3.8);

    // 弹簧形变复位
    const springK = 140;
    const damp = 12;
    s.squishVel += (-springK * s.squish - damp * s.squishVel) * dt;
    s.squish += s.squishVel * dt;

    if (this.eatingDrop) {
      this.eatingDrop.elapsed += dt;
    }

    if (s.poseTimer > 0) {
      s.poseTimer -= dt;
      if (s.poseTimer <= 0) {
        s.poseTimer = 0;
        if (s.pose === "eat" && this.pendingBulge) {
          this.pendingBulge = false;
          this.eatingDrop = null;
          s.pose = "bulge";
          s.poseTimer = 2.6;
          s.squishVel = -4.2;
          this.audio.playSnakeGulp();
          const { headX, headY } = this._getMetrics(w, h);
          this.habitat.spawnParticle(headX + 12 * s.facing, headY - 8, "burp", 3);
        } else {
          this.pendingBulge = false;
          this.eatingDrop = null;
          s.pose = "idle";
        }
      }
    }

    // 摇摆衰减
    s.swayPhase += dt * (s.pose === "dance" ? 5.6 : 3.2);
    s.swayAmp = Math.max(0, s.swayAmp - dt * 0.45);
    s.swayTarget *= Math.max(0, 1 - dt * 2.5);

    // 肉块下落物理
    for (let i = this.meatDrops.length - 1; i >= 0; i--) {
      const m = this.meatDrops[i];
      m.age += dt;
      if (!m.landed) {
        m.vy += 680 * dt;
        m.y += m.vy * dt;
        if (m.y >= m.targetY) {
          m.y = m.targetY;
          m.landed = true;
          this.habitat.spawnParticle(m.x, m.y, "crumb", 3);
        }
      }
    }

    // 若苔石上有落地肉块且不在俯身吃肉/鼓肚消化/狂笑中，奶蛇主动游过去吃掉
    if (!easterEgg?.active && this.meatDrops.length > 0 && s.pose !== "bulge" && s.pose !== "eat") {
      const targetDrop = this.meatDrops[0];
      if (targetDrop.landed) {
        s.slitherTarget = { u: targetDrop.u, v: targetDrop.v };
      }
    }

    // 游走逻辑（进入俯身吃肉或鼓肚阶段时不移动）
    if (s.slitherTarget && !easterEgg?.active && s.pose !== "eat" && s.pose !== "bulge") {
      const du = s.slitherTarget.u - s.u;
      const dv = s.slitherTarget.v - s.v;
      const d = Math.hypot(du, dv);
      if (d < 0.015) {
        s.u = s.slitherTarget.u;
        s.v = s.slitherTarget.v;
        s.slitherTarget = null;
        if (this.meatDrops.length > 0 && this.meatDrops[0].landed) {
          const drop = this.meatDrops.shift();
          this._consumeMeatAt(drop);
        }
      } else {
        const spd = 0.25;
        s.u += (du / d) * Math.min(d, spd * dt);
        s.v += (dv / d) * Math.min(d, spd * dt);
        s.facing = du >= 0 ? 1 : -1;
        this.slitherStepAcc += dt;
        if (this.slitherStepAcc >= 0.22) {
          this.slitherStepAcc = 0;
          this.habitat.spawnParticle(s.x - s.facing * 24, s.y - 4, "sparkle", 1);
        }
      }
    } else if (!easterEgg?.active && s.pose === "idle") {
      // 缓慢向苔石中心复位
      s.u += (s.homeU - s.u) * Math.min(1, dt * 0.55);
      s.v += (s.homeV - s.v) * Math.min(1, dt * 0.55);
    }

    const pos = this.habitat.uvToCanvas(s.u, s.v);
    s.x = pos.x;
    s.y = pos.y;
  }

  drawBackground(ctx, w, h) {
    this.habitat.drawBackground(ctx, w, h);
  }

  drawPropsDuringEasterEgg(ctx, w, h) {
    // 大笑彩蛋期间无需额外前景道具，保持苔石整洁
    void ctx;
    void w;
    void h;
  }

  drawEntity(ctx, w, h) {
    if (this.arcade.active) {
      this.arcade.draw(ctx, w, h, this.habitat.nightMix > 0.5, {
        meat: this.sprites.meat,
        goldMeat: this.sprites.goldMeat,
      });
      return;
    }

    // 1. 先绘制落在苔石上的肉块
    const pScale = viewport.getPropScale(w, 0.54, 1.08);
    for (const m of this.meatDrops) {
      const pos = m.landed ? this.habitat.uvToCanvas(m.u, m.v) : { x: m.x, y: m.y };
      const sz = 58 * pScale;
      ctx.save();
      ctx.fillStyle = "rgba(0, 0, 0, 0.2)";
      ctx.beginPath();
      ctx.ellipse(pos.x, m.landed ? pos.y + sz * 0.16 : m.targetY + sz * 0.16, sz * 0.42, sz * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
      const spr = this.sprites.meat;
      if (spr.complete && spr.naturalWidth) {
        const aspect = spr.naturalWidth / spr.naturalHeight;
        const dw = sz * (aspect >= 1 ? 1 : aspect);
        const dh = sz * (aspect >= 1 ? 1 / aspect : 1);
        ctx.drawImage(spr, pos.x - dw * 0.5, pos.y - dh * 0.72, dw, dh);
      }
      ctx.restore();
    }

    // 2. 绘制奶蛇本体（俯身咬肉 / 游动 / 吐信 / 鼓肚 / 舞动）
    const { baseH, bodyW } = this._getMetrics(w, h);
    const s = this.snake;
    const isSlithering = Boolean(s.slitherTarget) && s.pose === "idle";
    const poseKey =
      s.pose === "eat"
        ? "eat"
        : s.pose === "tongue"
          ? "tongue"
          : s.pose === "bulge"
            ? "bulge"
            : s.pose === "dance"
              ? "dance"
              : isSlithering
                ? "slither"
                : "idle";
    const spr = this.sprites[poseKey]?.complete && this.sprites[poseKey]?.naturalWidth
      ? this.sprites[poseKey]
      : this.sprites.idle;

    const waveStretch = isSlithering ? 1 + Math.sin(s.time * 13) * 0.045 : 1;
    const waveBobY = isSlithering ? Math.sin(s.time * 13) * 2.5 : 0;
    const breathY = 1 + Math.sin(s.time * 2.3) * 0.015;
    const breathX = 1 - Math.sin(s.time * 2.3) * 0.01;
    const coilScaleX = 1 + s.coilTight * 0.08;
    const coilScaleY = 1 - s.coilTight * 0.12;
    const sx = (1 - s.squish * 0.12) * breathX * coilScaleX * waveStretch;
    const sy = (1 + s.squish * 0.14) * breathY * coilScaleY / waveStretch;
    const swayAngle =
      s.pose === "dance"
        ? Math.sin(s.swayPhase) * (0.09 * s.swayAmp + 0.03) + s.swayTarget * 0.5
        : s.pose === "eat"
          ? Math.sin(s.time * 20) * 0.03
          : Math.sin(s.swayPhase) * 0.04 * s.swayAmp + s.swayTarget * 0.35;

    ctx.save();
    // 苔石接触阴影
    ctx.fillStyle = `rgba(18, 28, 16, ${(0.28 - this.habitat.nightMix * 0.06).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(
      s.x,
      s.y - baseH * 0.02,
      bodyW * (poseKey === "slither" ? 0.54 : 0.44) * sx,
      baseH * 0.085,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    ctx.translate(s.x, s.y + waveBobY);
    ctx.rotate(swayAngle);
    ctx.scale(s.facing * sx, sy);

    if (spr.complete && spr.naturalWidth) {
      const aspect = spr.naturalWidth / spr.naturalHeight;
      const drawH = poseKey === "slither" ? baseH * 0.68 : baseH;
      const drawW = drawH * aspect * s.plump;
      ctx.drawImage(spr, -drawW * 0.5, -drawH * 0.96, drawW, drawH);
    }
    ctx.restore();

    // 3. 俯身咬住肉块的瞬间：口前渐消肉块
    if (s.pose === "eat" && this.eatingDrop && this.eatingDrop.elapsed < 0.42) {
      const mSpr = this.sprites.meat;
      if (mSpr.complete && mSpr.naturalWidth) {
        const bitePct = clamp(1 - this.eatingDrop.elapsed / 0.42, 0, 1);
        const mx = s.x + s.facing * bodyW * 0.38;
        const my = s.y - baseH * 0.16;
        const mSize = 52 * pScale * (0.45 + 0.55 * bitePct);
        const aspect = mSpr.naturalWidth / mSpr.naturalHeight;
        const dw = mSize * (aspect >= 1 ? 1 : aspect);
        const dh = mSize * (aspect >= 1 ? 1 / aspect : 1);
        ctx.save();
        ctx.globalAlpha = clamp(bitePct * 1.4, 0, 1);
        ctx.drawImage(mSpr, mx - dw * 0.5, my - dh * 0.5, dw, dh);
        ctx.restore();
      }
    }
  }

  drawForeground(ctx, w, h) {
    if (!this.arcade.active) {
      this.habitat.drawForeground(ctx, w, h);
    }

    if (this.portalTransition) {
      const { t, duration, songTitle } = this.portalTransition;
      const mid = 0.62;
      const alpha =
        t <= mid
          ? clamp(t / mid, 0, 1)
          : clamp(1 - (t - mid) / Math.max(0.05, duration - mid), 0, 1);
      if (alpha > 0.01) {
        ctx.save();
        const isNight = this.habitat.nightMix > 0.5;
        const rad = Math.hypot(w, h) * (0.35 + 0.65 * clamp(t / mid, 0, 1));
        const g = ctx.createRadialGradient(w * 0.5, h * 0.5, rad * 0.12, w * 0.5, h * 0.5, rad);
        if (isNight) {
          g.addColorStop(0, `rgba(26, 62, 46, ${(alpha * 0.94).toFixed(3)})`);
          g.addColorStop(1, `rgba(9, 22, 18, ${(alpha * 0.98).toFixed(3)})`);
        } else {
          g.addColorStop(0, `rgba(255, 248, 212, ${(alpha * 0.94).toFixed(3)})`);
          g.addColorStop(1, `rgba(176, 214, 146, ${(alpha * 0.97).toFixed(3)})`);
        }
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);

        ctx.globalAlpha = clamp(alpha * 1.15, 0, 1);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = isNight ? "#f4f9e8" : "#2f4720";
        ctx.font = `800 ${clamp(Math.round(w * 0.04), 17, 26)}px "PingFang SC", sans-serif`;
        ctx.fillText(`🪈 《${songTitle}》曲终入梦`, w * 0.5, h * 0.45);
        ctx.fillStyle = isNight ? "#b6e0b8" : "#5a7644";
        ctx.font = `600 ${clamp(Math.round(w * 0.025), 12, 16)}px "PingFang SC", sans-serif`;
        ctx.fillText("贪吃奶蛇 · 吃肉大作战开启 ✨", w * 0.5, h * 0.54);
        ctx.restore();
      }
    }
  }

  drawSecondaryCursor(ctx, input, w = this._lastCanvasW) {
    const spr = this.sprites.meat;
    const sz = 54 * viewport.getPropScale(w, 0.58, 1.06);
    ctx.save();
    ctx.translate(input.x, input.y);
    ctx.rotate(-0.18 + Math.sin(this.snake.time * 4) * 0.06);
    if (spr.complete && spr.naturalWidth) {
      const aspect = spr.naturalWidth / spr.naturalHeight;
      const dw = sz * (aspect >= 1 ? 1 : aspect);
      const dh = sz * (aspect >= 1 ? 1 / aspect : 1);
      ctx.drawImage(spr, -dw * 0.5, -dh * 0.5, dw, dh);
    }
    ctx.restore();
  }

  drawTertiaryCursor(ctx, input, w = this._lastCanvasW) {
    const spr = this.sprites.flute;
    const sz = 78 * viewport.getPropScale(w, 0.56, 1.05);
    ctx.save();
    ctx.translate(input.x, input.y);
    ctx.rotate(Math.sin(this.snake.time * 9) * 0.14 * this.fluteShake);
    if (spr.complete && spr.naturalWidth) {
      const aspect = spr.naturalWidth / spr.naturalHeight;
      const dw = sz * aspect;
      const dh = sz;
      ctx.drawImage(spr, -dw * 0.42, -dh * 0.48, dw, dh);
    }
    ctx.restore();
  }
}
