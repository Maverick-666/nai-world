import { loadImageWithRetry } from "../imgLoader.js";

/**
 * 潮间带微景观栖息地：
 * - 高清写实沙滩底图 (beach-day.webp)
 * - 实时动态涨退海浪、浪沫与湿沙光泽
 * - 蟹足脚印、手指沙痕、拔河拖痕与刨沙微粒
 * - 左上角隐蔽小贝壳彩蛋热区
 * - 白昼阳光 ↔ 月光夜潮平滑光影过渡
 */
export class BeachHabitat {
  constructor() {
    this.bgImage = new Image();
    this.bgLoaded = false;
    loadImageWithRetry(this.bgImage, "assets/images/beach-day.webp", {
      priority: "high",
      onLoad: () => {
        this.bgLoaded = true;
      },
    });

    // 当前画面与原图的映射矩形（用于对齐岩石、贝壳和海岸线）
    this.drawRect = { x: 0, y: 0, w: 1, h: 1 };

    // 海浪周期相位
    this.waveTime = 0;
    this.waveSurge = 0.5;

    // 日夜过渡值 (0 = 白昼, 1 = 月光夜潮)
    this.targetNight = 0;
    this.nightMix = 0;

    // 沙地痕迹（脚印、手指划痕、拔河拖痕）
    this.marks = [];
    // 飞溅的沙粒 / 水滴微粒
    this.particles = [];
    // 贝壳轻闪提示
    this.shellHover = false;
    this.shellGlow = 0;
  }

  setNightMode(isNight) {
    this.targetNight = isNight ? 1 : 0;
  }

  /** 将原图归一化坐标 (u, v in 0..1) 转换为当前画布像素坐标 */
  uvToCanvas(u, v) {
    return {
      x: this.drawRect.x + u * this.drawRect.w,
      y: this.drawRect.y + v * this.drawRect.h,
    };
  }

  /** 将画布像素坐标转换为原图归一化坐标 */
  canvasToUV(x, y) {
    return {
      u: (x - this.drawRect.x) / (this.drawRect.w || 1),
      v: (y - this.drawRect.y) / (this.drawRect.h || 1),
    };
  }

  /** 获取左上角奶白色螺旋贝壳的位置与点击半径 */
  getShellHitCircle() {
    const p = this.uvToCanvas(0.145, 0.362);
    return { x: p.x, y: p.y, r: Math.min(this.drawRect.w, this.drawRect.h) * 0.048 };
  }

  /** 检查点是否在可活动的沙滩范围内（避开左上角礁石和右上角深水区） */
  clampToPlayableSand(x, y, canvasW, canvasH, margin = 64) {
    const uv = this.canvasToUV(x, y);
    let u = Math.max(0.16, Math.min(0.76, uv.u));
    let v = Math.max(0.24, Math.min(0.84, uv.v));

    // 避开左上角礁石与贝壳区域
    if (u < 0.34 && v < 0.48) {
      if (0.34 - u < 0.48 - v) {
        u = 0.34;
      } else {
        v = 0.48;
      }
    }

    // 避开右上角对角海岸线深水区（海岸线大致经过 (0.48, 0) 到 (0.98, 0.72)）
    const waterLineU = 0.45 + v * 0.66;
    if (u > waterLineU - 0.07) {
      u = waterLineU - 0.07;
    }

    const p = this.uvToCanvas(u, v);
    return {
      x: Math.max(margin, Math.min(canvasW - margin, p.x)),
      y: Math.max(margin, Math.min(canvasH - margin, p.y)),
    };
  }

  addFootprint(x, y, radius = 4.2, alpha = 0.42, angle = 0.15) {
    this.marks.push({
      type: "dot",
      x,
      y,
      r: radius,
      angle,
      alpha,
      age: 0,
      life: 13.5,
    });
    if (this.marks.length > 360) {
      this.marks.shift();
    }
  }

  addSandTrail(x1, y1, x2, y2, width = 8, alpha = 0.22) {
    this.marks.push({
      type: "line",
      x1,
      y1,
      x2,
      y2,
      w: width,
      alpha,
      age: 0,
      life: 9.0,
    });
    if (this.marks.length > 360) {
      this.marks.shift();
    }
  }

  spawnSandBurst(x, y, count = 10, speedScale = 1) {
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * 0.1 - Math.random() * Math.PI * 0.8;
      const spd = (45 + Math.random() * 95) * speedScale;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 28,
        y: y + (Math.random() - 0.5) * 14,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        r: 1.8 + Math.random() * 2.8,
        life: 0.45 + Math.random() * 0.35,
        age: 0,
        color: Math.random() > 0.4 ? "#dcc296" : "#b89a6e",
      });
    }
  }

  update(dt, pointerX, pointerY) {
    this.waveTime += dt;
    // 自然缓慢的海浪节拍（约 6.8 秒一个呼吸周期）
    const raw = Math.sin(this.waveTime * 0.92) * 0.65 + Math.sin(this.waveTime * 1.63 + 1.1) * 0.35;
    this.waveSurge = 0.5 + raw * 0.5;

    // 日夜平滑过渡
    this.nightMix += (this.targetNight - this.nightMix) * Math.min(1, dt * 4.5);

    // 贝壳 hover 检测
    const shell = this.getShellHitCircle();
    const dist = Math.hypot(pointerX - shell.x, pointerY - shell.y);
    this.shellHover = dist <= shell.r;
    const targetGlow = this.shellHover ? 1 : 0;
    this.shellGlow += (targetGlow - this.shellGlow) * Math.min(1, dt * 8);

    // 更新沙痕衰减
    for (let i = this.marks.length - 1; i >= 0; i--) {
      const m = this.marks[i];
      m.age += dt;
      if (m.age >= m.life) {
        this.marks.splice(i, 1);
      }
    }

    // 更新沙粒微粒
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 290 * dt;
      if (p.age >= p.life) {
        this.particles.splice(i, 1);
      }
    }
  }

  _computeCoverRect(canvasW, canvasH) {
    const imgW = this.bgLoaded ? this.bgImage.naturalWidth : 1228;
    const imgH = this.bgLoaded ? this.bgImage.naturalHeight : 768;
    const scale = Math.max(canvasW / imgW, canvasH / imgH);
    const w = imgW * scale;
    const h = imgH * scale;
    this.drawRect = {
      x: (canvasW - w) * 0.5,
      y: (canvasH - h) * 0.5,
      w,
      h,
    };
  }

  /** 绘制底图、动态海浪与沙痕（在奶蟹下方） */
  drawBackground(ctx, w, h) {
    this._computeCoverRect(w, h);

    if (this.bgLoaded) {
      ctx.drawImage(
        this.bgImage,
        this.drawRect.x,
        this.drawRect.y,
        this.drawRect.w,
        this.drawRect.h
      );
    } else {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, "#e5d1ab");
      grad.addColorStop(1, "#c9ae80");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    // 动态海浪漫滩层
    this._drawDynamicWave(ctx, w, h);

    // 沙地脚印与划痕层
    this._drawSandMarks(ctx);

    // 隐蔽小贝壳轻柔微光（鼠标悬停时浮现，提示可双击）
    if (this.shellGlow > 0.02) {
      const shell = this.getShellHitCircle();
      ctx.save();
      const rg = ctx.createRadialGradient(shell.x, shell.y, 2, shell.x, shell.y, shell.r * 1.45);
      rg.addColorStop(0, `rgba(255, 245, 200, ${0.42 * this.shellGlow})`);
      rg.addColorStop(1, "rgba(255, 245, 200, 0)");
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(shell.x, shell.y, shell.r * 1.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawDynamicWave(ctx, w, h) {
    const surge = this.waveSurge; // 0..1
    const push = (surge - 0.35) * 0.048; // 浪头柔和漫上湿沙的振幅

    // 紧贴写实底图真实海岸线，叠加多频有机浪缘曲线（避免生硬直线感）
    const steps = 28;
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const baseU = 0.52 + t * 0.50;
      const baseV = -0.02 + t * 0.59;
      const organic =
        Math.sin(t * 14.0 + this.waveTime * 1.4) * 0.014 +
        Math.cos(t * 23.0 - this.waveTime * 2.1) * 0.007 +
        Math.sin(t * 6.5 + 0.8) * 0.016;
      const u = baseU - push + organic;
      const v = baseV + push * 0.65 + organic * 0.5;
      pts.push(this.uvToCanvas(u, v));
    }

    ctx.save();

    // 1. 浅滩薄水膜 + 湿沙柔光漫反射
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const curr = pts[i];
      ctx.quadraticCurveTo(prev.x, prev.y, (prev.x + curr.x) * 0.5, (prev.y + curr.y) * 0.5);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(w + 60, last.y);
    ctx.lineTo(w + 60, -40);
    ctx.lineTo(pts[0].x, -40);
    ctx.closePath();

    const waterGrad = ctx.createLinearGradient(w * 0.56, h * 0.38, w * 0.96, h * 0.04);
    if (this.nightMix < 0.5) {
      waterGrad.addColorStop(0, `rgba(128, 206, 212, ${0.06 + surge * 0.11})`);
      waterGrad.addColorStop(0.35, `rgba(74, 174, 190, ${0.12 + surge * 0.1})`);
      waterGrad.addColorStop(1, "rgba(46, 146, 170, 0.16)");
    } else {
      waterGrad.addColorStop(0, `rgba(92, 168, 224, ${0.08 + surge * 0.11})`);
      waterGrad.addColorStop(1, "rgba(32, 82, 134, 0.2)");
    }
    ctx.fillStyle = waterGrad;
    ctx.fill();

    // 2. 柔雾状白浪泡沫边缘（羽化阴影模拟真实海沫，告别生硬线条）
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const curr = pts[i];
      ctx.quadraticCurveTo(prev.x, prev.y, (prev.x + curr.x) * 0.5, (prev.y + curr.y) * 0.5);
    }
    ctx.lineCap = "round";
    ctx.shadowColor = `rgba(255, 255, 255, ${0.38 + surge * 0.3})`;
    ctx.shadowBlur = 10;
    ctx.lineWidth = 4.5 + surge * 4.5;
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.16 + surge * 0.24})`;
    ctx.stroke();

    // 浪尖散落小泡沫颗粒
    ctx.shadowBlur = 0;
    for (let i = 2; i < pts.length - 1; i += 2) {
      const p = pts[i];
      const puff = 2.2 + ((i * 7) % 4) * 0.9 + surge * 2.2;
      ctx.fillStyle = `rgba(255, 255, 255, ${0.22 + surge * 0.28})`;
      ctx.beginPath();
      ctx.arc(p.x + Math.sin(i * 3.1 + this.waveTime) * 4, p.y - 2, puff, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. 午后阳光 / 月夜微荧光海面闪点
    const sparkleCount = this.nightMix > 0.4 ? 14 : 10;
    for (let i = 0; i < sparkleCount; i++) {
      const phase = Math.sin(this.waveTime * (1.8 + (i % 4) * 0.5) + i * 2.17);
      if (phase < 0.45) continue;
      const su = 0.64 + ((i * 0.173) % 0.32);
      const sv = 0.05 + ((i * 0.291) % 0.42);
      const sp = this.uvToCanvas(su, sv);
      const a = (phase - 0.45) * 1.4;
      ctx.fillStyle =
        this.nightMix > 0.45
          ? `rgba(148, 232, 255, ${a * 0.72})`
          : `rgba(255, 252, 232, ${a * 0.65})`;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 1.5 + a * 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _drawSandMarks(ctx) {
    if (this.marks.length === 0) return;
    ctx.save();
    for (const m of this.marks) {
      const remain = 1 - m.age / m.life;
      // 前半段保持清晰，后半段柔和抚平消失
      const ease = remain > 0.45 ? 1 : remain / 0.45;
      const fade = ease * ease * m.alpha;
      if (m.type === "dot") {
        // 真实湿沙凹坑：左上受光凹陷暗影 + 右下堆起微亮沙脊（强 3D 浮雕感）
        ctx.fillStyle = `rgba(92, 65, 34, ${fade})`;
        ctx.beginPath();
        ctx.ellipse(m.x, m.y, m.r * 1.35, m.r * 0.72, m.angle || 0.15, 0, Math.PI * 2);
        ctx.fill();

        // 坑内深核
        ctx.fillStyle = `rgba(74, 50, 24, ${fade * 0.55})`;
        ctx.beginPath();
        ctx.ellipse(m.x - m.r * 0.18, m.y - m.r * 0.14, m.r * 0.65, m.r * 0.36, m.angle || 0.15, 0, Math.PI * 2);
        ctx.fill();

        // 右下缘被挤起的暖亮细沙凸边
        ctx.fillStyle = `rgba(255, 247, 224, ${fade * 0.62})`;
        ctx.beginPath();
        ctx.ellipse(m.x + m.r * 0.42, m.y + m.r * 0.38, m.r * 0.85, m.r * 0.38, m.angle || 0.15, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = `rgba(104, 76, 44, ${fade})`;
        ctx.lineWidth = m.w;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(m.x1, m.y1);
        ctx.lineTo(m.x2, m.y2);
        ctx.stroke();

        // 拖痕边缘柔和亮沙边
        ctx.strokeStyle = `rgba(255, 246, 224, ${fade * 0.35})`;
        ctx.lineWidth = Math.max(1.5, m.w * 0.28);
        ctx.beginPath();
        ctx.moveTo(m.x1 + 2, m.y1 + m.w * 0.42);
        ctx.lineTo(m.x2 + 2, m.y2 + m.w * 0.42);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /** 绘制飞溅沙粒 + 月光夜潮光影覆层（在所有角色上方） */
  drawForegroundLighting(ctx, w, h) {
    // 飞溅的沙粒
    if (this.particles.length > 0) {
      ctx.save();
      for (const p of this.particles) {
        const a = Math.max(0, 1 - p.age / p.life);
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 柔和午后阳光或冷蓝月光覆层
    if (this.nightMix > 0.01) {
      ctx.save();
      // 深海蓝乘算暗调
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = `rgba(56, 86, 134, ${this.nightMix * 0.72})`;
      ctx.fillRect(0, 0, w, h);

      // 右上倾泻的冷银月光
      ctx.globalCompositeOperation = "screen";
      const moonGrad = ctx.createRadialGradient(w * 0.85, h * 0.12, 20, w * 0.78, h * 0.2, w * 0.72);
      moonGrad.addColorStop(0, `rgba(162, 206, 255, ${this.nightMix * 0.24})`);
      moonGrad.addColorStop(0.55, `rgba(74, 124, 188, ${this.nightMix * 0.09})`);
      moonGrad.addColorStop(1, "rgba(18, 36, 62, 0)");
      ctx.fillStyle = moonGrad;
      ctx.fillRect(0, 0, w, h);

      // 轻微四角暗角增加沉浸感
      ctx.globalCompositeOperation = "source-over";
      const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.28, w * 0.5, h * 0.5, w * 0.72);
      vig.addColorStop(0, "rgba(8, 16, 30, 0)");
      vig.addColorStop(1, `rgba(6, 12, 24, ${this.nightMix * 0.42})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    } else {
      // 白昼温暖阳光微晕
      ctx.save();
      const sunGrad = ctx.createRadialGradient(w * 0.36, h * 0.16, 10, w * 0.42, h * 0.28, w * 0.55);
      sunGrad.addColorStop(0, "rgba(255, 248, 220, 0.12)");
      sunGrad.addColorStop(1, "rgba(255, 248, 220, 0)");
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }
}
