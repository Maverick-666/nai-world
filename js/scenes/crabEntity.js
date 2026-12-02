/**
 * 奶蟹核心实体（Cancer nailongus）：
 * - 还原奶黄磨砂 3D 软胶质感 + 浅绿眼圈黑瞳孔 + 一字微笑
 * - 8 条步足横行步态 + 沙地实时小脚印
 * - 双大钳独立关节开合（防御高举 / 咔哒夹住树枝 / 拔河拉扯物理）
 * - 软体按压挤压形变（Squash & Stretch + 局部指压阴影）
 * - 受惊钻沙只露两只绿眼睛滴溜溜偷看
 */
export class NaiCrab {
  constructor(habitat, audio) {
    this.habitat = habitat;
    this.audio = audio;

    // 位置与速度
    this.x = 480;
    this.y = 360;
    this.vx = 0;
    this.vy = 0;
    this.targetX = null;
    this.targetY = null;

    // 体型调节（0..10 滑块，默认 5）
    this.sizeLevel = 5;
    this.plumpLevel = 5;

    // 状态机: idle | walking | petted | guard | pinched | burrowing | burrowed | emerging
    this.state = "idle";
    this.stateTimer = 0;
    this.idleNextMove = 3.2;

    // 动画相位与软体物理弹簧
    this.time = 0;
    this.walkPhase = 0;
    this.stepAccum = 0;

    this.squishX = 1;
    this.squishY = 1;
    this.squishVx = 0;
    this.squishVy = 0;
    this.pokeOffsetX = 0;
    this.pokeOffsetY = 0;
    this.pokeDepth = 0;

    // 钻沙深度 0 (完全在沙面) -> 1 (只露眼睛)
    this.burrowDepth = 0;
    this.burrowShudder = 0;

    // 双钳状态
    this.clawRaise = 0; // 0 = 放松垂放, 1 = 高举戒备
    this.clawOpen = 0.22; // 钳口张开角
    this.pinchSide = 1; // -1 左钳, +1 右钳
    this.pinchStretch = 0; // 拔河拉扯张力

    // 眼神与表情
    this.lookX = 0;
    this.lookY = 0;
    this.blinkTimer = 2.6;
    this.blinkPhase = 0; // 0 睁眼, 1 闭眼
    this.happySquint = 0; // 被轻抚时开心眯眼
    this.suspicion = 0; // 0..1 即将破功前的眯眼怀疑感
    this.sleepiness = 0; // 月光夜潮困意

    // 嘴边吐出的透明小泡泡
    this.bubbles = [];
    this.bubbleCooldown = 0;
    this.stepSoundCooldown = 0;

    // 连续点击追踪（用于触发受惊钻沙）
    this.recentPokes = [];

    // 加载 4 张真实 3D 奶蟹手办级多姿态贴图（待机 / 眯眼吐泡撒娇 / 高举双钳戒备 / 横行爬动）
    this.sprites = {};
    for (const name of ["idle", "happy", "guard", "walk"]) {
      const img = new Image();
      img.src = `assets/images/crab-${name}.webp`;
      this.sprites[name] = img;
    }
  }

  setPosition(x, y) {
    this.x = x;
    this.y = y;
  }

  getScale(canvasW) {
    const responsiveBase = Math.min(1.15, Math.max(0.62, canvasW / 940));
    const userFactor = 0.66 + (this.sizeLevel / 10) * 0.72;
    return responsiveBase * userFactor;
  }

  getPlumpFactor() {
    return 0.78 + (this.plumpLevel / 10) * 0.46;
  }

  /** 获取当前应该显示的真实 3D 奶蟹姿态 */
  getCurrentPoseKey() {
    if (this.state === "guard" || this.state === "pinched") return "guard";
    if (this.state === "petted" || this.happySquint > 0.45) return "happy";
    if (this.state === "walking" || this.state === "burrowing") return "walk";
    return "idle";
  }

  /** 判断指针是否落在蟹壳上 */
  hitTestBody(px, py, canvasW) {
    const s = this.getScale(canvasW);
    const plump = this.getPlumpFactor();
    const rx = 98 * s;
    const ry = 66 * s * plump;
    const dx = (px - this.x) / rx;
    const dy = (py - (this.y - 4 * s)) / ry;
    return dx * dx + dy * dy <= 1.0;
  }

  /** 获取左右大钳钳口的世界坐标（精准对齐 crab-guard 高举大钳） */
  getClawTip(side, canvasW) {
    const s = this.getScale(canvasW);
    const raised = this.state === "guard" || this.state === "pinched" || this.clawRaise > 0.45;
    if (raised) {
      return {
        x: this.x + side * 62 * s,
        y: this.y - 78 * s,
        r: 44 * s,
      };
    }
    return {
      x: this.x + side * 54 * s,
      y: this.y + 44 * s,
      r: 36 * s,
    };
  }

  spawnBubble(count = 1, excited = false) {
    const s = this.lastScale || 1;
    for (let i = 0; i < count; i++) {
      this.bubbles.push({
        x: this.x + (Math.random() - 0.5) * 16 * s,
        y: this.y + (6 + Math.random() * 6) * s,
        vx: (Math.random() - 0.5) * (excited ? 34 : 14),
        vy: -(24 + Math.random() * (excited ? 42 : 22)),
        r: (3.2 + Math.random() * 4.5) * s,
        age: 0,
        life: 1.3 + Math.random() * 0.9,
      });
    }
    this.audio.playBubble();
  }

  /** 外部调用：记录一次戳/按压，返回此次刺激增加的挑衅值 */
  onPoke(px, py, canvasW, isRapidRepeat = false) {
    const now = performance.now();
    this.recentPokes.push(now);
    this.recentPokes = this.recentPokes.filter((t) => now - t < 1600);

    const s = this.getScale(canvasW);
    this.pokeOffsetX = Math.max(-1, Math.min(1, (px - this.x) / (70 * s)));
    this.pokeOffsetY = Math.max(-1, Math.min(1, (py - this.y) / (46 * s)));

    // 软体弹性下陷冲击
    this.squishVx += 2.2;
    this.squishVy -= 2.8;
    this.pokeDepth = 1;

    // 如果正钻在沙里被戳，先抖一下，戳多了直接弹出
    if (this.state === "burrowed") {
      this.burrowShudder = 1;
      this.audio.playSandShuffle(0.18);
      if (this.recentPokes.length >= 3) {
        this.state = "emerging";
        this.stateTimer = 0;
        this.habitat.spawnSandBurst(this.x, this.y, 14, 1.1);
        return 22;
      }
      return 12;
    }

    this.audio.playSquish(isRapidRepeat ? 0.95 : 0.65);

    // 1.6 秒内连续猛戳 4 次 -> 受惊钻进沙坑！
    if (this.recentPokes.length >= 4 && this.state !== "pinched") {
      this.startBurrow();
      return 26;
    }

    if (this.bubbleCooldown <= 0) {
      this.spawnBubble(1, false);
      this.bubbleCooldown = 0.55;
    }

    return isRapidRepeat ? 14 : 4;
  }

  startBurrow() {
    if (this.state === "burrowing" || this.state === "burrowed") return;
    this.state = "burrowing";
    this.stateTimer = 0;
    this.burrowShudder = 1;
    this.targetX = null;
    this.targetY = null;
    this.audio.playSandShuffle(0.38);
    this.habitat.spawnSandBurst(this.x, this.y + 10, 18, 1.15);
  }

  /** 收到空沙地划痕吸引，横着走过去好奇张望 */
  investigatePoint(px, py, canvasW, canvasH) {
    if (this.state === "pinched" || this.state === "burrowing") return;
    if (this.state === "burrowed") {
      // 沙堆旁逗一下，好奇钻出来
      if (Math.hypot(px - this.x, py - this.y) < 160) {
        this.state = "emerging";
        this.stateTimer = 0;
        this.audio.playSandShuffle(0.28);
        this.habitat.spawnSandBurst(this.x, this.y, 12, 0.9);
      }
      return;
    }
    const clamped = this.habitat.clampToPlayableSand(px, py, canvasW, canvasH);
    // 停在离手指稍有一点礼貌距离的侧面
    const dx = clamped.x - this.x;
    const dy = clamped.y - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 48) {
      const stopDist = Math.min(dist, dist - 36);
      this.targetX = this.x + (dx / dist) * stopDist;
      this.targetY = this.y + (dy / dist) * stopDist;
      this.state = "walking";
    }
  }

    // 释放拔河夹钳
  releasePinch(angry = false) {
    if (this.state !== "pinched") return;
    this.state = "idle";
    this.stateTimer = 0;
    this.pinchStretch = 0;
    this.tugDuration = 0;
    this.tugPullAngle = 0;
    this.squishVx -= 2.6;
    this.squishVy += 2.2;
    if (angry) {
      this.spawnBubble(4, true);
      this.habitat.spawnSandBurst(this.x, this.y + 16, 14, 1.2);
    }
  }

  /**
   * 每帧更新奶蟹状态与物理
   * @returns {number} 本帧产生的额外挑衅值增量
   */
  update(dt, input, canvasW, canvasH, isNight, suspicionLevel) {
    let provocationGain = 0;
    const s = this.getScale(canvasW);
    this.lastScale = s;
    this.time += dt;
    this.stateTimer += dt;
    this.bubbleCooldown = Math.max(0, this.bubbleCooldown - dt);
    this.stepSoundCooldown = Math.max(0, this.stepSoundCooldown - dt);
    this.suspicion += (suspicionLevel - this.suspicion) * Math.min(1, dt * 6);
    this.sleepiness += ((isNight ? 0.55 : 0) - this.sleepiness) * Math.min(1, dt * 1.5);

    // 软体弹簧回弹
    const k = 145;
    const damp = 13.5;
    this.squishVx += ((1 - this.squishX) * k - this.squishVx * damp) * dt;
    this.squishVy += ((1 - this.squishY) * k - this.squishVy * damp) * dt;
    this.squishX += this.squishVx * dt;
    this.squishY += this.squishVy * dt;
    this.pokeDepth = Math.max(0, this.pokeDepth - dt * 3.5);
    this.burrowShudder = Math.max(0, this.burrowShudder - dt * 2.8);

    // 眨眼周期
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blinkPhase += dt * 11;
      if (this.blinkPhase >= Math.PI) {
        this.blinkPhase = 0;
        this.blinkTimer = 2.4 + Math.random() * 3.8;
      }
    }

    // 眼睛平滑追随指针
    if (input.active) {
      const dx = input.x - this.x;
      const dy = input.y - (this.y - 10 * s);
      const dist = Math.hypot(dx, dy) || 1;
      const mag = Math.min(1, dist / (180 * s));
      this.lookX += ((dx / dist) * mag - this.lookX) * Math.min(1, dt * 10);
      this.lookY += ((dy / dist) * mag - this.lookY) * Math.min(1, dt * 10);
    } else {
      this.lookX += (0 - this.lookX) * Math.min(1, dt * 4);
      this.lookY += (0 - this.lookY) * Math.min(1, dt * 4);
    }

    const onBody = input.active && this.hitTestBody(input.x, input.y, canvasW);

    // === 道具交互：小树枝模式（真实夹钳拔河！） ===
    if (input.tool === "stick" && this.state !== "burrowing" && this.state !== "burrowed" && this.state !== "emerging") {
      if (this.state === "pinched") {
        // 真实拔河拉扯逻辑：死死咬住树枝，双方角力扒沙横滑，坚持 2.8 秒触发「潮汐寻宝」！
        if (!input.down) {
          this.releasePinch(false);
        } else {
          const tip = this.getClawTip(this.pinchSide, canvasW);
          const pullX = input.x - tip.x;
          const pullY = input.y - tip.y;
          const pullDist = Math.hypot(pullX, pullY);
          this.pinchStretch = Math.min(1, pullDist / (130 * s));
          this.tugPullAngle = Math.atan2(pullY, pullX);
          this.tugDuration = (this.tugDuration || 0) + dt;

          // 有阻力的拔河物理：拉扯越紧，奶蟹奋力蹬沙后仰抵抗并缓慢被拖着滑出双排阻力深痕
          const prevX = this.x;
          const prevY = this.y;
          const resist = pullDist > 26 * s ? 1 : 0.35;
          this.x += pullX * Math.min(1, dt * 3.6 * resist);
          this.y += pullY * Math.min(1, dt * 2.8 * resist);
          const clamped = this.habitat.clampToPlayableSand(this.x, this.y, canvasW, canvasH, 58 * s);
          this.x = clamped.x;
          this.y = clamped.y;

          // 拔河时弹性拉伸形变 + 持续扬沙角力感
          this.squishX += (1 + this.pinchStretch * 0.14 - this.squishX) * Math.min(1, dt * 10);
          this.squishY += (1 - this.pinchStretch * 0.08 - this.squishY) * Math.min(1, dt * 10);

          const moved = Math.hypot(this.x - prevX, this.y - prevY);
          this.walkPhase += moved * 0.22 + dt * (14 + this.pinchStretch * 12);
          if (moved > 0.8 || (pullDist > 24 * s && Math.random() < dt * 7)) {
            this.habitat.addSandTrail(prevX - 24 * s, prevY + 26 * s, this.x - 24 * s, this.y + 26 * s, 9 * s, 0.28);
            this.habitat.addSandTrail(prevX + 24 * s, prevY + 26 * s, this.x + 24 * s, this.y + 26 * s, 9 * s, 0.28);
            if (Math.random() < 0.5) {
              this.habitat.spawnSandBurst(this.x, this.y + 26 * s, 3, 0.85);
            }
            if (this.stepSoundCooldown <= 0) {
              this.audio.playSandShuffle(0.16);
              this.stepSoundCooldown = 0.26;
            }
            provocationGain += moved * 0.07;
          }

          // 拔河坚持满 2.8 秒 -> 胜利触发「潮汐寻宝」奇遇彩蛋！
          if (this.tugDuration >= 2.8) {
            this.tugVictoryReady = true;
            this.releasePinch(true);
            this.state = "guard";
            this.stateTimer = 0;
            this.squishVy += 2.6;
            this.spawnBubble(6, true);
          } else if (pullDist > 220 * s) {
            // 猛甩扯太远才脱手，气鼓鼓吐泡泡！
            this.releasePinch(true);
            provocationGain += 16;
          }
        }
      } else if (input.active) {
        const distToCrab = Math.hypot(input.x - this.x, input.y - this.y);
        if (distToCrab < 225 * s) {
          this.state = "guard";
          this.targetX = null;
          // 靠近任意一只大钳口或按住树枝贴身逗钳 -> 咔哒一口死死夹住开始拔河！
          const leftTip = this.getClawTip(-1, canvasW);
          const rightTip = this.getClawTip(1, canvasW);
          const dL = Math.hypot(input.x - leftTip.x, input.y - leftTip.y);
          const dR = Math.hypot(input.x - rightTip.x, input.y - rightTip.y);
          if (input.down && (dL < leftTip.r * 1.55 || dR < rightTip.r * 1.55 || distToCrab < 130 * s)) {
            this.pinchSide = dL <= dR ? -1 : 1;
            this.state = "pinched";
            this.stateTimer = 0;
            this.tugDuration = 0;
            this.audio.playClack();
            this.squishVx -= 2.2;
            this.squishVy += 2.0;
            this.habitat.spawnSandBurst(this.x, this.y + 20 * s, 8, 0.9);
            provocationGain += 6;
          }
        } else if (this.state === "guard") {
          this.state = "idle";
        }
      } else if (this.state === "guard") {
        this.state = "idle";
      }
    } else if (this.state === "pinched" || this.state === "guard") {
      this.tugDuration = 0;
      this.state = "idle";
    }

    // === 手掌模式：轻抚持续软体形变 ===
    if (input.tool === "hand" && input.down && onBody && this.state !== "burrowing" && this.state !== "burrowed") {
      this.state = "petted";
      this.targetX = null;
      this.pokeOffsetX = Math.max(-1, Math.min(1, (input.x - this.x) / (72 * s)));
      this.pokeOffsetY = Math.max(-1, Math.min(1, (input.y - this.y) / (48 * s)));
      this.pokeDepth = Math.min(1, this.pokeDepth + dt * 8);
      this.squishX += (1.09 - this.squishX) * Math.min(1, dt * 12);
      this.squishY += (0.87 - this.squishY) * Math.min(1, dt * 12);
      this.happySquint += (1 - this.happySquint) * Math.min(1, dt * 9);

      // 持续轻抚偶尔冒治愈小泡泡；但如果疯狂高速来回搓就会增加挑衅值
      if (input.speed > 560) {
        provocationGain += dt * 38;
      } else if (this.bubbleCooldown <= 0 && Math.random() < dt * 1.5) {
        this.spawnBubble(1, false);
        this.bubbleCooldown = 1.1;
      }
    } else {
      this.happySquint += (0 - this.happySquint) * Math.min(1, dt * 7);
      if (this.state === "petted") {
        this.state = "idle";
      }
    }

    // === 钻沙 / 潜沙偷看 / 钻出 状态机 ===
    if (this.state === "burrowing") {
      this.burrowDepth = Math.min(1, this.burrowDepth + dt * 2.4);
      this.walkPhase += dt * 32;
      if (Math.random() < 0.45) {
        this.habitat.spawnSandBurst(this.x, this.y + 12 * s, 2, 0.7);
      }
      if (this.burrowDepth >= 1) {
        this.state = "burrowed";
        this.stateTimer = 0;
      }
    } else if (this.state === "burrowed") {
      // 潜伏 4.8 秒后悄悄探头钻出来（夜晚多睡一会儿）
      const waitLimit = isNight ? 8.5 : 4.8;
      if (this.stateTimer > waitLimit) {
        this.state = "emerging";
        this.stateTimer = 0;
        this.audio.playSandShuffle(0.3);
        this.habitat.spawnSandBurst(this.x, this.y, 12, 0.9);
      }
    } else if (this.state === "emerging") {
      this.burrowDepth = Math.max(0, this.burrowDepth - dt * 2.5);
      this.walkPhase += dt * 18;
      if (this.burrowDepth <= 0) {
        this.state = "idle";
        this.stateTimer = 0;
        this.squishVy += 1.6;
      }
    } else {
      this.burrowDepth = Math.max(0, this.burrowDepth - dt * 4);
    }

    // === 横着走巡航 / 自主闲逛 ===
    if (this.state === "walking" && this.targetX !== null && this.targetY !== null) {
      const dx = this.targetX - this.x;
      const dy = this.targetY - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 6) {
        this.targetX = null;
        this.targetY = null;
        this.state = "idle";
        this.stateTimer = 0;
      } else {
        const speed = (isNight ? 62 : 108) * s;
        const step = Math.min(dist, speed * dt);
        const nx = this.x + (dx / dist) * step;
        const ny = this.y + (dy / dist) * step;
        const clamped = this.habitat.clampToPlayableSand(nx, ny, canvasW, canvasH, 58 * s);
        this.x = clamped.x;
        this.y = clamped.y;
        this.walkPhase += step * 0.17;
        this.stepAccum += step;
        if (this.stepAccum > 10.5 * s) {
          this.stepAccum = 0;
          if (this.stepSoundCooldown <= 0 && this.audio.playCrabStep) {
            this.audio.playCrabStep();
            this.stepSoundCooldown = 0.17;
          }
          const plump = this.getPlumpFactor();
          const alt = Math.sin(this.walkPhase) > 0 ? 1 : -1;
          // 真实螃蟹横行双排点状沙地足印（精准贴合左右步足落脚点）
          const jitter = () => (Math.random() - 0.5) * 4 * s;
          // 外侧主步足印
          this.habitat.addFootprint(
            this.x + alt * 98 * s + jitter(),
            this.y + 30 * s * plump + jitter(),
            4.5 * s,
            0.46,
            alt * 0.35
          );
          this.habitat.addFootprint(
            this.x + alt * 86 * s + jitter(),
            this.y + 44 * s * plump + jitter(),
            4.1 * s,
            0.42,
            alt * 0.48
          );
          // 另一侧交替支撑足印
          this.habitat.addFootprint(
            this.x - alt * 92 * s + jitter(),
            this.y + 24 * s * plump + jitter(),
            4.2 * s,
            0.43,
            -alt * 0.3
          );
          this.habitat.addFootprint(
            this.x - alt * 68 * s + jitter(),
            this.y + 48 * s * plump + jitter(),
            3.6 * s,
            0.38,
            -alt * 0.52
          );
        }
      }
    } else if (this.state === "idle") {
      this.idleNextMove -= dt;
      if (this.idleNextMove <= 0) {
        this.idleNextMove = isNight ? 5.5 + Math.random() * 4.5 : 3.0 + Math.random() * 4.2;
        if (isNight && Math.random() < 0.35) {
          // 夜晚偶尔自己钻沙打盹
          this.startBurrow();
        } else {
          // 蟹类标志性的横向短距小碎步移动
          const sideMove = (Math.random() > 0.5 ? 1 : -1) * (70 + Math.random() * 120) * s;
          const vertMove = (Math.random() - 0.5) * 46 * s;
          const next = this.habitat.clampToPlayableSand(this.x + sideMove, this.y + vertMove, canvasW, canvasH, 68 * s);
          this.targetX = next.x;
          this.targetY = next.y;
          this.state = "walking";
        }
      }
      // 闲暇偶尔吐一个治愈小泡泡
      if (this.bubbleCooldown <= 0 && Math.random() < dt * 0.22) {
        this.spawnBubble(1, false);
        this.bubbleCooldown = 3.2;
      }
    }

    // === 双钳平滑过渡 ===
    const targetRaise = this.state === "guard" || this.state === "pinched" ? 1 : 0;
    this.clawRaise += (targetRaise - this.clawRaise) * Math.min(1, dt * 11);
    const targetOpen =
      this.state === "pinched"
        ? 0.04
        : this.state === "guard"
        ? 0.55 + Math.sin(this.time * 8) * 0.1
        : 0.2 + Math.sin(this.time * 2.2) * 0.05;
    this.clawOpen += (targetOpen - this.clawOpen) * Math.min(1, dt * 14);

    // === 泡泡漂浮 ===
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.age += dt;
      b.x += (b.vx + Math.sin(this.time * 5 + i) * 12) * dt;
      b.y += b.vy * dt;
      if (b.age >= b.life) {
        this.bubbles.splice(i, 1);
      }
    }

    return provocationGain;
  }

  /** 绘制真实 3D 4 态驱动奶蟹（含沙滩投影、软体果冻回弹、横行左右切步、高举双钳、钻沙偷看沙包与吐泡泡） */
  draw(ctx, canvasW) {
    const s = this.getScale(canvasW);
    const plump = this.getPlumpFactor();
    const poseKey = this.getCurrentPoseKey();
    const img = this.sprites[poseKey];
    const breath = Math.sin(this.time * 2.6) * 0.018;
    const isMoving = this.state === "walking" || this.state === "pinched";
    const bob = isMoving
      ? Math.abs(Math.sin(this.walkPhase)) * -5.2 * s
      : Math.sin(this.time * 2.6) * 1.4 * s;
    const shudderX =
      this.burrowShudder > 0 ? Math.sin(this.time * 56) * 5.5 * s * this.burrowShudder : 0;

    ctx.save();
    ctx.translate(this.x + shudderX, this.y);

    // 钻沙背景沙包
    if (this.burrowDepth > 0.02) {
      this._drawBurrowMound(ctx, s, plump, this.burrowDepth);
    }

    // 主体随着钻沙下沉并裁切在沙面以上：完全钻沙时真实 3D 奶蟹头顶与内嵌绿眼刚好探出沙坑偷看！
    ctx.save();
    if (this.burrowDepth > 0.02) {
      ctx.beginPath();
      ctx.rect(-210 * s, -230 * s, 420 * s, 250 * s);
      ctx.clip();
    }

    const sinkY = this.burrowDepth * 58 * s;
    const peekShiftX = this.burrowDepth > 0.65 ? this.lookX * 5.5 * s : 0;
    ctx.translate(peekShiftX, sinkY);

    // 1. 贴合沙滩日光方向的真实落地接触阴影（左上光照，影向右下）
    if (this.burrowDepth < 0.85) {
      const shadowScale = (1 - this.burrowDepth * 0.6) * (1 + (this.squishX - 1) * 0.35);
      ctx.save();
      ctx.translate(10 * s, 32 * s);
      const sg = ctx.createRadialGradient(0, 0, 14 * s, 0, 0, 122 * s * shadowScale);
      sg.addColorStop(0, "rgba(74, 52, 26, 0.40)");
      sg.addColorStop(0.62, "rgba(74, 52, 26, 0.16)");
      sg.addColorStop(1, "rgba(74, 52, 26, 0)");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.ellipse(0, 0, 122 * s * shadowScale, 48 * s * shadowScale, 0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. 真实 3D 奶蟹贴图渲染（保持脚掌接地一致，横行时有节奏翻转产生呆萌横行步态！）
    ctx.save();
    ctx.translate(0, bob);
    const walkFlip = poseKey === "walk" ? (Math.sin(this.walkPhase * 1.15) >= 0 ? 1 : -1) : 1;
    const guardShake =
      this.state === "pinched"
        ? Math.sin(this.time * 28) * 0.05
        : this.state === "guard"
        ? Math.sin(this.time * 8) * 0.028
        : 0;
    ctx.rotate(guardShake);
    const plumpScaleY = 1 + (plump - 1) * 0.42;
    const plumpScaleX = 1 + (plump - 1) * 0.22;
    ctx.scale(
      walkFlip * this.squishX * plumpScaleX * (1 + breath),
      this.squishY * plumpScaleY * (1 - breath)
    );

    if (img && img.complete && img.naturalWidth > 0) {
      const aspect = img.naturalWidth / img.naturalHeight;
      let drawW = 236 * s;
      let drawH = drawW / aspect;
      let anchorBottomY = 66 * s;

      if (poseKey === "happy") {
        drawW = 248 * s;
        drawH = drawW / aspect;
        anchorBottomY = 62 * s;
      } else if (poseKey === "guard") {
        // 高举双钳时保持下身蟹足紧贴原地沙滩，双钳向上高高举起！
        drawW = 238 * s;
        drawH = drawW / aspect;
        anchorBottomY = 66 * s;
      } else if (poseKey === "walk") {
        drawW = 244 * s;
        drawH = drawW / aspect;
        anchorBottomY = 64 * s;
      }

      ctx.drawImage(img, -drawW * 0.5, anchorBottomY - drawH, drawW, drawH);
    }

    ctx.restore();
    ctx.restore();

    // 钻沙沙包前景遮挡边沿，让真实 3D 奶蟹看起来稳稳埋在细沙里只露眼睛
    if (this.burrowDepth > 0.08) {
      this._drawBurrowFrontLip(ctx, s, this.burrowDepth);
    }

    ctx.restore();

    // 3. 嘴边飘起的透明微光泡泡（在世界坐标系绘制）
    this._drawBubbles(ctx);
  }

  _drawBurrowMound(ctx, s, plump, depth) {
    ctx.save();
    const rX = (86 + depth * 22) * s;
    const rY = (30 + depth * 12) * s * plump;
    const g = ctx.createRadialGradient(-10 * s, 14 * s, 8 * s, 0, 22 * s, rX);
    g.addColorStop(0, "#E7D2A8");
    g.addColorStop(0.68, "#C6AA7B");
    g.addColorStop(1, "rgba(164, 134, 92, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 24 * s, rX, rY, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawBurrowFrontLip(ctx, s, depth) {
    ctx.save();
    const rX = (78 + depth * 16) * s;
    const rY = (24 + depth * 7) * s;
    const g = ctx.createLinearGradient(0, 10 * s, 0, 42 * s);
    g.addColorStop(0, `rgba(232, 210, 168, ${0.94 * depth})`);
    g.addColorStop(1, `rgba(182, 152, 108, ${0.8 * depth})`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 22 * s, rX, rY, 0, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _drawBubbles(ctx) {
    if (this.bubbles.length === 0) return;
    ctx.save();
    for (const b of this.bubbles) {
      const t = b.age / b.life;
      const alpha = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
      ctx.globalAlpha = Math.max(0, alpha * 0.85);

      const g = ctx.createRadialGradient(b.x - b.r * 0.35, b.y - b.r * 0.35, 0.5, b.x, b.y, b.r);
      g.addColorStop(0, "rgba(255, 255, 255, 0.92)");
      g.addColorStop(0.55, "rgba(220, 248, 255, 0.32)");
      g.addColorStop(1, "rgba(180, 232, 248, 0.65)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();
  }
}
