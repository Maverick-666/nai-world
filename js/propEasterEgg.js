/**
 * 9 大栖息地「景观小物实体互动」彩蛋引擎（v2.0 方案 A）：
 * 彻底解绑“点场景小物 -> 突兀大笑”的旧链路，让每个场景标志小物真正活过来与当前物种互动：
 * 1. crab    · 小贝壳弹开吐出 4 颗珠光大珍珠 + 浪花涟漪，奶蟹横冲去抱珍珠
 * 2. bird    · 小红蘑菇喷出金色发光孢子，召来 5 只彩蝶绕着奶鸟飞舞
 * 3. elephant· 小红花仙人掌盛开飘花瓣，奶象长鼻喷出一道彩虹水雾浇花
 * 4. rabbit  · 鲜红野草莓弹跳滚出草坪，奶兔蹦过去啃出粉红果汁泡泡
 * 5. scorpion· 赤红沙漠水晶共鸣荡开蓝紫极光波纹 + 荧光星沙
 * 6. mouse   · 樱桃番茄咕噜噜滚过厨房木桌，奶鼠欢快追着顶番茄
 * 7. shrimp  · 鲜红小海星旋转吐出彩虹气泡柱，双奶虾顺着气泡流冲浪翻跟头
 * 8. cat     · 窗台小猫草洒出猫薄荷嫩叶 + 金色小星星音符，奶猫吸嗨打滚
 * 9. dog     · 亮黄网球咚咚咚弹跳飞进草坪，奶狗全速冲刺满院子扑球
 */

export class HabitatPropShow {
  constructor(audio, onDiscover = null) {
    this.audio = audio;
    this.onDiscover = onDiscover;
    this.speciesId = "crab";
    this.active = false;
    this.elapsed = 0;
    this.duration = 4.2;
    this.cooldown = 0;
    this.originX = 120;
    this.originY = 380;
    this.focusX = 420;
    this.focusY = 380;
    this.items = [];
    this.rings = [];
    this.particles = [];
    this.mistArc = null;
  }

  reset() {
    this.active = false;
    this.elapsed = 0;
    this.cooldown = 0;
    this.items = [];
    this.rings = [];
    this.particles = [];
    this.mistArc = null;
  }

  /**
   * 触发当前物种的景观小物实体互动彩蛋
   * @returns {{ focusX: number, focusY: number } | null}
   */
  trigger(speciesId, ox, oy, canvasW, canvasH, entityPos = null) {
    if (this.cooldown > 0) return null;
    this.speciesId = speciesId;
    this.active = true;
    this.elapsed = 0;
    this.cooldown = 1.1;
    this.originX = ox;
    this.originY = oy;
    this.items = [];
    this.rings = [];
    this.particles = [];
    this.mistArc = null;

    if (this.audio) this.audio.playSparkleChime(false);
    if (this.onDiscover) this.onDiscover(speciesId, "prop");

    const cx = entityPos?.x ?? canvasW * 0.5;
    const cy = entityPos?.y ?? canvasH * 0.68;

    switch (speciesId) {
      case "crab": {
        this.duration = 4.4;
        const targetX = Math.max(canvasW * 0.28, Math.min(canvasW * 0.68, ox + canvasW * 0.28));
        const targetY = Math.max(canvasH * 0.56, Math.min(canvasH * 0.78, oy + canvasH * 0.16));
        this.focusX = targetX;
        this.focusY = targetY;
        this.rings.push({ x: ox, y: oy, r: 10, maxR: 120, color: "rgba(180, 240, 255, 0.72)", age: 0, life: 1.1 });
        for (let i = 0; i < 4; i++) {
          const destX = targetX + (i - 1.5) * 34 + (Math.random() - 0.5) * 14;
          const destY = targetY + (Math.random() - 0.5) * 26;
          this.items.push({
            kind: "pearl",
            x: ox,
            y: oy,
            z: 6,
            vx: (destX - ox) / 0.85,
            vy: (destY - oy) / 0.85,
            vz: 240 + i * 32,
            r: 8.5 + (i % 2) * 2,
            phase: i * 1.4,
            settled: false,
          });
        }
        this._burstParticles(ox, oy, 14, ["#FFFDF4", "#BEEBFF", "#FFE9A8"]);
        break;
      }

      case "bird": {
        this.duration = 4.8;
        this.focusX = cx;
        this.focusY = cy - 46;
        this._burstParticles(ox, oy - 12, 22, ["#FFE87A", "#C4FF88", "#FFF9D6"]);
        this.rings.push({ x: ox, y: oy - 10, r: 8, maxR: 92, color: "rgba(255, 232, 118, 0.65)", age: 0, life: 0.9 });
        const colors = ["#FFD65A", "#FF8FA3", "#8CE6FF", "#C8F560", "#FFB36B"];
        for (let i = 0; i < 5; i++) {
          this.items.push({
            kind: "butterfly",
            x: ox + (Math.random() - 0.5) * 20,
            y: oy - 16,
            angle: (i / 5) * Math.PI * 2,
            orbitR: 54 + i * 18,
            orbitSpd: (i % 2 === 0 ? 1 : -1) * (1.8 + i * 0.25),
            flap: Math.random() * 6,
            color: colors[i % colors.length],
            size: 9 + (i % 2) * 2,
          });
        }
        break;
      }

      case "elephant": {
        this.duration = 4.2;
        this.focusX = ox + Math.min(canvasW * 0.22, 160);
        this.focusY = Math.max(canvasH * 0.6, Math.min(canvasH * 0.82, oy - 6));
        this.rings.push({ x: ox, y: oy - 18, r: 8, maxR: 110, color: "rgba(255, 136, 168, 0.72)", age: 0, life: 1.0 });
        for (let i = 0; i < 14; i++) {
          const ang = -Math.PI * 0.9 + Math.random() * Math.PI * 0.8;
          const spd = 48 + Math.random() * 86;
          this.items.push({
            kind: "petal",
            x: ox + (Math.random() - 0.5) * 16,
            y: oy - 18,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 35,
            rot: Math.random() * Math.PI * 2,
            vrot: (Math.random() - 0.5) * 5,
            color: i % 2 === 0 ? "#FF6F91" : "#FFB5C8",
            size: 6.5 + Math.random() * 3.5,
          });
        }
        // 彩虹浇花水雾弧线（从奶象位置喷向仙人掌红花！）
        this.mistArc = { fromX: cx, fromY: cy - 68, toX: ox, toY: oy - 16, age: 0 };
        break;
      }

      case "rabbit": {
        this.duration = 4.2;
        const landX = Math.max(canvasW * 0.3, Math.min(canvasW * 0.62, ox + canvasW * 0.24));
        const landY = Math.max(canvasH * 0.64, Math.min(canvasH * 0.82, oy - 12));
        this.focusX = landX;
        this.focusY = landY;
        this.items.push({
          kind: "strawberry",
          x: ox,
          y: oy,
          z: 10,
          vx: (landX - ox) / 0.72,
          vy: (landY - oy) / 0.72,
          vz: 270,
          rot: 0,
          bounces: 0,
          eaten: false,
        });
        this._burstParticles(ox, oy - 6, 12, ["#FF6B84", "#FFD1DC", "#8CE058"]);
        break;
      }

      case "scorpion": {
        this.duration = 4.6;
        this.focusX = ox + Math.min(canvasW * 0.16, 130);
        this.focusY = oy - 10;
        for (let i = 0; i < 3; i++) {
          this.rings.push({
            x: ox,
            y: oy - 10,
            r: 8,
            maxR: canvasW * (0.42 + i * 0.14),
            color: i % 2 === 0 ? "rgba(74, 245, 255, 0.76)" : "rgba(182, 118, 255, 0.68)",
            age: -i * 0.28,
            life: 1.55,
          });
        }
        this._burstParticles(ox, oy - 12, 28, ["#5CF8FF", "#C284FF", "#FF78B8", "#FFF5B8"]);
        break;
      }

      case "mouse": {
        this.duration = 4.4;
        const landX = Math.max(canvasW * 0.34, Math.min(canvasW * 0.72, ox + canvasW * 0.34));
        const landY = Math.max(canvasH * 0.62, Math.min(canvasH * 0.8, oy - 16));
        this.focusX = landX;
        this.focusY = landY;
        this.items.push({
          kind: "tomato",
          x: ox,
          y: oy,
          z: 8,
          vx: (landX - ox) / 0.85,
          vy: (landY - oy) / 0.85,
          vz: 230,
          rot: 0,
          bounces: 0,
        });
        this._burstParticles(ox, oy - 6, 10, ["#FF5A4E", "#FFE066", "#7ED957"]);
        break;
      }

      case "shrimp": {
        this.duration = 4.6;
        this.focusX = ox + Math.min(canvasW * 0.12, 95);
        this.focusY = Math.max(canvasH * 0.38, oy - canvasH * 0.28);
        this.rings.push({ x: ox, y: oy, r: 8, maxR: 115, color: "rgba(145, 236, 255, 0.72)", age: 0, life: 1.1 });
        const tints = ["#8BE9FD", "#FFB8E0", "#FFE985", "#98F5C2", "#D3B6FF"];
        for (let i = 0; i < 24; i++) {
          this.items.push({
            kind: "rainbowBubble",
            x: ox + (Math.random() - 0.5) * 44,
            y: oy - Math.random() * 14,
            vy: -(72 + Math.random() * 68),
            r: 5 + Math.random() * 8,
            phase: Math.random() * Math.PI * 2,
            delay: i * 0.11,
            color: tints[i % tints.length],
          });
        }
        break;
      }

      case "cat": {
        this.duration = 4.4;
        this.focusX = cx;
        this.focusY = cy;
        this.rings.push({ x: ox, y: oy, r: 8, maxR: 96, color: "rgba(138, 224, 114, 0.68)", age: 0, life: 1.0 });
        for (let i = 0; i < 16; i++) {
          this.items.push({
            kind: "catnip",
            x: ox + (Math.random() - 0.5) * 26,
            y: oy - 8,
            vx: 38 + Math.random() * 115,
            vy: -(48 + Math.random() * 75),
            rot: Math.random() * Math.PI * 2,
            vrot: (Math.random() - 0.5) * 4.5,
            size: 7 + Math.random() * 4,
          });
        }
        for (let i = 0; i < 10; i++) {
          this.particles.push({
            x: cx + (Math.random() - 0.5) * 90,
            y: cy - 45 - Math.random() * 40,
            vx: (Math.random() - 0.5) * 26,
            vy: -(24 + Math.random() * 28),
            age: -i * 0.16,
            life: 1.35,
            color: i % 2 === 0 ? "#FFD24C" : "#FF8AB4",
            text: i % 3 === 0 ? "✦" : i % 3 === 1 ? "♪" : "♥",
            r: 4,
          });
        }
        break;
      }

      case "dog": {
        this.duration = 4.2;
        const landX = Math.max(canvasW * 0.36, Math.min(canvasW * 0.68, ox + canvasW * 0.34));
        const landY = Math.max(canvasH * 0.65, Math.min(canvasH * 0.84, oy - 18));
        this.focusX = landX;
        this.focusY = landY;
        this.items.push({
          kind: "tennis",
          x: ox,
          y: oy,
          z: 10,
          vx: (landX - ox) / 0.92,
          vy: (landY - oy) / 0.92,
          vz: 390,
          rot: 0,
          bounces: 0,
        });
        this._burstParticles(ox, oy, 12, ["#D8FF3E", "#8AD84E", "#FFF7B2"]);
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
      const spd = 46 + Math.random() * 110;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 18,
        y: y + (Math.random() - 0.5) * 12,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        age: 0,
        life: 0.75 + Math.random() * 0.65,
        color: colors[i % colors.length],
        r: 2.6 + Math.random() * 3.0,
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
      this.mistArc = null;
      return;
    }

    const ex = entityPos?.x ?? this.focusX;
    const ey = entityPos?.y ?? this.focusY;

    // 扩散波纹
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const rg = this.rings[i];
      rg.age += dt;
      if (rg.age >= rg.life) this.rings.splice(i, 1);
    }

    // 彩虹浇花水雾
    if (this.mistArc) {
      this.mistArc.age += dt;
      this.mistArc.fromX = ex;
      this.mistArc.fromY = ey - 68;
      if (this.mistArc.age > 0.25 && this.mistArc.age < 2.6 && Math.random() < dt * 26) {
        const t = Math.random();
        const mx = this.mistArc.fromX + (this.mistArc.toX - this.mistArc.fromX) * t;
        const my =
          this.mistArc.fromY +
          (this.mistArc.toY - this.mistArc.fromY) * t -
          Math.sin(t * Math.PI) * 90;
        const rainbow = ["#FF7EA8", "#FFD166", "#80ED99", "#64DFDF", "#9B8BFF"];
        this.particles.push({
          x: mx + (Math.random() - 0.5) * 14,
          y: my + (Math.random() - 0.5) * 14,
          vx: (Math.random() - 0.5) * 20,
          vy: 18 + Math.random() * 22,
          age: 0,
          life: 0.65,
          color: rainbow[Math.floor(Math.random() * rainbow.length)],
          r: 2.5 + Math.random() * 2.5,
          text: null,
        });
      }
    }

    // 各实体物理推进
    for (const it of this.items) {
      if (it.kind === "pearl" || it.kind === "strawberry" || it.kind === "tomato" || it.kind === "tennis") {
        if (!it.settled) {
          it.x += it.vx * dt;
          it.y += it.vy * dt;
          it.z += it.vz * dt;
          it.vz -= (it.kind === "tennis" ? 1180 : 880) * dt;
          if (it.rot != null) it.rot += (it.vx >= 0 ? 1 : -1) * dt * 8;
          if (it.z <= 0) {
            it.z = 0;
            it.bounces = (it.bounces || 0) + 1;
            const damp = it.kind === "tennis" ? 0.66 : 0.48;
            if (Math.abs(it.vz) > 95 && it.bounces < 4) {
              it.vz = Math.abs(it.vz) * damp;
              it.vx *= 0.68;
              it.vy *= 0.68;
              if (it.kind === "tennis" || it.kind === "strawberry" || it.kind === "tomato") {
                this._burstParticles(it.x, it.y, 4, ["#FFF4C4", "#98E05C"]);
              }
            } else {
              it.vz = 0;
              it.vx *= 0.45;
              it.vy *= 0.45;
              it.settled = true;
            }
          }
          // 实时更新最新焦点位置（方便小动物追球/追番茄/追草莓！）
          if (it.kind !== "pearl") {
            this.focusX = Math.max(80, Math.min(canvasW - 80, it.x));
            this.focusY = Math.max(canvasH * 0.56, Math.min(canvasH - 36, it.y));
          }
        } else {
          // 如果小动物贴近草莓/番茄/网球，冒出开心小火花
          if (Math.hypot(ex - it.x, ey - it.y) < 76 && Math.random() < dt * 8) {
            this.particles.push({
              x: it.x + (Math.random() - 0.5) * 18,
              y: it.y - 12,
              vx: (Math.random() - 0.5) * 28,
              vy: -(32 + Math.random() * 26),
              age: 0,
              life: 0.7,
              color: it.kind === "strawberry" ? "#FF7A9C" : it.kind === "tennis" ? "#E2FF52" : "#FFE07D",
              r: 3.2,
              text: it.kind === "strawberry" ? "♥" : null,
            });
          }
        }
      } else if (it.kind === "butterfly") {
        it.angle += it.orbitSpd * dt;
        it.flap += dt * 18;
        const tx = ex + Math.cos(it.angle) * it.orbitR;
        const ty = ey - 64 + Math.sin(it.angle * 1.4) * (it.orbitR * 0.48);
        it.x += (tx - it.x) * Math.min(1, dt * 3.8);
        it.y += (ty - it.y) * Math.min(1, dt * 3.8);
      } else if (it.kind === "petal" || it.kind === "catnip") {
        it.x += it.vx * dt + Math.sin(this.elapsed * 3.4 + it.rot) * 18 * dt;
        it.y += it.vy * dt;
        it.vy += (it.kind === "catnip" ? 92 : 68) * dt;
        it.vx *= 1 - Math.min(0.6, dt * 0.9);
        it.rot += it.vrot * dt;
      } else if (it.kind === "rainbowBubble") {
        if (this.elapsed >= it.delay) {
          it.y += it.vy * dt;
          it.x += Math.sin(this.elapsed * 4 + it.phase) * 22 * dt;
        }
      }
    }

    // 粒子推进
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age < 0) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (!p.text) p.vy += 120 * dt;
      if (p.age >= p.life) this.particles.splice(i, 1);
    }
  }

  draw(ctx) {
    if (!this.active) return;
    const fadeOut = this.elapsed > this.duration - 0.55 ? Math.max(0, (this.duration - this.elapsed) / 0.55) : 1;

    ctx.save();
    ctx.globalAlpha = fadeOut;

    // 1. 扩散波纹（贝壳水波 / 沙漠水晶极光 / 仙人掌开花）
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

    // 2. 奶象彩虹水雾弧线
    if (this.mistArc && this.mistArc.age > 0.2 && this.mistArc.age < 2.8) {
      const a = Math.sin(Math.min(1, (this.mistArc.age - 0.2) / 2.6) * Math.PI);
      const midX = (this.mistArc.fromX + this.mistArc.toX) * 0.5;
      const midY = Math.min(this.mistArc.fromY, this.mistArc.toY) - 95;
      const grad = ctx.createLinearGradient(this.mistArc.fromX, this.mistArc.fromY, this.mistArc.toX, this.mistArc.toY);
      grad.addColorStop(0, "rgba(130, 232, 255, 0.58)");
      grad.addColorStop(0.35, "rgba(170, 255, 198, 0.52)");
      grad.addColorStop(0.68, "rgba(255, 224, 130, 0.52)");
      grad.addColorStop(1, "rgba(255, 148, 186, 0.58)");
      ctx.save();
      ctx.globalAlpha = fadeOut * a * 0.72;
      ctx.strokeStyle = grad;
      ctx.lineWidth = 10;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(this.mistArc.fromX, this.mistArc.fromY);
      ctx.quadraticCurveTo(midX, midY, this.mistArc.toX, this.mistArc.toY);
      ctx.stroke();
      ctx.restore();
    }

    // 3. 各交互小物实体绘制
    for (const it of this.items) {
      if (it.kind === "pearl") {
        const py = it.y - it.z;
        ctx.save();
        ctx.fillStyle = "rgba(44, 34, 18, 0.22)";
        ctx.beginPath();
        ctx.ellipse(it.x, it.y + 4, it.r * 0.9, it.r * 0.35, 0, 0, Math.PI * 2);
        ctx.fill();
        const pg = ctx.createRadialGradient(it.x - it.r * 0.32, py - it.r * 0.32, 1, it.x, py, it.r);
        pg.addColorStop(0, "#FFFFFF");
        pg.addColorStop(0.55, "#FFF2EC");
        pg.addColorStop(1, "#D6C5E8");
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(it.x, py, it.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (it.kind === "butterfly") {
        const wing = 0.35 + Math.abs(Math.sin(it.flap)) * 0.65;
        ctx.save();
        ctx.translate(it.x, it.y);
        ctx.fillStyle = it.color;
        ctx.beginPath();
        ctx.ellipse(-it.size * 0.45 * wing, -2, it.size * 0.6 * wing, it.size * 0.48, -0.35, 0, Math.PI * 2);
        ctx.ellipse(it.size * 0.45 * wing, -2, it.size * 0.6 * wing, it.size * 0.48, 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#4A3A28";
        ctx.beginPath();
        ctx.ellipse(0, 0, 1.8, it.size * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (it.kind === "petal" || it.kind === "catnip") {
        ctx.save();
        ctx.translate(it.x, it.y);
        ctx.rotate(it.rot);
        ctx.fillStyle = it.kind === "catnip" ? "#68C952" : it.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, it.size, it.size * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
        if (it.kind === "catnip") {
          ctx.strokeStyle = "rgba(255,255,255,0.45)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(-it.size * 0.7, 0);
          ctx.lineTo(it.size * 0.7, 0);
          ctx.stroke();
        }
        ctx.restore();
      } else if (it.kind === "strawberry") {
        const py = it.y - it.z;
        ctx.save();
        ctx.fillStyle = "rgba(26, 48, 12, 0.25)";
        ctx.beginPath();
        ctx.ellipse(it.x, it.y + 5, 13, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.translate(it.x, py);
        ctx.rotate(it.rot * 0.25);
        ctx.fillStyle = "#F03E55";
        ctx.beginPath();
        ctx.moveTo(0, 15);
        ctx.bezierCurveTo(15, 7, 15, -10, 0, -10);
        ctx.bezierCurveTo(-15, -10, -15, 7, 0, 15);
        ctx.fill();
        ctx.fillStyle = "#FFE79B";
        for (const [sx, sy] of [[-5, -2], [4, -1], [0, 5], [-4, 6], [5, 5]]) {
          ctx.beginPath();
          ctx.arc(sx, sy, 1.3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = "#52B83B";
        ctx.beginPath();
        ctx.ellipse(0, -10, 9, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (it.kind === "tomato") {
        const py = it.y - it.z;
        ctx.save();
        ctx.fillStyle = "rgba(42, 26, 12, 0.25)";
        ctx.beginPath();
        ctx.ellipse(it.x, it.y + 5, 14, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.translate(it.x, py);
        ctx.rotate(it.rot);
        const tg = ctx.createRadialGradient(-4, -5, 2, 0, 0, 14);
        tg.addColorStop(0, "#FF8573");
        tg.addColorStop(0.65, "#E8382C");
        tg.addColorStop(1, "#B81D14");
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.arc(0, 0, 13.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#58B53E";
        ctx.beginPath();
        ctx.ellipse(0, -12, 6, 2.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (it.kind === "rainbowBubble") {
        if (this.elapsed < it.delay) continue;
        ctx.save();
        ctx.strokeStyle = it.color;
        ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(it.x, it.y, it.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.75)";
        ctx.beginPath();
        ctx.arc(it.x - it.r * 0.32, it.y - it.r * 0.32, it.r * 0.24, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (it.kind === "tennis") {
        const py = it.y - it.z;
        ctx.save();
        const sh = Math.max(0.45, 1 - it.z / 220);
        ctx.fillStyle = "rgba(22, 48, 12, 0.28)";
        ctx.beginPath();
        ctx.ellipse(it.x, it.y + 4, 15 * sh, 5.5 * sh, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.translate(it.x, py);
        ctx.rotate(it.rot);
        const bg = ctx.createRadialGradient(-4, -5, 2, 0, 0, 15);
        bg.addColorStop(0, "#EFFF72");
        bg.addColorStop(0.7, "#CBEB2B");
        bg.addColorStop(1, "#94B516");
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(0, 0, 14.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(-8, 0, 9.5, -0.78, 0.78);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(8, 0, 9.5, Math.PI - 0.78, Math.PI + 0.78);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 4. 缤纷光斑 / 爱心粒子
    for (const p of this.particles) {
      if (p.age < 0) continue;
      const a = Math.max(0, 1 - p.age / p.life);
      ctx.save();
      ctx.globalAlpha = fadeOut * a;
      if (p.text) {
        ctx.font = '800 17px -apple-system, "PingFang SC", sans-serif';
        ctx.textAlign = "center";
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

    ctx.restore();
  }
}
