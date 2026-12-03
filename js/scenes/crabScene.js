import { BeachHabitat } from "./crabHabitat.js?v=2.1.3";
import { NaiCrab } from "./crabEntity.js?v=2.5.0";
import { viewport } from "../viewport.js?v=2.5.0";

/**
 * 奶蟹潮间带生态场景适配器（动态移动争夺木棍 + 屏幕振动 + 右上→左下全屏大海啸螺旋撞飞 + 3 秒后爬回）
 */
export class CrabScene {
  constructor(audio) {
    this.id = "crab";
    this.audio = audio;
    if (audio?.preloadAudioClip) audio.preloadAudioClip("assets/audio/crab-scream.mp3");
    this.habitat = new BeachHabitat();
    this.crab = new NaiCrab(this.habitat, audio);
    this.lastShellTap = 0;
    this._lastCanvasW = 960;
    this._lastCanvasH = 600;

    this.tsunami = {
      active: false,
      progress: 0, // 0..0.55 右上→左下席卷全屏 -> 0.55..1.0 全屏海浪退潮回右上角
      hitCrab: false,
      spray: [],
      foamSeeds: Array.from({ length: 24 }, (_, i) => ({
        u: i / 23,
        phase: Math.random() * Math.PI * 2,
        amp: 16 + Math.random() * 26,
        r: 22 + Math.random() * 34,
      })),
    };

    this.meta = {
      tag: "NAI FIELD GUIDE · NO. 01",
      name: "奶蟹",
      latin: "Cancer nailongus",
      desc: "栖息于亚热带潮间带细沙滩。表壳呈磨砂奶油黄，性情温吞却自带反差萌。",
      tips: [
        { label: "轻抚 / 点沙：", text: "按住揉搓蟹背软胶回弹吐泡泡；点空沙滩看它横着跑出双排脚印；连续快戳 4 下受惊钻沙偷看。" },
        { label: "小树枝逗钳：", text: "切到树枝工具凑近会高举双钳，按住贴近钳口咔哒夹住就能和它满沙滩争夺木棍！" },
        { label: "月光夜潮：", text: "点右上角月亮切夜晚，奶蟹会变困爱钻沙打盹。" },
      ],
      warn: "",
      sizeTitle: "奶蟹体格",
      scaleLabel: "体长",
      plumpLabel: "肥美",
      secondaryToolLabel: "海边小树枝逗蟹模式",
      secondaryToolTitle: "小树枝逗钳",
      photoCaption: "奶蟹 Cancer nailongus · 潮间带自然生态",
      photoLaughCaption: "奶蟹 · 罕见第四面墙破功实录",
      dayTag: "SUNLIT TIDE",
      nightTag: "MOONLIGHT TIDE",
    };
  }

  init(w, h) {
    this._lastCanvasW = w;
    this._lastCanvasH = h;
    this.crab.setPosition(w * 0.49, h * 0.62);
  }

  onResize(prevW, prevH, w, h) {
    this._lastCanvasW = w;
    this._lastCanvasH = h;
    if (prevW > 0 && prevH > 0) {
      this.crab.setPosition((this.crab.x / prevW) * w, (this.crab.y / prevH) * h);
    }
  }

  setNightMode(isNight) {
    this.habitat.setNightMode(isNight);
  }

  setSizeParams(scaleLevel, plumpLevel) {
    this.crab.sizeLevel = scaleLevel;
    this.crab.plumpLevel = plumpLevel;
  }

  getSizeParams() {
    return { scale: this.crab.sizeLevel, plump: this.crab.plumpLevel };
  }

  onToolChange(tool) {
    if (tool !== "secondary") {
      this.crab.releasePinch(false);
    }
  }

  getEntityPosition() {
    return { x: this.crab.x, y: this.crab.y };
  }

  isHoveringEasterHotspot() {
    return false;
  }

  getAmbienceMetric() {
    return this.habitat.waveSurge;
  }

  /** PC + 手机通用屏幕震动：争夺木棍角力微振 + 大海啸袭来强烈震感！ */
  getExtraCameraShake() {
    if (this.tsunami.active) {
      const p = this.tsunami.progress;
      const env = Math.sin(Math.min(1, p) * Math.PI);
      const amp = 11.5 * env;
      return {
        x: (Math.random() - 0.5) * 2 * amp,
        y: (Math.random() - 0.5) * 2 * amp,
      };
    }
    if (this.crab.state === "pinched" && this.crab.tugTracking) {
      const prog = this.crab.tugProgress || 0;
      const amp = 2.0 + prog * 4.2;
      return {
        x: (Math.random() - 0.5) * 2 * amp,
        y: (Math.random() - 0.5) * 2 * amp,
      };
    }
    return { x: 0, y: 0 };
  }

  spawnEasterBurst(x, y, isStart) {
    this.habitat.spawnSandBurst(x, y, isStart ? 24 : 18, isStart ? 1.35 : 1.0);
    if (!isStart) {
      this.audio.playSandShuffle(0.24);
    }
  }

  _startTsunami(canvasW, canvasH) {
    this.tsunami.active = true;
    this.tsunami.progress = 0;
    this.tsunami.hitCrab = false;
    this.tsunami.spray = [];
    if (this.audio.playTsunamiRoar) {
      this.audio.playTsunamiRoar();
    }
    try {
      if (typeof navigator !== "undefined" && navigator.vibrate) {
        navigator.vibrate([50, 30, 110]);
      }
    } catch {
      // ignore
    }
  }

  onPointerDown(p, input, canvasW, canvasH, easterEgg) {
    if (easterEgg.active) return;
    if (
      this.crab.state === "tsunamiSpin" ||
      this.crab.state === "tsunamiAway" ||
      this.crab.state === "climbingBack"
    ) {
      return;
    }

    if (input.tool === "primary") {
      if (this.crab.hitTestBody(p.x, p.y, canvasW)) {
        const gain = this.crab.onPoke(p.x, p.y, canvasW, this.crab.recentPokes.length >= 2);
        easterEgg.addProvocation(gain, this.crab.x, this.crab.y, (bx, by, start) =>
          this.spawnEasterBurst(bx, by, start)
        );
      } else {
        this.habitat.addFootprint(p.x, p.y, 4.5, 0.22);
        this.crab.investigatePoint(p.x, p.y, canvasW, canvasH);
      }
    } else if (input.tool === "secondary") {
      // 小树枝按下靠近大钳或蟹身直接夹住，开始动态追着争夺木棍！
      const leftTip = this.crab.getClawTip(-1, canvasW);
      const rightTip = this.crab.getClawTip(1, canvasW);
      const dL = Math.hypot(p.x - leftTip.x, p.y - leftTip.y);
      const dR = Math.hypot(p.x - rightTip.x, p.y - rightTip.y);
      const distToCrab = Math.hypot(p.x - this.crab.x, p.y - this.crab.y);
      const hitM = viewport.hitMult(input.isTouch);
      if (
        this.crab.state !== "burrowed" &&
        this.crab.state !== "burrowing" &&
        (dL < leftTip.r * 1.55 * hitM || dR < rightTip.r * 1.55 * hitM || distToCrab < 130 * this.crab.getScale(canvasW) * hitM)
      ) {
        this.crab.pinchSide = dL <= dR ? -1 : 1;
        this.crab.state = "pinched";
        this.crab.stateTimer = 0;
        this.crab.tugDuration = 0;
        this.crab.tugProgress = 0;
        this.crab.tugTracking = true;
        this.crab.tugWanderX = null;
        this.audio.playClack();
        this.crab.squishVx -= 2.2;
        this.crab.squishVy += 2.0;
        this.habitat.spawnSandBurst(this.crab.x, this.crab.y + 20, 8, 0.9);
      } else if (this.crab.hitTestBody(p.x, p.y, canvasW)) {
        const gain = this.crab.onPoke(p.x, p.y, canvasW, true);
        easterEgg.addProvocation(gain * 1.15, this.crab.x, this.crab.y, (bx, by, start) =>
          this.spawnEasterBurst(bx, by, start)
        );
      }
    }
  }

  onPointerMove(p, input, canvasW, canvasH, dist, easterEgg) {
    if (input.down && !easterEgg.active) {
      const onBody = this.crab.hitTestBody(p.x, p.y, canvasW);
      if (
        !onBody &&
        this.crab.state !== "pinched" &&
        this.crab.state !== "tsunamiSpin" &&
        this.crab.state !== "tsunamiAway" &&
        dist > 2.5
      ) {
        this.habitat.addSandTrail(
          input.lastX,
          input.lastY,
          p.x,
          p.y,
          input.tool === "secondary" ? 5.5 : 11,
          0.17
        );
        if (input.tool === "primary" && Math.random() < 0.08) {
          this.crab.investigatePoint(p.x, p.y, canvasW, canvasH);
        }
      }
    }
  }

  onKeyAction(canvasW, easterEgg) {
    if (!easterEgg.active && this.crab.state !== "tsunamiAway" && this.crab.state !== "tsunamiSpin") {
      const gain = this.crab.onPoke(this.crab.x, this.crab.y, canvasW, false);
      easterEgg.addProvocation(gain, this.crab.x, this.crab.y, (bx, by, start) =>
        this.spawnEasterBurst(bx, by, start)
      );
    }
  }

  update(dt, input, canvasW, canvasH, isNight, easterEgg, propShow) {
    this._lastCanvasW = canvasW;
    this._lastCanvasH = canvasH;
    this.habitat.update(dt, input.x, input.y);

    // 更新右上→左下「覆盖全屏」大海啸推进 + 退潮 + 撞飞奶蟹瞬间螺旋出屏！
    if (this.tsunami.active) {
      this.tsunami.progress += dt * 0.44;
      const p = this.tsunami.progress;

      // 沿右上→左下主轴方向向量 (dirX, dirY) 计算覆盖整张画布的波前推进量 surge (0..1..0)
      // 0..0.54 快速冲垮全屏（完全淹没左下角），0.54..0.68 峰值翻涌，0.68..1.08 顺势退回右上角海域
      let surge = 0;
      if (p < 0.54) {
        const k = p / 0.54;
        surge = 1 - Math.pow(1 - k, 2.0);
      } else if (p < 0.68) {
        surge = 1.04;
      } else {
        const k = Math.min(1, (p - 0.68) / 0.4);
        surge = 1.04 * (1 - k * k);
      }
      this.tsunami.surge = surge;

      const diag = Math.hypot(canvasW, canvasH);
      const dirX = -canvasW / diag;
      const dirY = canvasH / diag;
      const perpX = -dirY;
      const perpY = dirX;
      // 波前中心点：从右上角外侧 (canvasW*1.12, -canvasH*0.12) 一路横推至左下角外侧 (-canvasW*0.18, canvasH*1.18)
      const frontX = canvasW * 1.12 + dirX * (diag * 1.38 * surge);
      const frontY = -canvasH * 0.12 + dirY * (diag * 1.38 * surge);

      // 推进阶段沿整条全屏浪峰持续喷溅漫天白沫与高速水珠
      if (p < 0.58) {
        for (let i = 0; i < 6; i++) {
          const along = (Math.random() - 0.5) * diag * 1.25;
          const sx = frontX + perpX * along;
          const sy = frontY + perpY * along;
          this.tsunami.spray.push({
            x: sx,
            y: sy,
            vx: dirX * (220 + Math.random() * 280) + (Math.random() - 0.5) * 90,
            vy: dirY * (220 + Math.random() * 280) - 90 - Math.random() * 80,
            r: 3 + Math.random() * 6.5,
            age: 0,
            life: 0.42 + Math.random() * 0.46,
            color: Math.random() > 0.28 ? "rgba(255,255,255,0.92)" : "rgba(150,244,252,0.86)",
          });
        }
      }

      // 精准全屏斜向波前碰撞检测：可见白沫浪峰一撞上奶蟹的瞬间同步触发尖叫与螺旋撞飞！
      if (!this.tsunami.hitCrab && p < 0.6 && this.crab.state !== "tsunamiSpin" && this.crab.state !== "tsunamiAway") {
        const frontProj = frontX * dirX + frontY * dirY + 64;
        const crabProj = this.crab.x * dirX + this.crab.y * dirY;
        if (frontProj >= crabProj) {
          this.tsunami.hitCrab = true;
          const hitX = this.crab.x;
          const hitY = this.crab.y;
          if (this.audio.playCrabScream) this.audio.playCrabScream();
          this.crab.launchByTsunami(canvasW, canvasH);
          propShow?.trigger("crab", hitX, hitY, canvasW, canvasH, { force: true });
          for (let i = 0; i < 32; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 110 + Math.random() * 280;
            this.tsunami.spray.push({
              x: hitX,
              y: hitY,
              vx: Math.cos(ang) * spd + dirX * 180,
              vy: Math.sin(ang) * spd + dirY * 120 - 80,
              r: 3.5 + Math.random() * 7,
              age: 0,
              life: 0.55 + Math.random() * 0.5,
              color: i % 2 === 0 ? "rgba(255,255,255,0.96)" : "rgba(128,238,248,0.9)",
            });
          }
          try {
            if (typeof navigator !== "undefined" && navigator.vibrate) {
              navigator.vibrate([80, 30, 140]);
            }
          } catch {
            // ignore
          }
        }
      }

      for (let i = this.tsunami.spray.length - 1; i >= 0; i--) {
        const sp = this.tsunami.spray[i];
        sp.age += dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 320 * dt;
        if (sp.age >= sp.life) this.tsunami.spray.splice(i, 1);
      }

      if (this.tsunami.progress >= 1.1 && this.tsunami.spray.length === 0) {
        this.tsunami.active = false;
      }
    }

    if (!easterEgg.active) {
      const mappedInput = {
        ...input,
        tool: input.tool === "secondary" ? "stick" : "hand",
      };
      const provGain = this.crab.update(
        dt,
        mappedInput,
        canvasW,
        canvasH,
        isNight,
        easterEgg.getSuspicionLevel()
      );
      if (this.crab.tsunamiTriggerReady) {
        this.crab.tsunamiTriggerReady = false;
        this._startTsunami(canvasW, canvasH);
      }
      if (provGain > 0) {
        easterEgg.addProvocation(provGain, this.crab.x, this.crab.y, (bx, by, start) =>
          this.spawnEasterBurst(bx, by, start)
        );
      }
    }
  }

  drawBackground(ctx, w, h) {
    this.habitat.drawBackground(ctx, w, h);
  }

  drawEntity(ctx, w) {
    this.crab.draw(ctx, w);

    // 争夺木棍期间：在奶蟹头顶绘一条利落精致的拔河角力进度条（跟住奶蟹续条，脱开暂停！）
    if (this.crab.state === "pinched" && (this.crab.tugProgress || 0) > 0.01) {
      const prog = Math.min(1, this.crab.tugProgress || 0);
      const barW = 84;
      const barH = 7;
      const bx = this.crab.x - barW * 0.5;
      const by = this.crab.y - 108 * this.crab.getScale(w);
      ctx.save();
      ctx.fillStyle = "rgba(24, 34, 38, 0.48)";
      ctx.beginPath();
      ctx.roundRect(bx - 2, by - 2, barW + 4, barH + 4, 999);
      ctx.fill();

      const fg = ctx.createLinearGradient(bx, by, bx + barW, by);
      if (this.crab.tugTracking) {
        fg.addColorStop(0, "#4AE2F0");
        fg.addColorStop(1, "#FFE46B");
      } else {
        fg.addColorStop(0, "#D9964A");
        fg.addColorStop(1, "#E8B968");
      }
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.roundRect(bx, by, Math.max(4, barW * prog), barH, 999);
      ctx.fill();
      ctx.restore();
    }
  }

  drawSecondaryCursor(ctx, input) {
    if (this.crab.state === "tsunamiSpin" || this.crab.state === "tsunamiAway") return;

    // 争夺木棍角力态：树枝尖端死死咬在奶蟹钳口里，另一端随玩家追随移动弯曲抖动！
    if (this.crab.state === "pinched") {
      const cs = viewport.cursorScale;
      const tip = this.crab.getClawTip(this.crab.pinchSide, this._lastCanvasW || 960);
      const handX = input.x + 56 * cs;
      const handY = input.y + 52 * cs;
      const vib = (this.crab.tugTracking ? 4.5 + (this.crab.tugProgress || 0) * 5 : 1.5) * cs;
      const midX = (tip.x + handX) * 0.5 + Math.sin(this.crab.time * 42) * vib;
      const midY = (tip.y + handY) * 0.5 + 10 * cs + Math.cos(this.crab.time * 38) * vib * 0.7;

      ctx.save();
      // 树枝影
      ctx.strokeStyle = "rgba(72, 50, 24, 0.24)";
      ctx.lineWidth = 7 * cs;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(tip.x + 8 * cs, tip.y + 14 * cs);
      ctx.quadraticCurveTo(midX + 8 * cs, midY + 14 * cs, handX + 8 * cs, handY + 14 * cs);
      ctx.stroke();

      // 受力剧烈振颤的漂流木树枝
      const stickGrad = ctx.createLinearGradient(tip.x, tip.y, handX, handY);
      stickGrad.addColorStop(0, "#B89468");
      stickGrad.addColorStop(0.5, "#8E6942");
      stickGrad.addColorStop(1, "#664829");
      ctx.strokeStyle = stickGrad;
      ctx.lineWidth = 6.8 * cs;
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.quadraticCurveTo(midX, midY, handX, handY);
      ctx.stroke();

      ctx.strokeStyle = "rgba(244, 224, 190, 0.45)";
      ctx.lineWidth = 1.4 * cs;
      ctx.beginPath();
      ctx.moveTo(tip.x + 2 * cs, tip.y);
      ctx.quadraticCurveTo(midX, midY - 2 * cs, handX - 4 * cs, handY - 3 * cs);
      ctx.stroke();
      ctx.restore();
      return;
    }

    const x = input.x;
    const y = input.y;
    const tilt = input.down ? -0.06 : 0;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);

    ctx.save();
    ctx.translate(10, 14);
    ctx.strokeStyle = "rgba(72, 50, 24, 0.24)";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(38, 36, 98, 92);
    ctx.stroke();
    ctx.restore();

    const stickGrad = ctx.createLinearGradient(-4, -4, 90, 88);
    stickGrad.addColorStop(0, "#B89468");
    stickGrad.addColorStop(0.5, "#8E6942");
    stickGrad.addColorStop(1, "#664829");
    ctx.strokeStyle = stickGrad;
    ctx.lineWidth = 6.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(36, 32, 94, 88);
    ctx.stroke();

    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(36, 33);
    ctx.quadraticCurveTo(46, 18, 56, 14);
    ctx.moveTo(58, 54);
    ctx.quadraticCurveTo(44, 62, 34, 66);
    ctx.stroke();

    ctx.strokeStyle = "rgba(244, 224, 190, 0.36)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(4, 2);
    ctx.quadraticCurveTo(38, 31, 90, 82);
    ctx.stroke();

    ctx.restore();
  }

  drawForeground(ctx, w, h) {
    // 绘制「无缝覆盖全屏幕」的右上→左下大海啸水墙与退潮蕾丝白沫（零悬浮截断边缘！）
    if (this.tsunami.active) {
      const p = this.tsunami.progress;
      const surge = this.tsunami.surge ?? 0;
      const isReceding = p >= 0.68;
      const diag = Math.hypot(w, h);
      const dirX = -w / diag;
      const dirY = h / diag;
      const angle = Math.atan2(dirY, dirX); // 右上指向左下角的真实海浪冲刷角度

      const frontX = w * 1.12 + dirX * (diag * 1.38 * surge);
      const frontY = -h * 0.12 + dirY * (diag * 1.38 * surge);
      const span = diag * 1.5; // 远超画布对角线，保证全屏无任何裁切白边！
      const waterDepth = diag * 1.55;
      const fade = p < 0.08 ? p / 0.08 : p > 0.94 ? Math.max(0, (1.1 - p) / 0.16) : 1;

      if (surge > 0.01 && fade > 0.01) {
        const animT = this.crab.time || 0;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, fade));

        // 将坐标系对齐到波前：+X 为浪头前进方向（左下），-X 为浪墙后方海域（右上），Y 为整条全屏浪线！
        ctx.save();
        ctx.translate(frontX, frontY);
        ctx.rotate(angle);

        // 1. 覆盖整个已淹没屏幕的深邃碧蓝海水主水体（从右上角一直连贯到浪尖！）
        const bodyGrad = ctx.createLinearGradient(28, 0, -waterDepth * 0.85, 0);
        bodyGrad.addColorStop(0.0, isReceding ? "rgba(235, 252, 255, 0.72)" : "rgba(255, 255, 255, 0.95)");
        bodyGrad.addColorStop(0.06, isReceding ? "rgba(128, 224, 236, 0.56)" : "rgba(88, 218, 230, 0.88)");
        bodyGrad.addColorStop(0.24, isReceding ? "rgba(42, 168, 192, 0.44)" : "rgba(18, 158, 184, 0.86)");
        bodyGrad.addColorStop(0.65, isReceding ? "rgba(16, 118, 148, 0.34)" : "rgba(10, 110, 142, 0.84)");
        bodyGrad.addColorStop(1.0, "rgba(8, 84, 116, 0.82)");

        const seeds = this.tsunami.foamSeeds;
        ctx.beginPath();
        ctx.moveTo(-waterDepth, -span * 0.6);
        ctx.lineTo(-waterDepth, span * 0.6);
        for (let i = seeds.length - 1; i >= 0; i--) {
          const fs = seeds[i];
          const ly = (fs.u - 0.5) * span;
          const waveJitter = Math.sin(animT * 9 + fs.phase) * fs.amp * (isReceding ? 0.5 : 1.0);
          ctx.lineTo(waveJitter, ly);
        }
        ctx.closePath();
        ctx.fillStyle = bodyGrad;
        ctx.fill();

        // 2. 水体内部翻涌的阳光透射水波纹理（高速涌动条纹 + 气泡漩涡）
        ctx.save();
        ctx.clip();
        ctx.globalCompositeOperation = "screen";
        for (let k = 0; k < 7; k++) {
          const bandX = -45 - k * 95 + Math.sin(animT * 6 + k) * 18;
          const bg = ctx.createLinearGradient(bandX + 40, 0, bandX - 60, 0);
          bg.addColorStop(0, "rgba(220, 255, 255, 0)");
          bg.addColorStop(0.5, `rgba(195, 250, 255, ${isReceding ? 0.14 : 0.24})`);
          bg.addColorStop(1, "rgba(220, 255, 255, 0)");
          ctx.fillStyle = bg;
          ctx.fillRect(bandX - 60, -span * 0.6, 100, span * 1.2);
        }
        ctx.restore();

        // 3. 铺满整条全屏波前的立体翻卷白沫巨浪头（多层蓬松白浪花团，冲刷感拉满！）
        if (!isReceding) {
          // 浪前柔和深阴影（贴在沙滩上显出厚重水墙高度）
          const lipShadow = ctx.createLinearGradient(0, 0, 74, 0);
          lipShadow.addColorStop(0, "rgba(14, 58, 72, 0.34)");
          lipShadow.addColorStop(1, "rgba(14, 58, 72, 0)");
          ctx.fillStyle = lipShadow;
          ctx.fillRect(0, -span * 0.6, 74, span * 1.2);
        }

        for (const fs of seeds) {
          const ly = (fs.u - 0.5) * span;
          const wx = Math.sin(animT * 9 + fs.phase) * fs.amp * (isReceding ? 0.5 : 1.0);
          const puffR = fs.r * (isReceding ? 0.65 : 1.35);
          const fg = ctx.createRadialGradient(wx + puffR * 0.15, ly, puffR * 0.12, wx, ly, puffR);
          fg.addColorStop(0, isReceding ? "rgba(255, 255, 255, 0.72)" : "rgba(255, 255, 255, 0.98)");
          fg.addColorStop(0.55, isReceding ? "rgba(228, 252, 255, 0.38)" : "rgba(224, 250, 255, 0.78)");
          fg.addColorStop(1, "rgba(200, 245, 252, 0)");
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.arc(wx, ly, puffR, 0, Math.PI * 2);
          ctx.fill();
        }

        // 紧贴浪尖后侧的二层蕾丝泡沫带
        ctx.strokeStyle = isReceding ? "rgba(255, 255, 255, 0.65)" : "rgba(255, 255, 255, 0.92)";
        ctx.lineWidth = isReceding ? 4 : 9;
        ctx.lineCap = "round";
        ctx.beginPath();
        for (let i = 0; i < seeds.length; i++) {
          const fs = seeds[i];
          const ly = (fs.u - 0.5) * span;
          const wx = Math.sin(animT * 9 + fs.phase) * fs.amp * (isReceding ? 0.5 : 1.0) - 24;
          if (i === 0) ctx.moveTo(wx, ly);
          else ctx.lineTo(wx, ly);
        }
        ctx.stroke();

        ctx.restore();

        // 4. 漫天飞溅的高速洁白海沫水珠
        for (const sp of this.tsunami.spray) {
          const sa = Math.max(0, 1 - sp.age / sp.life);
          ctx.fillStyle = sp.color;
          ctx.globalAlpha = fade * sa;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    this.habitat.drawForegroundLighting(ctx, w, h);
  }
}
