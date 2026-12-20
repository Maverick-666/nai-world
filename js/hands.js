import { loadImageWithRetry } from "./imgLoader.js";
import { viewport } from "./viewport.js?v=4.0.0-p0";

/**
 * 7 大生境专属写实手部渲染与差异化入场物理引擎
 * 每个物种拥有独立手部贴图、指尖热区锚点、不同伸入边缘方向、专属缓动节奏与水波特效
 */

const HAND_RIGS = {
  crab: {
    src: "assets/images/hand-crab.webp",
    baseWidth: 385,
    hotX: 0.14,
    hotY: 0.24,
    // 从右下角轻快斜入
    entryDx: 150,
    entryDy: 125,
    entryRot: 0.17,
    enterSpeed: 13.5,
    exitSpeed: 15,
    pressDropY: 13,
    tiltScale: 0.0045,
    tiltSign: 1,
    arcLift: 12,
    shadowOffX: 10,
    shadowOffY: 13,
  },
  bird: {
    src: "assets/images/hand-bird.webp",
    baseWidth: 425,
    hotX: 0.85,
    hotY: 0.16,
    // 从左下角轻缓滑入（怕惊飞小鸟的温柔靠近感）
    entryDx: -165,
    entryDy: 128,
    entryRot: -0.16,
    enterSpeed: 9.8,
    exitSpeed: 12.5,
    pressDropY: 11,
    tiltScale: 0.0042,
    tiltSign: -1,
    arcLift: 16,
    shadowOffX: -9,
    shadowOffY: 13,
  },
  elephant: {
    src: "assets/images/hand-elephant.webp",
    baseWidth: 490,
    hotX: 0.11,
    hotY: 0.62,
    // 从右侧沉稳平推切入再轻落拍背
    entryDx: 215,
    entryDy: -28,
    entryRot: 0.08,
    enterSpeed: 10.8,
    exitSpeed: 13.5,
    pressDropY: 16,
    tiltScale: 0.0036,
    tiltSign: 1,
    arcLift: 8,
    shadowOffX: 12,
    shadowOffY: 15,
  },
  rabbit: {
    src: "assets/images/hand-rabbit.webp",
    baseWidth: 375,
    hotX: 0.16,
    hotY: 0.24,
    // 从右下角带柔和羽毛弧线飘落轻抚长耳
    entryDx: 122,
    entryDy: 145,
    entryRot: 0.21,
    enterSpeed: 12.2,
    exitSpeed: 14,
    pressDropY: 12,
    tiltScale: 0.005,
    tiltSign: 1,
    arcLift: 24,
    shadowOffX: 9,
    shadowOffY: 12,
  },
  scorpion: {
    src: "assets/images/hand-scorpion.webp",
    baseWidth: 430,
    hotX: 0.10,
    hotY: 0.90,
    // 从右上角戴防刺手套小心翼翼斜下试探，松手瞬间迅速缩回
    entryDx: 155,
    entryDy: -148,
    entryRot: -0.15,
    enterSpeed: 8.8,
    exitSpeed: 21,
    pressDropY: 10,
    tiltScale: 0.0038,
    tiltSign: -1,
    arcLift: 0,
    cautiousHover: true,
    shadowOffX: 11,
    shadowOffY: 15,
  },
  mouse: {
    src: "assets/images/hand-mouse.webp",
    baseWidth: 475,
    hotX: 0.10,
    hotY: 0.48,
    // 从右侧低位灵巧潜入轻挠
    entryDx: 225,
    entryDy: 20,
    entryRot: -0.06,
    enterSpeed: 15.8,
    exitSpeed: 17.5,
    pressDropY: 10,
    tiltScale: 0.0052,
    tiltSign: 1,
    arcLift: 6,
    shadowOffX: 10,
    shadowOffY: 11,
  },
  shrimp: {
    src: "assets/images/hand-shrimp.webp",
    baseWidth: 242,
    hotX: 0.43,
    hotY: 0.91,
    // 从水草缸正上方水面垂直探入水中 + 实时入水涟漪
    entryDx: 0,
    entryDy: -230,
    entryRot: 0.02,
    enterSpeed: 11.5,
    exitSpeed: 14.5,
    pressDropY: 14,
    tiltScale: 0.0044,
    tiltSign: -1,
    arcLift: 0,
    waterDip: true,
    shadowOffX: 6,
    shadowOffY: 9,
  },
  cat: {
    src: "assets/images/hand-cat.webp",
    baseWidth: 420,
    hotX: 0.85,
    hotY: 0.22,
    // 从左下角居家燕麦色软毛衣袖口温柔轻缓伸入撸猫头背
    entryDx: -170,
    entryDy: 138,
    entryRot: -0.17,
    enterSpeed: 10.6,
    exitSpeed: 13.5,
    pressDropY: 12,
    tiltScale: 0.0045,
    tiltSign: -1,
    arcLift: 18,
    shadowOffX: -9,
    shadowOffY: 12,
  },
  dog: {
    src: "assets/images/hand-dog.webp",
    baseWidth: 425,
    hotX: 0.14,
    hotY: 0.21,
    // 从右下角浅蓝牛仔卷袖豪爽欢快伸入揉垂耳
    entryDx: 165,
    entryDy: 135,
    entryRot: 0.17,
    enterSpeed: 13.8,
    exitSpeed: 15.5,
    pressDropY: 14,
    tiltScale: 0.0048,
    tiltSign: 1,
    arcLift: 15,
    shadowOffX: 10,
    shadowOffY: 13,
  },
  penguin: {
    src: "assets/images/hand-penguin.webp",
    baseWidth: 420,
    hotX: 0.14,
    hotY: 0.25,
    // 从右下角暖呼呼米白毛绒冬日手套温柔伸入撸企鹅/推滑冰
    entryDx: 160,
    entryDy: 132,
    entryRot: 0.16,
    enterSpeed: 12.6,
    exitSpeed: 14.5,
    pressDropY: 13,
    tiltScale: 0.0046,
    tiltSign: 1,
    arcLift: 14,
    shadowOffX: 9,
    shadowOffY: 12,
  },
  pterosaur: {
    src: "assets/images/hand-crab.webp",
    baseWidth: 390,
    hotX: 0.14,
    hotY: 0.24,
    // 白垩纪阳光海崖自然裸手，轻快伸入挠肚皮或托起抛飞
    entryDx: 148,
    entryDy: 124,
    entryRot: 0.16,
    enterSpeed: 14.0,
    exitSpeed: 15.5,
    pressDropY: 12,
    tiltScale: 0.0048,
    tiltSign: 1,
    arcLift: 14,
    shadowOffX: 10,
    shadowOffY: 13,
  },
  turtle: {
    src: "assets/images/hand-crab.webp",
    baseWidth: 385,
    hotX: 0.14,
    hotY: 0.24,
    // 溪边青石自然裸手，轻抚圆头/推缩壳弹弹弹
    entryDx: 145,
    entryDy: 122,
    entryRot: 0.15,
    enterSpeed: 13.2,
    exitSpeed: 14.8,
    pressDropY: 12,
    tiltScale: 0.0046,
    tiltSign: 1,
    arcLift: 12,
    shadowOffX: 9,
    shadowOffY: 12,
  },
  egg: {
    src: "assets/images/hand-cat.webp",
    baseWidth: 390,
    hotX: 0.89,
    hotY: 0.30,
    // 左下方袖口伸入，右侧弯曲指尖落在触点上
    entryDx: -138,
    entryDy: 128,
    entryRot: -0.16,
    enterSpeed: 11.8,
    exitSpeed: 13.5,
    pressDropY: 15,
    tiltScale: 0.0045,
    tiltSign: -1,
    arcLift: 14,
    shadowOffX: -9,
    shadowOffY: 12,
  },
  chicken: {
    src: "assets/images/chicken-hand.webp",
    baseWidth: 485,
    hotX: 0.99,
    hotY: 0.026,
    entryDx: -150,
    entryDy: 105,
    entryRot: -0.12,
    enterSpeed: 12,
    exitSpeed: 14,
    pressDropY: 10,
    tiltScale: 0.0042,
    tiltSign: -1,
    arcLift: 12,
    shadowOffX: -9,
    shadowOffY: 10,
  },
  capybara: {
    src: "assets/images/hand-capybara.webp",
    baseWidth: 420,
    hotX: 0.09,
    hotY: 0.21,
    // 从右下角日式浅靛蓝浴衣袖口温柔伸入轻抚平头顶
    entryDx: 158,
    entryDy: 130,
    entryRot: 0.16,
    enterSpeed: 11.8,
    exitSpeed: 14,
    pressDropY: 13,
    tiltScale: 0.0044,
    tiltSign: 1,
    arcLift: 13,
    shadowOffX: 10,
    shadowOffY: 12,
  },
  snake: {
    src: "assets/images/hand-snake.webp",
    baseWidth: 420,
    hotX: 0.14,
    hotY: 0.16,
    entryDx: 155,
    entryDy: 130,
    entryRot: 0.16,
    enterSpeed: 12.2,
    exitSpeed: 14.5,
    pressDropY: 12,
    tiltScale: 0.0046,
    tiltSign: 1,
    arcLift: 14,
    shadowOffX: 10,
    shadowOffY: 12,
  },
  teabag: {
    src: "assets/images/hand-teabag.webp",
    baseWidth: 420,
    hotX: 0.16,
    hotY: 0.34,
    entryDx: 156,
    entryDy: 132,
    entryRot: 0.14,
    enterSpeed: 11.8,
    exitSpeed: 14.2,
    pressDropY: 12,
    tiltScale: 0.0042,
    tiltSign: 1,
    arcLift: 12,
    shadowOffX: 10,
    shadowOffY: 12,
  },
};

HAND_RIGS.lamp = { ...HAND_RIGS.teabag, baseWidth:365, hotX:.04, hotY:.17 };

function easeOutCubic(t) {
  const u = 1 - Math.max(0, Math.min(1, t));
  return 1 - u * u * u;
}

export class HabitatHandController {
  constructor() {
    this.images = {};
    this.loaded = {};
    this.requested = {};
    this.fallbackImg = null;
    this.fallbackLoaded = false;

    this.speciesId = "crab";
    this.progress = 0; // 0 = 退场完成，1 = 完全伸入按压到位
    this.x = 480;
    this.y = 360;
    this.tilt = 0;
    this.time = 0;
    this.waterRipples = [];
    this.rippleCooldown = 0;
    this.wasShowing = false;
    this.touchLinger = 0;
    this.isTouchActive = false;
  }

  /** 按需懒加载当前生境的专属手部贴图，避免首屏同时请求 8 只手部抢占背景带宽 */
  ensureLoaded(speciesId) {
    const rig = HAND_RIGS[speciesId];
    if (!rig || this.requested[speciesId]) return;
    this.requested[speciesId] = true;
    const img = new Image();
    this.images[speciesId] = img;
    loadImageWithRetry(img, rig.src, {
      priority: "low",
      onLoad: () => {
        this.loaded[speciesId] = true;
      },
    });
  }

  setSpecies(speciesId, preload = true) {
    if (HAND_RIGS[speciesId]) {
      this.speciesId = speciesId;
      if (preload) this.ensureLoaded(speciesId);
    }
    this.progress = 0;
    this.tilt = 0;
    this.waterRipples = [];
    this.wasShowing = false;
    this.touchLinger = 0;
  }

  onPointerDown(x, y, isTouch = false) {
    this.ensureLoaded(this.speciesId);
    this.x = x;
    this.y = y;
    this.isTouchActive = isTouch;
    // 手机轻点也保留短暂完整入场拍抚时间，避免一闪而过
    if (isTouch) {
      this.touchLinger = 0.28;
    }
    // 从边缘起点开始丝滑伸入，保留明显可见的入场轨迹
    this.progress = Math.max(this.progress, 0.06);
  }

  update(dt, input, isShowing) {
    this.time += dt;
    const rig = HAND_RIGS[this.speciesId] || HAND_RIGS.crab;

    if (isShowing && input.isTouch) {
      this.isTouchActive = true;
      this.touchLinger = Math.max(this.touchLinger, 0.12);
    } else if (this.touchLinger > 0) {
      this.touchLinger = Math.max(0, this.touchLinger - dt);
    }

    const effectiveShow = isShowing || this.touchLinger > 0;

    if (effectiveShow) {
      this.progress = Math.min(1, this.progress + (1 - this.progress) * Math.min(1, dt * rig.enterSpeed) + dt * 0.65);
    } else {
      this.progress = Math.max(0, this.progress - this.progress * Math.min(1, dt * rig.exitSpeed) - dt * 0.45);
    }

    if (input.active) {
      const dx = input.x - this.x;
      this.x += dx * Math.min(1, dt * 26);
      this.y += (input.y - this.y) * Math.min(1, dt * 26);
      const targetTilt = Math.max(-0.15, Math.min(0.15, dx * rig.tiltScale * rig.tiltSign));
      this.tilt += (targetTilt - this.tilt) * Math.min(1, dt * 12);
    }

    // 奶虾水草缸：顶部探手破水瞬间与水中移动时生成真实水面折射涟漪
    if (rig.waterDip) {
      this.rippleCooldown = Math.max(0, this.rippleCooldown - dt);
      if (effectiveShow && (!this.wasShowing || (input.speed > 45 && this.rippleCooldown <= 0))) {
        this.waterRipples.push({
          x: this.x,
          y: Math.max(36, this.y - 95),
          r: 10,
          maxR: 62 + Math.random() * 24,
          alpha: 0.72,
        });
        this.rippleCooldown = 0.22;
      }
    }
    this.wasShowing = effectiveShow;

    for (let i = this.waterRipples.length - 1; i >= 0; i--) {
      const rp = this.waterRipples[i];
      rp.r += dt * 78;
      rp.alpha = Math.max(0, 0.72 * (1 - rp.r / rp.maxR));
      if (rp.r >= rp.maxR) {
        this.waterRipples.splice(i, 1);
      }
    }
  }

  draw(ctx, canvasW, isNight, grip) {
    if (this.progress <= 0.008) return;

    const rig = HAND_RIGS[this.speciesId] || HAND_RIGS.crab;
    const useCustom = this.loaded[this.speciesId];
    const img = useCustom ? this.images[this.speciesId] : this.fallbackLoaded ? this.fallbackImg : null;
    if (!img) return;

    const scale = viewport.getPropScale(canvasW, 0.40, 1.16);
    const eased = easeOutCubic(this.progress);
    const remain = 1 - eased; // 1 = 刚在画框边缘起步，0 = 精准落掌

    const drawW = rig.baseWidth * scale * (1 + remain * 0.055);
    const drawH = drawW * (img.naturalHeight / img.naturalWidth);
    const hotX = drawW * (useCustom ? rig.hotX : 0.21);
    const hotY = drawH * (useCustom ? rig.hotY : 0.145);

    // 差异化入场路径：不同生境从不同方位滑入 + 柔和弧线起落
    const arcY = -Math.sin(eased * Math.PI) * rig.arcLift * scale;
    const hoverLift = -remain * rig.pressDropY * scale;
    const microCautionX = rig.cautiousHover ? Math.sin(this.time * 7.5) * 1.4 * eased : 0;
    const microCautionY = rig.cautiousHover ? Math.cos(this.time * 6.2) * 1.2 * eased : 0;

    const posX = (grip?.x ?? this.x) + rig.entryDx * remain * scale + microCautionX;
    const posY = (grip?.y ?? this.y) + rig.entryDy * remain * scale + arcY + hoverLift + microCautionY;
    const rot = this.tilt + rig.entryRot * remain;
    const alpha = Math.min(1, this.progress * 2.2);

    ctx.save();

    // 奶虾专属：顶部入水涟漪波纹（画在手掌周围模拟破水入缸）
    if (rig.waterDip && this.waterRipples.length > 0) {
      for (const rp of this.waterRipples) {
        ctx.save();
        ctx.strokeStyle = isNight
          ? `rgba(140, 232, 255, ${rp.alpha * 0.72})`
          : `rgba(235, 252, 255, ${rp.alpha * 0.85})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.34, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.globalAlpha = alpha;
    ctx.translate(posX, posY);
    ctx.rotate(rot);

    // 根据日夜环境轻微调整投影深浅，让实拍手掌自然融进不同光线
    ctx.save();
    ctx.shadowColor = isNight
      ? `rgba(4, 12, 24, ${0.46 * alpha})`
      : `rgba(34, 28, 16, ${0.32 * alpha})`;
    ctx.shadowBlur = (10 + remain * 14) * scale;
    ctx.shadowOffsetX = (rig.shadowOffX + remain * 8) * scale;
    ctx.shadowOffsetY = (rig.shadowOffY + remain * 12) * scale;
    ctx.drawImage(img, -hotX, -hotY, drawW, drawH);
    ctx.restore();

    // 奶虾入水手掌额外叠加两圈贴近手腕处的细亮水面折射弧线
    if (rig.waterDip && eased > 0.35) {
      ctx.save();
      ctx.strokeStyle = isNight
        ? `rgba(148, 238, 255, ${0.42 * eased})`
        : `rgba(240, 253, 255, ${0.58 * eased})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, -drawH * 0.42, drawW * 0.36, drawW * 0.11, 0, 0.15, Math.PI - 0.15);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }
}
