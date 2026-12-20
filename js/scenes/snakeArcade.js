import { viewport } from "../viewport.js?v=4.0.0-p0";

export const GRID_COLS = 16;
export const GRID_ROWS = 10;
export const TARGET_SCORE = 12;
export const BASE_SPEED = 4.2;
export const MAX_SPEED = 5.6;
export const ENDLESS_MAX_SPEED = 6.8;
export const OBSTACLE_INTERVAL = 2;
export const MAX_OBSTACLES = 18;
export const ENDLESS_MAX_LIVES = 3;
export const ENDLESS_HEAL_MEATS = 5;
const LS_SNAKE_BEST_KEY = "nai_world_snake_best_v1";

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function readStoredBestScore() {
  try {
    const raw = globalThis?.localStorage?.getItem?.(LS_SNAKE_BEST_KEY);
    const n = Number.parseInt(raw || "0", 10);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  } catch {
    return 0;
  }
}

function writeStoredBestScore(score) {
  try {
    globalThis?.localStorage?.setItem?.(LS_SNAKE_BEST_KEY, String(Math.max(0, Math.floor(score))));
  } catch {
    // ignore storage failures in headless tests / private mode
  }
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/**
 * 2D 贪吃奶蛇 · 吃肉大作战（NO. 16 🐍 隐藏奇遇彩蛋 `egg_snake` + 无尽冲榜模式）
 * - 16×10 暖阳苔石草地棋盘 + 经典 8-bit 电子蛇配乐
 * - 吃鲜嫩小肉块 +1，每吃 4 块刷新限时黄金烤肉排 +2；吃满 12 分通关解锁图鉴后，可选择「继续无尽」冲刺全网高分榜
 * - 无尽模式体验保护：点击「继续无尽」后定格在最后一块肉的位置，等待玩家滑动/按安全方向键后才起步；自带 3 条生命值（❤️❤️❤️），每吃 5 块肉恢复 1 颗心（上限 3）
 * - 障碍物机制：每吃 2 块常规小肉块随机生成 1 块竹林苔石（严格通过头前安全区、防死胡同、BFS 全图连通与可达性校验，保证 100% 可游玩）
 */
export class SnakeArcadeGame {
  constructor(audio, { onWin = null, onRunEnd = null, rng = Math.random } = {}) {
    this.audio = audio;
    this.onWin = onWin;
    this.onRunEnd = onRunEnd;
    this.rng = rng;

    this.practice = false;
    this.failures = 0;
    this.active = false;
    this.phase = "idle"; // idle | ready | playing | bonked | won
    this.readyReason = ""; // "start" | "endless" | "hurt" | ""
    this.endless = false;
    this.lives = 0;
    this.endlessHealCounter = 0;
    this.hurtFlash = 0;
    this.healBannerTimer = 0;
    this.score = 0;
    this.bestScore = readStoredBestScore();
    this.meatsEaten = 0;
    this.pendingGrowth = 0;

    this.segments = [];
    this.dir = { x: 1, y: 0 };
    this.dirQueue = [];

    this.meat = { x: 11, y: 5 };
    this.goldMeat = null;
    this.obstacles = [];
    this.moveAccum = 0;
    this.time = 0;
    this.starsAngle = 0;
    this.particles = [];

    this.swipeOrigin = null;
    this.swipeConsumed = false;
  }

  get stepInterval() {
    if (this.practice) return 1 / 3;
    if (!this.endless) {
      const t = clamp(this.score / TARGET_SCORE, 0, 1);
      const speed = BASE_SPEED + (MAX_SPEED - BASE_SPEED) * t;
      return 1 / speed;
    }
    const et = clamp((this.score - TARGET_SCORE) / 30, 0, 1);
    const speed = MAX_SPEED + (ENDLESS_MAX_SPEED - MAX_SPEED) * et;
    return 1 / speed;
  }

  getSnapshot() {
    return {
      active: this.active,
      practice: this.practice,
      phase: this.phase,
      endless: this.endless,
      lives: this.lives,
      maxLives: this.endless ? ENDLESS_MAX_LIVES : 0,
      endlessHealCounter: this.endlessHealCounter,
      score: this.score,
      bestScore: this.bestScore,
      meatsEaten: this.meatsEaten,
      obstacleCount: this.obstacles.length,
    };
  }

  start(practice = false, onFirstMove = null) {
    this.onFirstMove = onFirstMove;
    this.practice = practice;
    this.active = true;
    this._resetRound();
  }

  retry() {
    this.start();
  }

  continueEndless() {
    if (this.practice || !this.active || this.phase !== "won") return false;
    this.onPointerUp();
    this.endless = true;
    this.lives = ENDLESS_MAX_LIVES;
    this.endlessHealCounter = 0;
    this.hurtFlash = 0;
    this.healBannerTimer = 0;
    this.phase = "ready";
    this.readyReason = "endless";
    this.moveAccum = 0;
    this.dirQueue = [];
    if (!this.meat) {
      this.meat = this._pickFreeCell() || null;
    }
    this._ensureSafeExitFromHead();
    this.audio?.startSnakeArcadeBgm?.(1.04);
    return true;
  }

  exit() {
    this.onFirstMove = null;
    this.practice = false;
    this.active = false;
    this.phase = "idle";
    this.readyReason = "";
    this.endless = false;
    this.lives = 0;
    this.endlessHealCounter = 0;
    this.swipeOrigin = null;
    this.swipeConsumed = false;
    this.audio?.stopSnakeArcadeBgm?.();
  }

  _resetRound() {
    const waitForInput = viewport.isTouch || this.onFirstMove;
    this.phase = waitForInput ? "ready" : "playing";
    this.readyReason = waitForInput ? "start" : "";
    this.endless = false;
    this.lives = 0;
    this.endlessHealCounter = 0;
    this.hurtFlash = 0;
    this.healBannerTimer = 0;
    this.score = 0;
    this.meatsEaten = 0;
    this.pendingGrowth = 0;
    this.dir = { x: 1, y: 0 };
    this.dirQueue = [];
    this.segments = [
      { x: 5, y: 5 },
      { x: 4, y: 5 },
      { x: 3, y: 5 },
    ];
    this.obstacles = [];
    this.goldMeat = null;
    this.moveAccum = 0;
    this.starsAngle = 0;
    this.particles = [];
    this.swipeOrigin = null;
    this.swipeConsumed = false;
    this.meat = this._pickFreeCell() || { x: 11, y: 5 };
    this.audio?.startSnakeArcadeBgm?.(1.0);
  }

  _updateBestScore() {
    if (!this.practice && this.score > this.bestScore) {
      this.bestScore = this.score;
      writeStoredBestScore(this.bestScore);
    }
  }

  _pickFreeCell() {
    const occupied = new Set(this.segments.map((s) => `${s.x},${s.y}`));
    for (const obs of this.obstacles) occupied.add(`${obs.x},${obs.y}`);
    if (this.meat) occupied.add(`${this.meat.x},${this.meat.y}`);
    if (this.goldMeat) occupied.add(`${this.goldMeat.x},${this.goldMeat.y}`);
    const free = [];
    for (let y = 0; y < GRID_ROWS; y++) {
      for (let x = 0; x < GRID_COLS; x++) {
        if (!occupied.has(`${x},${y}`)) free.push({ x, y });
      }
    }
    if (!free.length) return null;
    const idx = Math.floor(this.rng() * free.length) % free.length;
    return free[idx];
  }

  _hasObstacleAt(x, y) {
    return this.obstacles.some((o) => o.x === x && o.y === y);
  }

  _isStepCellBlocked(x, y) {
    if (x < 0 || x >= GRID_COLS || y < 0 || y >= GRID_ROWS) return true;
    if (this._hasObstacleAt(x, y)) return true;
    const checkLen = this.pendingGrowth > 0 ? this.segments.length : this.segments.length - 1;
    for (let i = 0; i < checkLen; i++) {
      if (this.segments[i].x === x && this.segments[i].y === y) return true;
    }
    return false;
  }

  _getSafeReadyDirections() {
    const head = this.segments[0];
    if (!head) return [];
    const neck = this.segments[1];
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    const safe = [];
    for (const [dx, dy] of dirs) {
      const nx = head.x + dx;
      const ny = head.y + dy;
      if (neck && nx === neck.x && ny === neck.y) continue;
      if (!this._isStepCellBlocked(nx, ny)) {
        safe.push([dx, dy]);
      }
    }
    return safe;
  }

  _ensureSafeExitFromHead() {
    if (this._getSafeReadyDirections().length > 0) return;
    const head = this.segments[0];
    if (!head) return;
    const neck = this.segments[1];
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    // 1. 优先移除紧贴蛇头的一块障碍苔石，留出安全拐弯口
    for (const [dx, dy] of dirs) {
      const nx = head.x + dx;
      const ny = head.y + dy;
      if (neck && nx === neck.x && ny === neck.y) continue;
      const obsIdx = this.obstacles.findIndex((o) => o.x === nx && o.y === ny);
      if (obsIdx >= 0) {
        this.obstacles.splice(obsIdx, 1);
        if (this._getSafeReadyDirections().length > 0) return;
      }
    }

    // 2. 极端盘死场景（三面均被自己尾巴+墙围死）时，保留分数与进度，在空旷带重整 3 节安全出发行
    const blocked = new Set(this.obstacles.map((o) => `${o.x},${o.y}`));
    if (this.meat) blocked.add(`${this.meat.x},${this.meat.y}`);
    if (this.goldMeat) blocked.add(`${this.goldMeat.x},${this.goldMeat.y}`);
    for (let y = 1; y < GRID_ROWS - 1; y++) {
      for (let x = 3; x < GRID_COLS - 3; x++) {
        if (
          !blocked.has(`${x},${y}`) &&
          !blocked.has(`${x - 1},${y}`) &&
          !blocked.has(`${x - 2},${y}`) &&
          !blocked.has(`${x + 1},${y}`)
        ) {
          this.segments = [
            { x, y },
            { x: x - 1, y },
            { x: x - 2, y },
          ];
          this.dir = { x: 1, y: 0 };
          return;
        }
      }
    }
  }

  _isCellSafeForObstacle(cx, cy) {
    if (cx < 0 || cx >= GRID_COLS || cy < 0 || cy >= GRID_ROWS) return false;
    if (this._hasObstacleAt(cx, cy)) return false;
    if (this.meat && this.meat.x === cx && this.meat.y === cy) return false;
    if (this.goldMeat && this.goldMeat.x === cx && this.goldMeat.y === cy) return false;
    for (const s of this.segments) {
      if (s.x === cx && s.y === cy) return false;
    }

    const head = this.segments[0];
    if (!head) return false;
    if (Math.abs(cx - head.x) + Math.abs(cy - head.y) <= 2) return false;

    for (let k = 1; k <= 4; k++) {
      if (cx === head.x + this.dir.x * k && cy === head.y + this.dir.y * k) {
        return false;
      }
    }

    const staticBlocked = new Set(this.obstacles.map((o) => `${o.x},${o.y}`));
    staticBlocked.add(`${cx},${cy}`);
    const isStaticOpen = (x, y) =>
      x >= 0 && x < GRID_COLS && y >= 0 && y < GRID_ROWS && !staticBlocked.has(`${x},${y}`);

    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];

    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (!isStaticOpen(nx, ny)) continue;
      let openSides = 0;
      for (const [dx2, dy2] of dirs) {
        if (isStaticOpen(nx + dx2, ny + dy2)) openSides++;
      }
      if (openSides < 2) return false;
    }

    const totalStaticOpen = GRID_COLS * GRID_ROWS - staticBlocked.size;
    let startStatic = null;
    for (let y = 0; y < GRID_ROWS && !startStatic; y++) {
      for (let x = 0; x < GRID_COLS; x++) {
        if (isStaticOpen(x, y)) {
          startStatic = [x, y];
          break;
        }
      }
    }
    if (!startStatic) return false;

    const visitedStatic = new Set([`${startStatic[0]},${startStatic[1]}`]);
    const sq = [startStatic];
    for (let qi = 0; qi < sq.length; qi++) {
      const [ux, uy] = sq[qi];
      for (const [dx, dy] of dirs) {
        const vx = ux + dx;
        const vy = uy + dy;
        const key = `${vx},${vy}`;
        if (isStaticOpen(vx, vy) && !visitedStatic.has(key)) {
          visitedStatic.add(key);
          sq.push([vx, vy]);
        }
      }
    }
    if (visitedStatic.size !== totalStaticOpen) return false;

    const bodyBlocked = new Set(staticBlocked);
    for (let i = 1; i < this.segments.length - 1; i++) {
      bodyBlocked.add(`${this.segments[i].x},${this.segments[i].y}`);
    }
    const isLiveOpen = (x, y) =>
      x >= 0 && x < GRID_COLS && y >= 0 && y < GRID_ROWS && !bodyBlocked.has(`${x},${y}`);

    const visitedLive = new Set([`${head.x},${head.y}`]);
    const lq = [[head.x, head.y]];
    for (let qi = 0; qi < lq.length; qi++) {
      const [ux, uy] = lq[qi];
      for (const [dx, dy] of dirs) {
        const vx = ux + dx;
        const vy = uy + dy;
        const key = `${vx},${vy}`;
        if (isLiveOpen(vx, vy) && !visitedLive.has(key)) {
          visitedLive.add(key);
          lq.push([vx, vy]);
        }
      }
    }

    if (this.meat && !visitedLive.has(`${this.meat.x},${this.meat.y}`)) return false;
    if (this.goldMeat && !visitedLive.has(`${this.goldMeat.x},${this.goldMeat.y}`)) return false;

    const liveFreeCount = Math.max(1, totalStaticOpen - Math.max(0, this.segments.length - 2));
    if (visitedLive.size < Math.min(18, liveFreeCount)) return false;

    return true;
  }

  _trySpawnSafeObstacle() {
    if (this.obstacles.length >= MAX_OBSTACLES) return null;
    const candidates = [];
    for (let y = 0; y < GRID_ROWS; y++) {
      for (let x = 0; x < GRID_COLS; x++) {
        candidates.push({ x, y });
      }
    }
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1)) % (i + 1);
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
    for (const c of candidates) {
      if (this._isCellSafeForObstacle(c.x, c.y)) {
        const rock = { x: c.x, y: c.y, bornAt: this.time };
        this.obstacles.push(rock);
        this._spawnBoardParticles(rock.x, rock.y, "#9db88a", 8);
        return rock;
      }
    }
    return null;
  }

  queueDirection(dx, dy) {
    if (!this.active || (this.phase !== "playing" && this.phase !== "ready")) return false;
    const nx = Math.sign(dx);
    const ny = Math.sign(dy);
    if (Math.abs(nx) + Math.abs(ny) !== 1) return false;

    if (this.phase === "ready") {
      const head = this.segments[0];
      const neck = this.segments[1];
      if (!head) return false;
      if (neck && head.x + nx === neck.x && head.y + ny === neck.y) return false;
      if (this._isStepCellBlocked(head.x + nx, head.y + ny)) {
        this.audio?.playBubble?.();
        return false;
      }
      this.dir = { x: nx, y: ny };
      this.dirQueue = [];
      this.phase = "playing";
      this.onFirstMove?.();
      this.onFirstMove = null;
      this.readyReason = "";
      this.moveAccum = this.stepInterval * 0.65;
      if (this.endless) this.audio?.setSnakeArcadeBgmRate?.(1.05);
      return true;
    }

    const last = this.dirQueue.length ? this.dirQueue[this.dirQueue.length - 1] : this.dir;
    if (nx === last.x && ny === last.y) return false;
    if (nx === -last.x && ny === -last.y) return false;
    if (this.dirQueue.length >= 2) return false;

    this.dirQueue.push({ x: nx, y: ny });
    return true;
  }

  onPointerDown(p) {
    if (!this.active || (this.phase !== "playing" && this.phase !== "ready")) return;
    this.swipeOrigin = { x: p.x, y: p.y };
    this.touchTime = this.time;
    this.swipeConsumed = false;
  }

  onPointerMove(p) {
    if (!this.active || (this.phase !== "playing" && this.phase !== "ready") || !this.swipeOrigin) {
      return;
    }
    const dx = p.x - this.swipeOrigin.x;
    const dy = p.y - this.swipeOrigin.y;
    const threshold = this.swipeConsumed ? 14 : 10;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < threshold) return;
    // 斜向抖动先等主方向明确，连续长划时保留下一次直角转弯。
    if (Math.abs(Math.abs(dx) - Math.abs(dy)) < 3) return;
    if (Math.abs(dx) >= Math.abs(dy)) {
      this.queueDirection(dx > 0 ? 1 : -1, 0);
    } else {
      this.queueDirection(0, dy > 0 ? 1 : -1);
    }
    this.swipeOrigin = { x: p.x, y: p.y };
    this.swipeConsumed = true;
  }

  onPointerUp(p, w, h) {
    if (p && this.swipeOrigin) {
      // 部分手机在快速划动中只交付按下和抬起两个坐标。
      this.onPointerMove(p);
      const travel = Math.hypot(p.x-this.swipeOrigin.x,p.y-this.swipeOrigin.y);
      if (!this.swipeConsumed && travel < 7 && this.time-this.touchTime < .35) {
        const {bx,by,cell} = this._computeBoardRect(w,h);
        const head = this.segments[0];
        const dx = p.x - bx - (head.x+.5)*cell;
        const dy = p.y - by - (head.y+.5)*cell;
        if (Math.max(Math.abs(dx),Math.abs(dy)) > cell*.48) {
          if (Math.abs(dx) > Math.abs(dy)) this.queueDirection(Math.sign(dx),0);
          else this.queueDirection(0,Math.sign(dy));
        }
      }
    }
    this.swipeOrigin = null;
    this.swipeConsumed = false;
  }

  _spawnBoardParticles(gx, gy, color, count = 10) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 90) this.particles.shift();
      const ang = this.rng() * Math.PI * 2;
      const spd = 1.4 + this.rng() * 3.0;
      this.particles.push({
        gx: gx + 0.5,
        gy: gy + 0.5,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.42 + this.rng() * 0.25,
        t: 0,
        size: 3 + this.rng() * 3.5,
        color,
      });
    }
  }

  update(dt) {
    if (!this.active) return;
    this.time += dt;
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 1.8);
    this.healBannerTimer = Math.max(0, this.healBannerTimer - dt);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.t += dt;
      if (pt.t >= pt.life) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.gx += pt.vx * dt;
      pt.gy += pt.vy * dt;
    }

    if (this.phase === "bonked") {
      this.starsAngle += dt * 3.8;
      return;
    }
    if (this.phase !== "playing") return;

    if (this.goldMeat) {
      this.goldMeat.timer -= dt;
      if (this.goldMeat.timer <= 0) {
        this.goldMeat = null;
      }
    }

    this.moveAccum += dt;
    const interval = this.stepInterval;
    let steps = 0;
    while (this.moveAccum >= interval && this.phase === "playing" && steps < 3) {
      this.moveAccum -= interval;
      this._step();
      steps++;
    }
  }

  _handleCollision(head) {
    this.onPointerUp();
    if (this.endless && this.lives > 1) {
      this.lives -= 1;
      this.hurtFlash = 0.65;
      this._spawnBoardParticles(head.x, head.y, "#ff6b8b", 12);
      this.audio?.playSnakeArcadeBonk?.();
      this._ensureSafeExitFromHead();
      this.phase = "ready";
      this.readyReason = "hurt";
      this.dirQueue = [];
      this.moveAccum = 0;
      return;
    }

    if (this.endless) this.lives = 0;
    this._triggerBonk(head);
  }

  _triggerBonk(head) {
    this.phase = "bonked";
    this._updateBestScore();
    this._spawnBoardParticles(head.x, head.y, "#ffe066", 12);
    this.audio?.stopSnakeArcadeBgm?.();
    this.audio?.playSnakeArcadeBonk?.();
    if (!this.practice && !this.endless) this.failures++;
    if (!this.practice && this.onRunEnd) {
      this.onRunEnd({
        phase: "bonked",
        score: this.score,
        bestScore: this.bestScore,
        meatsEaten: this.meatsEaten,
        endless: this.endless,
      });
    }
  }

  _recordEndlessHealProgress(head) {
    if (!this.endless) return;
    this.endlessHealCounter += 1;
    if (this.endlessHealCounter >= ENDLESS_HEAL_MEATS) {
      this.endlessHealCounter -= ENDLESS_HEAL_MEATS;
      if (this.lives < ENDLESS_MAX_LIVES) {
        this.lives += 1;
        this.healBannerTimer = 1.45;
        this._spawnBoardParticles(head.x, head.y, "#ff789e", 14);
        this.audio?.playSparkleChime?.(false);
      }
    }
  }

  _step() {
    if (this.dirQueue.length) {
      this.dir = this.dirQueue.shift();
    }

    const head = this.segments[0];
    const next = { x: head.x + this.dir.x, y: head.y + this.dir.y };

    if (this._isStepCellBlocked(next.x, next.y)) {
      this.hitRock = this._hasObstacleAt(next.x, next.y);
      this._handleCollision(head);
      return;
    }

    this.segments.unshift(next);
    if (this.pendingGrowth > 0) {
      this.pendingGrowth--;
    } else {
      this.segments.pop();
    }

    let wonNow = false;

    if (this.meat && next.x === this.meat.x && next.y === this.meat.y) {
      this.score += 1;
      this.meatsEaten += 1;
      this.pendingGrowth += 1;
      this._updateBestScore();
      this._spawnBoardParticles(next.x, next.y, "#ff786b", 12);
      this.audio?.playSnakeArcadeEat?.(false);

      if (!this.endless && this.score >= TARGET_SCORE) {
        wonNow = true;
      } else {
        this._recordEndlessHealProgress(next);
        this.meat = this._pickFreeCell();
        if (this.meatsEaten % 4 === 0 && !this.goldMeat) {
          const gCell = this._pickFreeCell();
          if (gCell) {
            this.goldMeat = { x: gCell.x, y: gCell.y, timer: 9.0, maxTimer: 9.0 };
          }
        }
        if (!this.practice && this.meatsEaten % OBSTACLE_INTERVAL === 0) {
          this._trySpawnSafeObstacle();
        }
      }
    } else if (this.goldMeat && next.x === this.goldMeat.x && next.y === this.goldMeat.y) {
      this.score += 2;
      this.pendingGrowth += 2;
      this._updateBestScore();
      this._spawnBoardParticles(next.x, next.y, "#ffd447", 16);
      this.audio?.playSnakeArcadeEat?.(true);
      this.goldMeat = null;
      if (!this.endless && this.score >= TARGET_SCORE) {
        wonNow = true;
      } else {
        this._recordEndlessHealProgress(next);
      }
    }

    if (wonNow) {
      this.score = Math.min(TARGET_SCORE + 1, this.score);
      this._updateBestScore();
      this.phase = "won";
      this._spawnBoardParticles(next.x, next.y, "#ffe36e", 22);
      this.audio?.stopSnakeArcadeBgm?.();
      this.audio?.playSnakeArcadeWin?.();
      if (this.practice) return;
      this.failures = 0;
      if (this.onWin) this.onWin();
      if (this.onRunEnd) {
        this.onRunEnd({
          phase: "won",
          score: this.score,
          bestScore: this.bestScore,
          meatsEaten: this.meatsEaten,
          endless: false,
        });
      }
    }
  }

  _computeBoardRect(w, h) {
    const compact = viewport.isTouch || viewport.isCompact || w < 580 || h < 420;
    const isShort = h < 340;
    const portraitPad = viewport.isTouch && h > w;
    const reserveTop = portraitPad ? 44 : compact ? (isShort ? 30 : 34) : 52;
    // 棋盘提示留 52px，底部留 56px 给系统手势和解锁提示。
    const room = h - reserveTop - Math.floor((w-16)/GRID_COLS)*GRID_ROWS - 108;
    const row = room < 3*46 + 12;
    const size = clamp(Math.round(w*.17), 46, row ? 64 : Math.min(68, Math.floor((room-12)/3)));
    const padHeight = row ? size : size*3+12;
    const reserveBottom = portraitPad ? 108 + padHeight : compact ? 34 : 40;
    const padX = compact ? 8 : clamp(w * 0.035, 10, 34);
    const availW = Math.max(200, w - padX * 2);
    const availH = Math.max(100, h - reserveTop - reserveBottom);
    const cell = Math.max(10, Math.floor(Math.min(availW / GRID_COLS, availH / GRID_ROWS)));
    const bw = cell * GRID_COLS;
    const bh = cell * GRID_ROWS;
    const bx = Math.round((w - bw) * 0.5);
    const isTallPortrait = h > w * 1.25;
    const by = isTallPortrait
      ? Math.round(reserveTop + Math.min(availH - bh, Math.max(18, availH * 0.22)))
      : Math.round(reserveTop + (availH - bh) * 0.45);
    const top = by + bh + 52 + Math.round((h - by - bh - reserveBottom)*.65);
    const pad = portraitPad ? {top, size, row} : null;
    return { bx, by, bw, bh, cell, pad };
  }

  draw(ctx, w, h, isNight, sprites = {}) {
    if (!this.active) return;

    // 1. 柔光半透竹林苔草背景遮罩
    ctx.save();
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    if (isNight) {
      bgGrad.addColorStop(0, "rgba(10, 24, 20, 0.88)");
      bgGrad.addColorStop(1, "rgba(16, 36, 28, 0.92)");
    } else {
      bgGrad.addColorStop(0, "rgba(235, 244, 224, 0.84)");
      bgGrad.addColorStop(1, "rgba(214, 232, 198, 0.88)");
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    const { bx, by, bw, bh, cell, pad } = this._computeBoardRect(w, h);

    // 2. 顶部 HUD 进度条（无尽模式采用定制 3D 宝石立体爱心与充能槽）
    const isNarrowHud = w < 580 || h < 420;
    const hudH = isNarrowHud ? 23 : 34;
    const hudFont = `700 ${isNarrowHud ? 10.5 : clamp(Math.round(cell * 0.36), 12, 14)}px "PingFang SC", sans-serif`;
    ctx.font = hudFont;

    let endlessLabel = "";
    let hudW = isNarrowHud ? Math.min(162, Math.max(130, w * 0.42)) : Math.min(bw, 420);
    if (this.endless) {
      const healHint = this.lives < ENDLESS_MAX_LIVES ? ` · 充能${this.endlessHealCounter}/${ENDLESS_HEAL_MEATS}` : "";
      const rockTag = this.obstacles.length > 0 ? ` · 🪨${this.obstacles.length}` : "";
      endlessLabel = isNarrowHud
        ? `${this.score}分 · 最${this.bestScore}`
        : `无尽 ${this.score}分 · 最高 ${this.bestScore}${healHint}${rockTag}`;
      const heartSize = isNarrowHud ? 11.5 : 15.5;
      const heartGap = isNarrowHud ? 13.5 : 18.5;
      const heartsW = ENDLESS_MAX_LIVES * heartGap;
      const measuredW = ctx.measureText(endlessLabel).width;
      const padH = isNarrowHud ? 18 : 30;
      const dividerW = isNarrowHud ? 9 : 14;
      hudW = isNarrowHud
        ? clamp(heartsW + dividerW + measuredW + padH, 134, Math.min(208, w * 0.56))
        : Math.min(bw, Math.max(280, heartsW + dividerW + measuredW + padH));
      void heartSize;
    }

    const hudX = isNarrowHud ? 8 : bx + (bw - hudW) * 0.5;
    const hudY = isNarrowHud ? 6 : Math.max(12, by - hudH - 10);
    ctx.fillStyle = isNight ? "rgba(14, 32, 26, 0.88)" : "rgba(255, 252, 242, 0.94)";
    roundRectPath(ctx, hudX, hudY, hudW, hudH, 999);
    ctx.fill();
    ctx.strokeStyle = isNight ? "rgba(146, 212, 166, 0.34)" : "rgba(92, 128, 66, 0.28)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = isNight ? "#e5f6e8" : "#2f4424";
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";

    if (this.endless) {
      const heartSize = isNarrowHud ? 11.5 : 15.5;
      const heartGap = isNarrowHud ? 13.5 : 18.5;
      const startHX = hudX + (isNarrowHud ? 13 : 19);
      const heartCY = hudY + hudH * 0.5 + 0.5;
      for (let i = 0; i < ENDLESS_MAX_LIVES; i++) {
        const filled = i < this.lives;
        const chargePct =
          !filled && i === this.lives && this.endlessHealCounter > 0
            ? clamp(this.endlessHealCounter / ENDLESS_HEAL_MEATS, 0, 1)
            : 0;
        const pulse = filled ? 1 + 0.03 * Math.sin(this.time * 4.2 + i * 0.7) : 1;
        this._drawHeartIcon(ctx, startHX + i * heartGap, heartCY, heartSize, {
          filled,
          fillProgress: chargePct,
          isNight,
          scale: pulse,
        });
      }

      const sepX = startHX + (ENDLESS_MAX_LIVES - 1) * heartGap + heartSize * 0.82;
      ctx.strokeStyle = isNight ? "rgba(255,255,255,0.16)" : "rgba(68, 96, 48, 0.18)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sepX, hudY + hudH * 0.26);
      ctx.lineTo(sepX, hudY + hudH * 0.74);
      ctx.stroke();

      ctx.fillStyle = isNight ? "#e5f6e8" : "#2f4424";
      ctx.fillText(endlessLabel, sepX + (isNarrowHud ? 6 : 10), hudY + hudH * 0.5);
    } else {
      const shownScore = Math.min(TARGET_SCORE, this.score);
      ctx.fillText(
        this.practice ? `练习 ${shownScore}/${TARGET_SCORE}` : isNarrowHud ? `🥩 ${shownScore}/${TARGET_SCORE}` : `🥩 吃肉进度 ${shownScore}/${TARGET_SCORE}`,
        hudX + (isNarrowHud ? 9 : 14),
        hudY + hudH * 0.5
      );

      const barW = isNarrowHud ? Math.max(48, hudW - 72) : Math.max(72, hudW * 0.38);
      const barH = isNarrowHud ? 6 : 10;
      const barX = hudX + hudW - barW - (isNarrowHud ? 9 : 14);
      const barY = hudY + (hudH - barH) * 0.5;
      ctx.fillStyle = isNight ? "rgba(255,255,255,0.12)" : "rgba(86, 114, 58, 0.14)";
      roundRectPath(ctx, barX, barY, barW, barH, 999);
      ctx.fill();
      const fillPct = clamp(this.score / TARGET_SCORE, 0, 1);
      if (fillPct > 0) {
        const fg = ctx.createLinearGradient(barX, barY, barX + barW, barY);
        fg.addColorStop(0, "#f5be3b");
        fg.addColorStop(1, "#ff7d4e");
        ctx.fillStyle = fg;
        roundRectPath(ctx, barX, barY, Math.max(8, barW * fillPct), barH, 999);
        ctx.fill();
      }
    }

    // 3. 棋盘外框与青苔格纹底
    ctx.save();
    ctx.shadowColor = isNight ? "rgba(0,0,0,0.48)" : "rgba(44, 70, 32, 0.22)";
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = isNight ? "#1a3328" : "#dce9c5";
    roundRectPath(ctx, bx - 6, by - 6, bw + 12, bh + 12, 16);
    ctx.fill();
    ctx.restore();

    roundRectPath(ctx, bx, by, bw, bh, 12);
    ctx.save();
    ctx.clip();
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const even = (r + c) % 2 === 0;
        if (isNight) {
          ctx.fillStyle = even ? "#224032" : "#1d382b";
        } else {
          ctx.fillStyle = even ? "#e6f1cf" : "#dae8c0";
        }
        ctx.fillRect(bx + c * cell, by + r * cell, cell, cell);
      }
    }

    // 3.5 竹林苔石障碍物
    for (const rock of this.obstacles) {
      this._drawMossRock(ctx, bx, by, cell, rock, isNight);
    }

    // 4. 鲜嫩小肉块与限时黄金烤肉排
    if (this.meat) {
      const mx = bx + (this.meat.x + 0.5) * cell;
      const my = by + (this.meat.y + 0.5) * cell;
      const bob = Math.sin(this.time * 4.2) * cell * 0.05;
      const size = cell * 0.92;
      ctx.fillStyle = "rgba(0,0,0,0.16)";
      ctx.beginPath();
      ctx.ellipse(mx, my + cell * 0.26, cell * 0.28, cell * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();
      if (sprites.meat && sprites.meat.complete && sprites.meat.naturalWidth) {
        const aspect = sprites.meat.naturalWidth / sprites.meat.naturalHeight;
        const dw = size * (aspect >= 1 ? 1 : aspect);
        const dh = size * (aspect >= 1 ? 1 / aspect : 1);
        ctx.drawImage(sprites.meat, mx - dw * 0.5, my - dh * 0.5 + bob, dw, dh);
      } else {
        ctx.fillStyle = "#e25848";
        ctx.beginPath();
        ctx.arc(mx, my + bob, cell * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (this.goldMeat) {
      const gx = bx + (this.goldMeat.x + 0.5) * cell;
      const gy = by + (this.goldMeat.y + 0.5) * cell;
      const pulse = 1 + Math.sin(this.time * 7.5) * 0.08;
      const size = cell * 1.06 * pulse;
      const glow = ctx.createRadialGradient(gx, gy, cell * 0.1, gx, gy, cell * 0.65);
      glow.addColorStop(0, "rgba(255, 215, 78, 0.55)");
      glow.addColorStop(1, "rgba(255, 215, 78, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(gx, gy, cell * 0.65, 0, Math.PI * 2);
      ctx.fill();

      if (sprites.goldMeat && sprites.goldMeat.complete && sprites.goldMeat.naturalWidth) {
        const aspect = sprites.goldMeat.naturalWidth / sprites.goldMeat.naturalHeight;
        const dw = size * (aspect >= 1 ? 1 : aspect);
        const dh = size * (aspect >= 1 ? 1 / aspect : 1);
        ctx.drawImage(sprites.goldMeat, gx - dw * 0.5, gy - dh * 0.5, dw, dh);
      } else {
        ctx.fillStyle = "#f7bd2c";
        ctx.beginPath();
        ctx.arc(gx, gy, cell * 0.34, 0, Math.PI * 2);
        ctx.fill();
      }
      const pct = clamp(this.goldMeat.timer / this.goldMeat.maxTimer, 0, 1);
      ctx.strokeStyle = "#fff199";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(gx, gy, cell * 0.44, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * pct);
      ctx.stroke();
    }

    // 5. 平滑 2D 软胶奶蛇身躯与呆萌俯视蛇头
    this._drawSnakeBody(ctx, bx, by, cell);

    // 5.5 定格等待滑动提示箭头（仅 phase === "ready" 时在可安全行进方向显示）
    if (this.phase === "ready" && this.segments[0]) {
      const head = this.segments[0];
      const hx = bx + (head.x + 0.5) * cell;
      const hy = by + (head.y + 0.5) * cell;
      const pulse = 0.72 + 0.28 * Math.sin(this.time * 6.5);
      const safeDirs = this._getSafeReadyDirections();
      ctx.save();
      ctx.fillStyle = `rgba(255, 232, 118, ${(0.9 * pulse).toFixed(3)})`;
      ctx.strokeStyle = "rgba(84, 52, 12, 0.5)";
      ctx.lineWidth = 1.4;
      for (const [dx, dy] of safeDirs) {
        const ax = hx + dx * cell * 0.85;
        const ay = hy + dy * cell * 0.85;
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(Math.atan2(dy, dx));
        ctx.beginPath();
        ctx.moveTo(cell * 0.22, 0);
        ctx.lineTo(-cell * 0.12, -cell * 0.16);
        ctx.lineTo(-cell * 0.12, cell * 0.16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    // 6. 吃肉 / 受伤 / 补心粒子
    for (const pt of this.particles) {
      const alpha = 1 - pt.t / pt.life;
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(bx + pt.gx * cell, by + pt.gy * cell, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 6.5 扣心红闪 / 补心飘字（定制立体宝石心 +1）
    if (this.hurtFlash > 0.01) {
      ctx.fillStyle = `rgba(235, 72, 86, ${(this.hurtFlash * 0.34).toFixed(3)})`;
      ctx.fillRect(bx, by, bw, bh);
    }
    if (this.healBannerTimer > 0 && this.segments[0]) {
      const hx = bx + (this.segments[0].x + 0.5) * cell;
      const hy = Math.max(by + 16, by + (this.segments[0].y + 0.5) * cell - (1.45 - this.healBannerTimer) * 26);
      ctx.save();
      ctx.globalAlpha = clamp(this.healBannerTimer / 0.45, 0, 1);
      this._drawHeartIcon(ctx, hx - 18, hy, 15, { filled: true, isNight });
      ctx.font = `800 ${clamp(Math.round(cell * 0.46), 13, 16)}px "PingFang SC", sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#ff4572";
      ctx.fillText("+1 生命", hx - 7, hy);
      ctx.restore();
    }

    ctx.restore();

    ctx.strokeStyle = isNight ? "rgba(130, 198, 152, 0.35)" : "rgba(92, 128, 66, 0.35)";
    ctx.lineWidth = 2;
    roundRectPath(ctx, bx, by, bw, bh, 12);
    ctx.stroke();

    // 7. 定格待出发提示条 / 划屏操控轻提示 / 撞晕或通关提示横幅
    if (this.phase === "ready") {
      const pillText = this.readyReason === "start" ? (pad ? "按下方方向键出发 · 也可点按或短滑" : viewport.isTouch ? "轻点蛇头前方或两侧 · 也可短滑出发" : "按方向键或 WASD 出发")
        : this.readyReason === "endless" ? "无尽就绪 · 点按、短滑或方向键出发"
        : `剩余 ${this.lives} 条命 · 选方向继续`;
      ctx.font = `700 ${clamp(Math.round(cell * 0.36), 11, 13)}px "PingFang SC", sans-serif`;
      const textW = ctx.measureText(pillText).width;
      const pillW = Math.min(w - 12, textW + 46);
      const pillH = 28;
      const pillX = bx + (bw - pillW) * 0.5;
      const pillY = Math.min(h-pillH-3, by + bh + 14);
      ctx.fillStyle = isNight ? "rgba(14, 30, 24, 0.92)" : "rgba(255, 251, 236, 0.95)";
      roundRectPath(ctx, pillX, pillY, pillW, pillH, 999);
      ctx.fill();
      ctx.strokeStyle = this.readyReason === "hurt" ? "rgba(235, 90, 108, 0.65)" : "rgba(240, 180, 41, 0.7)";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      const totalContentW = 18 + textW;
      const contentStartX = bx + bw * 0.5 - totalContentW * 0.5;
      if (this.endless) this._drawHeartIcon(ctx, contentStartX + 7, pillY + pillH * 0.5 + 0.5, 13, {
        filled: true,
        isNight,
      });
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = isNight ? "#f4f9ee" : "#3a2e16";
      ctx.fillText(pillText, this.endless ? contentStartX + 19 : pillX + 23, pillY + pillH * 0.5);
    } else if (this.phase === "playing" && (viewport.isTouch || isNarrowHud) && by + bh + 44 < h) {
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillStyle = isNight ? "rgba(216, 242, 220, 0.56)" : "rgba(48, 72, 36, 0.52)";
      ctx.font = `600 11.5px "PingFang SC", sans-serif`;
      ctx.fillText(pad ? "按方向键转弯 · 也可轻点蛇头四周或短滑" : "轻点蛇头上、下、左、右转向 · 也可在屏幕中央短滑", bx + bw * 0.5, by + bh + 16);
      ctx.restore();
    } else if (this.phase === "bonked" || this.phase === "won") {
      ctx.fillStyle = this.phase === "won" ? "rgba(28, 52, 24, 0.38)" : "rgba(20, 24, 18, 0.46)";
      roundRectPath(ctx, bx, by, bw, bh, 12);
      ctx.fill();

      const cardW = Math.min(bw - 18, 340);
      const cardH = Math.min(bh - 14, 92);
      const cardX = bx + (bw - cardW) * 0.5;
      const cardY = by + (bh - cardH) * 0.46;
      ctx.fillStyle = isNight ? "rgba(18, 36, 28, 0.94)" : "rgba(255, 252, 244, 0.96)";
      roundRectPath(ctx, cardX, cardY, cardW, cardH, 16);
      ctx.fill();
      ctx.strokeStyle = this.phase === "won" ? "#f2b830" : "rgba(220, 96, 72, 0.55)";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = isNight ? "#f4f9ee" : "#2f3d22";
      ctx.font = `800 ${clamp(Math.round(cell * 0.50), 13.5, 18)}px "PingFang SC", sans-serif`;
      ctx.fillText(
        this.phase === "won" ? "🎉 吃肉大丰收！饱饱打嗝～" : "💫 哎呀撞晕了！小星星转呀转",
        bx + bw * 0.5,
        cardY + cardH * 0.35
      );
      ctx.fillStyle = isNight ? "#b8d6ba" : "#67785a";
      ctx.font = `500 ${clamp(Math.round(cell * 0.38), 11, 13)}px "PingFang SC", sans-serif`;
      const bonkSub =
        this.obstacles.length > 0
          ? `本局 ${this.score} 分 · 最高 ${this.bestScore} 分 · 避开 ${this.obstacles.length} 块苔石`
          : `本局 ${this.score} 分 · 最高 ${this.bestScore} 分 · 点下方再战`;
      ctx.fillText(
        this.practice ? "练习不计分，随时返回正式挑战" : this.phase === "won" ? "点「继续无尽」享 3 条命冲榜，或「返回竹林」✨" : bonkSub,
        bx + bw * 0.5,
        cardY + cardH * 0.68
      );
    }

    ctx.restore();
  }

  _traceHeartPath(ctx, size) {
    const s = size * 0.5;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.92);
    ctx.bezierCurveTo(-s * 1.15, s * 0.24, -s * 1.18, -s * 0.58, -s * 0.55, -s * 0.82);
    ctx.bezierCurveTo(-s * 0.16, -s * 0.96, 0, -s * 0.58, 0, -s * 0.42);
    ctx.bezierCurveTo(0, -s * 0.58, s * 0.16, -s * 0.96, s * 0.55, -s * 0.82);
    ctx.bezierCurveTo(s * 1.18, -s * 0.58, s * 1.15, s * 0.24, 0, s * 0.92);
    ctx.closePath();
  }

  _drawHeartIcon(ctx, cx, cy, size, { filled = true, fillProgress = 0, isNight = false, scale = 1 } = {}) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    if (filled) {
      // 柔和玫红微光投影 + 红宝石渐变立体心
      ctx.save();
      ctx.shadowColor = isNight ? "rgba(255, 78, 122, 0.48)" : "rgba(224, 46, 86, 0.32)";
      ctx.shadowBlur = size * 0.38;
      ctx.shadowOffsetY = size * 0.08;
      const grad = ctx.createLinearGradient(-size * 0.32, -size * 0.45, size * 0.35, size * 0.48);
      grad.addColorStop(0, "#ff9bb5");
      grad.addColorStop(0.28, "#ff4d79");
      grad.addColorStop(0.76, "#e32453");
      grad.addColorStop(1, "#ad123a");
      ctx.fillStyle = grad;
      this._traceHeartPath(ctx, size);
      ctx.fill();
      ctx.restore();

      // 细微高光描边
      this._traceHeartPath(ctx, size);
      ctx.strokeStyle = "rgba(255, 224, 232, 0.55)";
      ctx.lineWidth = Math.max(0.8, size * 0.06);
      ctx.stroke();

      // 左上角果冻高光点（呼应 NAI 软胶材质）
      ctx.save();
      ctx.translate(-size * 0.21, -size * 0.18);
      ctx.rotate(-0.48);
      ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
      ctx.beginPath();
      ctx.ellipse(0, 0, size * 0.14, size * 0.075, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = "rgba(255, 255, 255, 0.46)";
      ctx.beginPath();
      ctx.arc(-size * 0.05, -size * 0.05, size * 0.042, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // 凹陷水晶空心槽，支持充能液位可视化（1/5 ~ 4/5）
      ctx.fillStyle = isNight ? "rgba(255, 255, 255, 0.08)" : "rgba(116, 134, 102, 0.16)";
      this._traceHeartPath(ctx, size);
      ctx.fill();

      if (fillProgress > 0) {
        ctx.save();
        this._traceHeartPath(ctx, size);
        ctx.clip();
        const pct = clamp(fillProgress, 0.08, 0.92);
        const topY = size * 0.48 - size * 0.96 * pct;
        const fillGrad = ctx.createLinearGradient(0, topY, 0, size * 0.5);
        fillGrad.addColorStop(0, "rgba(255, 132, 166, 0.86)");
        fillGrad.addColorStop(1, "rgba(226, 48, 92, 0.92)");
        ctx.fillStyle = fillGrad;
        ctx.fillRect(-size * 0.7, topY, size * 1.4, size);
        ctx.restore();
      }

      this._traceHeartPath(ctx, size);
      ctx.strokeStyle = isNight ? "rgba(255, 180, 198, 0.36)" : "rgba(148, 128, 132, 0.42)";
      ctx.lineWidth = Math.max(0.9, size * 0.068);
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawMossRock(ctx, bx, by, cell, rock, isNight) {
    const cx = bx + (rock.x + 0.5) * cell;
    const cy = by + (rock.y + 0.5) * cell;
    const age = Math.max(0, this.time - (rock.bornAt || 0));
    const pop = age < 0.28 ? clamp(age / 0.28, 0.2, 1.0) * (1 + Math.sin((age / 0.28) * Math.PI) * 0.14) : 1;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(pop, pop);

    ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
    ctx.beginPath();
    ctx.ellipse(0, cell * 0.24, cell * 0.38, cell * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();

    const stoneGrad = ctx.createLinearGradient(-cell * 0.3, -cell * 0.3, cell * 0.3, cell * 0.3);
    if (isNight) {
      stoneGrad.addColorStop(0, "#75857f");
      stoneGrad.addColorStop(1, "#44514c");
    } else {
      stoneGrad.addColorStop(0, "#a7b1a8");
      stoneGrad.addColorStop(1, "#6c766d");
    }
    ctx.fillStyle = stoneGrad;
    ctx.beginPath();
    ctx.moveTo(-cell * 0.34, cell * 0.18);
    ctx.quadraticCurveTo(-cell * 0.38, -cell * 0.24, -cell * 0.06, -cell * 0.34);
    ctx.quadraticCurveTo(cell * 0.34, -cell * 0.32, cell * 0.36, cell * 0.14);
    ctx.quadraticCurveTo(cell * 0.16, cell * 0.32, -cell * 0.34, cell * 0.18);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = isNight ? "#4f8b5d" : "#78b55d";
    ctx.beginPath();
    ctx.ellipse(-cell * 0.05, -cell * 0.20, cell * 0.21, cell * 0.11, -0.18, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
    ctx.beginPath();
    ctx.ellipse(-cell * 0.11, -cell * 0.23, cell * 0.09, cell * 0.04, -0.22, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawSnakeBody(ctx, bx, by, cell) {
    if (!this.segments.length) return;
    const pts = this.segments.map((s) => ({
      x: bx + (s.x + 0.5) * cell,
      y: by + (s.y + 0.5) * cell,
    }));

    if (pts.length > 1) {
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      ctx.save();
      ctx.translate(0, cell * 0.08);
      ctx.strokeStyle = "rgba(0, 0, 0, 0.16)";
      ctx.lineWidth = cell * 0.72;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();
      ctx.restore();

      ctx.strokeStyle = "#f4c53b";
      ctx.lineWidth = cell * 0.72;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();

      ctx.strokeStyle = "#fae79c";
      ctx.lineWidth = cell * 0.34;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();
    }

    const head = pts[0];
    const ang = Math.atan2(this.dir.y, this.dir.x);
    ctx.save();
    ctx.translate(head.x, head.y);
    ctx.rotate(ang);

    const tongueOut = 0.75 + Math.sin(this.time * 11) * 0.25;
    const tLen = cell * 0.34 * tongueOut;
    ctx.strokeStyle = "#f06880";
    ctx.lineWidth = Math.max(1.8, cell * 0.08);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cell * 0.36, 0);
    ctx.lineTo(cell * 0.36 + tLen, 0);
    ctx.lineTo(cell * 0.36 + tLen + cell * 0.09, -cell * 0.09);
    ctx.moveTo(cell * 0.36 + tLen, 0);
    ctx.lineTo(cell * 0.36 + tLen + cell * 0.09, cell * 0.09);
    ctx.stroke();

    ctx.fillStyle = "#f8cc44";
    ctx.beginPath();
    ctx.ellipse(cell * 0.04, 0, cell * 0.45, cell * 0.41, 0, 0, Math.PI * 2);
    ctx.fill();

    const eyeX = cell * 0.14;
    const eyeY = cell * 0.22;
    const eyeR = cell * 0.13;
    const pupilR = cell * 0.072;
    for (const sgn of [-1, 1]) {
      ctx.fillStyle = "#a3cb7b";
      ctx.beginPath();
      ctx.arc(eyeX, sgn * eyeY, eyeR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#0e120b";
      ctx.beginPath();
      ctx.arc(eyeX + cell * 0.02, sgn * eyeY, pupilR, 0, Math.PI * 2);
      ctx.fill();
    }

    if (this.phase === "bonked") {
      for (let i = 0; i < 3; i++) {
        const a = this.starsAngle + (i * Math.PI * 2) / 3;
        const sx = Math.cos(a) * cell * 0.48;
        const sy = Math.sin(a) * cell * 0.36;
        ctx.fillStyle = "#ffe55e";
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(2.5, cell * 0.1), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }
}
