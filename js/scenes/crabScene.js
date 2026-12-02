import { BeachHabitat } from "./crabHabitat.js?v=2.1.2";
import { NaiCrab } from "./crabEntity.js?v=2.1.2";
import { loadImageWithRetry } from "../imgLoader.js";

/**
 * 奶蟹潮间带生态场景适配器（动态移动争夺木棍 + 屏幕振动 + 右上→左下大海啸螺旋撞飞 + 3 秒后爬回）
 */
export class CrabScene {
  constructor(audio) {
    this.id = "crab";
    this.audio = audio;
    this.habitat = new BeachHabitat();
    this.crab = new NaiCrab(this.habitat, audio);
    this.lastShellTap = 0;
    this._lastCanvasW = 960;
    this._lastCanvasH = 600;

    // 实拍大海啸波浪贴图（从右上角斜向涌向左下角！）
    this.tsunamiImg = new Image();
    this.tsunamiLoaded = false;
    loadImageWithRetry(this.tsunamiImg, "assets/images/tsunami-wave.webp", {
      priority: "auto",
      onLoad: () => {
        this.tsunamiLoaded = true;
      },
    });

    this.tsunami = {
      active: false,
      progress: 0, // 0 (右上屏幕外) -> 1 (冲过左下屏幕外)
      hitCrab: false,
      spray: [],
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
      if (
        this.crab.state !== "burrowed" &&
        this.crab.state !== "burrowing" &&
        (dL < leftTip.r * 1.55 || dR < rightTip.r * 1.55 || distToCrab < 130 * this.crab.getScale(canvasW))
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

    // 更新右上→左下大海啸推进 + 碰撞奶蟹瞬间螺旋撞飞！
    if (this.tsunami.active) {
      this.tsunami.progress += dt * 0.58;
      const p = this.tsunami.progress;

      // 海啸浪峰中心从右上 (1.32W, -0.22H) 线性疾冲至左下 (-0.36W, 1.24H)
      const waveX = canvasW * (1.32 - p * 1.68);
      const waveY = canvasH * (-0.22 + p * 1.46);

      // 沿浪尖持续飞溅晶莹白浪花与水雾微粒
      if (p < 0.92) {
        for (let i = 0; i < 4; i++) {
          const offsetAlong = (Math.random() - 0.5) * canvasW * 0.65;
          const sx = waveX + offsetAlong * 0.72;
          const sy = waveY + offsetAlong * 0.68;
          this.tsunami.spray.push({
            x: sx,
            y: sy,
            vx: -(180 + Math.random() * 240),
            vy: 80 + Math.random() * 190 - 110,
            r: 2.5 + Math.random() * 5.2,
            age: 0,
            life: 0.45 + Math.random() * 0.45,
            color: Math.random() > 0.3 ? "rgba(255,255,255,0.92)" : "rgba(148,242,250,0.85)",
          });
        }
      }

      // 精准斜向波前碰撞检测：浪头一碰到奶蟹瞬间把它螺旋撞飞出屏！
      if (!this.tsunami.hitCrab && this.crab.state !== "tsunamiSpin" && this.crab.state !== "tsunamiAway") {
        // 沿右上→左下方向向量 (-0.75, 0.66) 投影比较浪前与奶蟹位置
        const dirX = -0.75;
        const dirY = 0.66;
        const waveFrontProj = waveX * dirX + waveY * dirY + canvasW * 0.12;
        const crabProj = this.crab.x * dirX + this.crab.y * dirY;
        if (waveFrontProj >= crabProj) {
          this.tsunami.hitCrab = true;
          const hitX = this.crab.x;
          const hitY = this.crab.y;
          this.crab.launchByTsunami(canvasW, canvasH);
          propShow?.trigger("crab", hitX, hitY, canvasW, canvasH, { force: true });
          for (let i = 0; i < 26; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 90 + Math.random() * 260;
            this.tsunami.spray.push({
              x: hitX,
              y: hitY,
              vx: Math.cos(ang) * spd - 140,
              vy: Math.sin(ang) * spd - 60,
              r: 3 + Math.random() * 6,
              age: 0,
              life: 0.6 + Math.random() * 0.5,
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

      if (this.tsunami.progress >= 1.15 && this.tsunami.spray.length === 0) {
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
      const tip = this.crab.getClawTip(this.crab.pinchSide, this._lastCanvasW || 960);
      const handX = input.x + 56;
      const handY = input.y + 52;
      const vib = this.crab.tugTracking ? 4.5 + (this.crab.tugProgress || 0) * 5 : 1.5;
      const midX = (tip.x + handX) * 0.5 + Math.sin(this.crab.time * 42) * vib;
      const midY = (tip.y + handY) * 0.5 + 10 + Math.cos(this.crab.time * 38) * vib * 0.7;

      ctx.save();
      // 树枝影
      ctx.strokeStyle = "rgba(72, 50, 24, 0.24)";
      ctx.lineWidth = 7;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(tip.x + 8, tip.y + 14);
      ctx.quadraticCurveTo(midX + 8, midY + 14, handX + 8, handY + 14);
      ctx.stroke();

      // 受力剧烈振颤的漂流木树枝
      const stickGrad = ctx.createLinearGradient(tip.x, tip.y, handX, handY);
      stickGrad.addColorStop(0, "#B89468");
      stickGrad.addColorStop(0.5, "#8E6942");
      stickGrad.addColorStop(1, "#664829");
      ctx.strokeStyle = stickGrad;
      ctx.lineWidth = 6.8;
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.quadraticCurveTo(midX, midY, handX, handY);
      ctx.stroke();

      ctx.strokeStyle = "rgba(244, 224, 190, 0.45)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(tip.x + 2, tip.y);
      ctx.quadraticCurveTo(midX, midY - 2, handX - 4, handY - 3);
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
    // 绘制右上→左下倾泻而下的写实大海啸巨浪（覆盖在前景，视觉冲击力拉满！）
    if (this.tsunami.active) {
      const p = this.tsunami.progress;
      const waveX = w * (1.32 - p * 1.68);
      const waveY = h * (-0.22 + p * 1.46);
      const alpha = p < 0.12 ? p / 0.12 : p > 0.88 ? Math.max(0, (1.15 - p) / 0.27) : 1;

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

      // 1. 巨浪后方紧随的半透明碧绿涌水尾流（从右上角海域一路蔓延覆盖！）
      const wakeGrad = ctx.createLinearGradient(w, 0, waveX - w * 0.15, waveY + h * 0.15);
      wakeGrad.addColorStop(0, "rgba(28, 152, 174, 0.55)");
      wakeGrad.addColorStop(0.55, "rgba(62, 198, 214, 0.36)");
      wakeGrad.addColorStop(1, "rgba(180, 244, 250, 0)");
      ctx.fillStyle = wakeGrad;
      ctx.beginPath();
      ctx.moveTo(w + 40, -40);
      ctx.lineTo(w + 40, h + 40);
      ctx.lineTo(waveX - w * 0.18, waveY + h * 0.55);
      ctx.lineTo(waveX - w * 0.45, waveY - h * 0.45);
      ctx.closePath();
      ctx.fill();

      // 2. 写实透明抠图巨型翻卷大海啸本体（右上→左下斜向扑击！）
      if (this.tsunamiLoaded && this.tsunamiImg.naturalWidth > 0) {
        const aspect = this.tsunamiImg.naturalWidth / this.tsunamiImg.naturalHeight;
        const drawW = Math.max(w * 1.22, h * 1.45);
        const drawH = drawW / aspect;
        ctx.save();
        ctx.translate(waveX, waveY);
        ctx.rotate(-0.08);
        ctx.drawImage(this.tsunamiImg, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
        ctx.restore();
      }

      // 3. 漫天飞溅的洁白海沫与浪花水珠
      for (const sp of this.tsunami.spray) {
        const sa = Math.max(0, 1 - sp.age / sp.life);
        ctx.fillStyle = sp.color;
        ctx.globalAlpha = alpha * sa;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    this.habitat.drawForegroundLighting(ctx, w, h);
  }
}
