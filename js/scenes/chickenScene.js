import { sizeMultiplier } from "../size.js";
import { loadImageWithRetry } from "../imgLoader.js";
import { viewport } from "../viewport.js?v=4.0.0-p0";
import { advanceCatch, clamp, dropProgress, DROP_TYPES, LAST_LEVEL, LEVELS, levelStart, newCatch, placeBasket, stepBasket } from "./chickenCatch.js?v=3.3.7";
import { ChickenCatchMusic, ChickenVoice } from "./chickenVoice.js";

const ART = [
  "yard-day", "yard-night", "catch-field", "hen", "rooster",
  "hen-peck", "rooster-peck", "rooster-voice", "hen-flight", "rooster-crow", "nest", "corn", "guest", "white-pebble",
];
const APPROACH = 0.38;
const FINISH_PECK = 1.42;
const MAX_FULLNESS = 3;
const THROW_TIME = 0.46;
const DEFAULT_YARD = { x: 0.52, y: 0.75 };

function cover(w, h, focusX, focusY) {
  const width = Math.max(w, h * 1586 / 992);
  const height = width * 992 / 1586;
  return { x: (w - width) * focusX, y: (h - height) * focusY, width, height };
}

function shadow(ctx, x, y, w, h, color = "rgba(46,30,16,.26)") {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
  ctx.fill();
}

function label(ctx, text, x, y, size, color = "#fff3d6", align = "center") {
  ctx.font = `650 ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function panel(ctx, x, y, w, h, color = "rgba(40,35,25,.84)") {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
}

export class ChickenScene {
  constructor(audio) {
    this.audio = audio;
    this.voice = new ChickenVoice(audio);
    this.music = new ChickenCatchMusic(audio);
    this.habitat = { bgLoaded: false };
    this.meta = {
      id: "chicken",
      tag: "NAI FIELD GUIDE · 鸡舍小院",
      name: "奶鸡",
      latin: "Gallus nailongus",
      desc: "住在矮木栏边的公奶鸡和母奶鸡。它们爱吃玉米，吃饱了会跑回鸡舍睡觉。",
      tips: [
        { label: "✋ 招呼奶鸡：", text: "点地面引它走过去，轻戳它一下会跑开。" },
        { label: "🌽 喂喂玉米：", text: "喂饱后会回鸡舍睡觉。" },
        { label: "🪨 小石子：", text: "轻轻丢到奶鸡身边，听一声「安迪」。" },
        { label: "🌅 公奶鸡：", text: "夜里静悄悄，天亮会打鸣。" },
      ],
      secondaryToolLabel: "撒玉米",
      secondaryToolTitle: "撒玉米喂奶鸡",
      tertiaryToolLabel: "小石子",
      tertiaryToolTitle: "丢一颗小石子",
      sizeTitle: "奶鸡体型调节",
      scaleLabel: "体型大小",
      plumpLabel: "圆润胖瘦",
      photoCaption: "鸡舍门外的奶鸡",
      photoLaughCaption: "鸡舍门外的奶鸡",
      dayTag: "SUNLIT CHICKEN YARD",
      nightTag: "MOONLIT CHICKEN YARD",
    };

    this.sprites = {};
    this.sex = "hen";
    this.night = false;
    this.scale = 1;
    this.plump = 1;
    this.time = 0;
    this.w = 1;
    this.h = 1;
    this.feed = null;
    this.yard = { ...DEFAULT_YARD };
    this.motion = null;
    this.stone = null;
    this.hideStoneCursor = false;
    this.impact = null;
    this.sleeping = false;
    this.fullness = 0;
    this.facing = 1;
    this.crowTime = 0;
    this.crowEnd = null;
    this.catchGame = null;
    this.didTouch = false;
    this.didFeedFlag = false;
    this.didAndyFlag = false;
    this.didWakeFlag = false;
    this.didCrowFlag = false;
    this.didCatchFlag = false;
    this.didPerfectCatchFlag = false;
    this.didAvoidGuestFlag = false;
  }

  get catchActive() { return this.catchGame !== null; }
  get catchPhase() { return this.catchGame?.phase ?? "idle"; }
  get pose() {
    if (["flight", "wakeHen", "wakeRooster"].includes(this.motion?.kind)) return "flight";
    if (this.crowTime > 0) return "crow";
    if (this.feed?.pecking) return "peck";
    return "idle";
  }

  init(w, h) {
    this.onResize(0, 0, w, h);
    if (this.sprites.hen) return;
    // 弱网串行补图，先补接蛋所需的小图。
    for (const name of ["egg", "egg-glow", ...ART]) {
      const img = new Image();
      this.sprites[name] = img;
      const url = name === "egg" ? "assets/images/egg-remake4.webp"
        : name === "egg-glow" ? "assets/images/egg-remake4-glow.webp"
        : name === "white-pebble" ? "assets/images/chicken-white-pebble.png"
        : `assets/images/chicken-${name}.webp`;
      loadImageWithRetry(img, url, {
        priority: name === "yard-day" || name === "hen" ? "high" : "auto",
        onLoad: () => this.syncHabitatReady(),
      });
    }
  }

  warmAssets() {
    this.voice.preload();
    this.audio.preloadAudioClip?.("assets/audio/crab-scream.mp3");
  }

  onResize(_prevW, _prevH, w, h) {
    this.w = w;
    this.h = h;
  }

  syncHabitatReady() {
    this.habitat.bgLoaded = Boolean(this.sprites.hen?.naturalWidth && (this.sprites["yard-day"]?.naturalWidth ||
      this.sprites["yard-night"]?.naturalWidth));
  }

  setNightMode(isNight, silent = false) {
    const next = Boolean(isNight);
    if (this.night === next) return;
    this.night = next;
    this.syncHabitatReady();
    if (next) {
      if (this.crowTime > 0) this.onPointerUp(true);
      return;
    }
    if (silent || this.sex !== "rooster" || this.catchActive) return;
    this.onPointerUp(true);
    this.didCrowFlag = true;
    this.crowTime = 2.64;
    this.voice.play("crow", (duration, start) => {
      this.crowTime = duration;
      this.crowEnd = start + duration;
    });
  }

  setSex(sex) {
    if ((sex !== "hen" && sex !== "rooster") || this.sex === sex) return;
    this.onPointerUp(true);
    this.exitCatch();
    this.sex = sex;
    this.feed = null;
    this.yard = { ...DEFAULT_YARD };
    this.motion = this.stone = this.impact = null;
    this.fullness = 0;
    this.sleeping = false;
    this.facing = 1;
  }

  setSizeParams(scale, plump) {
    this.sizeLevels = { scale, plump };
    this.scale = sizeMultiplier(scale, 0.72, 1.35);
    this.plump = sizeMultiplier(plump, 0.78, 1.32);
  }

  getSizeParams() { return this.sizeLevels ?? { scale: 5, plump: 5 }; }
  getAmbienceMetric() { return this.catchActive ? 0.18 : 0.3; }
  isHoveringEasterHotspot() { return false; }

  figureHeight() {
    return Math.min(this.h * 0.39, 284 * viewport.getEntityScale(this.w)) * this.scale;
  }

  yardFrame() {
    const frame = cover(this.w, this.h, 0, 0.13);
    // Preserve the coop entrance in a narrow portrait crop.
    frame.x = Math.max((this.w - frame.width) * 0.6, this.w * 0.18 - frame.width * 0.216);
    return frame;
  }

  coopAnchor() {
    const frame = this.yardFrame();
    return { x: frame.x + frame.width * 0.216, y: frame.y + frame.height * 0.233 };
  }

  coopPoint(x, y) {
    const frame = this.yardFrame();
    return { x: (frame.x + frame.width * x) / this.w, y: (frame.y + frame.height * y) / this.h };
  }

  getEntityPosition() {
    if (this.catchActive) return { x: this.catchGame.henX * this.w, y: this.h * 0.28 };
    if (this.sleeping) return this.coopAnchor();
    const motion = this.motion;
    if (!motion) return { x: this.yard.x * this.w, y: this.yard.y * this.h };
    const t = clamp(motion.elapsed / motion.duration, 0, 1);
    const lift = motion.kind === "flight" || motion.kind === "wakeRooster"
      ? Math.sin(t * Math.PI) * this.figureHeight() * 0.63
      : motion.kind === "wakeHen" ? Math.sin(t * Math.PI * 0.82) * this.figureHeight() * 0.91 : 0;
    const progress = motion.kind === "poke" ? 1 - (1 - t) ** 2 : t;
    return {
      x: (motion.from.x + (motion.to.x - motion.from.x) * progress) * this.w,
      y: (motion.from.y + (motion.to.y - motion.from.y) * progress) * this.h - lift,
    };
  }

  startMotion(kind, to, duration, from = this.yard) {
    if (Math.abs(to.x - from.x) > 0.01) this.facing = Math.sign(to.x - from.x);
    this.motion = { kind, from, to, elapsed: 0, duration, nextStep: 0.08 };
  }

  entityHit(pt, isTouch) {
    const { x, y } = this.getEntityPosition();
    const height = this.figureHeight();
    const hit = viewport.hitMult(isTouch);
    return Math.abs(pt.x - x) <= height * this.plump * 0.42 * hit &&
      pt.y >= y - height * (1 + (hit - 1) * 0.4) && pt.y <= y + 5 * hit;
  }

  onToolChange() {
    this.hideStoneCursor = false;
  }

  onKeyAction() {
    if (this.catchPhase === "failed") this.tryAgain();
    else if (this.catchPhase === "cleared") this.beginCatchLevel(this.catchGame.level + 1);
    else if (this.catchPhase === "complete") this.exitCatch();
  }

  onPointerDown(pt, input) {
    if (this.catchActive) {
      if (this.catchPhase === "prep" || this.catchPhase === "playing") {
        this.catchGame.dragging = true;
        placeBasket(this.catchGame, pt.x / this.w);
      }
      return;
    }

    const tool = input?.tool ?? "primary";
    if (tool === "tertiary") {
      if (!this.stone && !["wakeHen", "wakeRooster"].includes(this.motion?.kind)) {
        this.stone = { x: pt.x / this.w, y: pt.y / this.h, elapsed: 0, touch: input?.isTouch };
        this.hideStoneCursor = true;
        if (this.sleeping && this.sex === "hen" && this.coopHit(pt, input?.isTouch)) this.music.arm?.();
      }
      return;
    }
    if (this.sleeping || this.feed || (this.motion && this.motion.kind !== "walk")) return;

    const { x, y } = this.getEntityPosition();
    this.yard = { x: x / this.w, y: y / this.h };
    if (tool === "primary" && this.entityHit(pt, input?.isTouch)) {
      if (this.didTouch) return;
      this.didTouch = true;
      this.audio.playChickenPoke?.();
      const direction = x > this.w * 0.7 ? -1 : x < this.w * 0.3 ? 1 : pt.x > x ? -1 : 1;
      const to = { x: clamp(this.yard.x + direction * 0.21, 0.08, 0.92), y: clamp(this.yard.y + 0.06, 0.51, 0.88) };
      this.startMotion("poke", to, 0.52);
    } else if (tool === "primary" && pt.y >= this.h * 0.46) {
      const to = { x: clamp(pt.x / this.w, 0.08, 0.92), y: Math.min(pt.y / this.h, 0.89) };
      const distance = Math.hypot(to.x - this.yard.x, to.y - this.yard.y);
      if (distance > 0.01) this.startMotion("walk", to, Math.max(0.22, distance * 2.9));
    } else if (tool === "secondary") {
      const grainX = clamp(pt.x / this.w, 0.14, 0.90);
      const grainY = clamp(pt.y / this.h, 0.51, 0.88);
      const side = grainX < this.yard.x ? -1 : 1;
      const to = { x: clamp(grainX - side * this.figureHeight() * this.plump / this.w * 0.37, 0.07, 0.93), y: grainY };
      this.feed = { x: grainX, y: grainY, time: 0, pecks: 0, pecking: false };
      this.startMotion("walk", to, APPROACH);
    }
  }

  onPointerMove(pt, input) {
    if (input?.tool === "tertiary") this.hideStoneCursor = false;
    if (this.catchGame) {
      if (this.catchGame.dragging && input?.down !== false) placeBasket(this.catchGame, pt.x / this.w);
    } else if (input?.down && input.tool === "primary" && !this.didTouch && this.entityHit(pt, input.isTouch)) {
      this.onPointerDown(pt, input);
    }
  }

  onPointerUp(cancelled = false) {
    this.didTouch = false;
    if (this.catchGame) this.catchGame.dragging = false;
    if (cancelled) {
      if (!this.catchGame) this.music.stop();
      this.voice.stop(0);
      this.crowTime = 0;
      this.crowEnd = null;
    }
  }

  coopHit(pt, touch) {
    const door = this.coopAnchor();
    const frame = this.yardFrame();
    const hit = viewport.hitMult(touch);
    return Math.abs(pt.x - door.x) <= Math.min(this.w * 0.22, frame.width * 0.09) * hit &&
      pt.y >= door.y - frame.height * 0.12 * hit && pt.y <= door.y + frame.height * 0.13 * hit;
  }

  stoneLanded(stone) {
    const pt = { x: stone.x * this.w, y: stone.y * this.h };
    this.impact = { ...stone, elapsed: 0 };
    if (this.sleeping) {
      if (!this.coopHit(pt, stone.touch)) return;
      this.sleeping = false;
      this.fullness = 0;
      const hen = this.sex === "hen";
      const entrance = this.coopPoint(0.216, 0.302);
      this.startMotion(hen ? "wakeHen" : "wakeRooster",
        hen ? { x: 0.59, y: -0.04 } : { x: Math.min(0.8, entrance.x + 0.27), y: 0.61 },
        hen ? 0.98 : 0.76, entrance);
      if (hen) this.audio.playCrabScream?.();
      else {
        this.didWakeFlag = true;
        this.voice.play("wake");
      }
      return;
    }
    if (this.motion && this.motion.kind !== "walk" && this.motion.kind !== "poke") return;
    if (!this.entityHit(pt, stone.touch)) return;
    const { x, y } = this.getEntityPosition();
    this.yard = { x: x / this.w, y: y / this.h };
    this.feed = null;
    const direction = this.yard.x >= 0.67 ? -1 : 1;
    this.startMotion("flight", { x: this.yard.x + direction * 0.16, y: clamp(this.yard.y + 0.04, 0.49, 0.88) }, 0.92);
    this.didAndyFlag = true;
    this.voice.play("andy");
  }

  startCatch() {
    this.motion = null;
    this.yard = { ...DEFAULT_YARD };
    this.catchGame = newCatch();
    this.music.start(LEVELS[0].rate);
  }

  beginCatchLevel(level) {
    levelStart(this.catchGame, level);
    this.music.start(LEVELS[level - 1].rate);
  }

  exitCatch() {
    if (!this.catchGame) return;
    this.onPointerUp(true);
    this.catchGame = null;
    this.music.stop();
  }

  tryAgain() {
    const game = this.catchGame;
    if (game?.phase !== "failed") return false;
    this.beginCatchLevel(game.level);
    return true;
  }

  restartCurrentLevel() {
    const game = this.catchGame;
    if (!game) return false;
    this.beginCatchLevel(game.level);
    return true;
  }

  moveBasket(direction) {
    if (this.catchGame) stepBasket(this.catchGame, direction);
  }

  update(dt, input, w = this.w, h = this.h, isNight = this.night, elapsed = dt) {
    this.w = w;
    this.h = h;
    this.time += dt;
    this.setNightMode(isNight);
    if (this.habitat.bgLoaded) this.voice.warm();
    if (!this.voice.enabled || (this.voice.node && this.voice.node.ctx.state !== "running")) this.voice.stop(0);

    if (this.catchGame) {
      if (input?.down === false) this.catchGame.dragging = false;
      const wasPlaying = this.catchPhase === "playing";
      const result = advanceCatch(this.catchGame, dt, elapsed);
      if (result === "guest") this.audio.playChickenPenalty?.();
      else if (result) this.audio.playEggTap?.(DROP_TYPES[result].points, { resetTone: false });
      if (wasPlaying && this.catchPhase !== "playing") {
        this.music.stop();
        if (this.catchPhase !== "failed") this.audio.playRaceVictory?.();
      }
      if (this.catchPhase === "complete") {
        this.didCatchFlag = true;
        if (!this.catchGame.missedEgg) this.didPerfectCatchFlag = true;
        if (!this.catchGame.caughtGuest) this.didAvoidGuestFlag = true;
      }
      this.music.sync();
      return;
    }

    this.crowTime = this.crowEnd !== null && this.voice.node?.ctx.state === "running"
      ? Math.max(0, this.crowEnd - this.audio.ctx.currentTime) : Math.max(0, this.crowTime - dt);
    if (!this.crowTime) this.crowEnd = null;

    const motion = this.motion;
    if (motion) motion.elapsed += dt;
    if (motion && motion.elapsed >= motion.nextStep && motion.elapsed < motion.duration) {
      if (["walk", "poke", "home", "enter"].includes(motion.kind)) this.audio.playMousePatter?.();
      motion.nextStep += motion.kind === "poke" ? 0.16 : 0.23;
    }
    if (motion && motion.elapsed >= motion.duration) {
      this.yard = motion.to;
      this.motion = null;
      if (motion.kind === "home") {
        this.startMotion("enter", this.coopPoint(0.216, 0.302), 0.48);
      } else if (motion.kind === "enter") {
        this.sleeping = true;
      } else if (motion.kind === "wakeHen") {
        this.startCatch();
        return;
      }
    }

    if (this.impact && (this.impact.elapsed += dt) >= 0.24) this.impact = null;
    if (this.stone && (this.stone.elapsed += dt) >= THROW_TIME) {
      this.stoneLanded(this.stone);
      this.stone = null;
    }

    const feed = this.feed;
    if (!feed) return;
    feed.time += dt;
    if (feed.time >= APPROACH && feed.time < FINISH_PECK) {
      this.facing = feed.x < this.yard.x ? -1 : 1;
      const peckTime = feed.time - APPROACH;
      const beats = 1 + Math.floor(peckTime / 0.35);
      feed.pecking = peckTime % 0.35 < 0.24;
      if (beats > feed.pecks) {
        feed.pecks = beats;
        this.didFeedFlag = true;
        this.audio.playBirdPeck?.();
      }
    }
    if (feed.time >= FINISH_PECK) {
      this.feed = null;
      this.fullness += 1;
      if (this.fullness === MAX_FULLNESS) this.startMotion("home", this.coopPoint(0.302, 0.465), 0.7);
    }
  }

  drawHabitat(ctx, w = this.w, h = this.h) {
    const name = this.catchActive ? "catch-field" : this.night ? "yard-night" : "yard-day";
    const art = this.sprites[name];
    const bg = art?.naturalWidth ? art : !this.catchActive ? this.sprites[this.night ? "yard-day" : "yard-night"] : null;
    if (bg?.naturalWidth) {
      const { x, y, width, height } = this.catchActive ? cover(w, h, 0.5, 1) : this.yardFrame();
      ctx.drawImage(bg, x, y, width, height);
    } else {
      const gradient = ctx.createLinearGradient(0, 0, 0, h);
      gradient.addColorStop(0, this.night && !this.catchActive ? "#192a46" : "#93adbd");
      gradient.addColorStop(0.67, this.night && !this.catchActive ? "#444c50" : "#b9bb87");
      gradient.addColorStop(1, this.night && !this.catchActive ? "#3c3d48" : "#b48c65");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, h);
    }
  }

  drawBackground(ctx, w, h) { this.drawHabitat(ctx, w, h); }

  sprite(ctx, name, x, bottom, size, byWidth = false, plump = 1) {
    const img = this.sprites[name];
    if (!img?.naturalWidth || !img.naturalHeight) return;
    const ratio = img.naturalWidth / img.naturalHeight;
    const width = byWidth ? size : size * ratio * plump;
    const height = byWidth ? size / ratio : size;
    ctx.drawImage(img, x - width / 2, bottom - height, width, height);
  }

  drawEntity(ctx) {
    ctx.save();
    if (this.catchActive) {
      this.drawCatchEntity(ctx);
      ctx.restore();
      return;
    }

    if (this.night) ctx.filter = "brightness(.82) saturate(.83)";
    const base = this.figureHeight();
    if (this.impact) {
      const t = this.impact.elapsed / 0.24;
      ctx.globalAlpha = (1 - t) * 0.56;
      for (let i = -1; i <= 1; i++) {
        shadow(ctx, this.impact.x * this.w + i * t * 18, this.impact.y * this.h - t * (5 + 4 * Math.abs(i)),
          5 - t * 2, 3 - t * 2, "#c6ab86");
      }
      ctx.globalAlpha = 1;
    }
    if (this.sleeping) {
      const door = this.coopAnchor();
      label(ctx, "z Z", door.x + 8, door.y + Math.sin(this.time * 2.6) * 4, 15);
      this.drawPebble(ctx);
      ctx.restore();
      return;
    }

    const { x, y } = this.getEntityPosition();
    const pose = this.pose;
    const motion = this.motion;
    const t = motion ? clamp(motion.elapsed / motion.duration, 0, 1) : 0;
    let height = pose === "peck" ? base * 0.67 : base;
    if (motion?.kind === "home") height *= 1 - 0.4 * t;
    if (motion?.kind === "enter") {
      height *= 0.60 - 0.32 * t;
      ctx.globalAlpha = 1 - t;
    }
    if (motion?.kind === "wakeRooster" || motion?.kind === "wakeHen") height *= 0.44 + Math.min(1, t * 2) * 0.56;
    if (this.feed) this.sprite(ctx, "corn", this.feed.x * this.w, this.feed.y * this.h + 4,
      base * (0.24 - this.feed.pecks * 0.043), true);

    const key = pose === "idle" ? this.sex : pose === "flight"
      ? this.sex === "hen" ? "hen-flight" : "rooster-voice" : `${this.sex}-${pose}`;
    const art = this.sprites[key]?.naturalWidth ? key : this.sex;
    const stride = motion ? Math.sin(motion.elapsed * (motion.kind === "poke" ? 32 : 21)) : 0;
    const airborne = pose === "flight";
    if (airborne) {
      for (let i = 0; i < 3; i++) {
        const drift = i * 0.08 + t;
        ctx.save();
        ctx.globalAlpha *= (1 - t) * 0.75;
        ctx.translate(x - this.facing * height * (0.38 + drift * 0.22), y - height * (0.65 - drift * 0.27));
        ctx.rotate(stride * 0.3 + i * 0.8);
        shadow(ctx, 0, 0, height * 0.035, height * 0.012, "#f8d476");
        ctx.restore();
      }
    }
    shadow(ctx, x, airborne ? Math.max(y, this.h * 0.57) : y - 2,
      height * 0.36 * this.plump, Math.max(3, height * 0.047));
    ctx.translate(x, y - (motion ? Math.abs(stride) * height * 0.025 : 0));
    ctx.rotate(stride * (airborne ? 0.14 : 0.085));
    ctx.scale(this.facing, 1);
    const breathe = !motion && pose === "idle" ? Math.sin(this.time * 3) * 0.012 : 0;
    this.sprite(ctx, art, 0, 0, height * (1 + breathe), false, this.plump);
    ctx.restore();
    this.drawPebble(ctx);
  }

  drawCatchEntity(ctx) {
    const game = this.catchGame;
    const { w, h, time } = this;
    const size = Math.min(w, h);
    const ground = h * 0.869;
    const nestW = Math.min(w * 0.205, h * 0.3, 174);
    const lip = ground - nestW * 0.2;
    const x = game.basket * w;
    const henHeight = Math.min(w * 0.22, h * 0.21, 144);
    const henY = Math.max(h * 0.31, henHeight + 52) + Math.sin(time * 8.5) * size * 0.012;
    this.sprite(ctx, "hen-flight", game.henX * w, henY, henHeight);
    shadow(ctx, x, ground + 2, nestW * 0.49, nestW * 0.065);
    this.sprite(ctx, "nest", x, ground, nestW, true);
    const sizePerDrop = Math.max(19, Math.min(w * 0.092, h * 0.105, 63));
    for (const item of game.items) {
      const releaseY = henY + sizePerDrop;
      const bottom = releaseY + (lip - releaseY) * dropProgress(item) ** 1.5;
      this.drawDrop(ctx, item.kind, item.x * w, bottom, sizePerDrop);
    }
  }

  drawDrop(ctx, kind, x, bottom, size) {
    const { light } = DROP_TYPES[kind];
    if (light > 0.02) {
      const centerY = bottom - size * 0.52;
      const radius = size * (0.7 + light * 0.44);
      const halo = ctx.createRadialGradient(x, centerY, 0, x, centerY, radius);
      halo.addColorStop(0, `rgba(255,249,201,${0.82 * light})`);
      halo.addColorStop(0.47, `rgba(255,211,93,${0.55 * light})`);
      halo.addColorStop(1, "rgba(255,186,66,0)");
      ctx.fillStyle = halo;
      ctx.fillRect(x - radius, centerY - radius, radius * 2, radius * 2);
    }
    const art = kind === "guest" ? "guest" : kind === "bright" ? "egg-glow" : "egg";
    this.sprite(ctx, art, x, bottom, size);
  }

  drawForeground(ctx) {
    const { w, h } = this;
    if (!this.catchGame) {
      if (this.fullness === 0 || this.sleeping) return;
      const x = (w - 160) / 2;
      const y = h - 37;
      ctx.save();
      panel(ctx, x, y, 160, 26, this.night ? "rgba(28,33,49,.85)" : "rgba(255,249,232,.93)");
      label(ctx, `饱食 ${this.fullness}/${MAX_FULLNESS}`, x + 10, y + 13, 12, this.night ? "#fff3d6" : "#49321c", "left");
      panel(ctx, x + 70, y + 9, 79, 8, "rgba(143,102,57,.24)");
      panel(ctx, x + 70, y + 9, 79 * this.fullness / MAX_FULLNESS, 8, this.fullness === MAX_FULLNESS ? "#79ae65" : "#e4af54");
      ctx.restore();
      return;
    }
    const game = this.catchGame;
    ctx.save();
    panel(ctx, 10, 10, Math.min(w - 110, 216), 35);
    label(ctx, `第 ${game.level}/${LAST_LEVEL} 关 · ${game.score}/${game.target} 分 · ${Math.ceil(game.remaining)}s`, 21, 28, w < 360 ? 13 : 14, "#fff3d6", "left");
    const cleanText = game.caughtGuest ? "💩 已沾奶屎" : "✨ 全程零奶屎";
    const statusText = game.level === LAST_LEVEL
      ? `${cleanText} · ${game.missedEgg ? "🥚 本关已漏蛋" : "🥚 本关全接中"}`
      : cleanText;
    const statusWidth = Math.min(w - 20, game.level === LAST_LEVEL ? 204 : 112);
    panel(ctx, 10, 49, statusWidth, 22, game.caughtGuest ? "rgba(74,34,26,.82)" : "rgba(40,35,25,.78)");
    label(ctx, statusText, 18, 60, 11, game.caughtGuest ? "#ffd2b8" : "#ffe9b8", "left");

    if (game.feedback) {
      const { x, time, text } = game.feedback;
      label(ctx, text, x * w, h * 0.75 - (0.52 - time) * 28, 18, text.startsWith("−") ? "#ffd2b8" : "#fff3d6");
    }

    if (game.phase === "failed" || game.phase === "cleared" || game.phase === "complete") {
      const width = Math.min(w - 24, 340);
      panel(ctx, (w - width) / 2, h / 2 - 55, width, 146);
      const title = game.phase === "complete" ? "五关全部完成！" : game.phase === "cleared" ? "本关通过！" : "时间到！";
      label(ctx, title, w / 2, h / 2 - 24, 21);
      label(ctx, `第 ${game.level} 关 · ${game.score} / ${game.target} 分`, w / 2, h / 2 + 8, 14);
    } else {
      const highestPoints = DROP_TYPES[LEVELS[game.level - 1].highestEgg].points;
      const glowPoints = highestPoints === 2 ? "+2" : `+2～${highestPoints}`;
      const scoring = game.level < 3 ? `左右拖动或按 ← → · 奶蛋 +1 · 奶屎 −${highestPoints}`
        : `左右拖动 · 普通蛋 +1 · 发光蛋 ${glowPoints} · 奶屎 −${highestPoints}`;
      const text = game.phase === "prep" ? `准备接蛋  ${Math.ceil(game.clock)}` : scoring;
      const y = game.phase === "prep" ? h * 0.49 : h * 0.955;
      const width = Math.min(w - 16, game.phase === "playing" ? 390 : 204);
      panel(ctx, (w - width) / 2, y - 14, width, 28);
      label(ctx, text, w / 2, y, w < 350 ? 11 : 13);
    }
    ctx.restore();
  }

  drawPebble(ctx) {
    const diameter = Math.max(12, this.figureHeight() * 0.093);
    if (this.stone) {
      const { x, y, elapsed } = this.stone;
      const t = clamp(elapsed / THROW_TIME, 0, 1);
      const px = this.w * (0.5 + (x - 0.5) * t);
      const py = this.h * (1.07 + (y - 1.07) * t - Math.sin(t * Math.PI) * 0.19);
      this.drawStone(ctx, px, py, diameter * (1.47 - 0.47 * t), t * 1.12);
    }
  }

  drawStone(ctx, x, y, size, turns = 0) {
    const pebble = this.sprites["white-pebble"];
    if (!pebble?.naturalWidth) return;
    ctx.save();
    if (this.night) ctx.filter = "brightness(.75) saturate(.8)";
    ctx.translate(x, y);
    ctx.rotate(turns * 1.36);
    // Clip the silhouette at draw time so the original photo stays intact.
    ctx.scale(size / 402, size / 402);
    ctx.translate(-297, -165);
    ctx.beginPath();
    ctx.moveTo(98, 156);
    ctx.bezierCurveTo(97, 89, 137, 46, 229, 32);
    ctx.bezierCurveTo(303, 17, 367, 27, 425, 68);
    ctx.bezierCurveTo(469, 100, 485, 146, 494, 179);
    ctx.bezierCurveTo(511, 242, 454, 269, 402, 286);
    ctx.bezierCurveTo(333, 309, 222, 312, 159, 283);
    ctx.bezierCurveTo(120, 263, 95, 204, 98, 156);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(pebble, 0, 0);
    ctx.restore();
  }

  drawTertiaryCursor(ctx, input) {
    if (!this.catchActive && !this.stone && !this.hideStoneCursor) this.drawStone(ctx, input.x, input.y, 17);
  }

  drawSecondaryCursor(ctx, input) {
    if (this.catchActive) return;
    this.sprite(ctx, "corn", input.x, input.y + 10, 36, true);
  }
}
