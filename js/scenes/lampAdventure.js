import { viewport } from "../viewport.js?v=4.0.0-p0";

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const names = ["微光初探", "文具迷阵", "暗影巡桌", "合闸重明"];
const pickupCounts = [3, 4, 5, 5];
const itemGap = .16;
const switchGap = .22;
const deskDistance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const itemSpots = [
  [.16,.21], [.38,.15], [.61,.21], [.85,.13], [.40,.33], [.73,.35],
  [.15,.38], [.22,.60], [.38,.76], [.52,.84], [.79,.91], [.91,.35],
];
const books = [[.47,.44,.22,.065], [.27,.69,.08,.15], [.66,.57,.08,.16]];
const mugs = [[.68,.72], [.30,.27], [.48,.60]];
const dirs = {
  ArrowRight: [1,0], KeyD: [1,0], ArrowLeft: [-1,0], KeyA: [-1,0],
  ArrowDown: [0,1], KeyS: [0,1], ArrowUp: [0,-1], KeyW: [0,-1],
};

function glow(ctx, x, y, r, color) {
  const gradient = ctx.createRadialGradient(x,y,0,x,y,r);
  gradient.addColorStop(0,color);
  gradient.addColorStop(1,"transparent");
  ctx.fillStyle = gradient;
  ctx.fillRect(x-r,y-r,2*r,2*r);
}

function roundedBox(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.rect(x, y, w, h);
  }
}

export class LampAdventureGame {
  constructor(audio, sprites) {
    this.audio = audio;
    this.sprites = sprites;
    this.w = 960;
    this.h = 600;
    this.phase = "idle";
    this.keys = new Set();
  }

  start() {
    this.flawlessRun = true;
    this.showMoveHint = viewport.isTouch;
    this.loadLevel(1);
  }

  loadLevel(level) {
    this.level = level;
    this.phase = "intro";
    this.time = 0;
    this.charge = 3;
    this.invincible = this.flash = this.walk = 0;
    this.facing = -1;
    this.player = {x:1.03, y:.075};
    this.switch = {x:.13, y:.83, sprite:"prop-switch"};

    this.props = [
      ...books.slice(0,level).map(([x,y,w,h]) => ({x,y,w,h,sprite:"prop-book"})),
      ...mugs.slice(0,level).map(([x,y]) => ({x,y,sprite:"prop-mug"})),
    ];
    const patrols = [[.16,.52,.35,.52,"enemy-snake"]];
    // The upper snake stays in the corridor above the mug, even when pursuing.
    if (level >= 2) patrols.push([.20,.16,.42,.16,"enemy-snake", .20]);
    if (level === 2 || level === 3) patrols.push([.49,.91,.68,.91,"enemy-snake"]);
    if (level >= 3) patrols.push([.82,.54,.86,.78,"enemy-scorpion"]);
    if (level === 4) patrols.push([.49,.29,.60,.27,"enemy-scorpion"]);
    this.enemies = patrols.map(([ax,ay,bx,by,sprite,chaseMaxY = 1]) => ({
      x:ax, y:ay, ax, ay, bx, by, sprite, chaseMaxY, forward:true, alert:0,
    }));
    // Desk-space spacing is preserved when the viewport rotates or resizes.
    let spots = itemSpots.map(([x,y]) => ({ x,y })).filter(spot => deskDistance(spot, this.switch) >= switchGap);
    this.items = Array.from({length:pickupCounts[level-1]}, (_, i) => {
      const spot = spots[Math.floor(Math.random() * spots.length)];
      spots = spots.filter(other => deskDistance(spot, other) >= itemGap);
      const type = level === names.length ? "battery" : ["battery","bulb","bolt"][i%3];
      return { ...spot, sprite:"item-"+type, taken:false };
    });
    this.musicBeat = -1;
    this.clearInput();
  }

  clearInput() { this.keys.clear(); this.stick = null; this.target = null; }
  exit() {
    if (this.phase !== "idle") this.audio?.stopLampAdventureMusic?.();
    this.phase = "idle";
    this.clearInput();
  }
  next() { if (this.phase === "complete") this.loadLevel(this.level+1); }
  retry() {
    if (this.phase !== "lost") return;
    this.flawlessRun = false;
    this.loadLevel(this.level);
  }

  setKey(code, down) {
    if (this.phase === "idle") return false;
    if (down && (code === "Space" || code === "Enter")) {
      const btn = this.buttons()[0];
      if (btn) {
        this[btn.action]();
        return true;
      }
    }
    if (!Object.hasOwn(dirs,code)) return false;
    if (down && this.phase === "playing") {
      this.target = null;
      this.showMoveHint = false;
      this.keys.add(code);
    }
    else this.keys.delete(code);
    return true;
  }

  get unit() { return Math.min(this.w,this.h); }
  get radius() { return this.unit*.018; }
  get lightRadius() {
    return this.unit*.216*(1+.018*Math.sin(this.time*3))*(1+.18*this.flash/.45);
  }

  // Positions live in normalized desk coordinates; radii and distances use canvas pixels.
  delta(a,b) { return [(b.x-a.x)*this.w,(b.y-a.y)*this.h]; }
  distance(a,b) { return Math.hypot(...this.delta(a,b)); }

  blocked(x,y,r) {
    return this.props.some(p => {
      const dx = (x-p.x)*this.w, dy = (y-p.y)*this.h;
      if (p.sprite === "prop-mug") return Math.hypot(dx,dy) < r+this.unit*.039;
      return Math.hypot(Math.max(0,Math.abs(dx)-p.w*this.w/2),
                        Math.max(0,Math.abs(dy)-p.h*this.h/2)) < r;
    });
  }

  move(actor, dx, dy) {
    const r = this.radius;
    const steps = Math.max(1,Math.ceil(Math.hypot(dx,dy)/r));
    for (let i=0;i<steps;i++) {
      const x = clamp(actor.x+dx/steps/this.w,.035,.965);
      const y = clamp(actor.y+dy/steps/this.h,.10,.95);
      if (!this.blocked(x,actor.y,r)) actor.x = x;
      if (!this.blocked(actor.x,y,r)) actor.y = y;
    }
  }

  seesPlayer(enemy) {
    const distance = this.distance(enemy,this.player);
    if (distance > this.lightRadius) return false;
    const steps = Math.ceil(distance/this.radius);
    for (let i=1;i<steps;i++) {
      const t = i/steps;
      if (this.blocked(enemy.x+(this.player.x-enemy.x)*t,enemy.y+(this.player.y-enemy.y)*t,.5)) return false;
    }
    return true;
  }

  update(dt) {
    if (this.phase === "idle") return;
    this.time += dt;
    if (this.phase === "intro" || this.phase === "playing") {
      const beat = Math.floor(this.time / .46);
      if (beat !== this.musicBeat) {
        this.musicBeat = beat;
        this.audio?.playLampAdventureBeat?.(beat);
      }
    }
    if (this.phase === "intro") {
      const t = Math.min(1,this.time/.85);
      this.player.x = 1.03-.17*t;
      this.player.y = .075+.105*t;
      this.walk += dt;
      if (t === 1) this.phase = "playing";
      return;
    }
    if (this.phase !== "playing") return;
    this.invincible = Math.max(0,this.invincible-dt);
    this.flash = Math.max(0,this.flash-dt);
    let dx = this.stick?.dx || 0, dy = this.stick?.dy || 0;
    for (const code of this.keys) { dx += dirs[code][0]; dy += dirs[code][1]; }
    const step = this.unit*.34*dt;
    if (this.target) {
      [dx,dy] = this.delta(this.player,this.target);
      const distance = Math.hypot(dx,dy);
      const before = {...this.player};
      const scale = Math.min(1,step/Math.max(distance,.001));
      this.move(this.player,dx*scale,dy*scale);
      // 与摇杆共用碰撞规则。到达或被书和杯子挡住就停下，不绕路。
      if (distance <= step || this.distance(before,this.player)+.001 < step) this.target = null;
    } else {
      const norm = Math.max(1,Math.hypot(dx,dy));
      this.move(this.player,dx/norm*step,dy/norm*step);
    }
    if (dx || dy) this.walk += dt;
    if (dx) this.facing = Math.sign(dx);
    for (const e of this.enemies) {
      const scorpion = e.sprite === "enemy-scorpion";
      if (scorpion && this.seesPlayer(e)) e.alert = 2.1;
      else e.alert = Math.max(0,e.alert-dt);
      const patrol = {x:e.forward?e.bx:e.ax,y:e.forward?e.by:e.ay};
      const home = {x:(e.ax+e.bx)/2,y:(e.ay+e.by)/2};
      const leash = this.distance(home, patrol) + this.unit*.13;
      const chasing = scorpion ? e.alert > 0
        : this.player.y <= e.chaseMaxY && this.distance(home,this.player) < leash && this.distance(e,this.player) < this.unit*.10 && this.seesPlayer(e);
      const target = chasing ? this.player : patrol;
      const [ex,ey] = this.delta(e,target);
      const dist = Math.hypot(ex,ey);
      const speed = chasing ? (scorpion ? .17 : .103) : (scorpion ? .033 : .065);
      const step = dt * this.unit * speed;
      if (dist > 0) this.move(e,ex/dist*Math.min(dist,step),ey/dist*Math.min(dist,step));
      if (!chasing && dist <= step) e.forward = !e.forward;
      if (this.distance(e,this.player) < this.radius*2 && !this.invincible) {
        this.flawlessRun = false;
        this.target = null;
        this.charge--;
        this.invincible = 1.6;
        const [kx,ky] = this.delta(e,this.player);
        const length = Math.hypot(kx,ky);
        this.move(this.player,length?kx/length*this.radius*3:this.radius*3,length?ky/length*this.radius*3:0);
        if (!this.charge) {
          this.phase = "lost";
          this.audio?.stopLampAdventureMusic?.();
          this.audio?.playLampHit?.();
          this.audio?.playLampFail?.();
          this.clearInput();
          return;
        }
        this.audio?.playLampHit?.();
      }
    }
    const reach = this.radius*2*viewport.hitMult();
    const hadAllBefore = this.items.every(i=>i.taken);
    for (const item of this.items) {
      if (!item.taken && this.distance(this.player,item) <= reach) {
        item.taken = true;
        this.flash = .45;
        this.audio?.playLampPickup?.();
      }
    }
    if (!hadAllBefore && this.items.every(i=>i.taken)) {
      this.audio?.playLampSwitchReady?.();
    }
    if (this.items.every(i=>i.taken) && this.distance(this.player,this.switch) <= reach) {
      this.phase = this.level === names.length ? "won" : "complete";
      this.poweredAt = this.time;
      this.audio?.stopLampAdventureMusic?.();
      this.audio?.playLampStageClear?.(this.phase === "won");
      this.clearInput();
    }
  }

  buttons() {
    const w = Math.min(220,this.w*.7);
    const h = 40;
    const actions = {complete:[["⚡ 下一关","next"]],lost:[["🔄 重开本关","retry"],["✕ 返回书桌","exit"]],won:[["✕ 返回书桌","exit"]]};
    return (actions[this.phase] || []).map(([label,action],i)=>({
      x:(this.w-w)/2,y:this.h/2+i*48,w,h,label,action,
    }));
  }

  pointerDown(p) {
    for (const b of this.buttons()) {
      if (p.x>=b.x && p.x<=b.x+b.w && p.y>=b.y && p.y<=b.y+b.h) {
        this[b.action](); return;
      }
    }
    if (this.phase === "playing") {
      this.target = null;
      this.stick = {x:p.x,y:p.y,dx:0,dy:0,start:this.time,dragged:false};
    }
  }

  pointerUp(p) {
    const s = this.stick;
    this.stick = null;
    if (!p) { this.target = null; return; }
    if (!s || s.dragged || this.keys.size || this.phase !== "playing" ||
        this.time-s.start > .35 || Math.hypot(p.x-s.x,p.y-s.y) >= 8) return;
    const target = {x:clamp(p.x/this.w,.035,.965), y:clamp(p.y/this.h,.10,.95)};
    if (this.distance(this.player,target) > this.radius*1.5) {
      this.showMoveHint = false;
      this.target = target;
    }
  }

  pointerMove(p) {
    if (!this.stick) return;
    const dx = p.x-this.stick.x, dy = p.y-this.stick.y;
    if (!this.stick.dragged && Math.hypot(dx,dy)<8) return;
    this.showMoveHint = false;
    this.stick.dragged = true;
    const norm = Math.max(this.stickRadius,Math.hypot(dx,dy));
    this.stick.dx = dx/norm;
    this.stick.dy = dy/norm;
  }

  get stickRadius() { return viewport.scaledHit(44,this.w); }

  draw(ctx) {
    const {w,h,unit} = this;
    const bg = this.sprites["bg-desk"];
    ctx.fillStyle = "#100e15";
    ctx.fillRect(0,0,w,h);
    if (bg?.naturalWidth) ctx.drawImage(bg,0,0,w,h);
    const objects = [...this.props,this.switch,...this.items.filter(i=>!i.taken),...this.enemies,this.player];
    const feet = o => o.y*h + (o.h ? o.h*h/2 : o.sprite === "prop-mug" ? unit*.039 : 0);
    for (const o of objects.sort((a,b)=>feet(a)-feet(b))) {
      const player = o === this.player;
      const key = player ? "mini-walk"+(1+Math.floor(this.walk*9)%2) : o.sprite;
      const image = this.sprites[key];
      if (!image?.naturalWidth) continue;
      const item = key.startsWith("item-");
      const height = player ? Math.min(h * .082, unit * .16) : o.h ? Math.max(o.h*h*1.35,o.w*w*.45) :
        unit*({"prop-mug":.12,"prop-switch":.103,"enemy-snake":.04,"enemy-scorpion":.078}[key] || (item ? .055 : .082));
      const width = o.w ? o.w*w : height*image.naturalWidth/image.naturalHeight;
      const x = o.x*w, y = feet(o)+(item?Math.sin(this.time*3+o.x*5)*unit*.006:0);
      if (item) glow(ctx,x,y-height*.4,height,"#ffcb6966");
      ctx.save();
      ctx.translate(x,y);
      if (player) {
        ctx.scale(this.facing,1);
        if (this.invincible && Math.floor(this.time*12)%2) ctx.globalAlpha = .36;
      }
      ctx.drawImage(image,-width/2,-height,width,height);
      ctx.restore();
    }
    const lit = ["won","complete"].includes(this.phase);
    if (!lit) this.drawDarkness(ctx);
    else {
      const pulse = Math.max(0, 1 - (this.time - this.poweredAt) / .8);
      ctx.fillStyle = "rgba(255,202,108," + (.12 + .52 * pulse) + ")";
      ctx.fillRect(0, 0, w, h);
    }
    this.drawControls(ctx);
  }

  drawDarkness(ctx) {
    const {w,h} = this;
    this.mask ||= document.createElement("canvas");
    if (this.mask.width !== w || this.mask.height !== h) { this.mask.width=w; this.mask.height=h; }
    const shade = this.mask.getContext("2d");
    shade.clearRect(0,0,w,h);
    shade.fillStyle = "rgba(4,6,14,.965)";
    shade.fillRect(0,0,w,h);
    const x=this.player.x*w, y=this.player.y*h-this.unit*.035, r=this.lightRadius;
    shade.save();
    shade.globalCompositeOperation = "destination-out";
    const hole = shade.createRadialGradient(x,y,r*.38,x,y,r);
    hole.addColorStop(0,"black"); hole.addColorStop(1,"transparent");
    shade.fillStyle = hole;
    shade.fillRect(x-r,y-r,2*r,2*r);
    shade.restore();
    ctx.drawImage(this.mask,0,0);
    for (const e of this.enemies) {
      if (this.distance(e,this.player)<=r) continue;
      const scorpion = e.sprite === "enemy-scorpion";
      const color = scorpion?"#75e6df":"#a3cd8f";
      for (const side of [-1,1]) {
        glow(ctx,e.x*w+side*this.unit*.004,e.y*h-this.unit*.024,this.unit*.004,color);
      }
    }
    if (this.items.every(i=>i.taken)) {
      glow(ctx,this.switch.x*w,this.switch.y*h-this.unit*.05,this.unit*(.055+.015*Math.sin(this.time*4)),"#ffe499");
    }
  }

  drawControls(ctx) {
    const {w,h} = this;
    ctx.save();
    const collected = this.items.filter(i=>i.taken).length;
    const allReady = collected === this.items.length;
    const hudW = allReady ? 216 : 188;
    roundedBox(ctx,10,10,hudW,52,12);
    ctx.fillStyle = "rgba(21,21,35,.88)"; ctx.fill();
    ctx.strokeStyle = "rgba(244,210,138,.36)"; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = "#fff2cd"; ctx.font = "bold 14px sans-serif";
    ctx.fillText(this.level+" · "+names[this.level-1],19,30);
    ctx.strokeStyle = "#f4d28a"; ctx.strokeRect(19,39,51,13);
    ctx.fillRect(70,43,3,5);
    for (let i=0;i<this.charge;i++) ctx.fillRect(22+i*16,42,13,7);
    if (allReady) {
      ctx.fillStyle = "#ffe58f";
      ctx.fillText("⚡ 去左下角合闸！",84,51);
    } else {
      ctx.fillText("已收集 "+collected+" / "+this.items.length,88,51);
    }
    if (this.showMoveHint && this.phase === "playing") {
      ctx.save();
      roundedBox(ctx,w/2-134,h-100,268,60,18);
      ctx.fillStyle = "rgba(21,21,35,.94)"; ctx.fill();
      ctx.strokeStyle = "rgba(244,210,138,.5)"; ctx.stroke();
      ctx.textAlign = "center";
      ctx.fillStyle = "#ffe499"; ctx.font = "bold 15px sans-serif";
      ctx.fillText("轻点地面，奶灯就会走过去",w/2,h-75);
      ctx.fillStyle = "#fff2cd"; ctx.font = "12px sans-serif";
      ctx.fillText("点脚下停步 · 按住拖动也能用摇杆",w/2,h-54);
      ctx.restore();
    }
    if (this.target) {
      const x = this.target.x*this.w, y = this.target.y*this.h;
      ctx.save();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#ffda88";
      ctx.beginPath(); ctx.arc(x,y,9+Math.sin(this.time*6),0,Math.PI*2); ctx.stroke();
      ctx.fillStyle = "#fff4c7";
      ctx.beginPath(); ctx.arc(x,y,3,0,Math.PI*2); ctx.fill();
      ctx.restore();
    }
    if (this.stick?.dragged) {
      const s = this.stick,r=this.stickRadius;
      for (const [x,y,radius] of [[s.x,s.y,r],[s.x+s.dx*r,s.y+s.dy*r,r*.39]]) {
        ctx.beginPath(); ctx.arc(x,y,radius,0,2*Math.PI);
        ctx.fillStyle = "rgba(240,231,211,.22)"; ctx.fill(); ctx.stroke();
      }
    }
    const buttons = this.buttons();
    if (buttons.length) {
      const cardW = Math.min(300,w*.9);
      const cardH = 98+48*buttons.length;
      const cardY = h/2-74;
      roundedBox(ctx,w/2-cardW/2,cardY,cardW,cardH,16);
      ctx.fillStyle = "rgba(22,19,33,.94)"; ctx.fill();
      ctx.strokeStyle = "rgba(244,210,138,.45)"; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.textAlign = "center"; ctx.fillStyle="#fff0cc"; ctx.font="bold 20px sans-serif";
      ctx.fillText({lost:"电量耗尽，歇一会儿",complete:"本关通电！",won:"整张书桌重新亮起来了！"}[this.phase],w/2,cardY+36);
      const subText = this.phase === "won"
        ? (this.flawlessRun ? "✨ 全程满电 · 绝电灯王！" : "💡 书桌重回温暖光明")
        : this.phase === "complete"
          ? "准备进入下一张暗夜书桌"
          : "避开暗处绿眼，再试一次吧";
      ctx.font = "13px sans-serif"; ctx.fillStyle = "rgba(255,236,184,.8)";
      ctx.fillText(subText,w/2,cardY+60);
      for (const b of buttons) {
        roundedBox(ctx,b.x,b.y,b.w,b.h,10);
        ctx.fillStyle="#f3d79d"; ctx.fill();
        ctx.font="bold 16px sans-serif"; ctx.fillStyle="#352b28"; ctx.fillText(b.label,w/2,b.y+26);
      }
    }
    ctx.restore();
  }
}
