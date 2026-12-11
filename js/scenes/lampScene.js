import { loadImageWithRetry } from "../imgLoader.js";
import { viewport } from "../viewport.js?v=4.0.0-p0";
import { LampAdventureGame } from "./lampAdventure.js?v=4.1.1";

const RUN_DURATION = .95;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const credit = "👑 V4.0 榜一「蒋介蛙」提名 · 原型图取自小红书「奶mo大王」";

function halo(ctx, x, y, w, h, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w, h);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  glow.addColorStop(0, color);
  glow.addColorStop(1, "transparent");
  ctx.fillStyle = glow;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

export class LampScene {
  constructor(audio) {
    this.audio = audio;
    this.habitat = { bgLoaded: false, spritesReady: false };
    this.meta = {
      id: "lamp", tag: "NAI MASHUP SERIES · 万物可奶", name: "奶灯", latin: "Nai-Lamp",
      desc: "书桌角落长着两只橄榄绿小短脚的复古小台灯，拍拍灯罩咔哒亮灯，摸摸圆肚皮就会暖光偷乐。 " + credit,
      tips: [
        { label: "💡 轻拍", text: "点一下头顶的灯罩，听听开关清脆的咔哒声。" },
        { label: "✋ 轻抚", text: "按住脸颊或肚皮，让这束光暖一会儿。" },
        { label: "🎨 出处", text: credit },
      ],
      primaryToolTitle: "✋ 居家暖手", primaryToolLabel: "居家暖手",
      sizeTitle: "奶灯体型调节", scaleLabel: "奶灯大小", plumpLabel: "圆鼓程度",
      photoCaption: "书桌上的奶灯", dayTag: "SUNLIT DESK", nightTag: "MOONLIT DESK",
    };
    this.sprites = {};
    this.adventure = new LampAdventureGame(audio, this.sprites);
    this.w = 960;
    this.h = 600;
    this.scale = this.plump = 1;
    this.time = this.bounce = this.blackout = this.runTime = 0;
    this.night = this.petting = false;
    this.lit = true;
    this.deskX = .5;
    this.runDirection = 1;
    this.taps = [];
    this.didLightFlag = this.didPetFlag = this.didTripRunFlag = false;
    this.didNightmareFlag = this.didFlawlessFlag = false;
  }

  init(w, h) {
    this.onResize(this.w, this.h, w, h);
    if (this.sprites.on) return;
    const backgrounds = { "bg-day": "bg-lamp-day", "bg-night": "bg-lamp-night", "bg-desk": "bg-lamp-desk-topdown" };
    for (const key of [...Object.keys(backgrounds), "on", "off", "pet", "run", "run2", "mini-walk1", "mini-walk2",
      "enemy-snake", "enemy-scorpion", "item-battery", "item-bulb", "item-bolt", "prop-book", "prop-mug", "prop-switch"]) {
      const img = this.sprites[key] = new Image();
      loadImageWithRetry(img, "assets/images/" + (backgrounds[key] || "lamp-" + key) + ".webp", {
        priority: backgrounds[key] ? "high" : "auto", onLoad: () => this.syncReady(),
      });
    }
  }

  syncReady() {
    this.habitat.bgLoaded = Boolean(this.sprites[this.night ? "bg-night" : "bg-day"]?.naturalWidth);
    this.habitat.spritesReady = ["on", "off", "pet", "run"].every(key => this.sprites[key]?.naturalWidth);
  }

  onResize(_pw, _ph, w, h) {
    this.w = this.adventure.w = w;
    this.h = this.adventure.h = h;
    this.adventure.stick = null;
  }

  setNightMode(isNight) {
    if (this.night !== Boolean(isNight)) {
      this.exitAdventure();
      this.taps = [];
    }
    this.night = Boolean(isNight);
    this.syncReady();
  }
  setSizeParams(scale, plump) {
    this.scale = clamp(Number(scale) || 1, .72, 1.32);
    this.plump = clamp(Number(plump) || 1, .78, 1.3);
  }
  getSizeParams() { return { scale: this.scale, plump: this.plump }; }
  getAmbienceMetric() { return this.adventureActive || this.runTime ? .65 : .25; }
  isHoveringEasterHotspot() { return false; }
  get adventureActive() { return this.adventure.phase !== "idle"; }
  get adventurePhase() { return this.adventure.phase; }
  nextAdventureLevel() { this.adventure.next(); }
  retryAdventure() { this.adventure.retry(); }
  exitAdventure() {
    this.adventure.exit();
    this.blackout = this.runTime = 0;
    this.petting = false;
    this.taps = [];
  }
  setAdventureKey(code, down) { return this.adventure.setKey(code, down); }
  clearAdventureInput() { this.adventure.clearInput(); }
  get state() { return this.runTime ? "run" : this.petting ? "pet" : this.lit ? "on" : "off"; }

  layout() {
    const height = Math.min(this.h * .47, 285 * viewport.getEntityScale(this.w), this.w * .67) * this.scale;
    const width = height * 577 / 780 * this.plump;
    const x = this.w * this.deskX;
    const y = this.h*.79;
    return { x, y, width, height };
  }
  getEntityPosition() {
    const {x,y,height} = this.layout();
    return {x, y:y-height*.48};
  }
  hitPart(p, isTouch) {
    const { x, y, width, height } = this.layout();
    const u = (p.x-x)/width, v = (p.y-y)/height+1;
    const m = viewport.hitMult(isTouch);
    if (Math.hypot((u+.075)/(.425*m),(v-.21)/(.20*m)) <= 1) return "shade";
    if (Math.hypot((u-.12)/(.33*m),(v-.63)/(.31*m)) <= 1) return "belly";
    return "";
  }
  tapShade() {
    if (this.adventureActive || this.runTime || this.blackout) return;
    this.petting = false;
    this.taps = this.taps.filter(t => this.time-t <= 1.8);
    this.taps.push(this.time);
    this.didLightFlag = true;
    this.lit = !this.lit;
    this.bounce = .33;
    if (this.taps.length < 5) { this.audio?.playLampSwitch?.(); return; }
    this.taps = [];
    this.lit = false;
    if (this.night) {
      this.blackout = .55;
    } else {
      this.runDirection = this.deskX > .65 ? -1 : this.deskX < .35 ? 1 : this.runDirection;
      this.runTime = RUN_DURATION;
      this.bounce = 0;
      this.didTripRunFlag = true;
    }
    this.audio?.playLampTrip?.();
  }
  onKeyAction() { this.tapShade(); }
  onToolChange() { this.onPointerUp(); }
  onPointerDown(p, input) {
    if (this.adventureActive) { this.adventure.pointerDown(p); return; }
    if (this.blackout || this.runTime || input.tool !== "primary") return;
    const part = this.hitPart(p,input.isTouch);
    if (part === "shade") this.tapShade();
    if (part === "belly") {
      this.didPetFlag = this.petting = true;
      this.audio?.playLampPurr?.();
    }
  }
  onPointerMove(p, input) {
    if (this.adventureActive) this.adventure.pointerMove(p);
    else if (this.petting && this.hitPart(p,input.isTouch) !== "belly") this.petting = false;
  }
  onPointerUp() { this.petting = false; this.adventure.stick = null; }

  update(dt) {
    this.time += dt;
    this.bounce = Math.max(0,this.bounce-dt);
    if (this.adventureActive) {
      this.adventure.update(dt);
      if (this.adventurePhase === "won") {
        this.didNightmareFlag = true;
        if (this.adventure.flawlessRun) this.didFlawlessFlag = true;
      }
    } else if (this.blackout) {
      this.blackout = Math.max(0,this.blackout-dt);
      if (!this.blackout) this.adventure.start();
    } else if (this.runTime) {
      const before = this.runTime;
      this.runTime = Math.max(0,before-dt);
      this.deskX += this.runDirection * .14 * (before - this.runTime) / RUN_DURATION;
      if (Math.floor(before*6) !== Math.floor(this.runTime*6)) this.audio?.playCrabStep?.();
    }
  }

  drawBackground(ctx,w,h) {
    if (this.adventureActive) { this.adventure.draw(ctx); return; }
    const bg = this.sprites[this.night ? "bg-night" : "bg-day"];
    ctx.fillStyle = this.night ? "#151c32" : "#cfae83";
    ctx.fillRect(0,0,w,h);
    if (bg?.naturalWidth) {
      const s = Math.max(w/bg.naturalWidth,h/bg.naturalHeight);
      const dw = bg.naturalWidth*s, dh = bg.naturalHeight*s;
      ctx.drawImage(bg,(w-dw)/2,(h-dh)/2,dw,dh);
    }
  }
  drawEntity(ctx) {
    if (this.adventureActive) return;
    const {x,y,width:w,height:h} = this.layout();
    const bulbX = x-w*.10, bulbY = y-h*.72;
    halo(ctx,x,y,w*.62,h*.09,"rgba(36,23,20,.54)");
    if (this.lit || this.petting) {
      if (this.night) {
        const beam = ctx.createLinearGradient(0,bulbY,0,y);
        beam.addColorStop(0,"rgba(255,220,139,.53)");
        beam.addColorStop(1,"rgba(255,199,96,.03)");
        ctx.fillStyle = beam;
        ctx.beginPath(); ctx.moveTo(bulbX-w*.22,bulbY); ctx.lineTo(bulbX+w*.20,bulbY);
        ctx.lineTo(bulbX+w*.72,y); ctx.lineTo(bulbX-w*.90,y); ctx.fill();
        halo(ctx,bulbX,y,w,h*.13,"rgba(255,202,111,.56)");
      }
      halo(ctx,bulbX,bulbY,w*.75,h*.45,"rgba(255,216,135,.52)");
      halo(ctx,x,y-h*.34,w*(.72+.05*Math.sin(this.time*3)),h*.4,this.petting?"#ffa55b99":"#ffda8555");
    }
    const alternateStride = this.runTime && Math.floor((RUN_DURATION - this.runTime)*8) % 2;
    const img = alternateStride && this.sprites.run2?.naturalWidth ? this.sprites.run2 : this.sprites[this.state];
    if (!img?.naturalWidth) return;
    ctx.save();
    ctx.translate(x,y);
    const squash = Math.sin((.33-this.bounce)*29)*this.bounce*.20;
    ctx.scale((this.runTime ? this.runDirection : 1)*(1+squash),1-squash);
    ctx.drawImage(img,-w/2,-h,w,h);
    ctx.restore();
  }
  drawForeground(ctx,w,h) {
    if (this.adventureActive) return;
    if (this.blackout) { ctx.fillStyle="#03040a"; ctx.fillRect(0,0,w,h); return; }
    const pos = this.getEntityPosition();
    ctx.save();
    for (let i=0;i<(this.petting?4:this.night?0:12);i++) {
      const t = (this.time*.34+i*.27)%1;
      ctx.globalAlpha = Math.sin(Math.PI*t)*.65;
      if (this.petting) {
        ctx.font = Math.round(17*viewport.getPropScale(w))+"px sans-serif";
        ctx.fillStyle="#ffb4ac";
        ctx.fillText("♥",pos.x+w*.045+Math.sin(i*8+t*3)*w*.035,pos.y-h*(.08+.18*t));
      } else {
        ctx.fillStyle="#fff1bc"; ctx.beginPath();
        ctx.arc((i*.618%1)*w+Math.sin(this.time+i)*5,h*(.78-.55*t),1.4,0,Math.PI*2); ctx.fill();
      }
    }
    ctx.restore();
  }
}
