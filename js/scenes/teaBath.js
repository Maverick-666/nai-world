// 滤纸小包的四种表情，在同一张透明图中裁取。
export const poses = {
  resist: [66, 12, 501, 590],
  relax: [653, 28, 558, 563],
  cling: [56, 655, 515, 575],
  laugh: [672, 637, 524, 595],
};

function ease(t) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

export function drawDoze(ctx, w, h, age) {
  const drift = age * .54;
  ctx.save();
  ctx.lineJoin = "round";
  ctx.textAlign = "center";
  ctx.strokeStyle = "#614323";
  ctx.fillStyle = "#fff8da";
  for (let i = 0; i < 2; i++) {
    if (drift < i * .36) continue;
    const p = (drift - i * .36) % 1;
    const size = Math.max(12, h * (.14 + .09 * p));
    ctx.globalAlpha = Math.sin(p * Math.PI);
    ctx.font = `bold ${size}px sans-serif`;
    ctx.lineWidth = size * .15;
    const x = w * (.34 + .33 * p);
    const y = -h * (.42 + .43 * p);
    ctx.strokeText("Z", x, y);
    ctx.fillText("Z", x, y);
  }
  ctx.restore();
}

export const tugTime = { splash: 2.48, release: 2.69, laugh: 3.26, drip: 4.59, end: 5.55 };

// 先捏签，再被双爪抱住。爪心始终钉在指节上，身体绕它摆动。
export function tugPose(L, t) {
  const { restX, teaSurfaceY, rimY, cupH, teabagH, cupW } = L;
  const tagX = L.innerLeft - 22 * L.s;
  const tagY = rimY + cupH * .27;
  const pick = ease(t / .48);
  const lift = ease((t - .5) / .32);
  const across = ease((t - .72) / .32);
  const catchUp = ease((t - .83) / .31);
  const hoist = ease((t - 1.23) / .38);
  const strain = ease((t - 1.65) / .45);
  // 茶包先沉，手指没入水面后才松爪，手腕顺着惯性继续下冲。
  const dive = .57 * ease((t - 2.2) / .43) + .43 * ease((t - 2.66) / .26);
  const retreat = ease((t - 4.05) / .85);
  const offscreen = -cupH * .22;
  const heldY = tagY + cupH * (-.34 * lift + .13 * across - .31 * hoist + .06 * strain);
  const tip = heldY + (L.innerBottom - .06 * cupH - heldY) * dive;
  const gripY = offscreen + (tip - offscreen) * pick * (1 - retreat);
  const gripX = tagX + (restX - .105 * cupW - tagX) * across + .105 * cupW * ease((t - tugTime.release) / .25);
  const grip = { gripX, gripY, tagX: gripX + (tagX - gripX) * retreat,
    tagY: t < .48 ? tagY : gripY + (tagY - gripY) * retreat };
  const h = Math.min(teabagH, cupW * .47);

  if (t < 1.04) {
    return { ...grip, pose: "cling", x: restX + cupW * .068 * catchUp,
      y: teaSurfaceY - cupH * .15 * catchUp, tilt: -.14 * catchUp };
  }
  if (t < tugTime.release) {
    const tremble = Math.sin(t * 40) * .035 * Math.sin(strain * Math.PI);
    const tilt = -.08 + .23 * hoist + tremble - .35 * strain + .78 * ease((t - 1.97) / .33);
    const w = h * (1 - .17 * ease((t - 2.22) / .27));
    // 双爪中心位于新姿势宽度的 8.4%、高度的 30.5%。
    const ax = .416 * w;
    const ay = .195 * h;
    return { ...grip, pose: "tug", w, h, tilt,
      x: gripX + .023 * cupW + ax * Math.cos(tilt) - ay * Math.sin(tilt),
      y: gripY - .094 * cupW + ax * Math.sin(tilt) + ay * Math.cos(tilt) };
  }

  // 手已经入水，松手弹到杯柄上，最后回到原来的水面。
  const jump = ease((t - tugTime.release) / .68);
  const back = ease((t - 4.87) / .68);
  const laugh = t > tugTime.laugh && t < 4.87 ? Math.sin(t * 22) : 0;
  const perchY = rimY + cupH * .17 - teabagH * .46;
  return { ...grip, pose: t < 3.06 ? "cling" : t < 5.26 ? "laugh" : "relax",
    x: restX + cupW * (.06 + .47 * jump * jump - .53 * back),
    y: perchY + (rimY + cupH * .40 - perchY) * (1 - jump) + (teaSurfaceY - perchY) * back
      - Math.sin((jump + back) * Math.PI) ** 2 * cupH * .48 - Math.abs(laugh) * teabagH * .06,
    tilt: .13 * (1 - back) + laugh * .12 + .46 * (1 - jump) };
}

export function drawReach(ctx, hand, L, p) {
  const { gripX, gripY, tagX, tagY } = p;
  ctx.save();
  ctx.lineWidth = 2.6 * L.s;
  ctx.strokeStyle = "#ffefd4";
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - (p.h || L.teabagH) * .4);
  ctx.quadraticCurveTo(tagX, Math.min(p.y - L.teabagH * .55, tagY), tagX, tagY);
  ctx.stroke();
  ctx.fillStyle = "#ffcb39";
  ctx.beginPath();
  ctx.roundRect(tagX - 11 * L.s, tagY - 6 * L.s, 22 * L.s, 19 * L.s, 3 * L.s);
  ctx.fill();
  if (hand?.naturalWidth) {
    const w = L.cupW * .596;
    const left = gripX - w * .49;
    const top = gripY - w * 1.875;
    if (top > 0) {
      // 只延长针织袖筒，袖口和手掌保持原比例。
      const seam = hand.naturalHeight * .29;
      ctx.drawImage(hand, 0, 0, hand.naturalWidth, seam, left, 0, w, top + w * .58 + 1);
      ctx.drawImage(hand, 0, seam, hand.naturalWidth, hand.naturalHeight - seam, left, top + w * .58, w, w * 1.42);
    } else ctx.drawImage(hand, left, top, w, w * 2);
  }
  ctx.restore();
}
