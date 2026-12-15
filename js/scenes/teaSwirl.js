// 两张侧脸共用一帧，顺逆时针都从面朝玩家转起。
export const spinFrames = {
  shock: [70, 21, 507, 587],
  side: [712, 20, 445, 596],
  back: [61, 650, 512, 584],
  dizzy: [640, 650, 590, 585],
};

const turn = Math.PI * 2;
const maxSpeed = 12.5; // 弧度/秒。转速变化不影响漩涡深度和倾角。
function ease(x) {
  x = Math.min(1, Math.max(0, x));
  return x * x * (3 - 2 * x);
}

export function hitSpoon(pt, L) {
  const x = pt.x - L.sideX;
  const y = pt.y - L.spoonY;
  // 桌上茶匙斜放，沿柄加宽热区，不侵入杯柄。
  return pt.x > L.handleBox.right && Math.abs(.8 * x - .6 * y) < L.cupW * .35 &&
    Math.abs(.6 * x + .8 * y) < Math.max(22, L.cupW * .105);
}

export class TeaSwirl {
  constructor(x) {
    this.lastX = x;
    this.held = true;
    this.direction = 1;
    this.nextWater = .48;
    this.age = this.glide = this.angle = this.speed = this.strength = 0;
  }

  move(x) {
    if (!this.held || Math.abs(x - this.lastX) < 10) return;
    this.direction = Math.sign(x - this.lastX);
    this.lastX = x;
  }

  release() {
    this.held = false;
    this.stopAt = this.age < .45 ? 2.1 : Math.max(1.16, this.age);
  }

  update(dt, audio) {
    this.age += dt;
    if (!this.held && this.age > this.stopAt) this.glide += dt;
    const drive = ease((this.age - .32) / .5);
    const coast = 1 - ease(this.glide / 1.1);
    const target = this.direction * maxSpeed * (.5 + .5 * ease((this.age - .65) / 2.2));
    this.speed += (target - this.speed) * (1 - Math.exp(-6 * dt));
    const prev = this.angle;
    this.angle += this.speed * drive * coast * dt;
    this.strength = drive * coast * (.5 + .5 * Math.abs(this.speed) / maxSpeed);
    if (this.age >= this.nextWater && this.strength > .04) {
      audio?.playTeaSwirl?.(this.age, this.angle, this.strength);
      this.nextWater = this.age + .12;
    }
    if ((this.age >= .57 && this.age - dt < .57) || Math.trunc(prev / turn) !== Math.trunc(this.angle / turn)) {
      audio?.playCupLift?.(1510 + 65 * Math.sin(this.angle * .5), .031);
    }
    if (this.glide >= 1 && this.glide - dt < 1) audio?.playTeaDizzy?.();
    return this.glide >= 3.05;
  }

  bag(L) {
    const spin = this.strength * ease((this.age - .66) / .32);
    const dizzy = this.glide > .91;
    const angle = this.angle * .66;
    const frame = Math.round(angle * 4 / turn) & 3;
    const pose = dizzy ? "dizzy" : this.age < .72 ? "shock" : ["shock", "side", "back", "side"][frame];
    const depth = Math.cos(angle);
    const size = 1 - spin * (.25 - .10 * depth);
    const wobble = Math.sin(this.glide * 6) * (1 - ease((this.glide - 1) / 2));
    return {
      bagPose: pose,
      bagWorldX: L.restX + L.cupW * (.083 * Math.sin(angle) * spin + .012 * Math.sin(this.age * 64) * (1 - ease(this.age / .62))),
      bagWorldY: L.teaSurfaceY + L.cupH * (spin * (.24 + .05 * depth) - .08 * Math.sin(Math.PI * ease(this.age / .7)) - .056 * Math.sin(Math.PI * ease((this.glide - .75) / .63))),
      bagAngle: dizzy ? wobble * .28 : spin * (.23 * Math.sin(angle) - .14 * this.speed / maxSpeed),
      sx: size * (pose === "side" ? (frame === 1 ? -.79 : .79) : 1),
      sy: size,
    };
  }
}

export function drawSpoon(ctx, image, L, swirl, time) {
  if (!image?.naturalWidth) return;
  const reach = swirl ? Math.min(1, swirl.age / .62, 1 - swirl.glide / .55) : 0;
  const lift = ease(reach / .63);
  const dip = ease((reach - .66) / .34);
  const phase = swirl?.angle ?? 0;
  const w = L.cupW;
  const x = L.sideX + (L.restX + w * (.21 + .09 * Math.cos(phase)) - L.sideX) * ease((reach - .12) / .59);
  const aboveRim = L.rimY - w * .255;
  const y = L.spoonY + (aboveRim - L.spoonY) * lift + (L.teaSurfaceY - w * (.082 - .057 * Math.sin(phase)) - aboveRim) * dip;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(.927 + dip * (-.59 + .17 * Math.cos(phase)));
  ctx.scale(w, w);
  ctx.shadowColor = "rgba(53,22,6,.52)";
  ctx.shadowBlur = 5 * L.s;
  ctx.shadowOffsetY = (4 - 3 * lift) * L.s;
  ctx.drawImage(image, -.178, -.315, .356, .63);
  const glint = Math.max(0, Math.cos(time * 2.9)) ** 18 * (1 - lift);
  if (glint > .01) {
    ctx.translate(-.038, .226);
    ctx.fillStyle = "white";
    ctx.globalAlpha = glint;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 ? .01 : .054;
      ctx.lineTo(r * Math.cos(i * Math.PI / 4), r * Math.sin(i * Math.PI / 4));
    }
    ctx.fill();
  }
  ctx.restore();
}

// 同一股水流分成前后两层。半径随深度收窄，泡沫与茶叶跟随角速度。
export function drawSwirl(ctx, L, swirl, front) {
  const { strength, angle } = swirl;
  if (strength < .01) return;
  const radius = (L.innerRight - L.innerLeft) * .49;
  ctx.save();
  ctx.translate(L.restX, L.teaSurfaceY);
  ctx.scale(radius, radius);
  ctx.globalAlpha = strength;
  if (!front) {
    const amber = ctx.createLinearGradient(0, -.12, 0, 1.85);
    amber.addColorStop(0, "#ffdd89");
    amber.addColorStop(.18, "#dc770e");
    amber.addColorStop(.55, "#a33f09");
    amber.addColorStop(1, "rgba(230,106,18,0)");
    ctx.fillStyle = amber;
    ctx.beginPath();
    ctx.moveTo(1, 0);
    ctx.bezierCurveTo(.45, .32, .19, 1, .08, 1.86);
    ctx.bezierCurveTo(-.19, 1.2, -.26, .36, -1, 0);
    ctx.ellipse(0, 0, 1, .14, 0, Math.PI, turn);
    ctx.fill();
  }

  // 螺旋向下收束，靠近杯壁的高光先绕到前面，再转到茶包身后。
  const sheen = ctx.createLinearGradient(0, 0, 0, 1.8);
  sheen.addColorStop(0, "rgba(255,254,220,.86)");
  sheen.addColorStop(.18, "rgba(255,249,193,.25)");
  sheen.addColorStop(.65, "rgba(255,230,153,.76)");
  sheen.addColorStop(1, "rgba(255,207,94,.07)");
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    for (let j = 0; j <= 94; j++) {
      const d = j / 94;
      const r = 1 - .76 * d ** 1.7;
      const a = angle + turn * (i / 3 - d * 1.84);
      const x = Math.cos(a) * r;
      const y = d ** 1.6 * 1.77 + Math.sin(a) * .14 * r;
      if ((Math.sin(a) > 0) === front) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.strokeStyle = "rgba(255,192,82,.17)";
    ctx.lineWidth = .083;
    ctx.stroke();
    ctx.strokeStyle = sheen;
    ctx.lineWidth = .014;
    ctx.stroke();
  }

  ctx.lineCap = "round";
  for (let i = 0; i < 31; i++) {
    const d = i / 31;
    const r = .98 - .69 * d ** 1.7;
    const a = angle + i * 2.4;
    const y = d ** 1.6 * 1.79 + .18 * Math.sin(a) * r;
    if ((Math.sin(a) > 0) !== front) continue;
    const x = Math.cos(a) * r;
    if (front && Math.abs(x) < .44 && y > .14 && y < .66) continue;
    ctx.fillStyle = i % 6 ? "#fff6d0" : "#81411a";
    ctx.beginPath();
    ctx.ellipse(x, y, i % 6 ? .021 : .059, .022, a * 2, 0, turn);
    ctx.fill();
  }
  ctx.restore();
}

export function drawDizzyStars(ctx, w, h, t) {
  ctx.lineWidth = w * .012;
  ctx.fillStyle = "#ffed73";
  ctx.strokeStyle = "#ad6221";
  ctx.globalAlpha = ease((t - .92) / .25) * (1 - ease((t - 2.4) / .55));
  for (let i = 0; i < 3; i++) {
    const a = t * 4.1 + i * turn / 3;
    const x = Math.sin(a) * w * .47;
    const y = (-.57 + .085 * Math.cos(a)) * h;
    ctx.beginPath();
    for (let j = 0; j < 10; j++) {
      const r = w * (j % 2 ? .036 : .084);
      ctx.lineTo(x + r * Math.sin(j * turn / 10 + a), y - r * Math.cos(j * turn / 10 + a));
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}
