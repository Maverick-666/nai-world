import { loadImageWithRetry } from "./imgLoader.js";
import { viewport } from "./viewport.js?v=2.6.0";

/**
 * NAI 跨生境联动剧场引擎（CrossQuestManager）
 * 第一对联动剧场：《猫鼠跨图大追捕》（奶猫飘窗 → 奶鼠厨房 → 奶蝎沙漠假线索 → 奶狗草坪终极制服）
 * - 独立状态机 + 电影级推镜转场，面向未来第二对「奶蛋 × 奶翼龙」可直接扩展
 * - 全程精确卡点音效（alert 1.68s / tomato-hit 1.43s 撞击峰值 / 过 2s flee 1.0s / rock-toss 乌鸦叫 / ball-bonk / 终局雷霆大笑）
 */
export class CrossQuestManager {
  constructor(audio, callbacks = {}) {
    this.audio = audio;
    this.onStateChange = callbacks.onStateChange || (() => {});
    this.onComplete = callbacks.onComplete || (() => {});
    this.onExit = callbacks.onExit || (() => {});

    this.active = false;
    this.questId = null;
    this.phase = "idle";
    this.phaseTimer = 0;
    this.time = 0;

    // 丝滑推镜转场状态（dir: "down" | "left" | "right"）
    this.transition = {
      active: false,
      progress: 0,
      duration: 0.48,
      dir: "down",
      nextPhase: null,
      nextHabitat: null,
      switched: false,
    };

    // 当前渲染底图标识："cat" | "kitchen" | "desert" | "yard"
    this.currentMap = "cat";
    this.shake = 0;
    this.particles = [];
    this.crows = [];
    this.desertSecondCrowPlayed = false;
    this.floatTexts = [];

    // 通用角色与道具状态（均按画布归一化坐标或像素同步更新）
    this.cat = { x: 0, y: 0, startX: 0, startY: 0, facing: -1, rot: 0, scaleMult: 1 };
    this.mouse = { x: 0, y: 0, facing: 1, tremble: 0, peekBob: 0, wiggleTimer: 0 };
    this.dog = { x: 0, y: 0, facing: 1, mode: "idle" }; // "idle" | "fetchGrass" | "returnHand" | "chaseMiss" | "returnMiss" | "cheer"

    // 1:1 番茄与网球物理状态
    this.tomato = {
      visible: true,
      flying: false,
      flightT: 0,
      flightDur: 1.43, // 精确对齐 quest-tomato-hit.mp3 (0.22s 起播 -> 1.65s 爆汁峰值 = 1.43s!)
      sx: 0, sy: 0, ex: 0, ey: 0,
      x: 0, y: 0, rot: 0,
      splatted: false,
    };

    this.ball = {
      state: "grass", // "grass" | "dogMouth" | "playerHand" | "flying" | "groundMiss"
      x: 0, y: 0,
      sx: 0, sy: 0, ex: 0, ey: 0,
      flightT: 0, flightDur: 0.56,
      rot: 0,
      willHitMouse: false,
      bounceT: 0,
    };

    // 沙漠石头拖拽状态
    this.rock = {
      state: "idle", // "idle" | "dragging" | "tossed" | "gone"
      dx: 0, dy: 0,
      vx: 0, vy: 0,
      rot: 0, vrot: 0,
      grabOffsetX: 0, grabOffsetY: 0,
      startGrabX: 0, startGrabY: 0,
    };

    this.desertVisited = false;
    this.ballToolActive = false;
    this.finaleCompleted = false;
    this.finaleUnlockFired = false;

    this.pointer = { x: 480, y: 300, active: false, down: false };

    // 按需懒加载剧场全套贴图（首次触发猫鼠大追捕时立刻并行拉取）
    this.imgs = {};
    this.imagesPreloaded = false;
    this.drawRect = { x: 0, y: 0, w: 1, h: 1 };
  }

  _ensureImages() {
    if (this.imagesPreloaded) return;
    this.imagesPreloaded = true;
    const manifest = {
      "bg-cat": "assets/images/window-day.webp",
      "bg-kitchen": "assets/images/kitchen-day-clean.webp",
      "bg-desert": "assets/images/desert-day.webp",
      "bg-yard": "assets/images/yard-day-clean.webp",
      "rock": "assets/images/desert-rock-hide.webp",
      "tomato": "assets/images/prop-tomato.webp",
      "tennis": "assets/images/prop-tennis.webp",
      "cat-pounce": "assets/images/cat-pounce.webp",
      "cat-idle": "assets/images/cat-idle.webp",
      "cat-tomato": "assets/images/cat-tomato-face.webp",
      "cat-catch": "assets/images/cat-catch-mouse.webp",
      "mouse-idle": "assets/images/mouse-idle.webp",
      "mouse-scared": "assets/images/mouse-scared.webp",
      "mouse-run": "assets/images/mouse-run.webp",
      "mouse-peek": "assets/images/mouse-peek.webp",
      "dog-idle": "assets/images/dog-idle.webp",
      "dog-run": "assets/images/dog-run.webp",
      "dog-happy": "assets/images/dog-happy.webp",
      "dog-laugh": "assets/images/dog-laugh.webp",
      "dog-hold-ball": "assets/images/dog-hold-ball.webp",
      "hand-scorpion": "assets/images/hand-scorpion.webp",
      "hand-dog": "assets/images/hand-dog.webp",
    };
    for (const [key, src] of Object.entries(manifest)) {
      const img = new Image();
      img._loaded = false;
      loadImageWithRetry(img, src, {
        priority: key.startsWith("bg-") ? "high" : "auto",
        onLoad: () => {
          img._loaded = true;
        },
      });
      this.imgs[key] = img;
    }
  }

  _computeCoverRect(bgKey, w, h) {
    const img = this.imgs[bgKey];
    const imgW = img && img._loaded && img.naturalWidth ? img.naturalWidth : 1280;
    const imgH = img && img._loaded && img.naturalHeight ? img.naturalHeight : 768;
    const scale = Math.max(w / imgW, h / imgH);
    const dw = imgW * scale;
    const dh = imgH * scale;
    this.drawRect = { x: (w - dw) * 0.5, y: (h - dh) * 0.5, w: dw, h: dh };
    return this.drawRect;
  }

  _uv(u, v) {
    return {
      x: this.drawRect.x + u * this.drawRect.w,
      y: this.drawRect.y + v * this.drawRect.h,
    };
  }

  /** 启动「猫鼠跨图大追捕」联动剧场 */
  startCatMouseChase(startInfo, canvasW, canvasH) {
    if (this.active) return;
    this._ensureImages();
    if (this.audio?.preloadQuestAudio) this.audio.preloadQuestAudio();

    this.active = true;
    this.questId = "cat_mouse_chase";
    this.currentMap = "cat";
    this.phase = "cat_leap";
    this.phaseTimer = 0;
    this.time = 0;
    this.shake = 0;
    this.particles = [];
    this.crows = [];
    this.floatTexts = [];
    this.desertVisited = false;
    this.ballToolActive = false;
    this.finaleCompleted = false;
    this.finaleUnlockFired = false;

    this.transition.active = false;
    this.cat.startX = startInfo?.catX ?? canvasW * 0.5;
    this.cat.startY = startInfo?.catY ?? canvasH * 0.78;
    this.cat.x = this.cat.startX;
    this.cat.y = this.cat.startY;
    this.cat.facing = startInfo?.facing ?? 1;
    this.cat.rot = 0;

    if (this.audio?.playCatMeow) this.audio.playCatMeow(true);
    this._emitState();
  }

  /** 随时安全退出追捕模式并恢复奶猫常规玩法 */
  abort() {
    if (!this.active) return;
    this.active = false;
    this.questId = null;
    this.phase = "idle";
    this.ballToolActive = false;
    this.transition.active = false;
    this.particles = [];
    this.crows = [];
    this.floatTexts = [];
    this.rock.state = "idle";
    if (this.audio?.stopQuestAudio) this.audio.stopQuestAudio();
    this._emitState();
    this.onExit();
  }

  _emitState() {
    this.onStateChange({
      active: this.active,
      phase: this.phase,
      currentMap: this.currentMap,
      ballToolActive: this.ballToolActive,
      finaleCompleted: this.finaleCompleted,
    });
  }

  _beginTransition(dir, nextHabitat, nextPhase) {
    if (this.transition.active) return;
    this.transition.active = true;
    this.transition.progress = 0;
    this.transition.dir = dir;
    this.transition.nextHabitat = nextHabitat;
    this.transition.nextPhase = nextPhase;
    this.transition.switched = false;
    this.ballToolActive = false;
    this._emitState();
  }

  _enterPhase(phase, canvasW, canvasH) {
    this.phase = phase;
    this.phaseTimer = 0;

    if (phase === "kitchen_drop") {
      this.currentMap = "kitchen";
      this._computeCoverRect("bg-kitchen", canvasW, canvasH);
      const tomP = this._uv(0.2512, 0.7403);
      const mouseP = this._uv(0.162, 0.79);
      const catLand = this._uv(0.68, 0.77);
      this.tomato = {
        visible: true,
        flying: false,
        flightT: 0,
        flightDur: 1.43,
        sx: tomP.x, sy: tomP.y,
        ex: catLand.x - 18, ey: catLand.y - 78,
        x: tomP.x, y: tomP.y,
        rot: 0,
        splatted: false,
      };
      this.mouse = { x: mouseP.x, y: mouseP.y, facing: 1, tremble: 0, peekBob: 0, wiggleTimer: 0 };
      this.cat = {
        x: canvasW * 0.88,
        y: -40,
        startX: canvasW * 0.88,
        startY: -40,
        targetX: catLand.x,
        targetY: catLand.y,
        facing: -1,
        rot: 0,
        scaleMult: 1,
      };
    } else if (phase === "kitchen_alert") {
      this.mouse.tremble = 1;
      if (this.audio?.playQuestMouseAlert) this.audio.playQuestMouseAlert();
    } else if (phase === "kitchen_kick") {
      this._computeCoverRect("bg-kitchen", canvasW, canvasH);
      const tomP = this._uv(0.2512, 0.7403);
      const catLand = this._uv(0.68, 0.77);
      const s = this._getSceneScale(canvasW);
      this.tomato.visible = true;
      this.tomato.flying = true;
      this.tomato.flightT = 0;
      this.tomato.flightDur = 1.43; // 精确卡点 quest-tomato-hit.mp3 (0.22s -> 1.65s 爆汁峰值)
      this.tomato.sx = tomP.x;
      this.tomato.sy = tomP.y;
      this.tomato.ex = catLand.x - 10 * s;
      this.tomato.ey = catLand.y - 106 * s;
      this.tomato.x = tomP.x;
      this.tomato.y = tomP.y;
      this.tomato.rot = 0;
      if (this.audio?.playQuestTomatoHit) this.audio.playQuestTomatoHit();
      this._spawnDust(tomP.x, tomP.y + 12, 10, "#e2c092");
    } else if (phase === "kitchen_stun_wait") {
      // 击中瞬间：爆汁特效 + 镜头震动 + 糊脸发呆状态
      this.tomato.visible = false;
      this.tomato.flying = false;
      this.tomato.splatted = true;
      this.shake = 1.0;
      this._spawnTomatoSplash(this.tomato.ex, this.tomato.ey);
    } else if (phase === "kitchen_flee") {
      this.mouse.facing = -1;
      if (this.audio?.playQuestMouseFlee) this.audio.playQuestMouseFlee();
    } else if (phase === "kitchen_choose_left") {
      this.currentMap = "kitchen";
      this.tomato.visible = false;
      this.tomato.splatted = true;
    } else if (phase === "desert_find") {
      this.currentMap = "desert";
      this.desertVisited = true;
      this.crows = [];
      this.rock = {
        state: "idle",
        dx: 0, dy: 0,
        vx: 0, vy: 0,
        rot: 0, vrot: 0,
        grabOffsetX: 0, grabOffsetY: 0,
        startGrabX: 0, startGrabY: 0,
      };
    } else if (phase === "desert_empty") {
      // 乌鸦冷场音效连播两遍（单遍约 1.28s：第 1 遍 0.0s、第 2 遍 1.42s），第 2 遍结束后（2.85s）再亮出右侧红箭头！
      this.desertSecondCrowPlayed = false;
      if (this.audio?.playQuestRockToss) this.audio.playQuestRockToss();
      // 3 只经典冷幽默乌鸦剪影飞过空荡大漠
      this.crows = [
        { x: canvasW + 30, y: canvasH * 0.22, vx: -250, phase: 0, scale: 1.0 },
        { x: canvasW + 135, y: canvasH * 0.16, vx: -235, phase: 1.8, scale: 0.85 },
        { x: canvasW + 240, y: canvasH * 0.27, vx: -265, phase: 3.5, scale: 0.92 },
      ];
    } else if (phase === "kitchen_choose_down") {
      this.currentMap = "kitchen";
      this.tomato.visible = false;
      this.tomato.splatted = true;
    } else if (phase === "yard_intro") {
      this.currentMap = "yard";
      this._computeCoverRect("bg-yard", canvasW, canvasH);
      const ballP = this._uv(0.1512, 0.8077);
      const dogStart = this._uv(0.32, 0.78);
      this.dog = { x: dogStart.x, y: dogStart.y, facing: -1, mode: "idle" };
      this.ball = {
        state: "grass",
        x: ballP.x, y: ballP.y,
        sx: ballP.x, sy: ballP.y, ex: ballP.x, ey: ballP.y,
        flightT: 0, flightDur: 0.56,
        rot: 0,
        willHitMouse: false,
        bounceT: 0,
      };
      this.mouse.peekBob = 0;
      this.mouse.wiggleTimer = 0;
      this.ballToolActive = false;
    } else if (phase === "yard_ball_ready") {
      this.ball.state = "playerHand";
      this.ballToolActive = true;
      this.dog.mode = "idle";
      this.dog.facing = 1;
    } else if (phase === "yard_mouse_bolt") {
      this.ballToolActive = false;
      const dm = this._getYardDoghouseMetrics();
      this.mouse.x = dm.cx - 8;
      this.mouse.y = dm.floorY + 12;
      this.mouse.facing = -1;
    } else if (phase === "yard_cat_ambush") {
      this.cat.x = this.mouse.x + 16;
      this.cat.y = canvasH + 140;
      this.cat.facing = -1;
    } else if (phase === "yard_finale") {
      this.shake = 1.0;
      this.finaleCompleted = false;
      this._spawnDust(this.mouse.x, this.mouse.y - 10, 22, "#fff3c8");
      this._spawnConfetti(this.mouse.x, this.mouse.y - 60);
      if (this.audio?.playQuestFinaleLaugh) this.audio.playQuestFinaleLaugh();
      this.floatTexts = [
        { text: "哈哈哈哈！", x: this.mouse.x - 52, y: this.mouse.y - 238, vy: -30, age: 0, life: 1.8 },
        { text: "抓到啦！", x: this.mouse.x + 68, y: this.mouse.y - 216, vy: -26, age: -0.45, life: 1.8 },
      ];
      if (!this.finaleUnlockFired) {
        this.finaleUnlockFired = true;
        this.onComplete(["cat", "mouse"]);
      }
    }

    this._emitState();
  }

  _getSceneScale(canvasW) {
    return viewport.getEntityScale(canvasW, 0.42, 1.10);
  }

  _getDesertRockMetrics() {
    const c = this._uv(0.79, 0.56);
    const rw = this.drawRect.w * 0.255;
    const img = this.imgs["rock"];
    const aspect = img && img._loaded && img.naturalWidth ? img.naturalWidth / img.naturalHeight : 1.5;
    const rh = rw / aspect;
    return { cx: c.x, cy: c.y, w: rw, h: rh };
  }

  _getYardDoghouseMetrics() {
    const cx = this.drawRect.x + this.drawRect.w * 0.793;
    const floorY = this.drawRect.y + this.drawRect.h * 0.596;
    const archW = this.drawRect.w * 0.106;
    const archH = this.drawRect.h * 0.215;
    return { cx, floorY, archW, archH, hitR: Math.max(archW * 1.15, 86) };
  }

  _getArrowRects(w, h) {
    const s = viewport.getPropScale(w, 0.56, 1.12);
    const hitM = viewport.hitMult();
    const aw = 74 * s;
    const ah = 74 * s;
    return {
      left: { x: 42 * s, y: h * 0.50, r: aw * 0.58 * hitM, dir: "left", scale: s },
      right: { x: w - 42 * s, y: h * 0.50, r: aw * 0.58 * hitM, dir: "right", scale: s },
      down: { x: w * 0.50, y: h - 46 * s, r: ah * 0.58 * hitM, dir: "down", scale: s },
    };
  }

  _spawnDust(x, y, count = 12, color = "#ead9b8") {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 145;
      this.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 35,
        r: 4 + Math.random() * 7,
        age: 0,
        life: 0.45 + Math.random() * 0.35,
        color,
        gravity: 220,
      });
    }
  }

  _spawnTomatoSplash(x, y) {
    for (let i = 0; i < 34; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * 260;
      const isSeed = i % 6 === 0;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 20,
        y: y + (Math.random() - 0.5) * 18,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        r: isSeed ? 2.8 : 3.5 + Math.random() * 6.5,
        age: 0,
        life: 0.55 + Math.random() * 0.55,
        color: isSeed ? "#ffe896" : i % 3 === 0 ? "#ff5238" : "#d91c18",
        gravity: 420,
      });
    }
  }

  _spawnConfetti(x, y) {
    const colors = ["#ffd84d", "#ff6b57", "#6ce39a", "#6dc5ff", "#ff9be0"];
    for (let i = 0; i < 32; i++) {
      const ang = -Math.PI * 0.1 - Math.random() * Math.PI * 0.8;
      const spd = 120 + Math.random() * 260;
      this.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 80,
        r: 3.5 + Math.random() * 4.5,
        age: 0,
        life: 0.9 + Math.random() * 0.8,
        color: colors[i % colors.length],
        gravity: 300,
      });
    }
  }

  isHoveringInteractive(w, h) {
    if (!this.active || this.transition.active) return false;
    const arrows = this._getArrowRects(w, h);
    if (this.phase === "kitchen_choose_left") {
      if (Math.hypot(this.pointer.x - arrows.left.x, this.pointer.y - arrows.left.y) <= arrows.left.r * 1.15) {
        return true;
      }
    } else if (this.phase === "desert_empty" && this.phaseTimer >= 2.85) {
      if (Math.hypot(this.pointer.x - arrows.right.x, this.pointer.y - arrows.right.y) <= arrows.right.r * 1.15) {
        return true;
      }
    } else if (this.phase === "kitchen_choose_down") {
      if (Math.hypot(this.pointer.x - arrows.down.x, this.pointer.y - arrows.down.y) <= arrows.down.r * 1.15) {
        return true;
      }
    }
    return false;
  }

  shouldHideSystemCursor() {
    if (!this.active) return false;
    if (this.phase === "desert_find") return true;
    if (this.phase === "yard_ball_ready" && this.ball.state === "playerHand") return true;
    return false;
  }

  getCameraShake() {
    if (!this.active || this.shake <= 0.01) return { x: 0, y: 0 };
    const amp = this.shake * 11;
    return {
      x: (Math.random() - 0.5) * 2 * amp,
      y: (Math.random() - 0.5) * 2 * amp,
    };
  }

  onPointerDown(p, canvasW, canvasH) {
    if (!this.active) return;
    this.pointer.x = p.x;
    this.pointer.y = p.y;
    this.pointer.active = true;
    this.pointer.down = true;

    if (this.transition.active) return;

    const arrows = this._getArrowRects(canvasW, canvasH);

    // 1. 厨房选择阶段 1：优先引导点击粗大红框【左侧箭头】进沙漠
    if (this.phase === "kitchen_choose_left") {
      if (Math.hypot(p.x - arrows.left.x, p.y - arrows.left.y) <= arrows.left.r * 1.3) {
        if (this.audio?.playLikePop) this.audio.playLikePop(4);
        this._beginTransition("left", "desert", "desert_find");
      }
      return;
    }

    // 2. 沙漠阶段：用沙漠手套手按住发光大石块拖拽扔掉
    if (this.phase === "desert_find" && this.rock.state === "idle") {
      this._computeCoverRect("bg-desert", canvasW, canvasH);
      const rm = this._getDesertRockMetrics();
      const rx = rm.cx + this.rock.dx;
      const ry = rm.cy + this.rock.dy;
      if (Math.hypot(p.x - rx, p.y - ry) <= rm.w * 0.58) {
        this.rock.state = "dragging";
        this.rock.grabOffsetX = rx - p.x;
        this.rock.grabOffsetY = ry - p.y;
        this.rock.startGrabX = p.x;
        this.rock.startGrabY = p.y;
        if (this.audio?.playSandShuffle) this.audio.playSandShuffle(0.32);
        this._spawnDust(rx, ry + rm.h * 0.25, 8, "#d9b078");
      }
      return;
    }

    // 3. 沙漠空空如也阶段：等两遍乌鸦冷场音效完整播完（2.85s）后再点亮粗大红框【右侧箭头】回厨房
    if (this.phase === "desert_empty" && this.phaseTimer >= 2.85) {
      if (Math.hypot(p.x - arrows.right.x, p.y - arrows.right.y) <= arrows.right.r * 1.3) {
        if (this.audio?.playLikePop) this.audio.playLikePop(4);
        this._beginTransition("right", "kitchen", "kitchen_choose_down");
      }
      return;
    }

    // 4. 厨房选择阶段 2：只剩粗大红框【下方箭头】，点击进奶狗草坪
    if (this.phase === "kitchen_choose_down") {
      if (Math.hypot(p.x - arrows.down.x, p.y - arrows.down.y) <= arrows.down.r * 1.3) {
        if (this.audio?.playLikePop) this.audio.playLikePop(5);
        this._beginTransition("down", "yard", "yard_intro");
      }
      return;
    }

    // 5. 奶狗草坪扔网球阶段：点击任意位置甩出亮黄网球！
    if (this.phase === "yard_ball_ready" && this.ball.state === "playerHand") {
      this._throwTennisBallAt(p.x, p.y, canvasW, canvasH);
      return;
    }
  }

  onPointerMove(p, canvasW, canvasH) {
    if (!this.active) return;
    this.pointer.x = p.x;
    this.pointer.y = p.y;
    this.pointer.active = true;

    if (this.phase === "desert_find" && this.rock.state === "dragging") {
      this._computeCoverRect("bg-desert", canvasW, canvasH);
      const rm = this._getDesertRockMetrics();
      const targetX = p.x + this.rock.grabOffsetX;
      const targetY = p.y + this.rock.grabOffsetY;
      this.rock.dx = targetX - rm.cx;
      this.rock.dy = Math.min(20, targetY - rm.cy);
      this.rock.rot = Math.max(-0.35, Math.min(0.35, this.rock.dx * 0.0022));

      // 只要抬起/拖离原位超过按屏缩放阈值，松手前就能直接甩飞扔掉（手机触屏超爽不费劲！）
      const s = this._getSceneScale(canvasW);
      const liftDist = Math.hypot(this.rock.dx, this.rock.dy);
      if (liftDist > Math.max(58, 120 * s)) {
        this._tossDesertRock();
      }
    }
  }

  onPointerUp() {
    if (!this.active) return;
    this.pointer.down = false;
    if (this.phase === "desert_find" && this.rock.state === "dragging") {
      const liftDist = Math.hypot(this.rock.dx, this.rock.dy);
      if (liftDist > 28) {
        this._tossDesertRock();
      } else {
        // 拖得太短放回原地轻震
        this.rock.state = "idle";
        this.rock.dx = 0;
        this.rock.dy = 0;
        this.rock.rot = 0;
      }
    }
  }

  _tossDesertRock() {
    this.rock.state = "tossed";
    this.rock.vx = this.rock.dx >= 0 ? 480 : -520;
    this.rock.vy = -560;
    this.rock.vrot = this.rock.dx >= 0 ? 5.2 : -5.2;
    this.shake = 0.45;
    if (this.audio?.playSandShuffle) this.audio.playSandShuffle(0.45);
  }

  _throwTennisBallAt(tx, ty, canvasW, canvasH) {
    this._computeCoverRect("bg-yard", canvasW, canvasH);
    const dm = this._getYardDoghouseMetrics();
    const hitDist = Math.hypot(tx - dm.cx, ty - (dm.floorY - dm.archH * 0.32));
    const willHit = hitDist <= dm.hitR * 1.15;

    this.ball.state = "flying";
    this.ball.sx = canvasW * 0.5;
    this.ball.sy = canvasH - 36;
    this.ball.ex = willHit ? dm.cx : Math.max(70, Math.min(canvasW - 70, tx));
    this.ball.ey = willHit ? dm.floorY - dm.archH * 0.28 : Math.max(canvasH * 0.56, Math.min(canvasH - 42, ty));
    this.ball.x = this.ball.sx;
    this.ball.y = this.ball.sy;
    this.ball.flightT = 0;
    this.ball.flightDur = willHit ? 0.52 : 0.58;
    this.ball.rot = 0;
    this.ball.willHitMouse = willHit;
    this.ballToolActive = false;
    this._emitState();

    if (this.audio?.playFrisbeeThrow) this.audio.playFrisbeeThrow();
    else if (this.audio?.playLikePop) this.audio.playLikePop(3);
  }

  update(dt, canvasW, canvasH) {
    if (!this.active) return;
    this.time += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.6);

    // 粒子物理更新
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.gravity || 260) * dt;
      if (p.age >= p.life) this.particles.splice(i, 1);
    }

    for (let i = this.floatTexts.length - 1; i >= 0; i--) {
      const ft = this.floatTexts[i];
      ft.age += dt;
      if (ft.age > 0) ft.y += ft.vy * dt;
      if (ft.age >= ft.life) this.floatTexts.splice(i, 1);
    }

    // 电影级丝滑推镜转场推进
    if (this.transition.active) {
      this.transition.progress += dt / this.transition.duration;
      if (this.transition.progress >= 0.5 && !this.transition.switched) {
        this.transition.switched = true;
        this._enterPhase(this.transition.nextPhase, canvasW, canvasH);
      }
      if (this.transition.progress >= 1) {
        this.transition.active = false;
      }
      return;
    }

    this.phaseTimer += dt;

    // === Act 1：奶猫从木窗台边缘纵身下扑 ===
    if (this.phase === "cat_leap") {
      const t = Math.min(1, this.phaseTimer / 0.62);
      const ease = t * t;
      this.cat.x = this.cat.startX + (canvasW * 0.5 - this.cat.startX) * ease * 0.25;
      this.cat.y = this.cat.startY - Math.sin(t * Math.PI) * 75 + ease * (canvasH * 0.42);
      this.cat.rot = this.cat.facing * ease * 0.42;
      if (this.phaseTimer >= 0.62) {
        this._beginTransition("down", "kitchen", "kitchen_drop");
      }
      return;
    }

    // === Act 2a：奶猫从厨房右上角空降落地 ===
    if (this.phase === "kitchen_drop") {
      this._computeCoverRect("bg-kitchen", canvasW, canvasH);
      const catLand = this._uv(0.68, 0.77);
      const mouseP = this._uv(0.162, 0.79);
      const tomP = this._uv(0.2512, 0.7403);
      this.mouse.x = mouseP.x;
      this.mouse.y = mouseP.y;
      this.tomato.x = tomP.x;
      this.tomato.y = tomP.y;

      const t = Math.min(1, this.phaseTimer / 0.52);
      const easeOut = 1 - Math.pow(1 - t, 2.6);
      this.cat.x = canvasW * 0.90 + (catLand.x - canvasW * 0.90) * easeOut;
      this.cat.y = -30 + (catLand.y + 30) * Math.pow(t, 1.85);
      if (this.phaseTimer >= 0.52) {
        this.cat.x = catLand.x;
        this.cat.y = catLand.y;
        this._spawnDust(catLand.x, catLand.y + 12, 12, "#e8d2ac");
        this._enterPhase("kitchen_alert", canvasW, canvasH);
      }
      return;
    }

    // === Act 2b：奶鼠惊恐警醒抖动（与 quest-mouse-alert.mp3 1.68s 严丝合缝同步！）===
    if (this.phase === "kitchen_alert") {
      this._computeCoverRect("bg-kitchen", canvasW, canvasH);
      const mouseP = this._uv(0.162, 0.79);
      const catLand = this._uv(0.68, 0.77);
      const tomP = this._uv(0.2512, 0.7403);
      this.mouse.x = mouseP.x;
      this.mouse.y = mouseP.y;
      this.cat.x = catLand.x;
      this.cat.y = catLand.y;
      this.tomato.x = tomP.x;
      this.tomato.y = tomP.y;
      this.mouse.tremble = 1;
      if (this.phaseTimer >= 1.68) {
        this.mouse.tremble = 0;
        this._enterPhase("kitchen_kick", canvasW, canvasH);
      }
      return;
    }

    // === Act 2c：奶鼠起脚踢飞 1:1 番茄（精确 1.43s 飞抵奶猫脸上爆汁！）===
    if (this.phase === "kitchen_kick") {
      this._computeCoverRect("bg-kitchen", canvasW, canvasH);
      const catLand = this._uv(0.68, 0.77);
      const mouseP = this._uv(0.162, 0.79);
      const s = this._getSceneScale(canvasW);
      this.cat.x = catLand.x;
      this.cat.y = catLand.y;
      this.mouse.x = mouseP.x;
      this.mouse.y = mouseP.y;
      this.tomato.ex = catLand.x - 10 * s;
      this.tomato.ey = catLand.y - 106 * s;

      this.tomato.flightT += dt;
      const t = Math.min(1, this.tomato.flightT / this.tomato.flightDur);
      const arcH = Math.max(115, canvasH * 0.25);
      this.tomato.x = this.tomato.sx + (this.tomato.ex - this.tomato.sx) * t;
      this.tomato.y = this.tomato.sy + (this.tomato.ey - this.tomato.sy) * t - Math.sin(t * Math.PI) * arcH;
      this.tomato.rot += dt * 11.5;

      if (t >= 1) {
        this._enterPhase("kitchen_stun_wait", canvasW, canvasH);
      }
      return;
    }

    // === Act 2d：糊中奶猫脸后原地发呆 2.00 秒（严格按用户要求过 2 秒再逃跑！）===
    if (this.phase === "kitchen_stun_wait") {
      this._computeCoverRect("bg-kitchen", canvasW, canvasH);
      const catLand = this._uv(0.68, 0.77);
      const mouseP = this._uv(0.162, 0.79);
      this.cat.x = catLand.x;
      this.cat.y = catLand.y;
      this.mouse.x = mouseP.x;
      this.mouse.y = mouseP.y;
      // 偶尔滴落红番茄汁
      if (Math.random() < dt * 4.5) {
        const s = this._getSceneScale(canvasW);
        this.particles.push({
          x: catLand.x + (Math.random() - 0.5) * 24 * s,
          y: catLand.y - 78 * s,
          vx: (Math.random() - 0.5) * 14,
          vy: 20,
          r: 2.6 + Math.random() * 2.2,
          age: 0,
          life: 0.65,
          color: "#d91c18",
          gravity: 320,
        });
      }
      if (this.phaseTimer >= 2.0) {
        this._enterPhase("kitchen_flee", canvasW, canvasH);
      }
      return;
    }

    // === Act 2e：奶鼠狂奔向左逃出屏幕（匹配 quest-mouse-flee.mp3 1.01s）===
    if (this.phase === "kitchen_flee") {
      this._computeCoverRect("bg-kitchen", canvasW, canvasH);
      const catLand = this._uv(0.68, 0.77);
      this.cat.x = catLand.x;
      this.cat.y = catLand.y;
      const fleeSpeed = Math.max(460, canvasW * 0.58);
      this.mouse.x -= fleeSpeed * dt;
      if (Math.random() < dt * 22) {
        this._spawnDust(this.mouse.x + 24, this.mouse.y + 8, 1, "#ebd7b4");
      }
      if (this.phaseTimer >= 0.96) {
        this._enterPhase("kitchen_choose_left", canvasW, canvasH);
      }
      return;
    }

    if (this.phase === "kitchen_choose_left" || this.phase === "kitchen_choose_down") {
      this._computeCoverRect("bg-kitchen", canvasW, canvasH);
      const catLand = this._uv(0.68, 0.77);
      this.cat.x = catLand.x;
      this.cat.y = catLand.y;
      return;
    }

    // === Act 3：沙漠掀石头扔掉 → 乌鸦冷场空空如也 ===
    if (this.phase === "desert_find") {
      if (this.rock.state === "tossed") {
        this.rock.dx += this.rock.vx * dt;
        this.rock.dy += this.rock.vy * dt;
        this.rock.vy += 1250 * dt;
        this.rock.rot += this.rock.vrot * dt;
        if (
          Math.abs(this.rock.dx) > canvasW * 0.48 ||
          this.rock.dy < -canvasH * 0.45 ||
          this.rock.dy > canvasH * 0.45
        ) {
          this.rock.state = "gone";
          this._enterPhase("desert_empty", canvasW, canvasH);
        }
      }
      return;
    }

    if (this.phase === "desert_empty") {
      if (!this.desertSecondCrowPlayed && this.phaseTimer >= 1.42) {
        this.desertSecondCrowPlayed = true;
        if (this.audio?.playQuestRockToss) this.audio.playQuestRockToss();
        this.crows.push(
          { x: canvasW + 30, y: canvasH * 0.20, vx: -255, phase: 0.9, scale: 0.96 },
          { x: canvasW + 145, y: canvasH * 0.26, vx: -240, phase: 2.6, scale: 0.86 }
        );
      }
      for (const crow of this.crows) {
        crow.x += crow.vx * dt;
        crow.y += Math.sin(this.time * 7 + crow.phase) * 28 * dt;
      }
      return;
    }

    // === Act 4a：奶狗草坪开场 → 奶狗跑过去叼起草地网球递给你 ===
    if (this.phase === "yard_intro") {
      this._computeCoverRect("bg-yard", canvasW, canvasH);
      const ballP = this._uv(0.1512, 0.8077);
      const handTarget = this._uv(0.32, 0.84);
      this.mouse.peekBob += dt * 3.4;

      if (this.phaseTimer < 0.55) {
        this.dog.mode = "idle";
      } else if (this.ball.state === "grass") {
        this.dog.mode = "fetchGrass";
        const dx = ballP.x - this.dog.x;
        const dy = ballP.y - this.dog.y;
        const d = Math.hypot(dx, dy);
        this.dog.facing = dx >= 0 ? 1 : -1;
        if (d > 24) {
          const spd = Math.max(260, canvasW * 0.34);
          this.dog.x += (dx / d) * spd * dt;
          this.dog.y += (dy / d) * spd * dt;
        } else {
          this.ball.state = "dogMouth";
          this.dog.mode = "returnHand";
          if (this.audio?.playLikePop) this.audio.playLikePop(2);
          this._spawnDust(ballP.x, ballP.y, 8, "#8ec452");
        }
      } else if (this.ball.state === "dogMouth") {
        const dx = handTarget.x - this.dog.x;
        const dy = handTarget.y - this.dog.y;
        const d = Math.hypot(dx, dy);
        this.dog.facing = dx >= 0 ? 1 : -1;
        if (d > 24) {
          const spd = Math.max(250, canvasW * 0.32);
          this.dog.x += (dx / d) * spd * dt;
          this.dog.y += (dy / d) * spd * dt;
        } else {
          this.dog.x = handTarget.x;
          this.dog.y = handTarget.y;
          this._enterPhase("yard_ball_ready", canvasW, canvasH);
        }
      }
      return;
    }

    // === Act 4b：玩家自由扔网球（扔歪奶狗重叼给你、奶鼠晃一晃；扔中狗窝吓出奶鼠！）===
    if (this.phase === "yard_ball_ready") {
      this._computeCoverRect("bg-yard", canvasW, canvasH);
      const handTarget = this._uv(0.32, 0.83);
      this.mouse.peekBob += dt * 3.4;
      if (this.mouse.wiggleTimer > 0) this.mouse.wiggleTimer = Math.max(0, this.mouse.wiggleTimer - dt);

      if (this.ball.state === "flying") {
        this.ball.flightT += dt;
        const t = Math.min(1, this.ball.flightT / this.ball.flightDur);
        const arcH = Math.max(105, canvasH * 0.22);
        this.ball.x = this.ball.sx + (this.ball.ex - this.ball.sx) * t;
        this.ball.y = this.ball.sy + (this.ball.ey - this.ball.sy) * t - Math.sin(t * Math.PI) * arcH;
        this.ball.rot += dt * 14;
        if (t >= 1) {
          if (this.ball.willHitMouse) {
            // 咚！！砸中狗窝奶鼠惨叫窜出！
            this.shake = 0.72;
            this._spawnDust(this.ball.ex, this.ball.ey, 16, "#ffe896");
            if (this.audio?.playQuestBallBonk) this.audio.playQuestBallBonk();
            this.ball.state = "gone";
            this._enterPhase("yard_mouse_bolt", canvasW, canvasH);
          } else {
            // 扔到其他地方：网球弹跳落地，奶鼠在狗窝里晃一晃，奶狗立刻屁颠屁颠跑去捡回来！
            this.ball.state = "groundMiss";
            this.ball.bounceT = 0;
            this.mouse.wiggleTimer = 0.85;
            this.dog.mode = "chaseMiss";
            this._spawnDust(this.ball.ex, this.ball.ey, 7, "#8ec452");
          }
        }
      } else if (this.ball.state === "groundMiss") {
        this.ball.bounceT += dt;
        const dx = this.ball.ex - this.dog.x;
        const dy = this.ball.ey - this.dog.y;
        const d = Math.hypot(dx, dy);
        this.dog.facing = dx >= 0 ? 1 : -1;
        if (d > 26) {
          const spd = Math.max(300, canvasW * 0.38);
          this.dog.x += (dx / d) * spd * dt;
          this.dog.y += (dy / d) * spd * dt;
        } else {
          this.ball.state = "dogMouth";
          this.dog.mode = "returnMiss";
          if (this.audio?.playLikePop) this.audio.playLikePop(2);
        }
      } else if (this.ball.state === "dogMouth" && this.dog.mode === "returnMiss") {
        const dx = handTarget.x - this.dog.x;
        const dy = handTarget.y - this.dog.y;
        const d = Math.hypot(dx, dy);
        this.dog.facing = dx >= 0 ? 1 : -1;
        if (d > 24) {
          const spd = Math.max(290, canvasW * 0.36);
          this.dog.x += (dx / d) * spd * dt;
          this.dog.y += (dy / d) * spd * dt;
        } else {
          this.dog.x = handTarget.x;
          this.dog.y = handTarget.y;
          this.dog.mode = "idle";
          this.dog.facing = 1;
          this.ball.state = "playerHand";
          this.ballToolActive = true;
          this._emitState();
        }
      }
      return;
    }

    // === Act 4c：奶鼠被迫从狗窝窜出跑向草坪中央 ===
    if (this.phase === "yard_mouse_bolt") {
      this._computeCoverRect("bg-yard", canvasW, canvasH);
      const dm = this._getYardDoghouseMetrics();
      const targetP = this._uv(0.54, 0.77);
      const t = Math.min(1, this.phaseTimer / 0.62);
      const ease = 1 - Math.pow(1 - t, 1.8);
      this.mouse.x = dm.cx + (targetP.x - dm.cx) * ease;
      this.mouse.y = (dm.floorY + 10) + (targetP.y - (dm.floorY + 10)) * ease;
      this.dog.facing = 1;
      if (Math.random() < dt * 18) {
        this._spawnDust(this.mouse.x + 14, this.mouse.y + 8, 1, "#a6d668");
      }
      if (t >= 1) {
        this._enterPhase("yard_cat_ambush", canvasW, canvasH);
      }
      return;
    }

    // === Act 4d：顶着番茄印的奶猫从屏幕下方闪电冲出制服奶鼠！===
    if (this.phase === "yard_cat_ambush") {
      const t = Math.min(1, this.phaseTimer / 0.38);
      const ease = 1 - Math.pow(1 - t, 2.2);
      this.cat.x = this.mouse.x + (1 - ease) * 18;
      this.cat.y = (canvasH + 130) + (this.mouse.y - (canvasH + 130)) * ease;
      if (t >= 1) {
        this._enterPhase("yard_finale", canvasW, canvasH);
      }
      return;
    }

    // === Act 4e：大结局制服合体图 + 奶猫专属雷霆大笑（4.0s）===
    if (this.phase === "yard_finale") {
      this._computeCoverRect("bg-yard", canvasW, canvasH);
      const targetP = this._uv(0.54, 0.78);
      this.mouse.x = targetP.x;
      this.mouse.y = targetP.y;
      if (this.phaseTimer < 3.6 && Math.random() < dt * 2.2) {
        const laughWords = ["哈哈哈！", "噗哈哈！", "抓到你啦！", "哈哈哈哈！"];
        this.floatTexts.push({
          text: laughWords[Math.floor(Math.random() * laughWords.length)],
          x: targetP.x + (Math.random() - 0.5) * 150,
          y: targetP.y - 225 - Math.random() * 34,
          vy: -28 - Math.random() * 18,
          age: 0,
          life: 1.4,
        });
      }
      if (!this.finaleCompleted && this.phaseTimer >= 2.4) {
        this.finaleCompleted = true;
        this._emitState();
      }
    }
  }

  _drawSprite(ctx, key, x, y, targetW, facing = 1, rot = 0, anchorY = 0.92, scaleX = 1, scaleY = 1) {
    const img = this.imgs[key];
    if (!img || !img._loaded || !img.naturalWidth) return;
    const aspect = img.naturalWidth / img.naturalHeight;
    const dw = targetW;
    const dh = dw / aspect;
    ctx.save();
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    ctx.scale(facing * scaleX, scaleY);
    ctx.drawImage(img, -dw * 0.5, -dh * anchorY, dw, dh);
    ctx.restore();
  }

  _drawShadow(ctx, x, y, rx, ry, alpha = 0.28) {
    ctx.save();
    const g = ctx.createRadialGradient(x, y, rx * 0.1, x, y, rx);
    g.addColorStop(0, `rgba(28, 20, 12, ${alpha})`);
    g.addColorStop(1, "rgba(28, 20, 12, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawGuidingArrow(ctx, x, y, dir, emphasized = true, sizeScale = 1) {
    const bob = emphasized ? Math.sin(this.time * 7.2) * 9 * sizeScale : 0;
    const ox = dir === "left" ? -bob : dir === "right" ? bob : 0;
    const oy = dir === "down" ? bob : 0;
    const scale = (emphasized ? 1.06 + Math.sin(this.time * 7.2) * 0.06 : 0.84) * sizeScale;

    ctx.save();
    ctx.translate(x + ox, y + oy);
    ctx.scale(scale, scale);
    if (!emphasized) ctx.globalAlpha = 0.42;

    // 粗大红框呼吸外圈（强调引导箭头时！）
    if (emphasized) {
      ctx.beginPath();
      ctx.arc(0, 0, 34, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255, 62, 54, 0.20)";
      ctx.fill();
      ctx.lineWidth = 4.2;
      ctx.strokeStyle = "#ff3b30";
      ctx.stroke();
    }

    // 圆形按钮底色
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fillStyle = emphasized ? "rgba(255, 250, 236, 0.96)" : "rgba(255, 250, 236, 0.72)";
    ctx.fill();
    ctx.lineWidth = emphasized ? 3.2 : 2;
    ctx.strokeStyle = emphasized ? "#e52d25" : "rgba(120, 96, 68, 0.5)";
    ctx.stroke();

    // 粗大实心方向箭头
    ctx.save();
    if (dir === "left") ctx.rotate(Math.PI);
    else if (dir === "down") ctx.rotate(Math.PI * 0.5);
    ctx.fillStyle = emphasized ? "#e52d25" : "#6e5a44";
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(-2, -11);
    ctx.lineTo(-2, -5);
    ctx.lineTo(-13, -5);
    ctx.lineTo(-13, 5);
    ctx.lineTo(-2, 5);
    ctx.lineTo(-2, 11);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  _drawDesertHandCursor(ctx, s = 1) {
    const img = this.imgs["hand-scorpion"];
    if (!img || !img._loaded || !img.naturalWidth) return;
    const x = this.pointer.x;
    const y = this.pointer.y;
    // 按画布等比缩放，并将锚点精准对齐到左下角指尖（u=0.18, v=0.86），抓石头稳准贴合绝不错位！
    const dw = 235 * s;
    const dh = dw / (img.naturalWidth / img.naturalHeight);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this.rock.state === "dragging" ? -0.14 : 0.03);
    ctx.drawImage(img, -dw * 0.18, -dh * 0.86, dw, dh);
    ctx.restore();
  }

  _drawBallHandCursor(ctx, s = 1) {
    const x = this.pointer.x;
    const y = this.pointer.y;
    // 按画布等比缩放绘制 1:1 亮黄网球跟随光标 + 瞄准小虚线圈
    ctx.save();
    ctx.strokeStyle = "rgba(255, 245, 130, 0.82)";
    ctx.lineWidth = Math.max(1.5, 2 * s);
    ctx.setLineDash([5 * s, 4 * s]);
    ctx.beginPath();
    ctx.arc(x, y, 28 * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    this._drawSprite(ctx, "tennis", x, y, 44 * s, 1, Math.sin(this.time * 4) * 0.15, 0.5);
  }

  draw(ctx, w, h, isNight = false) {
    if (!this.active) return;
    const s = this._getSceneScale(w);
    const bgKey = `bg-${this.currentMap}`;
    const rect = this._computeCoverRect(bgKey, w, h);

    // 1. 绘制当前剧场地图背景
    const bgImg = this.imgs[bgKey];
    if (bgImg && bgImg._loaded) {
      ctx.drawImage(bgImg, rect.x, rect.y, rect.w, rect.h);
    } else {
      ctx.fillStyle = "#2b2218";
      ctx.fillRect(0, 0, w, h);
    }

    // 2. 分幕渲染角色与道具
    if (this.phase === "cat_leap") {
      this._drawSprite(ctx, "cat-pounce", this.cat.x, this.cat.y, 185 * s, this.cat.facing, this.cat.rot, 0.85);
    } else if (this.currentMap === "kitchen") {
      // 奶猫尺寸明显大于奶鼠（猫 ~185*s，鼠 ~92*s，确保绝不鼠比猫大！）
      const catW = 190 * s;
      const mouseW = 94 * s;

      // 1:1 原位/飞行番茄
      if (this.tomato.visible) {
        const tomW = rect.w * 0.082;
        if (!this.tomato.flying) {
          this._drawShadow(ctx, this.tomato.x + 8, this.tomato.y + tomW * 0.36, tomW * 0.56, tomW * 0.18, 0.34);
        } else {
          const groundY = this._uv(0.2512, 0.77).y;
          this._drawShadow(ctx, this.tomato.x, groundY, tomW * 0.36, tomW * 0.12, 0.22);
        }
        this._drawSprite(ctx, "tomato", this.tomato.x, this.tomato.y, tomW, 1, this.tomato.rot, 0.5);
      }

      // 奶鼠（逃离出屏前绘出）
      if (
        this.phase === "kitchen_drop" ||
        this.phase === "kitchen_alert" ||
        this.phase === "kitchen_kick" ||
        this.phase === "kitchen_stun_wait" ||
        this.phase === "kitchen_flee"
      ) {
        const tx = this.mouse.tremble > 0 ? Math.sin(this.time * 68) * 4.5 : 0;
        const ty = this.mouse.tremble > 0 ? Math.abs(Math.sin(this.time * 34)) * -5 : 0;
        const kickRot =
          this.phase === "kitchen_kick" && this.phaseTimer < 0.24
            ? -0.26 * Math.sin((this.phaseTimer / 0.24) * Math.PI)
            : 0;
        const mKey =
          this.phase === "kitchen_flee"
            ? "mouse-run"
            : this.phase === "kitchen_drop"
              ? "mouse-idle"
              : "mouse-scared";
        this._drawShadow(ctx, this.mouse.x, this.mouse.y + 4, mouseW * 0.42, mouseW * 0.13, 0.28);
        this._drawSprite(ctx, mKey, this.mouse.x + tx, this.mouse.y + ty, mouseW, this.mouse.facing, kickRot, 0.92);

        // 惊恐警醒感叹号（与 alert 音效精准同频）
        if (this.phase === "kitchen_alert") {
          ctx.save();
          ctx.fillStyle = "#ff3b30";
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 4;
          ctx.font = `900 ${Math.round(28 * s)}px system-ui, sans-serif`;
          ctx.textAlign = "center";
          const exY = this.mouse.y - mouseW * 1.15 - Math.abs(Math.sin(this.time * 18)) * 8;
          ctx.strokeText("!!", this.mouse.x, exY);
          ctx.fillText("!!", this.mouse.x, exY);
          ctx.restore();
        }
      }

      // 奶猫（cat-pounce 原图朝右 +1，cat-idle 原图朝左 -1，cat-tomato 正脸居中 +1）
      const catKey =
        this.phase === "kitchen_drop"
          ? "cat-pounce"
          : this.tomato.splatted
            ? "cat-tomato"
            : "cat-idle";
      const catFlip = catKey === "cat-pounce" ? this.cat.facing : catKey === "cat-idle" ? -this.cat.facing : 1;
      this._drawShadow(ctx, this.cat.x, this.cat.y + 8, catW * 0.46, catW * 0.14, 0.30);
      this._drawSprite(ctx, catKey, this.cat.x, this.cat.y, catW, catFlip, 0, 0.92);

      // 厨房方向引导箭头
      const arrows = this._getArrowRects(w, h);
      if (this.phase === "kitchen_choose_left") {
        // 先左边粗大红框引导，下方先淡化备用
        this._drawGuidingArrow(ctx, arrows.left.x, arrows.left.y, "left", true, arrows.left.scale);
        this._drawGuidingArrow(ctx, arrows.down.x, arrows.down.y, "down", false, arrows.down.scale);
      } else if (this.phase === "kitchen_choose_down") {
        // 从沙漠回来后，只剩下方粗大红框引导！
        this._drawGuidingArrow(ctx, arrows.down.x, arrows.down.y, "down", true, arrows.down.scale);
      }
    } else if (this.currentMap === "desert") {
      // 沙漠地图：无奶蝎，只有石头底下阴影 + 发光大石块（可手拖扔掉）+ 空荡荡乌鸦冷场
      const rm = this._getDesertRockMetrics();
      // 石头原位置的浅沙坑印（掀开石头后露出空空如也的沙坑！）
      this._drawShadow(ctx, rm.cx, rm.cy + rm.h * 0.16, rm.w * 0.42, rm.h * 0.22, 0.26);

      if (this.rock.state !== "gone") {
        const rx = rm.cx + this.rock.dx;
        const ry = rm.cy + this.rock.dy;

        // 发光提示圈（仅在未抓起时呼吸闪烁暗示玩家拖动！）
        if (this.rock.state === "idle") {
          const glow = 0.45 + 0.55 * Math.sin(this.time * 5.2);
          ctx.save();
          const rg = ctx.createRadialGradient(rx, ry, rm.w * 0.18, rx, ry, rm.w * 0.68);
          rg.addColorStop(0, `rgba(255, 232, 128, ${0.42 * glow})`);
          rg.addColorStop(0.65, `rgba(255, 200, 72, ${0.22 * glow})`);
          rg.addColorStop(1, "rgba(255, 200, 72, 0)");
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.ellipse(rx, ry - rm.h * 0.08, rm.w * 0.68, rm.h * 0.66, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // 绘制水平镜像的大石块（与常规沙漠场景 1:1 一致！）
        const rockImg = this.imgs["rock"];
        if (rockImg && rockImg._loaded) {
          ctx.save();
          ctx.translate(rx, ry);
          ctx.rotate(this.rock.rot);
          ctx.scale(-1, 1);
          ctx.drawImage(rockImg, -rm.w * 0.5, -rm.h * 0.66, rm.w, rm.h);
          ctx.restore();
        }

        if (this.rock.state === "idle") {
          ctx.save();
          ctx.font = `700 ${Math.round(13.5 * s)}px "PingFang SC", sans-serif`;
          ctx.textAlign = "center";
          const hintText = "✋ 按住拖起石头扔掉";
          const tw = ctx.measureText(hintText).width + 22;
          const hy = ry - rm.h * 0.72 + Math.sin(this.time * 5) * 4;
          ctx.fillStyle = "rgba(42, 28, 14, 0.76)";
          ctx.beginPath();
          ctx.roundRect(rx - tw * 0.5, hy - 14, tw, 26, 13);
          ctx.fill();
          ctx.fillStyle = "#fff6dc";
          ctx.fillText(hintText, rx, hy + 4);
          ctx.restore();
        }
      }

      if (this.phase === "desert_empty") {
        // 空空如也冷场乌鸦剪影 + 省略号
        ctx.save();
        for (const crow of this.crows) {
          const flap = Math.sin(this.time * 16 + crow.phase) * 7 * crow.scale;
          ctx.strokeStyle = "rgba(32, 26, 20, 0.85)";
          ctx.lineWidth = 3.2 * crow.scale;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(crow.x - 16 * crow.scale, crow.y + flap);
          ctx.quadraticCurveTo(crow.x - 6 * crow.scale, crow.y - 9 * crow.scale, crow.x, crow.y);
          ctx.quadraticCurveTo(crow.x + 6 * crow.scale, crow.y - 9 * crow.scale, crow.x + 16 * crow.scale, crow.y + flap);
          ctx.stroke();
        }
        // 空洞上方飘出冷场 "……"
        ctx.font = `800 ${Math.round(22 * s)}px system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.fillStyle = "rgba(255, 250, 236, 0.9)";
        ctx.strokeStyle = "rgba(62, 42, 22, 0.65)";
        ctx.lineWidth = 4;
        ctx.strokeText("……空空如也", rm.cx, rm.cy - 18 * s);
        ctx.fillText("……空空如也", rm.cx, rm.cy - 18 * s);
        ctx.restore();

        if (this.phaseTimer >= 2.85) {
          const arrows = this._getArrowRects(w, h);
          this._drawGuidingArrow(ctx, arrows.right.x, arrows.right.y, "right", true, arrows.right.scale);
        }
      }

      // 沙漠手套手光标（仅在找石头阶段，按屏幕比例缩放并精准贴合指尖）
      if (this.phase === "desert_find" && this.pointer.active) {
        this._drawDesertHandCursor(ctx, s);
      }
    } else if (this.currentMap === "yard") {
      const dm = this._getYardDoghouseMetrics();
      const dogW = 178 * s;
      const mouseW = 88 * s;

      // 1. 奶鼠躲在小红顶狗窝入口探头（严格缩小并做门洞底部裁剪，完美贴合狗窝！）
      if (this.phase === "yard_intro" || this.phase === "yard_ball_ready") {
        const peekScaleW = Math.min(dm.archW * 0.84, 82 * s);
        const bobY = Math.sin(this.mouse.peekBob) * 3.5;
        const wigRot = this.mouse.wiggleTimer > 0 ? Math.sin(this.time * 28) * 0.22 : Math.sin(this.time * 2.2) * 0.05;
        ctx.save();
        ctx.beginPath();
        ctx.rect(dm.cx - dm.archW * 0.6, dm.floorY - dm.archH * 1.1, dm.archW * 1.2, dm.archH * 1.15);
        ctx.clip();
        this._drawSprite(ctx, "mouse-peek", dm.cx, dm.floorY + 6 + bobY, peekScaleW, -1, wigRot, 0.9);
        ctx.restore();
      }

      // 2. 奶狗（跑去叼网球、递球，大结局时同步切换奶狗大笑贴图跟着一起爆笑！）
      const dogKey =
        this.dog.mode === "returnHand" || this.dog.mode === "returnMiss"
          ? "dog-hold-ball"
          : this.dog.mode === "fetchGrass" || this.dog.mode === "chaseMiss"
            ? "dog-run"
            : this.phase === "yard_finale"
              ? "dog-laugh"
              : "dog-idle";
      const isDogLaughing = dogKey === "dog-laugh";
      const dogLaughPulse = isDogLaughing
        ? this.phaseTimer < 3.9
          ? Math.sin(this.time * 24 + 0.9)
          : Math.sin(this.time * 4) * 0.2
        : 0;
      const dogSx = isDogLaughing ? 1 + dogLaughPulse * 0.045 : 1;
      const dogSy = isDogLaughing ? 1 - dogLaughPulse * 0.045 : 1;
      const dogBob = isDogLaughing
        ? this.phaseTimer < 3.9
          ? Math.abs(Math.sin(this.time * 12 + 0.6)) * -9
          : 0
        : this.dog.mode === "fetchGrass" || this.dog.mode === "chaseMiss" || this.dog.mode === "returnHand" || this.dog.mode === "returnMiss"
          ? Math.abs(Math.sin(this.time * 16)) * -9
          : 0;
      this._drawShadow(ctx, this.dog.x, this.dog.y + 8, dogW * 0.44, dogW * 0.13, 0.28);
      // 原图 dog-run / dog-hold-ball 朝右 (+1)，dog-idle / dog-laugh 朝左 (-1)
      const dogDrawFacing =
        dogKey === "dog-idle" || dogKey === "dog-laugh" ? -this.dog.facing : this.dog.facing;
      this._drawSprite(ctx, dogKey, this.dog.x, this.dog.y + dogBob, dogW, dogDrawFacing, 0, 0.92, dogSx, dogSy);

      // 3. 1:1 草地 / 飞行 / 落地弹跳亮黄网球
      if (this.ball.state === "grass" || this.ball.state === "flying" || this.ball.state === "groundMiss") {
        const ballW = rect.w * 0.074;
        let bx = this.ball.x;
        let by = this.ball.y;
        if (this.ball.state === "groundMiss") {
          bx = this.ball.ex;
          const bH = Math.abs(Math.sin(this.ball.bounceT * 10)) * Math.exp(-this.ball.bounceT * 3.5) * 28;
          by = this.ball.ey - bH;
          this._drawShadow(ctx, bx, this.ball.ey + ballW * 0.32, ballW * 0.42, ballW * 0.14, 0.26);
        } else if (this.ball.state === "grass") {
          this._drawShadow(ctx, bx, by + ballW * 0.34, ballW * 0.46, ballW * 0.16, 0.28);
        }
        this._drawSprite(ctx, "tennis", bx, by, ballW, 1, this.ball.rot, 0.5);
      }

      // 4. 奶鼠被迫窜出草坪 & 奶猫从屏幕下方冲出伏击
      if (this.phase === "yard_mouse_bolt" || this.phase === "yard_cat_ambush") {
        this._drawShadow(ctx, this.mouse.x, this.mouse.y + 6, mouseW * 0.42, mouseW * 0.13, 0.28);
        this._drawSprite(ctx, "mouse-run", this.mouse.x, this.mouse.y, mouseW, -1, 0, 0.92);
      }
      if (this.phase === "yard_cat_ambush") {
        this._drawSprite(ctx, "cat-tomato", this.cat.x, this.cat.y, 195 * s, -1, -0.18, 0.86);
      }

      // 5. 大结局：奶猫按住制服奶鼠合体图 + 雷霆狂笑弹跳！
      if (this.phase === "yard_finale") {
        const laughPulse = this.phaseTimer < 3.9 ? Math.sin(this.time * 24) : Math.sin(this.time * 4) * 0.2;
        const sx = 1 + laughPulse * 0.045;
        const sy = 1 - laughPulse * 0.045;
        const jumpY = this.phaseTimer < 3.9 ? Math.abs(Math.sin(this.time * 12)) * -10 : 0;
        const duoW = 248 * s;
        this._drawShadow(ctx, this.mouse.x, this.mouse.y + 10, duoW * 0.46, duoW * 0.14, 0.34);
        this._drawSprite(ctx, "cat-catch", this.mouse.x, this.mouse.y + jumpY, duoW, 1, 0, 0.92, sx, sy);
      }

      // 6. 扔网球瞄准提示（底部居中避免遮挡右上角退出按钮）& 手持网球光标
      if (this.phase === "yard_ball_ready" && this.ball.state === "playerHand") {
        ctx.save();
        ctx.font = `700 ${Math.round(13.2 * s)}px "PingFang SC", sans-serif`;
        ctx.textAlign = "center";
        const hint = "🎾 点击草坪任意位置扔出网球！";
        const tw = ctx.measureText(hint).width + 24;
        const hy = h - 42;
        ctx.fillStyle = "rgba(28, 48, 22, 0.80)";
        ctx.beginPath();
        ctx.roundRect(w * 0.5 - tw * 0.5, hy, tw, 28, 14);
        ctx.fill();
        ctx.fillStyle = "#fff8dc";
        ctx.fillText(hint, w * 0.5, hy + 19);
        ctx.restore();

        if (this.pointer.active) {
          this._drawBallHandCursor(ctx, s);
        }
      }
    }

    // 3. 通用粒子（番茄爆汁 / 沙尘 / 彩带）与大笑弹幕文字
    if (this.particles.length > 0) {
      ctx.save();
      for (const p of this.particles) {
        const a = Math.max(0, 1 - p.age / p.life);
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (0.5 + 0.5 * a), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (this.floatTexts.length > 0) {
      ctx.save();
      ctx.font = `900 ${Math.round(24 * s)}px "PingFang SC", "Microsoft YaHei", sans-serif`;
      ctx.textAlign = "center";
      for (const ft of this.floatTexts) {
        if (ft.age < 0) continue;
        const a = Math.max(0, 1 - ft.age / ft.life);
        ctx.globalAlpha = a;
        ctx.strokeStyle = "#3a220c";
        ctx.lineWidth = 5;
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = "#ffe26a";
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.restore();
    }

    // 4. 月夜柔和色调同步
    if (isNight) {
      ctx.save();
      ctx.fillStyle = "rgba(12, 24, 48, 0.24)";
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    // 5. 电影级丝滑方向推镜转场幕布
    if (this.transition.active) {
      const p = Math.min(1, Math.max(0, this.transition.progress));
      const alpha = p < 0.5 ? p * 2 : (1 - p) * 2;
      const ease = alpha * alpha * (3 - 2 * alpha);
      ctx.save();
      ctx.fillStyle = `rgba(24, 18, 12, ${ease * 0.92})`;
      if (this.transition.dir === "down") {
        const barH = h * (p < 0.5 ? ease : ease);
        ctx.fillRect(0, p < 0.5 ? 0 : h - barH, w, barH + 2);
      } else if (this.transition.dir === "left") {
        const barW = w * ease;
        ctx.fillRect(p < 0.5 ? w - barW : 0, 0, barW + 2, h);
      } else {
        const barW = w * ease;
        ctx.fillRect(p < 0.5 ? 0 : w - barW, 0, barW + 2, h);
      }
      ctx.restore();
    }
  }
}
