import { BeachHabitat } from "./crabHabitat.js";
import { NaiCrab } from "./crabEntity.js";

/**
 * 奶蟹潮间带生态场景适配器（完整保留 v1 全部手感、双排足印、树枝拔河与钻沙偷看）
 */
export class CrabScene {
  constructor(audio) {
    this.id = "crab";
    this.audio = audio;
    this.habitat = new BeachHabitat();
    this.crab = new NaiCrab(this.habitat, audio);
    this.lastShellTap = 0;

    this.meta = {
      tag: "NAI FIELD GUIDE · NO. 01",
      name: "奶蟹",
      latin: "Cancer nailongus",
      desc: "栖息于亚热带潮间带细沙滩。表壳呈磨砂奶油黄，性情温吞却自带反差萌。",
      tips: [
        { label: "轻抚 / 点沙：", text: "按住揉搓蟹背软胶回弹吐泡泡；点空沙滩看它横着跑出双排脚印；连续快戳 4 下受惊钻沙偷看。" },
        { label: "小树枝逗钳：", text: "切到树枝工具凑近会高举双钳，按住贴近钳口咔哒夹住就能拉扯拔河！" },
        { label: "月光夜潮：", text: "点右上角月亮切夜晚，奶蟹会变困爱钻沙打盹。" },
      ],
      warn: "神秘破功：持续缺德骚扰（或双击左上角小贝壳）触发原声魔改奶龙大笑。",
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
    this.crab.setPosition(w * 0.49, h * 0.62);
  }

  onResize(prevW, prevH, w, h) {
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
    return this.habitat.shellHover;
  }

  getAmbienceMetric() {
    return this.habitat.waveSurge;
  }

  spawnEasterBurst(x, y, isStart) {
    this.habitat.spawnSandBurst(x, y, isStart ? 24 : 18, isStart ? 1.35 : 1.0);
    if (!isStart) {
      this.audio.playSandShuffle(0.24);
    }
  }

  onPointerDown(p, input, canvasW, canvasH, easterEgg) {
    const shell = this.habitat.getShellHitCircle();
    if (Math.hypot(p.x - shell.x, p.y - shell.y) <= shell.r * 1.15) {
      const now = performance.now();
      if (now - this.lastShellTap < 460) {
        this.lastShellTap = 0;
        easterEgg.trigger(this.crab.x, this.crab.y, (bx, by, start) =>
          this.spawnEasterBurst(bx, by, start)
        );
        return;
      }
      this.lastShellTap = now;
      this.audio.playBubble();
      return;
    }

    if (easterEgg.active) return;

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
      if (this.crab.hitTestBody(p.x, p.y, canvasW)) {
        const gain = this.crab.onPoke(p.x, p.y, canvasW, true);
        easterEgg.addProvocation(gain * 1.25, this.crab.x, this.crab.y, (bx, by, start) =>
          this.spawnEasterBurst(bx, by, start)
        );
      }
    }
  }

  onPointerMove(p, input, canvasW, canvasH, dist, easterEgg) {
    if (input.down && !easterEgg.active) {
      const onBody = this.crab.hitTestBody(p.x, p.y, canvasW);
      if (!onBody && this.crab.state !== "pinched" && dist > 2.5) {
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
    if (!easterEgg.active) {
      const gain = this.crab.onPoke(this.crab.x, this.crab.y, canvasW, false);
      easterEgg.addProvocation(gain, this.crab.x, this.crab.y, (bx, by, start) =>
        this.spawnEasterBurst(bx, by, start)
      );
    }
  }

  update(dt, input, canvasW, canvasH, isNight, easterEgg) {
    this.habitat.update(dt, input.x, input.y);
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
  }

  drawSecondaryCursor(ctx, input) {
    const x = input.x;
    const y = input.y;
    const tilt = input.down ? -0.06 : 0;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);

    // 小树枝斜影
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

    // 漂流木主干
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

    // 分叉细枝
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(36, 33);
    ctx.quadraticCurveTo(46, 18, 56, 14);
    ctx.moveTo(58, 54);
    ctx.quadraticCurveTo(44, 62, 34, 66);
    ctx.stroke();

    // 木纹高光
    ctx.strokeStyle = "rgba(244, 224, 190, 0.36)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(4, 2);
    ctx.quadraticCurveTo(38, 31, 90, 82);
    ctx.stroke();

    ctx.restore();
  }

  drawForeground(ctx, w, h) {
    this.habitat.drawForegroundLighting(ctx, w, h);
  }
}
