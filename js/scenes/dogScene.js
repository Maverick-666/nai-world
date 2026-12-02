import { loadImageWithRetry } from "../imgLoader.js";

/**
 * 奶狗阳光庭院草坪生态场景（Canis nailongus · NO. 09）：
 * - 实拍微缩庭院：青翠阳光短草坪 + 右侧小红顶木质狗屋（可钻进门洞探头摇尾！）+ 左下角亮黄网球（双击彩蛋）+ 米白木栅栏（月光夜色自动亮起暖黄复古串灯与萤火虫！）
 * - 6 态真实 3D 奶狗手办贴图驱动 + 原地 1:1 爆笑彩蛋：
 *   礼貌站立 (idle) / 撒欢狂奔 (run) / 吐舌哈哧摇尾 (happy) / 凌空飞扑叼飞盘 (catch) /
 *   趴地抱大骨头狂啃 (bone) / 趴小红顶狗屋门口探头卖萌 (house)
 * - 豪华双狗奴神级道具：
 *   1. 🥏 炫彩飞盘 (secondary)：点击甩出空中飞盘看奶狗凌空接住叼回；按住晃动「假扔骗狗」连骗 3 次直接破防爆笑！
 *   2. 🦴 大号奶香肉骨头 (tertiary)：投喂草坪立刻趴地抱骨头咔嚓狂啃；悬空举高逗它追跳也能触发爆笑！
 */

function createSeededRandom(seed = 9099) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

class YardHabitat {
  constructor() {
    this.bgImage = new Image();
    this.bgLoaded = false;
    loadImageWithRetry(this.bgImage, "assets/images/yard-day.webp", {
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

    this.ballHover = false;
    this.ballGlow = 0;
    this.houseHover = false;
    this.houseShake = 0;

    this.particles = [];
    const rand = createSeededRandom(9120);
    this.fireflies = Array.from({ length: 18 }, () => ({
      u: 0.08 + rand() * 0.84,
      v: 0.14 + rand() * 0.56,
      r: 1.8 + rand() * 1.6,
      phase: rand() * Math.PI * 2,
      spd: 0.4 + rand() * 0.6,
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

  /** 左下角草坪上的亮黄网球双击彩蛋热区（精准对齐 yard-day.webp） */
  getTennisBallHitCircle() {
    const p = this.uvToCanvas(0.153, 0.795);
    return { x: p.x, y: p.y, r: Math.min(this.drawRect.w, this.drawRect.h) * 0.055 };
  }

  /** 右侧小红顶木狗屋拱形门洞坐标（精准对齐 yard-day.webp） */
  getDoghouseMetrics() {
    const doorBase = this.uvToCanvas(0.793, 0.596);
    const doorW = this.drawRect.w * 0.106;
    const doorH = this.drawRect.h * 0.215;
    const entry = this.uvToCanvas(0.665, 0.695);
    return {
      cx: doorBase.x,
      floorY: doorBase.y,
      w: doorW,
      h: doorH,
      hitX: doorBase.x + this.drawRect.w * 0.025,
      hitY: doorBase.y - doorH * 0.35,
      hitR: doorW * 1.15,
      entryX: entry.x,
      entryY: entry.y,
    };
  }

  clampToLawn(x, y, canvasW, canvasH, margin = 74) {
    const uv = this.canvasToUV(x, y);
    let u = Math.max(0.14, Math.min(0.72, uv.u));
    let v = Math.max(0.61, Math.min(0.9, uv.v));
    if (Math.hypot(u - 0.153, v - 0.795) < 0.085) {
      u = Math.max(0.24, u);
    }
    const p = this.uvToCanvas(u, v);
    return {
      x: Math.max(margin, Math.min(canvasW - margin, p.x)),
      y: Math.max(canvasH * 0.58, Math.min(canvasH - 26, p.y)),
    };
  }

  spawnParticles(x, y, count = 7, mode = "grass") {
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * 0.1 - Math.random() * Math.PI * 0.8;
      const spd = 38 + Math.random() * 88;
      let color = "#88D64A";
      let text = null;
      if (mode === "happy") {
        text = Math.random() > 0.45 ? "♥" : "♪";
        color = Math.random() > 0.5 ? "#FF7E96" : "#F5B82E";
      } else if (mode === "confused") {
        text = Math.random() > 0.45 ? "?" : "!";
        color = "#FFF7E0";
      } else if (mode === "bone") {
        color = Math.random() > 0.4 ? "#FFF2D2" : "#E6CFA0";
      } else if (mode === "frisbee") {
        color = Math.random() > 0.5 ? "#FF6B4A" : "#FFD54F";
      }
      this.particles.push({
        x: x + (Math.random() - 0.5) * 30,
        y: y + (Math.random() - 0.5) * 14,
        vx: text ? (Math.random() - 0.5) * 20 : Math.cos(ang) * spd,
        vy: text ? -(30 + Math.random() * 24) : Math.sin(ang) * spd - 14,
        r: 2.3 + Math.random() * 2.2,
        age: 0,
        life: text ? 0.85 + Math.random() * 0.35 : 0.45 + Math.random() * 0.3,
        color,
        text,
      });
    }
  }

  update(dt, canvasW, canvasH) {
    this.time += dt;
    this.breezePhase = (Math.sin(this.time * 0.48) + 1) * 0.5;
    this.nightMix += (this.targetNight - this.nightMix) * Math.min(1, dt * 3.0);
    this.ballGlow += ((this.ballHover ? 1 : 0) - this.ballGlow) * Math.min(1, dt * 8);
    if (this.houseShake > 0) this.houseShake = Math.max(0, this.houseShake - dt * 3.6);

    if (this.bgLoaded && this.bgImage.naturalWidth > 0) {
      const iw = this.bgImage.naturalWidth;
      const ih = this.bgImage.naturalHeight;
      const scale = Math.max(canvasW / iw, canvasH / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      this.drawRect = {
        x: (canvasW - dw) * 0.5,
        y: (canvasH - dh) * 0.5,
        w: dw,
        h: dh,
      };
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (!p.text) p.vy += 170 * dt;
      if (p.age >= p.life) this.particles.splice(i, 1);
    }
  }

  drawBackground(ctx, canvasW, canvasH) {
    if (this.bgLoaded) {
      ctx.drawImage(this.bgImage, this.drawRect.x, this.drawRect.y, this.drawRect.w, this.drawRect.h);
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, canvasH);
      g.addColorStop(0, "#9ad1f5");
      g.addColorStop(0.5, "#8cc962");
      g.addColorStop(1, "#538e31");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, canvasW, canvasH);
    }

    // 夏夜庭院模式：深蓝暮色 + 木栅栏暖黄复古串灯 + 小狗屋门洞暖光 + 飘舞萤火虫
    if (this.nightMix > 0.01) {
      const nm = this.nightMix;
      ctx.save();
      ctx.fillStyle = `rgba(8, 20, 44, ${0.62 * nm})`;
      ctx.fillRect(0, 0, canvasW, canvasH);

      // 小狗屋门洞里透出温馨暖橘光
      const dm = this.getDoghouseMetrics();
      const houseGlow = ctx.createRadialGradient(
        dm.cx,
        dm.floorY - dm.h * 0.36,
        6,
        dm.cx,
        dm.floorY - dm.h * 0.36,
        dm.w * 2.1
      );
      houseGlow.addColorStop(0, `rgba(255, 202, 110, ${0.58 * nm})`);
      houseGlow.addColorStop(0.55, `rgba(255, 168, 72, ${0.2 * nm})`);
      houseGlow.addColorStop(1, "rgba(255, 168, 72, 0)");
      ctx.globalCompositeOperation = "screen";
      ctx.fillStyle = houseGlow;
      ctx.fillRect(0, 0, canvasW, canvasH);

      // 木栅栏上方悬挂的暖黄夏夜复古串灯（Fairy String Lights）
      ctx.globalCompositeOperation = "source-over";
      const p0 = this.uvToCanvas(0.05, 0.29);
      const p1 = this.uvToCanvas(0.38, 0.34);
      const p2 = this.uvToCanvas(0.71, 0.28);
      ctx.strokeStyle = `rgba(38, 34, 46, ${0.75 * nm})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(p1.x, p1.y, p2.x, p2.y);
      ctx.stroke();

      const bulbs = 11;
      for (let i = 0; i <= bulbs; i++) {
        const t = i / bulbs;
        const bx = (1 - t) * (1 - t) * p0.x + 2 * (1 - t) * t * p1.x + t * t * p2.x;
        const by = (1 - t) * (1 - t) * p0.y + 2 * (1 - t) * t * p1.y + t * t * p2.y + 4;
        const flicker = 0.85 + 0.15 * Math.sin(this.time * 3.2 + i * 1.4);
        const bg = ctx.createRadialGradient(bx, by, 1, bx, by, 16);
        bg.addColorStop(0, `rgba(255, 240, 178, ${0.95 * flicker * nm})`);
        bg.addColorStop(0.35, `rgba(255, 198, 86, ${0.46 * flicker * nm})`);
        bg.addColorStop(1, "rgba(255, 180, 60, 0)");
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(bx, by, 16, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(255, 250, 224, ${0.95 * nm})`;
        ctx.beginPath();
        ctx.arc(bx, by, 2.7, 0, Math.PI * 2);
        ctx.fill();
      }

      // 夏夜萤火虫
      for (const ff of this.fireflies) {
        const fx = this.uvToCanvas(ff.u + Math.sin(this.time * ff.spd + ff.phase) * 0.025, ff.v).x;
        const fy = this.uvToCanvas(ff.u, ff.v + Math.cos(this.time * ff.spd * 1.2 + ff.phase) * 0.02).y;
        const tw = 0.25 + 0.75 * Math.pow((Math.sin(this.time * 2.4 + ff.phase) + 1) * 0.5, 2);
        ctx.fillStyle = `rgba(220, 255, 128, ${0.78 * tw * nm})`;
        ctx.beginPath();
        ctx.arc(fx, fy, ff.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 网球彩蛋热区轻闪提示
    if (this.ballGlow > 0.02) {
      const bh = this.getTennisBallHitCircle();
      ctx.save();
      const gg = ctx.createRadialGradient(bh.x, bh.y, 4, bh.x, bh.y, bh.r * 1.5);
      gg.addColorStop(0, `rgba(232, 255, 96, ${0.38 * this.ballGlow})`);
      gg.addColorStop(1, "rgba(232, 255, 96, 0)");
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.arc(bh.x, bh.y, bh.r * 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 悬停小狗屋提示
    if (this.houseHover) {
      const dm = this.getDoghouseMetrics();
      ctx.save();
      const hg = ctx.createRadialGradient(dm.cx, dm.floorY - dm.h * 0.35, 8, dm.cx, dm.floorY - dm.h * 0.35, dm.w * 1.25);
      hg.addColorStop(0, "rgba(255, 236, 170, 0.25)");
      hg.addColorStop(1, "rgba(255, 236, 170, 0)");
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.arc(dm.cx, dm.floorY - dm.h * 0.35, dm.w * 1.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawForeground(ctx) {
    for (const p of this.particles) {
      const a = Math.max(0, 1 - p.age / p.life);
      ctx.save();
      ctx.globalAlpha = a;
      if (p.text) {
        ctx.font = '800 17px -apple-system, "PingFang SC", sans-serif';
        ctx.textAlign = "center";
        ctx.lineWidth = 3;
        ctx.strokeStyle = "rgba(42, 30, 14, 0.55)";
        ctx.strokeText(p.text, p.x, p.y);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

class DogEntity {
  constructor(audio, habitat) {
    this.audio = audio;
    this.habitat = habitat;

    this.sprites = {};
    this.loaded = {};
    const names = ["idle", "run", "happy", "catch", "bone", "house", "pet"];
    for (const name of names) {
      const img = new Image();
      loadImageWithRetry(img, `assets/images/dog-${name}.webp`, {
        priority: name === "idle" ? "high" : "auto",
        onLoad: () => {
          this.loaded[name] = true;
        },
      });
      this.sprites[name] = img;
    }

    this.x = 400;
    this.y = 430;
    this.facing = -1;
    this.targetX = 400;
    this.targetY = 430;

    this.scaleParam = 5;
    this.plumpParam = 5;

    // idle | run | happy | pet | catch | return | bone | house
    this.state = "idle";
    this.stateTimer = 0;
    this.idleSeconds = 0;
    this.strollTimer = 2.8;
    this.jumpZ = 0;
    this.jumpVz = 0;
    this.squash = 1;
    this.phase = 0;

    this.petMeter = 0;
    this.pantCooldown = 0;
    this.crunchCooldown = 0;
    this.wantHouseAfterRun = false;
    this.carryingFrisbee = false;
    this.frisbeeReturnX = 400;
    this.frisbeeReturnY = 460;
    this.frisbeeStartX = 400;
    this.frisbeeStartY = 560;
  }

  init(canvasW, canvasH) {
    const p = this.habitat.clampToLawn(canvasW * 0.44, canvasH * 0.74, canvasW, canvasH);
    this.x = p.x;
    this.y = p.y;
    this.targetX = p.x;
    this.targetY = p.y;
    this.facing = -1;
    this.state = "idle";
    this.idleSeconds = 0;
  }

  getDrawMetrics(canvasW) {
    const baseScale = Math.min(1.16, Math.max(0.64, canvasW / 900));
    const sizeMult = 0.78 + this.scaleParam * 0.048;
    const plumpMult = 0.88 + this.plumpParam * 0.028;
    const baseH = 200 * baseScale * sizeMult;
    return { baseScale, sizeMult, plumpMult, baseH };
  }

  hitTest(px, py, canvasW) {
    if (this.state === "house") {
      const dm = this.habitat.getDoghouseMetrics();
      return Math.hypot(px - dm.cx, py - (dm.floorY - 26)) <= dm.w * 0.85 ? "house" : null;
    }
    const { baseH } = this.getDrawMetrics(canvasW);
    const cy = this.y - baseH * 0.45 - this.jumpZ;
    const dx = px - this.x;
    const dy = py - cy;
    const rx = baseH * 0.56;
    const ry = baseH * 0.52;
    if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) > 1.2) return null;
    if (dy > baseH * 0.1) return "belly";
    return "head";
  }

  enterHouse(immediate = false) {
    const dm = this.habitat.getDoghouseMetrics();
    if (immediate) {
      this.state = "house";
      this.stateTimer = 0;
      this.x = dm.cx;
      this.y = dm.floorY;
      this.jumpZ = 0;
      this.jumpVz = 0;
      this.wantHouseAfterRun = false;
      this.habitat.houseShake = 0.85;
      this.audio.playDogBark(true);
      return;
    }
    this.wantHouseAfterRun = true;
    this.targetX = dm.entryX;
    this.targetY = dm.entryY;
    this.state = "run";
  }

  exitHouse(canvasW, canvasH, tx = null, ty = null) {
    if (this.state !== "house") return;
    const dm = this.habitat.getDoghouseMetrics();
    const p = this.habitat.clampToLawn(dm.entryX, dm.entryY, canvasW, canvasH);
    this.x = p.x;
    this.y = p.y;
    this.facing = -1;
    this.jumpZ = 16;
    this.jumpVz = 330;
    this.state = "run";
    this.habitat.houseShake = 1;
    this.audio.playDogBark(true);
    if (tx != null && ty != null) {
      const dst = this.habitat.clampToLawn(tx, ty, canvasW, canvasH);
      this.targetX = dst.x;
      this.targetY = dst.y;
      this.facing = dst.x >= this.x ? 1 : -1;
    }
  }

  update(dt, input, canvasW, canvasH, easterEgg, frisbee, bone, handBack) {
    this.phase += dt * (this.state === "run" || this.state === "catch" || this.state === "return" ? 10.6 : 7.6);
    this.pantCooldown = Math.max(0, this.pantCooldown - dt);
    this.crunchCooldown = Math.max(0, this.crunchCooldown - dt);
    this.squash += (1 - this.squash) * Math.min(1, dt * 13);

    if (this.jumpZ > 0 || this.jumpVz > 0) {
      this.jumpZ += this.jumpVz * dt;
      this.jumpVz -= 1700 * dt;
      if (this.jumpZ <= 0) {
        this.jumpZ = 0;
        this.jumpVz = 0;
        this.squash = 0.84;
      }
    }

    if (easterEgg.active) return;

    // 1. 空中或草坪上有飞盘：奶狗全速冲刺，凌空叼住（或落地捡起）后叼回主人身边！
    if (frisbee.active) {
      this.idleSeconds = 0;
      if (this.state === "house") {
        this.exitHouse(canvasW, canvasH, frisbee.landX, frisbee.landY);
      }
      const dx = frisbee.landX - this.x;
      const dy = frisbee.landY - this.y;
      const dist = Math.hypot(dx, dy);
      const discDist = Math.hypot(frisbee.x - this.x, frisbee.landY - this.y);
      this.facing = dx >= 0 ? 1 : -1;

      const caughtInAir = !frisbee.landed && discDist < 84 && frisbee.progress > 0.34 && frisbee.progress < 0.96;
      const pickedOnGrass = frisbee.landed && dist < 44;
      if (caughtInAir || pickedOnGrass) {
        frisbee.active = false;
        frisbee.landed = false;
        this.carryingFrisbee = true;
        this.frisbeeStartX = frisbee.startX;
        this.frisbeeStartY = frisbee.startY;
        const ret = this.habitat.clampToLawn(frisbee.startX, canvasH * 0.88, canvasW, canvasH);
        this.frisbeeReturnX = ret.x;
        this.frisbeeReturnY = ret.y;
        this.state = "catch";
        this.stateTimer = caughtInAir ? 0.38 : 0.16;
        this.jumpVz = caughtInAir ? 460 : 240;
        this.squash = 1.15;
        this.habitat.spawnParticles(frisbee.x, frisbee.y, 10, "frisbee");
        this.audio.playDogBark(true);
        return;
      }
      const spd = 560;
      if (dist > 8) {
        this.x += (dx / dist) * Math.min(dist, spd * dt);
        this.y += (dy / dist) * Math.min(dist, spd * dt);
      }
      this.state = "run";
      return;
    }

    // 2. 草坪上有大骨头：冲过去趴地抱骨头咔嚓狂啃！
    if (bone.active) {
      this.idleSeconds = 0;
      if (this.state === "house") {
        this.exitHouse(canvasW, canvasH, bone.x, bone.y);
      }
      const dist = Math.hypot(bone.x - this.x, bone.y - this.y);
      if (dist < 32) {
        this.state = "bone";
        this.stateTimer = 0.25;
        bone.biteLeft -= dt;
        if (this.crunchCooldown <= 0) {
          this.audio.playBoneCrunch();
          this.habitat.spawnParticles(this.x - 14, this.y - 26, 4, "bone");
          this.crunchCooldown = 0.28;
        }
        if (bone.biteLeft <= 0) {
          bone.active = false;
          this.state = "happy";
          this.stateTimer = 1.1;
          this.habitat.spawnParticles(this.x, this.y - 90, 5, "happy");
          this.audio.playDogBark(true);
        }
        return;
      }
      const spd = 430;
      this.facing = bone.x >= this.x ? 1 : -1;
      this.x += ((bone.x - this.x) / dist) * Math.min(dist, spd * dt);
      this.y += ((bone.y - this.y) / dist) * Math.min(dist, spd * dt);
      this.state = "run";
      return;
    }

    // 3. 各常规状态推进
    if (this.state === "house") {
      this.stateTimer += dt;
      return;
    }

    if (this.state === "catch") {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0 && this.jumpZ <= 0.5) {
        // 落地后直接叼着飞盘欢快跑回屏幕下方你扔出去的位置！
        this.state = "return";
      }
      return;
    }

    if (this.state === "return") {
      this.idleSeconds = 0;
      const dx = this.frisbeeReturnX - this.x;
      const dy = this.frisbeeReturnY - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 18) {
        // 跑到主人脚边，顺势把飞盘交还回屏幕下方手心里并消失！
        this.x = this.frisbeeReturnX;
        this.y = this.frisbeeReturnY;
        this.carryingFrisbee = false;
        this.state = "idle";
        this.squash = 0.92;
        this.strollTimer = 3.2 + Math.random() * 2.2;
        if (handBack) {
          const { baseH } = this.getDrawMetrics(canvasW);
          handBack.active = true;
          handBack.progress = 0;
          handBack.fromX = this.x + this.facing * baseH * 0.22;
          handBack.fromY = this.y - baseH * 0.44;
          handBack.toX = this.frisbeeStartX;
          handBack.toY = canvasH + 22;
        }
        this.habitat.spawnParticles(this.x, this.y - 68, 5, "frisbee");
        this.audio.playDogBark(true);
      } else {
        const spd = 340;
        this.facing = dx >= 0 ? 1 : -1;
        this.x += (dx / dist) * Math.min(dist, spd * dt);
        this.y += (dy / dist) * Math.min(dist, spd * dt);
      }
      return;
    }

    if (this.state === "pet" || this.state === "happy" || this.state === "bone") {
      this.stateTimer -= dt;
      if (this.state === "happy" && this.pantCooldown <= 0 && this.stateTimer > 0.2) {
        this.audio.playDogPant();
        this.pantCooldown = 0.52;
      }
      if (this.stateTimer <= 0) {
        this.state = "idle";
      }
      return;
    }

    if (this.state === "run") {
      const dx = this.targetX - this.x;
      const dy = this.targetY - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 10) {
        this.x = this.targetX;
        this.y = this.targetY;
        if (this.wantHouseAfterRun) {
          this.enterHouse(true);
        } else {
          this.state = "idle";
          this.strollTimer = 2.6 + Math.random() * 2.5;
        }
      } else {
        const spd = 320;
        this.facing = dx >= 0 ? 1 : -1;
        this.x += (dx / dist) * Math.min(dist, spd * dt);
        this.y += (dy / dist) * Math.min(dist, spd * dt);
      }
      return;
    }

    // idle 自然庭院巡逻、偶尔乖巧坐姿卖萌或钻进小红顶狗屋探头
    this.idleSeconds += dt;
    this.strollTimer -= dt;
    if (this.idleSeconds > 11 && Math.random() < 0.55) {
      this.idleSeconds = 0;
      this.enterHouse(false);
    } else if (this.strollTimer <= 0) {
      const roll = Math.random();
      if (roll < 0.16) {
        this.state = "pet";
        this.stateTimer = 1.25;
      } else if (roll < 0.3) {
        this.state = "happy";
        this.stateTimer = 1.1;
      } else if (roll < 0.48) {
        this.enterHouse(false);
      } else {
        const next = this.habitat.clampToLawn(
          canvasW * (0.24 + Math.random() * 0.42),
          canvasH * (0.64 + Math.random() * 0.22),
          canvasW,
          canvasH
        );
        this.targetX = next.x;
        this.targetY = next.y;
        this.state = "run";
      }
      this.strollTimer = 2.8 + Math.random() * 3.0;
    }
  }

  draw(ctx, canvasW, isNight) {
    // 1. 趴在小红顶木狗屋门洞内探头偷看（严丝合缝贴合拱形门底！）
    if (this.state === "house") {
      const img = this.loaded.house ? this.sprites.house : this.sprites.idle;
      if (!img) return;
      const dm = this.habitat.getDoghouseMetrics();
      const bob = Math.sin(this.phase * 0.52) * 2.6;
      const shakeX = this.habitat.houseShake > 0 ? Math.sin(this.phase * 6) * 3.5 * this.habitat.houseShake : 0;
      const drawW = dm.w * (0.98 + this.scaleParam * 0.025);
      const drawH = drawW * (img.naturalHeight / img.naturalWidth);

      ctx.save();
      ctx.translate(dm.cx + shakeX, dm.floorY + bob - 4);
      ctx.shadowColor = "rgba(28, 16, 6, 0.48)";
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 4;
      ctx.drawImage(img, -drawW * 0.5, -drawH * 0.94, drawW, drawH);
      ctx.restore();
      return;
    }

    // 2. 草坪常规 6 态绘制（return 叼飞盘回奔复用凌空叼飞盘 3D 贴图，视觉一气呵成！）
    const spriteKey = this.state === "return" ? "catch" : this.state;
    const pose = this.loaded[spriteKey] ? spriteKey : "idle";
    const img = this.sprites[pose];
    if (!img || !this.loaded[pose]) return;

    const { plumpMult, baseH } = this.getDrawMetrics(canvasW);
    let poseScale = 1;
    if (pose === "bone") poseScale = 0.64;
    else if (pose === "catch") poseScale = 0.94;
    else if (pose === "run") poseScale = 0.94;
    else if (pose === "pet") poseScale = 0.96;
    else if (pose === "happy") poseScale = 0.98;

    const drawH = baseH * poseScale;
    const drawW = drawH * (img.naturalWidth / img.naturalHeight);

    const naturalFacing = pose === "run" || pose === "catch" ? 1 : -1;
    const flipX = pose === "happy" || pose === "pet" ? 1 : this.facing === naturalFacing ? 1 : -1;

    const breath = 1 + Math.sin(this.phase * 0.55) * 0.018;
    const runBob = this.state === "run" || this.state === "return" ? Math.abs(Math.sin(this.phase * 2.5)) * 12 : 0;
    const happyWiggle = pose === "happy" ? Math.sin(this.phase * 2.4) * 0.055 : 0;
    const petWiggle = pose === "pet" ? Math.sin(this.phase * 1.65) * 0.042 : 0;
    const boneChew = pose === "bone" ? Math.sin(this.phase * 4.2) * 0.035 : 0;

    ctx.save();
    const shScale = Math.max(0.42, 1 - this.jumpZ / 240);
    const sg = ctx.createRadialGradient(this.x, this.y + 4, 8, this.x, this.y + 4, drawW * 0.44 * shScale);
    sg.addColorStop(0, isNight ? "rgba(6, 12, 22, 0.56)" : "rgba(32, 62, 16, 0.36)");
    sg.addColorStop(1, "rgba(32, 62, 16, 0)");
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + 4, drawW * 0.44 * shScale, drawW * 0.14 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(this.x, this.y - this.jumpZ - runBob);
    ctx.rotate(happyWiggle + petWiggle + boneChew);
    ctx.scale(flipX * plumpMult * (2 - this.squash), this.squash * breath);
    ctx.drawImage(img, -drawW * 0.5, -drawH * 0.92, drawW, drawH);
    ctx.restore();
  }
}

export class DogScene {
  constructor(audio) {
    this.audio = audio;
    this.habitat = new YardHabitat();
    this.dog = new DogEntity(audio, this.habitat);

    // 飞盘抛投状态 + 交还动画 + 「假扔骗狗」计数器
    this.frisbee = {
      active: false,
      landed: false,
      landedAge: 0,
      startX: 0,
      startY: 0,
      landX: 0,
      landY: 0,
      x: 0,
      y: 0,
      groundY: 0,
      progress: 0,
    };
    this.handBack = { active: false, fromX: 0, fromY: 0, toX: 0, toY: 0, progress: 0 };
    this.fakeThrowEnergy = 0;
    this.fakeThrowCount = 0;
    this.holdStartTime = 0;
    this.lastBallClick = 0;
    this._lastCanvasH = 560;

    // 草坪上的大骨头
    this.bone = { active: false, x: 400, y: 440, biteLeft: 0 };

    this.meta = {
      id: "dog",
      name: "奶狗",
      latin: "Canis nailongus",
      tag: "NAI FIELD GUIDE · NO. 09",
      desc: "庭院草坪上憨态可掬的黄金垂耳小土狗，拥有标志性橄榄褐大垂耳与礼貌微笑，一见飞盘和大骨头立刻原形毕露。",
      tips: [
        { label: "✋ 轻抚撸狗：", text: "揉脑门和大垂耳会立刻乖巧坐起来揣手卖萌；猛挠肚子会触发惊喜破功！" },
        { label: "🏡 小红顶狗屋：", text: "点击右侧小红顶木狗屋（或发呆一会），奶狗会钻进去趴门口探头摇尾！" },
        { label: "🥏 飞盘抛接/骗狗：", text: "轻点草坪甩出飞盘，奶狗会冲刺叼住再一路叼回交还到你手里！按住空中晃动「假扔骗狗」连骗 3 次直接破防爆笑！" },
        { label: "🦴 奶香大骨头：", text: "投喂草坪立刻趴地抱大骨头咔嚓狂啃，吃完意犹未尽吐舌哈哧；按住举高逗它也能解锁爆笑！" },
      ],
      warn: "景观奇遇：点击左下角亮黄网球会咚咚弹跳飞进草坪让奶狗追扑；用飞盘「假扔骗狗」或猛挠肚子可触发破防爆笑。",
      secondaryToolLabel: "炫彩飞盘抛接模式",
      secondaryToolTitle: "炫彩飞盘（轻点甩出 / 按住假扔骗狗）",
      tertiaryToolLabel: "大号奶香肉骨头模式",
      tertiaryToolTitle: "奶香大骨头（点击投喂 / 悬空逗狗）",
      sizeTitle: "奶狗体格",
      scaleLabel: "体型",
      plumpLabel: "憨厚",
      dayTag: "阳光后院",
      nightTag: "夏夜串灯",
      photoCaption: "阳光绿草坪上的黄金垂耳奶狗",
      photoLaughCaption: "假扔被骗 · 破防爆笑名场面",
    };
  }

  init(canvasW, canvasH) {
    this._lastCanvasH = canvasH;
    this.habitat.update(0.016, canvasW, canvasH);
    this.dog.init(canvasW, canvasH);
  }

  onResize(prevW, prevH, newW, newH) {
    if (prevW > 0 && prevH > 0) {
      this.dog.x = (this.dog.x / prevW) * newW;
      this.dog.y = (this.dog.y / prevH) * newH;
    }
    this.habitat.update(0.016, newW, newH);
    if (this.dog.state !== "house") {
      const p = this.habitat.clampToLawn(this.dog.x, this.dog.y, newW, newH);
      this.dog.x = p.x;
      this.dog.y = p.y;
    }
  }

  setNightMode(isNight) {
    this.habitat.setNightMode(isNight);
  }

  getSizeParams() {
    return { scale: this.dog.scaleParam, plump: this.dog.plumpParam };
  }

  setSizeParams(scale, plump) {
    this.dog.scaleParam = scale;
    this.dog.plumpParam = plump;
  }

  onToolChange() {
    this.fakeThrowEnergy = 0;
  }

  isHoveringEasterHotspot() {
    return this.habitat.ballHover || this.habitat.houseHover;
  }

  getAmbienceMetric() {
    return this.habitat.breezePhase;
  }

  _launchFrisbee(toX, toY, canvasW, canvasH) {
    const land = this.habitat.clampToLawn(toX, Math.max(canvasH * 0.62, toY), canvasW, canvasH);
    // 第一人称本人出手视角：从屏幕下方略偏手位甩向草坪深处！
    const startX = Math.max(
      canvasW * 0.24,
      Math.min(canvasW * 0.76, canvasW * 0.5 + (land.x - canvasW * 0.5) * 0.28)
    );
    const startY = canvasH + 28;
    this.handBack.active = false;
    this.frisbee = {
      active: true,
      landed: false,
      landedAge: 0,
      startX,
      startY,
      landX: land.x,
      landY: land.y,
      x: startX,
      y: startY,
      groundY: startY,
      progress: 0,
    };
    this.audio.playFrisbeeThrow();
  }

  onPointerDown(p, input, canvasW, canvasH, easterEgg, propShow) {
    // 1. 点击左下角亮黄网球：网球咚咚弹跳飞进草坪，奶狗全速冲刺满院子扑球！
    const bh = this.habitat.getTennisBallHitCircle();
    if (Math.hypot(p.x - bh.x, p.y - bh.y) <= bh.r * 1.2) {
      if (easterEgg.active) return;
      if (this.dog.state === "house") this.dog.exitHouse(canvasW, canvasH);
      const res = propShow?.trigger("dog", bh.x, bh.y, canvasW, canvasH, {
        x: this.dog.x,
        y: this.dog.y,
      });
      this.habitat.spawnParticles(bh.x, bh.y - 6, 8, "grass");
      this.audio.playDogBark(true);
      if (res) {
        const dst = this.habitat.clampToLawn(res.focusX, res.focusY, canvasW, canvasH);
        this.dog.targetX = dst.x;
        this.dog.targetY = dst.y;
        this.dog.wantHouseAfterRun = false;
        this.dog.state = "run";
        this.dog.jumpVz = 310;
        this.dog.idleSeconds = 0;
      }
      return;
    }

    // 2. 点击右侧小红顶狗屋：钻进去探头或冲出来！
    const dm = this.habitat.getDoghouseMetrics();
    if (input.tool === "primary" && Math.hypot(p.x - dm.hitX, p.y - dm.hitY) <= dm.hitR) {
      if (this.dog.state === "house") {
        this.dog.exitHouse(canvasW, canvasH, canvasW * 0.44, canvasH * 0.74);
      } else {
        this.dog.enterHouse(false);
        this.audio.playDogBark(true);
      }
      return;
    }

    // 3. 手掌抚摸模式
    if (input.tool === "primary") {
      const zone = this.dog.hitTest(p.x, p.y, canvasW);
      if (zone === "house") {
        this.habitat.houseShake = 0.85;
        this.habitat.spawnParticles(dm.cx, dm.floorY - 38, 4, "happy");
        this.audio.playDogBark(true);
        return;
      }
      if (zone === "head" || zone === "belly") {
        this.dog.idleSeconds = 0;
        this.dog.state = "pet";
        this.dog.stateTimer = 1.35;
        this.dog.squash = 0.9;
        this.habitat.spawnParticles(this.dog.x, this.dog.y - 96, 4, "happy");
        this.audio.playDogBark(true);
        if (zone === "belly") {
          easterEgg.addProvocation(26, this.dog.x, this.dog.y - 24);
        }
        return;
      }

      if (this.dog.state === "house") {
        this.dog.exitHouse(canvasW, canvasH, p.x, p.y);
      } else {
        const dst = this.habitat.clampToLawn(p.x, p.y, canvasW, canvasH);
        this.dog.targetX = dst.x;
        this.dog.targetY = dst.y;
        this.dog.wantHouseAfterRun = false;
        this.dog.state = "run";
        this.dog.idleSeconds = 0;
      }
      return;
    }

    // 4. 炫彩飞盘模式：记录按下时间（轻点抛出；按住乱晃触发“假扔骗狗”！）
    if (input.tool === "secondary") {
      this.holdStartTime = performance.now();
      this.fakeThrowEnergy = 0;
      if (!this.frisbee.active && this.dog.state !== "catch" && this.dog.state !== "return" && !this.handBack.active) {
        this._launchFrisbee(p.x, p.y, canvasW, canvasH);
      }
      return;
    }

    // 5. 大骨头模式：投喂草坪立刻开啃
    if (input.tool === "tertiary") {
      const dst = this.habitat.clampToLawn(p.x, p.y, canvasW, canvasH);
      this.bone = { active: true, x: dst.x, y: dst.y, biteLeft: 1.7 };
      this.habitat.spawnParticles(dst.x, dst.y, 6, "bone");
      this.audio.playDogBark(true);
    }
  }

  onPointerMove(p, input, canvasW, canvasH, dist, easterEgg) {
    const bh = this.habitat.getTennisBallHitCircle();
    this.habitat.ballHover = Math.hypot(p.x - bh.x, p.y - bh.y) <= bh.r * 1.2;
    const dm = this.habitat.getDoghouseMetrics();
    this.habitat.houseHover = Math.hypot(p.x - dm.hitX, p.y - dm.hitY) <= dm.hitR;

    if (input.tool === "primary" && input.down && dist > 2) {
      const zone = this.dog.hitTest(p.x, p.y, canvasW);
      if (zone === "head" || zone === "belly") {
        this.dog.idleSeconds = 0;
        this.dog.state = "pet";
        this.dog.stateTimer = 1.0;
        this.dog.petMeter += dist * 0.016;
        if (this.dog.petMeter > 1.3) {
          this.dog.petMeter = 0;
          this.habitat.spawnParticles(this.dog.x, this.dog.y - 98, 2, "happy");
          if (zone === "belly") {
            easterEgg.addProvocation(24, this.dog.x, this.dog.y - 24);
          }
        }
      }
    }

    // 飞盘按住不松手大幅来回晃动 -> 经典「假扔骗狗」让奶狗原地懵圈破防爆笑！
    if (input.tool === "secondary" && input.down && dist > 8) {
      this.frisbee.active = false;
      this.frisbee.landed = false;
      this.dog.facing = p.x >= this.dog.x ? 1 : -1;
      this.fakeThrowEnergy += dist * 0.012;
      if (this.fakeThrowEnergy > 2.4) {
        this.fakeThrowEnergy = 0;
        this.fakeThrowCount += 1;
        this.dog.jumpVz = 260;
        this.habitat.spawnParticles(this.dog.x, this.dog.y - 105, 3, "confused");
        this.audio.playDogBark(false);
        if (this.dog.state === "house") this.dog.exitHouse(canvasW, canvasH);
        easterEgg.addProvocation(38, this.dog.x, this.dog.y - 24);
      }
    }

    // 骨头按住悬空晃动逗狗
    if (input.tool === "tertiary" && input.down && dist > 8) {
      this.dog.facing = p.x >= this.dog.x ? 1 : -1;
      if (Math.hypot(p.x - this.dog.x, p.y - (this.dog.y - 80)) < 220) {
        easterEgg.addProvocation(dist * 0.14, this.dog.x, this.dog.y - 24);
      }
    }
  }

  onKeyAction(canvasW, easterEgg) {
    const ch = this._lastCanvasH || 560;
    this._launchFrisbee(canvasW * (0.28 + Math.random() * 0.42), ch * 0.72, canvasW, ch);
    easterEgg.addProvocation(20, this.dog.x, this.dog.y - 24);
  }

  update(dt, input, canvasW, canvasH, isNight, easterEgg) {
    this._lastCanvasH = canvasH;
    this.habitat.update(dt, canvasW, canvasH);

    // 推进第一人称近大远小的飞盘弧线（由屏幕下方甩向草坪深处；若落地未凌空接住则停在草坪等奶狗捡回）
    if (this.frisbee.active) {
      if (!this.frisbee.landed) {
        this.frisbee.progress += dt * 1.48;
        const t = Math.min(1, this.frisbee.progress);
        const easeT = 1 - Math.pow(1 - t, 1.55);
        this.frisbee.x = this.frisbee.startX + (this.frisbee.landX - this.frisbee.startX) * easeT;
        const linearY = this.frisbee.startY + (this.frisbee.landY - this.frisbee.startY) * easeT;
        this.frisbee.groundY = linearY;
        this.frisbee.y = linearY - Math.sin(t * Math.PI) * 145;
        if (t >= 1) {
          this.frisbee.landed = true;
          this.frisbee.landedAge = 0;
          this.frisbee.x = this.frisbee.landX;
          this.frisbee.y = this.frisbee.landY - 5;
          this.frisbee.groundY = this.frisbee.landY;
          this.habitat.spawnParticles(this.frisbee.landX, this.frisbee.landY, 5, "grass");
        }
      } else {
        this.frisbee.landedAge += dt;
        if (this.frisbee.landedAge > 3.2) {
          this.frisbee.active = false;
          this.frisbee.landed = false;
        }
      }
    }

    // 推进飞盘从奶狗嘴边交还到屏幕下方手心的顺势消失动画
    if (this.handBack.active) {
      this.handBack.progress += dt * 2.8;
      if (this.handBack.progress >= 1) {
        this.handBack.active = false;
      }
    }

    this.dog.update(dt, input, canvasW, canvasH, easterEgg, this.frisbee, this.bone, this.handBack);
  }

  drawBackground(ctx, canvasW, canvasH) {
    this.habitat.drawBackground(ctx, canvasW, canvasH);
  }

  drawEntity(ctx, canvasW) {
    const { baseH } = this.dog.getDrawMetrics(canvasW);
    // 与 dog-catch.webp 嘴里叼着的 3D 飞盘保持 1:1 统一真实尺寸
    const frisbeeWorldScale = (baseH / 200) * 1.32;

    // 绘制草坪上待啃的奶油大骨头
    if (this.bone.active && this.dog.state !== "bone") {
      this._drawBoneIcon(ctx, this.bone.x, this.bone.y - 6, 1.0);
    }

    // 若飞盘已经落地停在草坪上，画在奶狗下方等待被捡起（统一正常尺寸）
    if (this.frisbee.active && this.frisbee.landed) {
      this._drawFrisbeeDisc(ctx, this.frisbee.x, this.frisbee.y, frisbeeWorldScale, 0);
    }

    this.dog.draw(ctx, canvasW, this.habitat.nightMix > 0.45);

    // 绘制空中旋转飞行的珊瑚橙飞盘（全程统一正常尺寸 + 地面动态投影）
    if (this.frisbee.active && !this.frisbee.landed) {
      const t = Math.min(1, this.frisbee.progress);
      ctx.save();
      ctx.fillStyle = `rgba(26, 48, 12, ${0.14 + 0.16 * t})`;
      ctx.beginPath();
      ctx.ellipse(
        this.frisbee.x,
        this.frisbee.groundY,
        28 * frisbeeWorldScale,
        8.5 * frisbeeWorldScale,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.restore();
      this._drawFrisbeeDisc(ctx, this.frisbee.x, this.frisbee.y, frisbeeWorldScale, this.habitat.time * 15);
    }

    // 绘制奶狗跑回来后，飞盘顺势落回屏幕下方手心并淡出消失的交还动画（保持同一正常尺寸）
    if (this.handBack.active) {
      const t = Math.min(1, this.handBack.progress);
      const ease = t * t;
      const hx = this.handBack.fromX + (this.handBack.toX - this.handBack.fromX) * ease;
      const hy = this.handBack.fromY + (this.handBack.toY - this.handBack.fromY) * ease - Math.sin(t * Math.PI) * 26;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t * t);
      this._drawFrisbeeDisc(ctx, hx, hy, frisbeeWorldScale, t * 5);
      ctx.restore();
    }
  }

  drawForeground(ctx) {
    this.habitat.drawForeground(ctx);
  }

  _drawFrisbeeDisc(ctx, x, y, scale = 1, spin = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.rotate(Math.sin(spin) * 0.14);

    // 飞盘外圈阴影与亮珊瑚橙塑料质感
    ctx.shadowColor = "rgba(38, 20, 10, 0.28)";
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 5;

    ctx.fillStyle = "#FF6542";
    ctx.beginPath();
    ctx.ellipse(0, 0, 32, 12.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowColor = "transparent";
    ctx.fillStyle = "#FF8464";
    ctx.beginPath();
    ctx.ellipse(0, -1.5, 24, 8.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(255, 245, 228, 0.72)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, -1.5, 16, 4.8, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  _drawBoneIcon(ctx, x, y, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.rotate(-0.18);
    ctx.shadowColor = "rgba(42, 30, 16, 0.3)";
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = "#FFF4D8";
    ctx.strokeStyle = "#C9B080";
    ctx.lineWidth = 1.8;

    ctx.beginPath();
    ctx.roundRect(-20, -6.5, 40, 13, 6);
    ctx.fill();
    ctx.stroke();

    const knobs = [
      [-20, -6],
      [-20, 6],
      [20, -6],
      [20, 6],
    ];
    for (const [kx, ky] of knobs) {
      ctx.beginPath();
      ctx.arc(kx, ky, 7.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // 抹平内部接缝线
    ctx.fillRect(-19, -5.2, 38, 10.4);
    ctx.restore();
  }

  drawSecondaryCursor(ctx, input) {
    // 飞盘已出手在空中、正被奶狗叼回、或正在交还手心时，隐藏手里多余的第二个飞盘光标
    if (this.frisbee.active || this.dog.state === "catch" || this.dog.state === "return" || this.handBack.active) {
      return;
    }
    this._drawFrisbeeDisc(ctx, input.x, input.y, 0.84, this.habitat.time * 4);
  }

  drawTertiaryCursor(ctx, input) {
    this._drawBoneIcon(ctx, input.x, input.y, 0.96);
  }
}
