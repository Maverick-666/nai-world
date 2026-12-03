/**
 * 9 大物种「互动条件奇遇彩蛋」电影级演出引擎（v2.1 全面重做）：
 * 彻底告别“点背景角落静态小物”的割裂机制，所有奇遇均由真实互动条件触发，并配以高质感环境光影/物理演出：
 * 1. crab    · 「潮汐寻宝」：小树枝拔河坚持 ≥ 2.8 秒 → 真实涌浪冲刷沙滩退潮 + 珠光海沫 + 彩虹泡泡
 * 2. bird    · 「林间光斑合唱」：喂饱 3 颗小米后再轻抚 → 金色森林丁达尔光柱 + 发光落叶 + 欢唱音符
 * 3. elephant· 「草原彩虹浴」：喂香蕉 + 水洼喷水组合 → 真实体积水雾 + 七色光学彩虹折射弧 + 漫天晶莹折射水珠
 * 4. rabbit  · 「月兔星河夜」：月夜模式吃完胡萝卜 → 银蓝月光聚光灯 + 旋转升空的微光蒲公英星河漩涡
 * 5. scorpion· 「石穴诱蝎」：空镊子逼入大石穴后洞口放 ≥ 3 只面包虫诱出 → 大漠金光闪耀与寻宝尘雾
 * 6. mouse   · 「午夜米其林」：月夜模式不吓唬它安心吃满 2 块奶酪 → 暖金烘焙聚光灯 + 飘香星尘音符
 * 7. shrimp  · 「极限抄网大逃亡」：大捞网把虾逼到角落慢放捞走 + 10 秒后放回 → 慢放聚焦水纹 + 入水大水花
 * 8. cat     · 「箱中刺客」：激光笔引到纸箱门口钻箱埋伏并闪电飞扑 → 纸箱冲击波 + 漫天金色星光
 * 9. dog     · 「金牌飞盘王」：连续成功完成 3 次飞盘接回交还 → 立体翻飞金色彩带礼花 + 冠军金光环
 */

export class HabitatPropShow {
  constructor(audio, onDiscover = null) {
    this.audio = audio;
    this.onDiscover = onDiscover;
    this.speciesId = "crab";
    this.active = false;
    this.elapsed = 0;
    this.duration = 4.6;
    this.cooldown = 0;
    this.originX = 480;
    this.originY = 320;
    this.focusX = 480;
    this.focusY = 320;

    this.items = [];
    this.rings = [];
    this.particles = [];
    this.mistClouds = [];
    this.wave = null;
    this.rainbow = null;
    this.spotlight = null;
    this.sunbeams = [];
    this.bannerText = "";
  }

  reset() {
    this.active = false;
    this.elapsed = 0;
    this.cooldown = 0;
    this.items = [];
    this.rings = [];
    this.particles = [];
    this.mistClouds = [];
    this.wave = null;
    this.rainbow = null;
    this.spotlight = null;
    this.sunbeams = [];
    this.bannerText = "";
  }

  /**
   * 触发当前物种的互动条件奇遇彩蛋演出
   * @param {string} speciesId
   * @param {number} ox 演出焦点 X
   * @param {number} oy 演出焦点 Y
   * @param {number} canvasW
   * @param {number} canvasH
   * @param {object} [opts] 额外上下文（例如奶象长鼻喷口坐标、虾慢放标志等）
   */
  trigger(speciesId, ox, oy, canvasW, canvasH, opts = null) {
    if (this.cooldown > 0 && !opts?.force) return null;
    this.speciesId = speciesId;
    this.active = true;
    this.elapsed = 0;
    this.cooldown = opts?.cooldown ?? 1.2;
    this.originX = ox;
    this.originY = oy;
    this.focusX = ox;
    this.focusY = oy;
    this.items = [];
    this.rings = [];
    this.particles = [];
    this.mistClouds = [];
    this.wave = null;
    this.rainbow = null;
    this.spotlight = null;
    this.sunbeams = [];
    this.bannerText = opts?.bannerText || "";

    if (this.audio && !opts?.silent) this.audio.playSparkleChime(true);
    if (this.onDiscover && !opts?.skipDiscover) this.onDiscover(speciesId, "prop");

    switch (speciesId) {
      case "crab": {
        // 巨浪海啸余韵：浪花撞飞奶蟹后的璀璨水花与彩虹气泡（主体实拍海啸波由 CrabScene 从右上→左下倾泻渲染！）
        this.duration = 2.8;
        const tints = ["#8BE9FD", "#D8F9FF", "#FFE985", "#98F5C2"];
        for (let i = 0; i < 24; i++) {
          this.items.push({
            kind: "rainbowBubble",
            x: ox + (Math.random() - 0.5) * 160,
            y: oy + (Math.random() - 0.5) * 80,
            vy: -(64 + Math.random() * 72),
            r: 4.5 + Math.random() * 8.5,
            phase: Math.random() * Math.PI * 2,
            delay: i * 0.05,
            color: tints[i % tints.length],
          });
        }
        this._burstParticles(ox, oy, 26, ["#FFFFFF", "#A8F4FF", "#6EDCF2", "#FFF8D8"]);
        break;
      }

      case "bird": {
        // 林间光斑合唱：丁达尔金色光柱斜照青苔 + 逆光发光金叶飘落 + 森林欢唱音符
        this.duration = 5.2;
        this.sunbeams = [
          { topX: ox - canvasW * 0.22, botX: ox - 60, topW: 48, botW: 135, phase: 0 },
          { topX: ox - canvasW * 0.08, botX: ox + 20, topW: 66, botW: 175, phase: 1.4 },
          { topX: ox + canvasW * 0.08, botX: ox + 125, topW: 42, botW: 120, phase: 2.8 },
        ];
        for (let i = 0; i < 24; i++) {
          this.items.push({
            kind: "goldLeaf",
            x: ox + (Math.random() - 0.5) * canvasW * 0.7,
            y: -20 - Math.random() * canvasH * 0.45,
            vx: 14 + Math.random() * 26,
            vy: 38 + Math.random() * 44,
            rot: Math.random() * Math.PI * 2,
            vrot: (Math.random() - 0.5) * 3.8,
            size: 7 + Math.random() * 5,
            phase: Math.random() * Math.PI * 2,
            color: i % 3 === 0 ? "#FFE37A" : i % 3 === 1 ? "#B8F268" : "#FFD166",
          });
        }
        for (let i = 0; i < 16; i++) {
          this.particles.push({
            x: ox + (Math.random() - 0.5) * 140,
            y: oy - 35 - Math.random() * 50,
            vx: (Math.random() - 0.5) * 34,
            vy: -(28 + Math.random() * 32),
            age: -i * 0.16,
            life: 1.5,
            color: i % 2 === 0 ? "#FFE885" : "#C8FF8C",
            r: 4,
            text: i % 3 === 0 ? "♪" : i % 3 === 1 ? "♫" : "✦",
          });
        }
        break;
      }

      case "elephant": {
        // 草原彩虹浴：真实体积水雾喷涌 + 七色光学彩虹折射弧 + 漫天晶莹折射水珠与光斑！
        this.duration = 5.8;
        const nozzleX = opts?.nozzleX ?? ox;
        const nozzleY = opts?.nozzleY ?? oy - 140;
        const facing = opts?.facing ?? -1;
        this.rainbow = {
          cx: Math.max(canvasW * 0.28, Math.min(canvasW * 0.72, nozzleX + facing * canvasW * 0.08)),
          cy: Math.min(canvasH * 0.94, oy + 70),
          radius: Math.min(canvasW * 0.44, canvasH * 0.72),
          width: Math.max(36, Math.min(68, canvasW * 0.068)),
          nozzleX,
          nozzleY,
          facing,
        };
        // 体积水雾云团（从长鼻口向上斜前方喷涌散开）
        for (let i = 0; i < 34; i++) {
          const spread = (Math.random() - 0.5) * 1.1;
          const ang = -Math.PI * 0.5 + facing * 0.32 + spread * 0.55;
          const spd = 75 + Math.random() * 145;
          this.mistClouds.push({
            x: nozzleX + (Math.random() - 0.5) * 18,
            y: nozzleY + (Math.random() - 0.5) * 14,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 20,
            r: 22 + Math.random() * 28,
            maxR: 68 + Math.random() * 58,
            age: -(i * 0.06),
            life: 2.2 + Math.random() * 1.4,
          });
        }
        // 72 颗真实抛物线晶莹折射水珠 + 棱镜七彩微光斑
        const prismColors = ["#FF9AA2", "#FFDAC1", "#FFF59D", "#B5EAD7", "#9AE5FF", "#C7CEEA"];
        for (let i = 0; i < 72; i++) {
          const ang = -Math.PI * 0.5 + facing * 0.25 + (Math.random() - 0.5) * 1.45;
          const spd = 175 + Math.random() * 310;
          this.items.push({
            kind: "refractDrop",
            x: nozzleX + (Math.random() - 0.5) * 16,
            y: nozzleY + (Math.random() - 0.5) * 12,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 60,
            r: 2.6 + Math.random() * 4.4,
            age: -(i * 0.032),
            life: 2.4 + Math.random() * 1.6,
            prism: prismColors[i % prismColors.length],
            shimmerPhase: Math.random() * Math.PI * 2,
          });
        }
        // 阳光散景折射光斑（lens bokeh）
        for (let i = 0; i < 20; i++) {
          this.particles.push({
            x: canvasW * (0.14 + Math.random() * 0.72),
            y: canvasH * (0.12 + Math.random() * 0.56),
            vx: (Math.random() - 0.5) * 14,
            vy: 8 + Math.random() * 14,
            age: -0.35 - Math.random() * 1.8,
            life: 2.0 + Math.random() * 1.2,
            color: prismColors[i % prismColors.length],
            r: 4 + Math.random() * 8,
            bokeh: true,
            text: null,
          });
        }
        break;
      }

      case "rabbit": {
        // 月兔星河夜：银蓝月光聚光灯 + 38 颗发光蒲公英旋涡缓缓升空
        this.duration = 5.4;
        this.spotlight = {
          x: ox,
          y: oy - 60,
          colorTop: "rgba(192, 232, 255, 0.32)",
          colorMid: "rgba(154, 212, 255, 0.14)",
          radius: Math.max(150, canvasW * 0.22),
        };
        for (let i = 0; i < 38; i++) {
          this.items.push({
            kind: "moonDandelion",
            angle: (i / 38) * Math.PI * 4 + Math.random() * 0.6,
            radius: 36 + Math.random() * Math.min(canvasW * 0.34, 240),
            height: -20 - Math.random() * 40,
            riseSpd: 44 + Math.random() * 42,
            swirlSpd: 0.9 + Math.random() * 0.7,
            size: 3.2 + Math.random() * 3.4,
            phase: Math.random() * Math.PI * 2,
            delay: (i % 14) * 0.14,
          });
        }
        this.rings.push({ x: ox, y: oy - 30, r: 12, maxR: 185, color: "rgba(186, 234, 255, 0.65)", age: 0, life: 1.5 });
        break;
      }

      case "scorpion": {
        // 石穴诱蝎成功：大漠金光涟漪 + 暖金沙尘光斑
        this.duration = 4.2;
        for (let i = 0; i < 2; i++) {
          this.rings.push({
            x: ox,
            y: oy - 12,
            r: 10,
            maxR: 145 + i * 55,
            color: i === 0 ? "rgba(255, 218, 122, 0.78)" : "rgba(104, 248, 224, 0.56)",
            age: -i * 0.24,
            life: 1.3,
          });
        }
        this._burstParticles(ox, oy - 16, 28, ["#FFE380", "#FFB84D", "#66F8E0", "#FFF7D6"]);
        for (let i = 0; i < 8; i++) {
          this.particles.push({
            x: ox + (Math.random() - 0.5) * 110,
            y: oy - 35 - Math.random() * 35,
            vx: (Math.random() - 0.5) * 24,
            vy: -(28 + Math.random() * 28),
            age: -i * 0.14,
            life: 1.35,
            color: i % 2 === 0 ? "#FFE27A" : "#6FFCE4",
            r: 4,
            text: i % 2 === 0 ? "✦" : "★",
          });
        }
        break;
      }

      case "mouse": {
        // 午夜米其林：暖金小厨房烛光聚光 + 飘香星尘与音符
        this.duration = 5.0;
        this.spotlight = {
          x: ox,
          y: oy - 48,
          colorTop: "rgba(255, 222, 136, 0.34)",
          colorMid: "rgba(255, 194, 92, 0.15)",
          radius: Math.max(150, canvasW * 0.24),
        };
        for (let i = 0; i < 22; i++) {
          this.particles.push({
            x: ox + (Math.random() - 0.5) * 150,
            y: oy - 24 - Math.random() * 45,
            vx: (Math.random() - 0.5) * 28,
            vy: -(24 + Math.random() * 34),
            age: -i * 0.14,
            life: 1.6 + Math.random() * 0.6,
            color: i % 3 === 0 ? "#FFE680" : i % 3 === 1 ? "#FFB86C" : "#FFF5C8",
            r: 3 + Math.random() * 2.5,
            text: i % 3 === 0 ? "♪" : i % 3 === 1 ? "★" : "♥",
          });
        }
        this.rings.push({ x: ox, y: oy - 20, r: 10, maxR: 150, color: "rgba(255, 220, 128, 0.62)", age: 0, life: 1.4 });
        break;
      }

      case "shrimp": {
        // 极限抄网大逃亡：水下聚焦涟漪 + 爆发气泡群
        this.duration = 3.2;
        for (let i = 0; i < 2; i++) {
          this.rings.push({
            x: ox,
            y: oy,
            r: 10,
            maxR: 135 + i * 50,
            color: i === 0 ? "rgba(182, 248, 255, 0.82)" : "rgba(118, 232, 255, 0.55)",
            age: -i * 0.18,
            life: 1.15,
          });
        }
        const tints = ["#8BE9FD", "#D8F9FF", "#FFE985", "#98F5C2"];
        for (let i = 0; i < 20; i++) {
          this.items.push({
            kind: "rainbowBubble",
            x: ox + (Math.random() - 0.5) * 80,
            y: oy + (Math.random() - 0.5) * 40,
            vy: -(68 + Math.random() * 72),
            r: 4 + Math.random() * 7.5,
            phase: Math.random() * Math.PI * 2,
            delay: i * 0.05,
            color: tints[i % tints.length],
          });
        }
        break;
      }

      case "cat": {
        // 箱中刺客：纸箱飞扑冲击波 + 漫天金色星光
        this.duration = 4.2;
        for (let i = 0; i < 2; i++) {
          this.rings.push({
            x: ox,
            y: oy - 24,
            r: 10,
            maxR: 160 + i * 48,
            color: i === 0 ? "rgba(255, 214, 92, 0.8)" : "rgba(255, 118, 126, 0.62)",
            age: -i * 0.18,
            life: 1.15,
          });
        }
        this._burstParticles(ox, oy - 30, 26, ["#FFD452", "#FF6B6B", "#FFF5C2", "#FFA94D"]);
        for (let i = 0; i < 12; i++) {
          this.particles.push({
            x: ox + (Math.random() - 0.5) * 140,
            y: oy - 40 - Math.random() * 55,
            vx: (Math.random() - 0.5) * 48,
            vy: -(38 + Math.random() * 44),
            age: -i * 0.09,
            life: 1.3,
            color: i % 2 === 0 ? "#FFD24C" : "#FF7E96",
            r: 4,
            text: i % 3 === 0 ? "★" : i % 3 === 1 ? "✦" : "♪",
          });
        }
        break;
      }

      case "dog": {
        // 金牌飞盘王：冠军金光环 + 3D 翻飞彩带礼花雨！
        this.duration = 4.8;
        this.rings.push({ x: ox, y: oy - 54, r: 14, maxR: 175, color: "rgba(255, 216, 78, 0.82)", age: 0, life: 1.3 });
        this.rings.push({ x: ox, y: oy - 54, r: 10, maxR: 220, color: "rgba(255, 114, 82, 0.58)", age: -0.22, life: 1.45 });
        const confColors = ["#FFD43B", "#FF6B4A", "#5CD68D", "#5BC0F8", "#FF85B3", "#FFF1A8"];
        for (let i = 0; i < 42; i++) {
          const ang = -Math.PI * 0.12 - Math.random() * Math.PI * 0.76;
          const spd = 160 + Math.random() * 240;
          this.items.push({
            kind: "confetti",
            x: ox + (Math.random() - 0.5) * 70,
            y: oy - 85 + (Math.random() - 0.5) * 30,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 95,
            w: 6 + Math.random() * 5,
            h: 10 + Math.random() * 6,
            rot: Math.random() * Math.PI * 2,
            vrot: (Math.random() - 0.5) * 9,
            flip: Math.random() * Math.PI * 2,
            vflip: 5 + Math.random() * 6,
            color: confColors[i % confColors.length],
          });
        }
        for (let i = 0; i < 10; i++) {
          this.particles.push({
            x: ox + (Math.random() - 0.5) * 140,
            y: oy - 75 - Math.random() * 45,
            vx: (Math.random() - 0.5) * 28,
            vy: -(32 + Math.random() * 28),
            age: -i * 0.12,
            life: 1.45,
            color: i % 2 === 0 ? "#FFD43B" : "#FF6B4A",
            r: 4,
            text: i === 0 ? "🏆" : i % 2 === 0 ? "★" : "✦",
          });
        }
        break;
      }

      case "penguin": {
        // 极光冰洞大丰收：细腻极光微粒与碧蓝光环（主角由 PenguinScene 渲染 3D 合体图）
        this.duration = 5.2;
        for (let i = 0; i < 2; i++) {
          this.rings.push({
            x: ox,
            y: oy,
            r: 12,
            maxR: 165 + i * 55,
            color: i === 0 ? "rgba(104, 255, 206, 0.78)" : "rgba(164, 128, 255, 0.58)",
            age: -i * 0.22,
            life: 1.5,
          });
        }
        this._burstParticles(ox, oy - 20, 28, ["#6CF7B8", "#9D7BFF", "#8AEFFF", "#FFFFFF"]);
        for (let i = 0; i < 14; i++) {
          this.particles.push({
            x: ox + (Math.random() - 0.5) * 180,
            y: oy - 25 - Math.random() * 75,
            vx: (Math.random() - 0.5) * 26,
            vy: -(28 + Math.random() * 32),
            age: -i * 0.16,
            life: 1.8,
            color: i % 3 === 0 ? "#6CF7B8" : i % 3 === 1 ? "#B899FF" : "#A6F6FF",
            r: 3.6,
            text: i % 2 === 0 ? "✦" : "❄",
          });
        }
        break;
      }

      default:
        break;
    }

    return { focusX: this.focusX, focusY: this.focusY };
  }

  _burstParticles(x, y, count, colors) {
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * 0.05 - Math.random() * Math.PI * 0.9;
      const spd = 56 + Math.random() * 140;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 22,
        y: y + (Math.random() - 0.5) * 16,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 24,
        age: 0,
        life: 0.8 + Math.random() * 0.7,
        color: colors[i % colors.length],
        r: 2.6 + Math.random() * 3.2,
        text: null,
      });
    }
  }

  update(dt, canvasW, canvasH, entityPos = null) {
    if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dt);
    if (!this.active) return;

    this.elapsed += dt;
    if (this.elapsed >= this.duration) {
      this.active = false;
      this.items = [];
      this.rings = [];
      this.particles = [];
      this.mistClouds = [];
      this.wave = null;
      this.rainbow = null;
      this.spotlight = null;
      this.sunbeams = [];
      return;
    }

    const ex = entityPos?.x ?? this.originX;
    const ey = entityPos?.y ?? this.originY;

    if (this.spotlight) {
      this.spotlight.x += (ex - this.spotlight.x) * Math.min(1, dt * 4);
      this.spotlight.y += (ey - 48 - this.spotlight.y) * Math.min(1, dt * 4);
    }

    // 扩散波纹
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const rg = this.rings[i];
      rg.age += dt;
      if (rg.age >= rg.life) this.rings.splice(i, 1);
    }

    // 奶象体积水雾云团推进
    for (let i = this.mistClouds.length - 1; i >= 0; i--) {
      const mc = this.mistClouds[i];
      mc.age += dt;
      if (mc.age < 0) continue;
      mc.x += mc.vx * dt;
      mc.y += mc.vy * dt;
      mc.vx *= Math.pow(0.42, dt);
      mc.vy *= Math.pow(0.48, dt);
      mc.vy += 18 * dt;
      if (mc.age >= mc.life) this.mistClouds.splice(i, 1);
    }

    // 实体特效粒子推进
    for (const it of this.items) {
      if (it.kind === "rainbowBubble") {
        if (this.elapsed >= it.delay) {
          it.y += it.vy * dt;
          it.x += Math.sin(this.elapsed * 4.2 + it.phase) * 24 * dt;
        }
      } else if (it.kind === "goldLeaf") {
        it.x += (it.vx + Math.sin(this.elapsed * 2.6 + it.phase) * 28) * dt;
        it.y += it.vy * dt;
        it.rot += it.vrot * dt;
      } else if (it.kind === "refractDrop") {
        it.age += dt;
        if (it.age < 0) continue;
        it.x += it.vx * dt;
        it.y += it.vy * dt;
        it.vy += 430 * dt;
      } else if (it.kind === "moonDandelion") {
        if (this.elapsed >= it.delay) {
          it.angle += it.swirlSpd * dt;
          it.height += it.riseSpd * dt;
        }
      } else if (it.kind === "confetti") {
        it.x += (it.vx + Math.sin(this.elapsed * 5 + it.flip) * 26) * dt;
        it.y += it.vy * dt;
        it.vx *= Math.pow(0.45, dt);
        it.vy += 320 * dt;
        it.vy = Math.min(it.vy, 165);
        it.rot += it.vrot * dt;
        it.flip += it.vflip * dt;
      }
    }

    // 粒子推进
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age < 0) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (!p.text && !p.bokeh) p.vy += 120 * dt;
      if (p.age >= p.life) this.particles.splice(i, 1);
    }
  }

  draw(ctx, canvasW, canvasH) {
    if (!this.active) return;
    const fadeOut = this.elapsed > this.duration - 0.7 ? Math.max(0, (this.duration - this.elapsed) / 0.7) : 1;

    ctx.save();
    ctx.globalAlpha = fadeOut;

    // 1. 奶蟹「潮汐寻宝」：真实清透海浪涌上沙滩再退潮
    if (this.wave) {
      const t = this.elapsed / this.duration;
      // 涌浪曲线：快速冲上沙滩(0..0.38) -> 停留泛白沫(0.38..0.55) -> 温柔退潮(0.55..0.95)
      let surge = 0;
      if (t < 0.36) {
        const k = t / 0.36;
        surge = 1 - Math.pow(1 - k, 2.4);
      } else if (t < 0.56) {
        surge = 1 - Math.sin(((t - 0.36) / 0.2) * Math.PI * 0.5) * 0.06;
      } else {
        const k = Math.min(1, (t - 0.56) / 0.4);
        surge = 0.94 * Math.pow(1 - k, 1.7);
      }
      if (surge > 0.01) {
        const startY = canvasH * 0.24;
        const edgeY = startY + (this.wave.maxReachY - startY) * surge;
        ctx.save();
        const waterGrad = ctx.createLinearGradient(0, startY - 40, 0, edgeY + 18);
        waterGrad.addColorStop(0, "rgba(72, 186, 214, 0.0)");
        waterGrad.addColorStop(0.45, `rgba(92, 206, 228, ${0.26 * surge})`);
        waterGrad.addColorStop(0.86, `rgba(176, 238, 248, ${0.38 * surge})`);
        waterGrad.addColorStop(1, `rgba(255, 255, 255, ${0.62 * surge})`);

        ctx.beginPath();
        ctx.moveTo(0, startY - 30);
        ctx.lineTo(canvasW, startY - 30);
        for (let i = this.wave.foamSeeds.length - 1; i >= 0; i--) {
          const fs = this.wave.foamSeeds[i];
          const px = fs.u * canvasW;
          const py = edgeY + Math.sin(this.elapsed * 3.4 + fs.phase) * fs.amp * surge;
          ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = waterGrad;
        ctx.fill();

        // 浪尖蕾丝白沫边线
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.78 * surge})`;
        ctx.lineWidth = 4.5;
        ctx.lineCap = "round";
        ctx.beginPath();
        for (let i = 0; i < this.wave.foamSeeds.length; i++) {
          const fs = this.wave.foamSeeds[i];
          const px = fs.u * canvasW;
          const py = edgeY + Math.sin(this.elapsed * 3.4 + fs.phase) * fs.amp * surge;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    // 2. 奶鸟「林间光斑合唱」：金色森林丁达尔光柱
    if (this.sunbeams.length > 0) {
      const beamIn = Math.min(1, this.elapsed / 0.65);
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      for (const b of this.sunbeams) {
        const sway = Math.sin(this.elapsed * 0.9 + b.phase) * 20;
        const pulse = (0.2 + 0.08 * Math.sin(this.elapsed * 2.1 + b.phase)) * beamIn * fadeOut;
        const grad = ctx.createLinearGradient(b.topX, 0, b.botX + sway, canvasH * 0.92);
        grad.addColorStop(0, `rgba(255, 245, 190, ${pulse})`);
        grad.addColorStop(0.55, `rgba(255, 224, 130, ${pulse * 0.55})`);
        grad.addColorStop(1, "rgba(255, 215, 110, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(b.topX - b.topW * 0.5, 0);
        ctx.lineTo(b.topX + b.topW * 0.5, 0);
        ctx.lineTo(b.botX + sway + b.botW * 0.5, canvasH * 0.92);
        ctx.lineTo(b.botX + sway - b.botW * 0.5, canvasH * 0.92);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 3. 奶兔「月兔星河夜」& 奶鼠「午夜米其林」柔和聚光灯
    if (this.spotlight) {
      const spIn = Math.min(1, this.elapsed / 0.55);
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const sp = this.spotlight;
      const g = ctx.createRadialGradient(sp.x, sp.y, 12, sp.x, sp.y, sp.radius * 1.45);
      g.addColorStop(0, sp.colorTop);
      g.addColorStop(0.55, sp.colorMid);
      g.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.globalAlpha = fadeOut * spIn;
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, canvasW, canvasH);
      ctx.restore();
    }

    // 4. 奶象「草原彩虹浴」：真实体积水雾 + 七色光学彩虹折射弧！
    if (this.rainbow) {
      const rb = this.rainbow;
      const rbIn = Math.min(1, Math.max(0, (this.elapsed - 0.25) / 0.85));
      const rbOut = this.elapsed > this.duration - 1.0 ? Math.max(0, (this.duration - this.elapsed) / 1.0) : 1;
      const rbAlpha = rbIn * rbOut;

      // 4a. 体积水雾云团（轻薄半透明雾气扩散，为彩虹提供真实折射介质）
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      for (const mc of this.mistClouds) {
        if (mc.age < 0) continue;
        const mt = mc.age / mc.life;
        const r = mc.r + (mc.maxR - mc.r) * Math.pow(mt, 0.7);
        const a = Math.sin(mt * Math.PI) * 0.22 * fadeOut;
        const mg = ctx.createRadialGradient(mc.x, mc.y, r * 0.1, mc.x, mc.y, r);
        mg.addColorStop(0, `rgba(245, 252, 255, ${a})`);
        mg.addColorStop(0.5, `rgba(216, 242, 255, ${a * 0.55})`);
        mg.addColorStop(1, "rgba(210, 238, 255, 0)");
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(mc.x, mc.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 4b. 真实七色光学彩虹折射主虹（ROYGBIV 柔焦径向渐变 + 淡淡副虹！）
      if (rbAlpha > 0.01) {
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        const rInner = rb.radius - rb.width * 0.5;
        const rOuter = rb.radius + rb.width * 0.5;
        const arcGrad = ctx.createRadialGradient(rb.cx, rb.cy, rInner, rb.cx, rb.cy, rOuter);
        arcGrad.addColorStop(0.0, "rgba(155, 110, 255, 0)");
        arcGrad.addColorStop(0.14, `rgba(148, 108, 255, ${0.26 * rbAlpha})`);
        arcGrad.addColorStop(0.28, `rgba(82, 168, 255, ${0.30 * rbAlpha})`);
        arcGrad.addColorStop(0.42, `rgba(74, 232, 224, ${0.32 * rbAlpha})`);
        arcGrad.addColorStop(0.55, `rgba(126, 242, 126, ${0.32 * rbAlpha})`);
        arcGrad.addColorStop(0.68, `rgba(255, 238, 102, ${0.36 * rbAlpha})`);
        arcGrad.addColorStop(0.80, `rgba(255, 166, 76, ${0.34 * rbAlpha})`);
        arcGrad.addColorStop(0.90, `rgba(255, 96, 108, ${0.30 * rbAlpha})`);
        arcGrad.addColorStop(1.0, "rgba(255, 96, 108, 0)");

        ctx.strokeStyle = arcGrad;
        ctx.lineWidth = rb.width;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(rb.cx, rb.cy, rb.radius, Math.PI * 1.08, Math.PI * 1.92);
        ctx.stroke();

        // 淡淡的光学副虹（外侧反序极柔折射）
        const secR = rb.radius + rb.width * 1.15;
        const secW = rb.width * 0.65;
        const secGrad = ctx.createRadialGradient(rb.cx, rb.cy, secR - secW * 0.5, rb.cx, rb.cy, secR + secW * 0.5);
        secGrad.addColorStop(0.0, "rgba(255, 110, 120, 0)");
        secGrad.addColorStop(0.28, `rgba(255, 130, 120, ${0.11 * rbAlpha})`);
        secGrad.addColorStop(0.55, `rgba(140, 235, 170, ${0.11 * rbAlpha})`);
        secGrad.addColorStop(0.82, `rgba(125, 155, 255, ${0.10 * rbAlpha})`);
        secGrad.addColorStop(1.0, "rgba(125, 155, 255, 0)");
        ctx.strokeStyle = secGrad;
        ctx.lineWidth = secW;
        ctx.beginPath();
        ctx.arc(rb.cx, rb.cy, secR, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 5. 扩散光环波纹
    for (const rg of this.rings) {
      if (rg.age < 0) continue;
      const t = Math.min(1, rg.age / rg.life);
      const r = rg.r + (rg.maxR - rg.r) * (1 - Math.pow(1 - t, 2.2));
      ctx.save();
      ctx.globalAlpha = fadeOut * (1 - t) * 0.85;
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = 4 * (1 - t * 0.6);
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 6. 各奇遇专属实体绘制
    for (const it of this.items) {
      if (it.kind === "rainbowBubble") {
        if (this.elapsed < it.delay) continue;
        ctx.save();
        ctx.strokeStyle = it.color;
        ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(it.x, it.y, it.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.82)";
        ctx.beginPath();
        ctx.arc(it.x - it.r * 0.32, it.y - it.r * 0.32, it.r * 0.24, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (it.kind === "goldLeaf") {
        ctx.save();
        ctx.translate(it.x, it.y);
        ctx.rotate(it.rot);
        ctx.shadowColor = "rgba(255, 232, 128, 0.65)";
        ctx.shadowBlur = 8;
        ctx.fillStyle = it.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, it.size, it.size * 0.46, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (it.kind === "refractDrop") {
        if (it.age < 0 || it.age >= it.life) continue;
        const a = Math.min(1, it.age / 0.14) * Math.max(0, 1 - it.age / it.life);
        const speedAng = Math.atan2(it.vy, it.vx);
        const tw = 0.55 + 0.45 * Math.sin(this.elapsed * 14 + it.shimmerPhase);
        ctx.save();
        ctx.globalAlpha = fadeOut * a * 0.92;
        ctx.translate(it.x, it.y);
        ctx.rotate(speedAng);
        // 晶莹拉长水珠主体
        const dg = ctx.createRadialGradient(-it.r * 0.25, -it.r * 0.25, 0.3, 0, 0, it.r * 1.4);
        dg.addColorStop(0, "rgba(255, 255, 255, 0.96)");
        dg.addColorStop(0.48, "rgba(208, 244, 255, 0.52)");
        dg.addColorStop(1, it.prism);
        ctx.fillStyle = dg;
        ctx.beginPath();
        ctx.ellipse(0, 0, it.r * 1.45, it.r * 0.82, 0, 0, Math.PI * 2);
        ctx.fill();
        // 棱镜十字星光高光折射
        if (tw > 0.78 && it.r > 4.2) {
          ctx.strokeStyle = `rgba(255, 255, 255, ${0.85 * tw})`;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(-it.r * 1.6, 0);
          ctx.lineTo(it.r * 1.6, 0);
          ctx.moveTo(0, -it.r * 1.6);
          ctx.lineTo(0, it.r * 1.6);
          ctx.stroke();
        }
        ctx.restore();
      } else if (it.kind === "moonDandelion") {
        if (this.elapsed < it.delay) continue;
        const cx = this.spotlight ? this.spotlight.x : this.originX;
        const cy = (this.spotlight ? this.spotlight.y + 80 : this.originY) - it.height;
        const px = cx + Math.cos(it.angle) * it.radius;
        const py = cy + Math.sin(it.angle) * (it.radius * 0.26);
        const glow = 0.55 + 0.45 * Math.sin(this.elapsed * 3.8 + it.phase);
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        const rg = ctx.createRadialGradient(px, py, 0.5, px, py, it.size * 4.2);
        rg.addColorStop(0, `rgba(245, 253, 255, ${0.95 * glow * fadeOut})`);
        rg.addColorStop(0.4, `rgba(176, 228, 255, ${0.42 * glow * fadeOut})`);
        rg.addColorStop(1, "rgba(140, 206, 255, 0)");
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(px, py, it.size * 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.78 * glow * fadeOut})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px, py + it.size * 2.1);
        ctx.stroke();
        ctx.restore();
      } else if (it.kind === "confetti") {
        ctx.save();
        ctx.translate(it.x, it.y);
        ctx.rotate(it.rot);
        ctx.scale(Math.cos(it.flip), 1);
        ctx.fillStyle = it.color;
        ctx.fillRect(-it.w * 0.5, -it.h * 0.5, it.w, it.h);
        ctx.restore();
      }
    }

    // 7. 缤纷光斑 / 音符 / 散景粒子
    for (const p of this.particles) {
      if (p.age < 0) continue;
      const a = Math.sin(Math.min(1, p.age / p.life) * Math.PI);
      ctx.save();
      if (p.bokeh) {
        ctx.globalCompositeOperation = "screen";
        ctx.globalAlpha = fadeOut * a * 0.45;
        const bg = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, p.r * 2.2);
        bg.addColorStop(0, p.color);
        bg.addColorStop(0.65, p.color);
        bg.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.text) {
        ctx.globalAlpha = fadeOut * a;
        ctx.font = '800 19px -apple-system, "PingFang SC", sans-serif';
        ctx.textAlign = "center";
        ctx.lineWidth = 3;
        ctx.strokeStyle = "rgba(32, 24, 14, 0.5)";
        ctx.strokeText(p.text, p.x, p.y);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
      } else {
        ctx.globalAlpha = fadeOut * a;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.restore();
  }
}
