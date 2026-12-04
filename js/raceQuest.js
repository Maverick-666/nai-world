import { loadImageWithRetry } from "./imgLoader.js";
import { viewport } from "./viewport.js?v=2.7.0";

/**
 * 跨生境隐藏联动剧场 2：《🐢×🐰 龟兔赛跑 · 两日反转》（RaceQuestManager · v2.7.0）
 *
 * - Day 1（奶龟吃菜引出偷看奶兔 → 奶龟主动发起挑战）：
 *   经典寓言玩法：猛点底部极简「🦶」前进并积攒能量，能量满亮起「🥕」投喂奶兔 → 奶兔停下狂炫后原地呼呼大睡 → 奶龟反超冲线！
 *   获胜后返回奶龟正常界面，奶兔立即在原草丛掩体探头并挂出跳动红色感叹号「❗」。
 * - Day 2（点击带「❗」奶兔 → 奶兔不服气主动发起复仇挑战）：
 *   奶兔学聪明了！丢胡萝卜会被它一脚踢飞且丝毫不减速，正面狂点「🦶」数学上必输！
 *   🌟 头号玩家神反转破局：在屏幕上把奶龟向左划动一下 → 奶龟掉头朝左，底部瞬间弹出隐藏「⏪」倒车键 →
 *   猛按「⏪」从屏幕最左边缘冲出，下一秒从屏幕最右侧（距离终点仅几厘米处）穿屏冒出直接撞线夺冠！
 *   双物种（🐢 奶龟 & 🐰 奶兔）共同解锁跨图联动神级彩蛋！
 */

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export class RaceQuestManager {
  constructor(audio, callbacks = {}) {
    this.audio = audio;
    this.onStateChange = callbacks.onStateChange || (() => {});
    this.onDay1Complete = callbacks.onDay1Complete || (() => {});
    this.onDay2Complete = callbacks.onDay2Complete || (() => {});
    this.onExit = callbacks.onExit || (() => {});

    this.active = false;
    this.day = 1; // 1 | 2
    this.phase = "idle"; // idle | intro | racing | portal_warp | win_day1 | win_day2 | lose
    this.phaseTimer = 0;
    this.time = 0;
    this.shake = 0;
    this.day2Attempts = 0;
    this.day2UnlockFired = false;

    this.coverRect = { x: 0, y: 0, w: 960, h: 600 };

    // 赛道归一化坐标（1:1 严格对齐 bg-race-track.webp：白线起点 0.115，格子终点拱门 0.880）
    this.startU = 0.118;
    this.finishU = 0.878;
    this.rabbitLaneV = 0.668;
    this.turtleLaneV = 0.785;

    this.turtle = {
      u: this.startU,
      facing: 1, // 1 朝右前进 | -1 朝左倒车
      reverseMode: false,
      warped: false,
      stepBounce: 0,
      turboGlow: 0,
      scaleX: 1,
      scaleY: 1,
    };

    this.rabbit = {
      u: this.startU,
      facing: 1,
      state: "idle", // idle | run | eat | sleep | kick | shock | laugh | smug
      stateTimer: 0,
      hopPhase: 0,
      speed: 0.068,
    };

    this.energy = 0; // 0..100（每按一次 🦶 +20，满 100 可丢 🥕！）
    this.carrot = {
      active: false,
      mode: "throw", // throw | kicked
      x: 0,
      y: 0,
      sx: 0,
      sy: 0,
      ex: 0,
      ey: 0,
      vx: 0,
      vy: 0,
      t: 0,
      rot: 0,
    };

    // 手势左划检测（Day 2 触发头号玩家倒车键！）
    this.swipe = {
      active: false,
      startX: 0,
      startY: 0,
      triggered: false,
    };

    this.particles = [];
    this.portalFlashes = [];
    this.floatTexts = [];
    this.whistlePlayed = false;

    this.images = {};
    this.loaded = {};
    this.assetsRequested = false;
  }

  /** 进入奶龟场景时提前预加载龟兔赛跑赛道底图与贴图，触发开赛零白屏零延迟 */
  preloadAssets() {
    this._ensureAssets();
  }

  _ensureAssets() {
    if (this.assetsRequested) return;
    this.assetsRequested = true;
    const manifest = {
      bg: "assets/images/bg-race-track.webp",
      "turtle-idle": "assets/images/turtle-idle.webp",
      "turtle-shell": "assets/images/turtle-shell.webp",
      "turtle-stand": "assets/images/turtle-stand.webp",
      "turtle-laugh": "assets/images/turtle-laugh.webp",
      "rabbit-idle": "assets/images/rabbit-idle.webp",
      "rabbit-hop": "assets/images/rabbit-hop.webp",
      "rabbit-carrot": "assets/images/rabbit-carrot.webp",
      "rabbit-lie": "assets/images/rabbit-lie.webp",
      "rabbit-shy": "assets/images/rabbit-shy.webp",
      "rabbit-laugh": "assets/images/rabbit-laugh.webp",
    };
    for (const [k, src] of Object.entries(manifest)) {
      const img = new Image();
      this.images[k] = img;
      loadImageWithRetry(img, src, {
        priority: k === "bg" ? "high" : "auto",
        onLoad: () => {
          this.loaded[k] = true;
        },
      });
    }
  }

  _computeCoverRect(w, h) {
    const img = this.loaded.bg ? this.images.bg : null;
    if (!img || !img.naturalWidth || !img.naturalHeight) {
      this.coverRect = { x: 0, y: 0, w, h };
      return this.coverRect;
    }
    const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    this.coverRect = {
      x: (w - dw) * 0.5,
      y: (h - dh) * 0.54,
      w: dw,
      h: dh,
    };
    return this.coverRect;
  }

  _uv(u, v) {
    return {
      x: this.coverRect.x + u * this.coverRect.w,
      y: this.coverRect.y + v * this.coverRect.h,
    };
  }

  _getScale(w) {
    return viewport.getEntityScale(w, 0.50, 1.12);
  }

  _emitState() {
    this.onStateChange({
      active: this.active,
      day: this.day,
      phase: this.phase,
      reverseMode: this.turtle.reverseMode,
      energy: this.energy,
      carrotReady: this.energy >= 100 && !this.carrot.active && this.phase === "racing",
      canRetry: this.phase === "lose",
      finaleCompleted: this.phase === "win_day2",
      day1Completed: this.phase === "win_day1",
    });
  }

  startRace(day = 1, w = 960, h = 600) {
    this._ensureAssets();
    this.active = true;
    this.day = day === 2 ? 2 : 1;
    this.phase = "intro";
    this.phaseTimer = 0;
    this.time = 0;
    this.shake = 0;
    this.whistlePlayed = false;
    this.day2UnlockFired = false;

    this.turtle = {
      u: this.startU,
      facing: 1,
      reverseMode: false,
      warped: false,
      stepBounce: 0,
      turboGlow: 0,
      scaleX: 1,
      scaleY: 1,
    };
    this.rabbit = {
      u: this.startU,
      facing: 1,
      state: "idle",
      stateTimer: 0,
      hopPhase: 0,
      // Day 1 跑得够快且打盹短暂，必须疯狂猛点 + 抓准时机投喂胡萝卜才能反超；Day 2 极速狂飙且踢飞胡萝卜，正面数学上必输！
      speed: this.day === 1 ? 0.112 : 0.128,
    };

    this.energy = 0;
    this.carrot.active = false;
    this.swipe = { active: false, startX: 0, startY: 0, triggered: false };
    this.particles = [];
    this.portalFlashes = [];
    this.floatTexts = [];

    this._computeCoverRect(w, h);
    this._emitState();
  }

  retryCurrentDay(w = 960, h = 600) {
    if (!this.active) return;
    this.startRace(this.day, w, h);
  }

  exitRace(won = false) {
    const finishedDay = this.day;
    const wasDay1Win = this.phase === "win_day1";
    const wasDay2Win = this.phase === "win_day2";
    this.active = false;
    this.phase = "idle";
    this.particles = [];
    this.portalFlashes = [];
    this.floatTexts = [];
    if (this.audio?.stopQuestAudio) this.audio.stopQuestAudio();
    this._emitState();
    this.onExit({
      day: finishedDay,
      won: Boolean(won || wasDay1Win || wasDay2Win),
    });
  }

  /** 猛点底部大按钮：正常模式「🦶」前进攒能量 / Day 2 隐藏模式「⏪」全速倒车冲向左边界！ */
  triggerStepAction(w = 960, h = 600) {
    if (!this.active || this.phase !== "racing") return;
    this._computeCoverRect(w, h);
    const s = this._getScale(w);
    const tp = this._uv(this.turtle.u, this.turtleLaneV);

    if (this.turtle.reverseMode) {
      // ⏪ 全速倒车冲刺！
      this.turtle.u -= 0.026;
      this.turtle.stepBounce = 1.0;
      this.turtle.turboGlow = 1.0;
      this.turtle.scaleX = 1.18;
      this.turtle.scaleY = 0.86;
      if (this.audio?.playRaceStep) this.audio.playRaceStep(true);
      this._spawnBurst(tp.x + 28 * s, tp.y - 10 * s, 7, ["#5ceeff", "#a6f6ff", "#ffffff"]);

      // 冲出屏幕最左侧边界 → 触发《头号玩家》穿屏传送，直接从屏幕最右侧冲向终点线！
      if (this.turtle.u <= -0.025) {
        this._enterPortalWarp(w, h);
      }
      return;
    }

    // 🦶 正面前进 + 积攒食物能量（Day 1 需积极狂点 + 抓时机丢胡萝卜；Day 2 正面必输）
    const stepU = this.day === 1 ? 0.0108 : 0.0042;
    this.turtle.u += stepU;
    this.turtle.stepBounce = 1.0;
    this.turtle.scaleX = 1.12;
    this.turtle.scaleY = 0.89;
    this.energy = Math.min(100, this.energy + 12);
    if (this.audio?.playRaceStep) this.audio.playRaceStep(false);
    this._spawnBurst(tp.x - 24 * s, tp.y - 4 * s, 4, ["#e8c888", "#d2aa62"]);

    if (this.turtle.u >= this.finishU) {
      this._handleTurtleWin(w, h);
      return;
    }
    this._emitState();
  }

  /** 能量满格点击「🥕」向赛道前方的奶兔投喂胡萝卜 */
  triggerCarrotToss(w = 960, h = 600) {
    if (!this.active || this.phase !== "racing" || this.energy < 100 || this.carrot.active) return;
    this._computeCoverRect(w, h);
    const tp = this._uv(this.turtle.u, this.turtleLaneV);
    const targetU = clamp(this.rabbit.u + 0.065, 0.22, this.finishU - 0.04);
    const rp = this._uv(targetU, this.rabbitLaneV);

    this.energy = 0;
    this.carrot = {
      active: true,
      mode: "throw",
      x: tp.x,
      y: tp.y - 34,
      sx: tp.x,
      sy: tp.y - 34,
      ex: rp.x,
      ey: rp.y - 16,
      vx: 0,
      vy: 0,
      t: 0,
      rot: 0,
    };
    if (this.audio?.playFrisbeeThrow) this.audio.playFrisbeeThrow();
    this._emitState();
  }

  _enterPortalWarp(w, h) {
    this.phase = "portal_warp";
    this.phaseTimer = 0;
    this.turtle.warped = true;
    this.turtle.u = 1.015; // 从屏幕最右侧、距离终点拱门仅几厘米的背后穿屏冒出！
    this.turtle.facing = -1;
    this.shake = 0.85;
    if (this.audio?.playWarpPortal) this.audio.playWarpPortal();

    const leftEdge = this._uv(0.015, this.turtleLaneV);
    const rightEdge = this._uv(0.985, this.turtleLaneV);
    this.portalFlashes.push(
      { x: leftEdge.x, y: leftEdge.y - 26, age: 0, life: 0.72 },
      { x: rightEdge.x, y: rightEdge.y - 26, age: 0, life: 0.92 }
    );
    this._spawnBurst(leftEdge.x, leftEdge.y - 26, 20, ["#5ceeff", "#ffffff", "#ffe45e"]);
    this._spawnBurst(rightEdge.x, rightEdge.y - 26, 26, ["#5ceeff", "#ffffff", "#ffe45e"]);
    this.floatTexts.push({
      x: rightEdge.x - 95 * this._getScale(w),
      y: rightEdge.y - 84 * this._getScale(w),
      text: "⚡ 逆向穿屏!!",
      color: "#7ef6ff",
      age: 0,
      life: 1.5,
    });

    // 奶兔原地急刹石化冒大问号！
    this.rabbit.state = "shock";
    const rp = this._uv(this.rabbit.u, this.rabbitLaneV);
    this.floatTexts.push({
      x: rp.x,
      y: rp.y - 95 * this._getScale(w),
      text: "???",
      color: "#ffe45e",
      age: 0,
      life: 2.2,
    });
    this._emitState();
  }

  _handleTurtleWin(w, h) {
    this.shake = 0.7;
    const fp = this._uv(this.finishU, this.turtleLaneV);
    this._spawnConfetti(fp.x, fp.y - 60 * this._getScale(w), 68);
    if (this.audio?.playRaceVictory) this.audio.playRaceVictory();

    if (this.day === 1) {
      this.phase = "win_day1";
      this.phaseTimer = 0;
      this.rabbit.state = "shock";
      this.onDay1Complete();
    } else {
      this.phase = "win_day2";
      this.phaseTimer = 0;
      this.rabbit.state = "laugh";
      if (this.audio?.playQuestFinaleLaugh) this.audio.playQuestFinaleLaugh();
      if (!this.day2UnlockFired) {
        this.day2UnlockFired = true;
        this.onDay2Complete();
      }
    }
    this._emitState();
  }

  _handleTurtleLose(w, h) {
    this.phase = "lose";
    this.phaseTimer = 0;
    this.rabbit.state = "smug";
    if (this.day === 2) this.day2Attempts += 1;
    if (this.audio?.playRabbitSqueak) this.audio.playRabbitSqueak();
    const rp = this._uv(this.rabbit.u, this.rabbitLaneV);
    this.floatTexts.push({
      x: rp.x - 24 * this._getScale(w),
      y: rp.y - 92 * this._getScale(w),
      text: this.day === 2 ? "略略略！早看穿你啦！" : "耶！我赢啦！",
      color: "#ffe45e",
      age: 0,
      life: 2.2,
    });
    this._emitState();
  }

  _spawnBurst(x, y, count, colors) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 190;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 40,
        r: 3 + Math.random() * 4,
        age: 0,
        life: 0.45 + Math.random() * 0.4,
        color: colors[i % colors.length],
        gravity: 260,
        confetti: false,
      });
    }
  }

  _spawnConfetti(x, y, count = 64) {
    const colors = ["#ff5c7c", "#ffd84d", "#54e3a8", "#5ecbff", "#b788ff", "#ff9b42"];
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.9;
      const spd = 140 + Math.random() * 320;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 80,
        y: y + (Math.random() - 0.5) * 40,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        r: 5 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 12,
        age: 0,
        life: 1.5 + Math.random() * 1.4,
        color: colors[i % colors.length],
        gravity: 220,
        confetti: true,
      });
    }
  }

  onPointerDown(p, w, h) {
    if (!this.active || this.phase !== "racing") return;
    this._computeCoverRect(w, h);
    const tp = this._uv(this.turtle.u, this.turtleLaneV);
    const s = this._getScale(w);
    const hitR = 98 * s * viewport.hitMult();
    // 只要手指/鼠标按在奶龟附近（或赛道下半区），开启左右划动检测！
    if (Math.hypot(p.x - tp.x, p.y - (tp.y - 36 * s)) <= hitR || p.y >= h * 0.52) {
      this.swipe = { active: true, startX: p.x, startY: p.y, triggered: false };
    }
  }

  onPointerMove(p, w, h) {
    if (!this.active || this.phase !== "racing" || !this.swipe.active || this.swipe.triggered) return;
    const dx = p.x - this.swipe.startX;
    const dy = p.y - this.swipe.startY;
    const s = this._getScale(w);
    const threshold = 34 * s;

    // Day 2 专属彩蛋手势：在屏幕上把奶龟往左边划动一下 → 掉头朝左并弹出隐藏「⏪」倒车按钮！
    if (this.day === 2 && dx < -threshold && Math.abs(dx) > Math.abs(dy) * 1.15 && !this.turtle.reverseMode) {
      this.swipe.triggered = true;
      this.turtle.reverseMode = true;
      this.turtle.facing = -1;
      this.turtle.turboGlow = 1.0;
      this.turtle.scaleX = 1.2;
      this.turtle.scaleY = 0.84;
      if (this.audio?.playShellClack) this.audio.playShellClack(true);
      if (this.audio?.playSparkleChime) this.audio.playSparkleChime(false);
      this._computeCoverRect(w, h);
      const tp = this._uv(this.turtle.u, this.turtleLaneV);
      this._spawnBurst(tp.x, tp.y - 26 * s, 16, ["#5ceeff", "#ffe45e", "#ffffff"]);
      this.floatTexts.push({
        x: tp.x,
        y: tp.y - 84 * s,
        text: "⏪ 隐藏倒车已解锁!",
        color: "#7ef6ff",
        age: 0,
        life: 1.5,
      });
      this._emitState();
    } else if (this.day === 2 && dx > threshold * 1.2 && Math.abs(dx) > Math.abs(dy) * 1.15 && this.turtle.reverseMode) {
      // 允许玩家随时右划切回正向
      this.swipe.triggered = true;
      this.turtle.reverseMode = false;
      this.turtle.facing = 1;
      this._emitState();
    }
  }

  onPointerUp() {
    this.swipe.active = false;
  }

  getCameraShake() {
    if (this.shake <= 0.01) return { x: 0, y: 0 };
    const m = this.shake * 8;
    return {
      x: (Math.random() - 0.5) * 2 * m,
      y: (Math.random() - 0.5) * 2 * m,
    };
  }

  update(dt, w, h) {
    if (!this.active) return;
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    this.time += safeDt;
    this.phaseTimer += safeDt;
    this.shake = Math.max(0, this.shake - safeDt * 2.4);
    this._computeCoverRect(w, h);
    const s = this._getScale(w);

    this.turtle.stepBounce = Math.max(0, this.turtle.stepBounce - safeDt * 5.2);
    this.turtle.turboGlow = Math.max(0, this.turtle.turboGlow - safeDt * 1.8);
    this.turtle.scaleX += (1 - this.turtle.scaleX) * Math.min(1, safeDt * 10);
    this.turtle.scaleY += (1 - this.turtle.scaleY) * Math.min(1, safeDt * 10);

    // 更新粒子、传送环与飘字
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.age += safeDt;
      if (pt.age >= pt.life) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy += pt.gravity * safeDt;
      pt.x += pt.vx * safeDt;
      pt.y += pt.vy * safeDt;
      if (pt.confetti) pt.rot += pt.vrot * safeDt;
    }
    for (let i = this.portalFlashes.length - 1; i >= 0; i--) {
      this.portalFlashes[i].age += safeDt;
      if (this.portalFlashes[i].age >= this.portalFlashes[i].life) this.portalFlashes.splice(i, 1);
    }
    for (let i = this.floatTexts.length - 1; i >= 0; i--) {
      this.floatTexts[i].age += safeDt;
      if (this.floatTexts[i].age >= this.floatTexts[i].life) this.floatTexts.splice(i, 1);
    }

    // === 阶段推进 ===
    if (this.phase === "intro") {
      if (!this.whistlePlayed && this.phaseTimer >= 1.95) {
        this.whistlePlayed = true;
        if (this.audio?.playRaceWhistle) this.audio.playRaceWhistle(false);
        this.floatTexts.push({
          x: w * 0.5,
          y: h * 0.36,
          text: "🏁 GO!!",
          color: "#ffe45e",
          age: 0,
          life: 1.0,
        });
      }
      if (this.phaseTimer >= 2.25) {
        this.phase = "racing";
        this.phaseTimer = 0;
        this.rabbit.state = "run";
        this._emitState();
      }
      return;
    }

    if (this.phase === "racing") {
      // 更新抛投中 / 被踢飞的胡萝卜
      if (this.carrot.active) {
        if (this.carrot.mode === "throw") {
          this.carrot.t += safeDt * 2.1;
          const k = Math.min(1, this.carrot.t);
          this.carrot.x = this.carrot.sx + (this.carrot.ex - this.carrot.sx) * k;
          this.carrot.y = this.carrot.sy + (this.carrot.ey - this.carrot.sy) * k - Math.sin(k * Math.PI) * 110 * s;
          this.carrot.rot += 9 * safeDt;

          if (k >= 1) {
            const rp = this._uv(this.rabbit.u, this.rabbitLaneV);
            if (this.day === 1) {
              // Day 1：奶兔正在睡时扔胡萝卜不会无限叠睡，醒着才会停步狂炫后短暂打盹！
              this.carrot.active = false;
              if (this.rabbit.state === "sleep") {
                this._spawnBurst(rp.x, rp.y - 18 * s, 6, ["#ff9233", "#e8c888"]);
                this.floatTexts.push({
                  x: rp.x,
                  y: rp.y - 84 * s,
                  text: "呼呼大睡没看见…",
                  color: "#b7ecff",
                  age: 0,
                  life: 0.9,
                });
              } else {
                this.rabbit.state = "eat";
                this.rabbit.stateTimer = 0.45;
                if (this.audio?.playCarrotCrunch) this.audio.playCarrotCrunch();
                this._spawnBurst(rp.x, rp.y - 24 * s, 10, ["#ff9233", "#6cd948", "#ffe45e"]);
                this.floatTexts.push({
                  x: rp.x,
                  y: rp.y - 84 * s,
                  text: "真香！咔嚓~",
                  color: "#ffe45e",
                  age: 0,
                  life: 0.9,
                });
              }
            } else {
              // Day 2：奶兔学聪明了！冷酷一脚踢飞胡萝卜绝不停步！
              this.carrot.mode = "kicked";
              this.carrot.vx = 360 * s;
              this.carrot.vy = -520 * s;
              this.rabbit.speed = Math.min(0.145, this.rabbit.speed + 0.012);
              if (this.audio?.playFrisbeeThrow) this.audio.playFrisbeeThrow();
              this._spawnBurst(this.carrot.x, this.carrot.y, 10, ["#ffffff", "#ff9233"]);
              this.floatTexts.push({
                x: rp.x,
                y: rp.y - 88 * s,
                text: "休想骗我！😤",
                color: "#ff6b6b",
                age: 0,
                life: 1.35,
              });
            }
          }
        } else {
          // 被踢飞旋转飞出屏幕
          this.carrot.x += this.carrot.vx * safeDt;
          this.carrot.y += this.carrot.vy * safeDt;
          this.carrot.vy += 900 * safeDt;
          this.carrot.rot += 18 * safeDt;
          if (this.carrot.y < -80 || this.carrot.x > w + 80 || this.carrot.y > h + 80) {
            this.carrot.active = false;
          }
        }
      }

      // 更新奶兔奔跑 / 吃胡萝卜 / 呼呼大睡状态
      if (this.rabbit.state === "run") {
        this.rabbit.u += this.rabbit.speed * safeDt;
        this.rabbit.hopPhase += safeDt * (this.day === 2 ? 17 : 12);
        if (this.rabbit.u >= this.finishU) {
          this.rabbit.u = this.finishU;
          this._handleTurtleLose(w, h);
          return;
        }
      } else if (this.rabbit.state === "eat") {
        this.rabbit.stateTimer -= safeDt;
        if (this.rabbit.stateTimer <= 0) {
          this.rabbit.state = "sleep";
          this.rabbit.stateTimer = 3.0;
          const rp = this._uv(this.rabbit.u, this.rabbitLaneV);
          this.floatTexts.push({
            x: rp.x,
            y: rp.y - 72 * s,
            text: "小眯一会儿… Zzz",
            color: "#b7ecff",
            age: 0,
            life: 1.1,
          });
        }
      } else if (this.rabbit.state === "sleep") {
        this.rabbit.stateTimer -= safeDt;
        if (this.rabbit.stateTimer <= 0) {
          this.rabbit.state = "run";
        }
      }
      return;
    }

    if (this.phase === "portal_warp") {
      // 从屏幕最右侧极速向左撞破终点线！
      this.turtle.u -= 0.46 * safeDt;
      this.turtle.turboGlow = 1.0;
      const tp = this._uv(this.turtle.u, this.turtleLaneV);
      if (Math.random() < 0.75) {
        this._spawnBurst(tp.x + 20 * s, tp.y - 16 * s, 2, ["#5ceeff", "#ffe45e", "#ffffff"]);
      }
      if (this.turtle.u <= this.finishU) {
        this.turtle.u = this.finishU;
        this._handleTurtleWin(w, h);
      }
      return;
    }

    if (this.phase === "win_day1") {
      // 第一天获胜 3.4 秒后自动温柔返回奶龟正常界面（立即看到红「❗」奶兔！）
      if (this.phaseTimer >= 3.4) {
        this.exitRace(true);
      }
    }
  }

  draw(ctx, w, h) {
    if (!this.active) return;
    this._computeCoverRect(w, h);
    const { x, y, w: dw, h: dh } = this.coverRect;
    const s = this._getScale(w);

    // 1. 赛道实景底图
    if (this.loaded.bg) {
      ctx.drawImage(this.images.bg, x, y, dw, dh);
    } else {
      ctx.fillStyle = "#6db655";
      ctx.fillRect(0, 0, w, h);
    }

    // 2. Day 2 隐晦《头号玩家》左边界微弱时空涟漪（失败 1 次后轻轻闪烁，不剧透但点醒脑洞！）
    if (this.day === 2 && this.phase === "racing" && (this.day2Attempts >= 1 || this.turtle.reverseMode)) {
      const lp = this._uv(0.012, this.turtleLaneV);
      const pulse = 0.55 + Math.sin(this.time * 5.2) * 0.35;
      ctx.save();
      const grad = ctx.createRadialGradient(lp.x, lp.y - 24 * s, 4, lp.x, lp.y - 24 * s, 54 * s);
      grad.addColorStop(0, `rgba(110, 244, 255, ${0.65 * pulse})`);
      grad.addColorStop(0.55, `rgba(92, 180, 255, ${0.26 * pulse})`);
      grad.addColorStop(1, "rgba(92, 180, 255, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(lp.x, lp.y - 24 * s, 54 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. 顶部赛事横幅（清晰呈现 Day 1 / Day 2 对阵主题）
    this._drawTopBanner(ctx, w, s);

    // 4. 赛道上方跑道：🐰 奶兔
    this._drawRabbit(ctx, s);

    // 5. 赛道下方跑道：🐢 奶龟
    this._drawTurtle(ctx, s);

    // 6. 抛投中 / 被踢飞的写实胡萝卜
    if (this.carrot.active) {
      this._drawCarrot(ctx, this.carrot.x, this.carrot.y, this.carrot.rot, s);
    }

    // 7. 穿屏时空门爆发环
    for (const pf of this.portalFlashes) {
      const k = pf.age / pf.life;
      const alpha = Math.max(0, 1 - k);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = "#7ef6ff";
      ctx.lineWidth = (6 - k * 4) * s;
      ctx.beginPath();
      ctx.ellipse(pf.x, pf.y, (18 + k * 54) * s, (38 + k * 76) * s, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 8. 粒子与夺冠彩带
    for (const pt of this.particles) {
      const alpha = Math.max(0, 1 - pt.age / pt.life);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (pt.confetti) {
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.fillStyle = pt.color;
        ctx.fillRect(-pt.r, -pt.r * 0.45, pt.r * 2, pt.r * 0.9);
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 9. 开场对话气泡（明确谁发起挑战！）
    if (this.phase === "intro") {
      this._drawIntroBubbles(ctx, s);
    }

    // 10. 胜负结语横幅
    if (this.phase === "win_day1" || this.phase === "win_day2" || this.phase === "lose") {
      this._drawResultBanner(ctx, w, h, s);
    }

    // 11. 漫画飘字
    for (const ft of this.floatTexts) {
      const k = ft.age / ft.life;
      const alpha = k > 0.72 ? Math.max(0, (1 - k) / 0.28) : 1;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${Math.round(24 * Math.max(0.82, s))}px "PingFang SC", sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = 5 * s;
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#1c2836";
      ctx.strokeText(ft.text, ft.x, ft.y - k * 34 * s);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y - k * 34 * s);
      ctx.restore();
    }
  }

  _drawTopBanner(ctx, w, s) {
    const title =
      this.day === 1
        ? "🏁 龟兔赛跑 · 第一天（奶龟发起挑战）"
        : "🔥 龟兔赛跑 · 第二天（奶兔复仇挑战）";
    ctx.save();
    ctx.font = `800 ${Math.round(14 * Math.max(0.82, s))}px "PingFang SC", sans-serif`;
    const tw = ctx.measureText(title).width + 32;
    const bx = (w - tw) * 0.5;
    const by = 14;
    ctx.fillStyle = this.day === 2 ? "rgba(98, 22, 22, 0.84)" : "rgba(26, 48, 32, 0.80)";
    ctx.strokeStyle = this.day === 2 ? "rgba(255, 138, 86, 0.72)" : "rgba(255, 226, 128, 0.62)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(bx, by, tw, 30, 15);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fff8e2";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(title, w * 0.5, by + 15);
    ctx.restore();
  }

  _drawRabbit(ctx, s) {
    const rp = this._uv(this.rabbit.u, this.rabbitLaneV);
    let key = "rabbit-idle";
    if (this.rabbit.state === "run" || this.rabbit.state === "smug") key = "rabbit-hop";
    else if (this.rabbit.state === "eat") key = "rabbit-carrot";
    else if (this.rabbit.state === "sleep") key = "rabbit-lie";
    else if (this.rabbit.state === "shock") key = "rabbit-shy";
    else if (this.rabbit.state === "laugh") key = "rabbit-laugh";

    const img = this.loaded[key] ? this.images[key] : this.images["rabbit-idle"];
    if (!img || !img.naturalWidth) return;

    const baseH = (key === "rabbit-lie" ? 78 : 114) * s;
    const drawW = baseH * (img.naturalWidth / img.naturalHeight);
    const hopY =
      this.rabbit.state === "run" || this.rabbit.state === "smug"
        ? -Math.abs(Math.sin(this.rabbit.hopPhase)) * 18 * s
        : 0;

    ctx.save();
    ctx.fillStyle = "rgba(56, 38, 16, 0.25)";
    ctx.beginPath();
    ctx.ellipse(rp.x, rp.y, 38 * s, 9 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(rp.x, rp.y + hopY);
    // 奶兔贴图（idle / hop / carrot / lie）原画全部朝左，朝右奔向终点时水平翻转面向终点！
    const needsRightFlip =
      this.rabbit.facing > 0 &&
      (key === "rabbit-idle" || key === "rabbit-hop" || key === "rabbit-carrot" || key === "rabbit-lie");
    if (needsRightFlip) {
      ctx.scale(-1, 1);
    }
    if (this.rabbit.state === "laugh") {
      ctx.rotate(Math.sin(this.time * 18) * 0.1);
    }
    ctx.drawImage(img, -drawW * 0.5, -baseH + 4 * s, drawW, baseH);
    ctx.restore();

    // 呼呼大睡浮空 Zzz 气泡
    if (this.rabbit.state === "sleep") {
      ctx.save();
      const zOff = (this.time * 18) % 24;
      ctx.font = `900 ${Math.round(18 * s)}px "PingFang SC", sans-serif`;
      ctx.fillStyle = "#e8f8ff";
      ctx.strokeStyle = "#1f3c5c";
      ctx.lineWidth = 3.5 * s;
      ctx.strokeText("Zzz…", rp.x + 22 * s, rp.y - 68 * s - zOff);
      ctx.fillText("Zzz…", rp.x + 22 * s, rp.y - 68 * s - zOff);
      ctx.restore();
    }
  }

  _drawTurtle(ctx, s) {
    const tp = this._uv(this.turtle.u, this.turtleLaneV);
    let key = "turtle-idle";
    if (this.phase === "win_day1") key = "turtle-stand";
    else if (this.phase === "win_day2") key = "turtle-laugh";
    else if (this.phase === "portal_warp" || (this.turtle.reverseMode && this.turtle.turboGlow > 0.35)) {
      key = "turtle-shell";
    }

    const img = this.loaded[key] ? this.images[key] : this.images["turtle-idle"];
    if (!img || !img.naturalWidth) return;

    const baseH = (key === "turtle-stand" || key === "turtle-laugh" ? 136 : key === "turtle-shell" ? 86 : 102) * s;
    const drawW = baseH * (img.naturalWidth / img.naturalHeight);
    const bounceY = -this.turtle.stepBounce * 10 * s;

    ctx.save();
    ctx.fillStyle = "rgba(56, 38, 16, 0.28)";
    ctx.beginPath();
    ctx.ellipse(tp.x, tp.y, 44 * s, 10 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(tp.x, tp.y + bounceY);
    if (this.turtle.reverseMode || this.phase === "portal_warp") {
      ctx.shadowColor = "rgba(92, 238, 255, 0.85)";
      ctx.shadowBlur = 18 * s;
    }
    if (this.phase === "win_day2") {
      ctx.rotate(Math.sin(this.time * 18) * 0.08);
    }
    // turtle-idle 默认朝左；facing === 1（朝右）水平翻转，facing === -1（朝左倒车）保持原朝向！
    const flipX = key === "turtle-idle" && this.turtle.facing > 0 ? -1 : 1;
    ctx.scale(flipX * this.turtle.scaleX, this.turtle.scaleY);
    ctx.drawImage(img, -drawW * 0.5, -baseH + 4 * s, drawW, baseH);
    ctx.restore();
  }

  _drawCarrot(ctx, x, y, rot, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(s, s);
    // 绿叶
    ctx.fillStyle = "#4ec642";
    ctx.beginPath();
    ctx.ellipse(-18, -5, 10, 4.5, -0.45, 0, Math.PI * 2);
    ctx.ellipse(-18, 4, 10, 4.5, 0.45, 0, Math.PI * 2);
    ctx.fill();
    // 橘红胡萝卜身
    const g = ctx.createLinearGradient(-12, 0, 22, 0);
    g.addColorStop(0, "#ff8b26");
    g.addColorStop(1, "#e55414");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-12, -8);
    ctx.quadraticCurveTo(10, -7, 24, 0);
    ctx.quadraticCurveTo(10, 7, -12, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _drawIntroBubbles(ctx, s) {
    const tp = this._uv(this.turtle.u, this.turtleLaneV);
    const rp = this._uv(this.rabbit.u, this.rabbitLaneV);
    const drawBubble = (bx, by, txt, accent) => {
      ctx.save();
      ctx.font = `800 ${Math.round(13.5 * Math.max(0.84, s))}px "PingFang SC", sans-serif`;
      const tw = ctx.measureText(txt).width + 24;
      ctx.fillStyle = "rgba(255, 253, 245, 0.95)";
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(bx - tw * 0.5, by - 16, tw, 32, 16);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#2b2116";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(txt, bx, by);
      ctx.restore();
    };

    if (this.day === 1) {
      drawBubble(tp.x + 86 * s, tp.y - 116 * s, "🐢 敢不敢和我比一局赛跑！", "#48b664");
      if (this.phaseTimer >= 0.85) {
        drawBubble(rp.x + 76 * s, rp.y - 122 * s, "🐰 哈哈，稳赢！", "#f09b28");
      }
    } else {
      drawBubble(rp.x + 115 * s, rp.y - 122 * s, "🐰 我不服！今天绝不贪吃，再来！", "#eb4d3d");
      if (this.phaseTimer >= 0.85) {
        drawBubble(tp.x + 56 * s, tp.y - 114 * s, "🐢 好呀。", "#48b664");
      }
    }
  }

  _drawResultBanner(ctx, w, h, s) {
    let title = "";
    let sub = "";
    if (this.phase === "win_day1") {
      title = "🏆 第一天胜利！";
      sub = "奶兔气呼呼溜回草丛了，正在返回溪边…";
    } else if (this.phase === "win_day2") {
      title = "👑 逆向穿屏大逆转 · 龟兔赛跑通关！";
      sub = "🐢 奶龟 & 🐰 奶兔跨图神级彩蛋已双双点亮！";
    } else if (this.phase === "lose") {
      title = this.day === 1 ? "💨 差一点就追上啦！" : "😤 奶兔绝不贪吃，正面好像追不上…";
      sub =
        this.day === 1
          ? "猛按 🦶 攒满能量丢 🥕 哄奶兔打盹试试！"
          : "怎么按 🦶 都赢不了……要不换个方向想想？（试着把奶龟往左划一下？）";
      // 保持零剧透克制！前 1 次失败只给诗意暗喻，第 2 次起稍微温柔提醒方向
      if (this.day === 2 && this.day2Attempts < 2) {
        sub = "正面硬刚好像绝对跑不过它……换个方向试试？";
      }
    }

    ctx.save();
    const boxW = Math.min(w - 36, 430 * Math.max(0.86, s));
    const boxH = 74;
    const bx = (w - boxW) * 0.5;
    const by = h * 0.22;
    ctx.fillStyle = "rgba(22, 28, 42, 0.86)";
    ctx.strokeStyle = this.phase === "lose" ? "rgba(255, 134, 96, 0.72)" : "rgba(255, 224, 112, 0.85)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 18);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = "#ffe680";
    ctx.font = `900 ${Math.round(17 * Math.max(0.84, s))}px "PingFang SC", sans-serif`;
    ctx.fillText(title, w * 0.5, by + 29);

    ctx.fillStyle = "#eef6ff";
    ctx.font = `600 ${Math.round(12.5 * Math.max(0.84, s))}px "PingFang SC", sans-serif`;
    ctx.fillText(sub, w * 0.5, by + 54);
    ctx.restore();
  }
}
