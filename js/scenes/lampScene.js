import { sizeMultiplier } from "../size.js";
import { loadImageWithRetry } from "../imgLoader.js";
import { viewport } from "../viewport.js?v=4.0.0-p0";
import { LampAdventureGame } from "./lampAdventure.js?v=4.3.5";

const RUN_DURATION = .95;
const NIGHTLIGHT_HOLD = 3;
const SNORE_DELAY = .65;
const SNORE_INTERVAL = 2.55;
const FALL_GRAVITY = 5.2; // 画布高度 / 秒²
const LAND_DURATION = .16;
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
        { label: "✋ 轻抚", text: "按住圆肚皮轻抚，往上拖可以提起它，松手放下。" },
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
    this.night = false;
    this.hold = null;
    this.lift = this.lean = this.petTail = 0;
    this.sleepStarted = null;
    this.fallSpeed = this.landTime = 0;
    this.lit = true;
    this.deskX = .5;
    this.runDirection = 1;
    this.taps = [];
    this.didLightFlag = this.didPetFlag = this.didTripRunFlag = false;
    this.didNightmareFlag = this.didFlawlessFlag = false;
    this.didNightlightFlag = false;
  }

  init(w, h) {
    this.onResize(this.w, this.h, w, h);
    if (this.sprites.on) return;
    const backgrounds = { "bg-day": "bg-lamp-day", "bg-night": "bg-lamp-night", "bg-desk": "bg-lamp-desk-topdown" };
    for (const key of [...Object.keys(backgrounds), "on", "off", "pet", "sleep", "run", "run2", "mini-walk1", "mini-walk2",
      "enemy-snake", "enemy-scorpion", "item-battery", "item-bulb", "item-bolt", "prop-book", "prop-mug", "prop-switch"]) {
      const img = this.sprites[key] = new Image();
      loadImageWithRetry(img, "assets/images/" + (key === "enemy-scorpion" ? "puzzle-scorpion-a2" : backgrounds[key] || "lamp-" + key) + ".webp", {
        priority: backgrounds[key] ? "high" : "auto", onLoad: () => this.syncReady(),
      });
    }
  }

  syncReady() {
    this.habitat.bgLoaded = Boolean(this.sprites[this.night ? "bg-night" : "bg-day"]?.naturalWidth);
    this.habitat.spritesReady = ["on", "off", "pet", "run"].every(key => this.sprites[key]?.naturalWidth);
  }

  onResize(_pw, _ph, w, h) {
    if (w !== this.w || h !== this.h) this.onPointerUp(true);
    this.w = this.adventure.w = w;
    this.h = this.adventure.h = h;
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
    this.sizeLevels = { scale, plump };
    this.scale = sizeMultiplier(scale, .72, 1.32);
    this.plump = sizeMultiplier(plump, .78, 1.3);
  }
  getSizeParams() { return this.sizeLevels ?? { scale: 5, plump: 5 }; }
  getAmbienceMetric() { return this.adventureActive || this.runTime ? .65 : .25; }
  isHoveringEasterHotspot() { return false; }
  get adventureActive() { return this.adventure.phase !== "idle"; }
  get adventurePhase() { return this.adventure.phase; }
  nextAdventureLevel() { this.adventure.next(); }
  retryAdventure() { this.adventure.retry(); }
  exitAdventure() {
    this.adventure.exit();
    this.blackout = this.runTime = 0;
    this.onPointerUp(true);
    this.lift = this.lean = 0;
    if (this.isSleeping) this.audio?.stopLampSnore?.();
    this.fallSpeed = this.landTime = 0;
    this.taps = [];
  }
  setAdventureKey(code, down) { return this.adventure.setKey(code, down); }
  clearAdventureInput() { this.adventure.clearInput(); }
  get petting() { return Boolean(this.hold && !this.hold.lifting); }
  get isSleeping() { return this.sleepStarted !== null; }
  get state() {
    if (this.runTime) return "run";
    if (this.isSleeping) return "sleep";
    if (this.petting || this.petTail) return "pet";
    return this.lit ? "on" : "off";
  }
  get petCharge() {
    return this.night && !this.lit && this.petting
      ? clamp((this.time - this.hold.started) / NIGHTLIGHT_HOLD, 0, 1) : 0;
  }
  get lightLevel() {
    if (this.isSleeping) {
      return .6 - .22*Math.min(1,(this.time-this.sleepStarted)/.6);
    }
    if (this.lit) return 1;
    if (!this.night) return this.petting || this.petTail ? .75 : 0;
    return Math.max(this.petCharge*.6, Math.min(.65,this.lift*4));
  }

  layout() {
    const height = Math.min(this.h * .47, 285 * viewport.getEntityScale(this.w), this.w * .67) * this.scale;
    const width = height * 577 / 780 * this.plump;
    const x = this.w * this.deskX;
    const y = this.h*(.79-this.lift);
    return { x, y, width, height };
  }
  getEntityPosition() {
    const {x,y,height} = this.layout();
    return {x, y:y-height*.48};
  }
  getGripPosition() {
    if (!this.hold?.lifting) return null;
    const {x,y} = this.layout();
    return {x:x+this.hold.x-this.hold.deskX*this.w, y:y+this.hold.y-this.h*.79};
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
    if (this.adventureActive || this.runTime || this.blackout || this.hold?.lifting || this.isSleeping) return;
    this.onPointerUp(true);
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
  onToolChange() { this.onPointerUp(true); }
  onPointerDown(p, input) {
    if (this.adventureActive) { this.adventure.pointerDown(p); return; }
    if (this.blackout || this.runTime || input.tool !== "primary") return;
    const part = this.hitPart(p,input.isTouch);
    if (this.isSleeping) {
      if (part === "belly") {
        this.sleepStarted = null;
        this.audio?.stopLampSnore?.();
        this.bounce = .18;
      }
      return;
    }
    if (part === "shade") this.tapShade();
    if (part === "belly") {
      this.petTail = 0;
      this.bounce = 0;
      this.hold = { x:p.x, y:p.y, deskX:this.deskX, started:this.time, lifting:false, height:0 };
      this.didPetFlag = true;
      this.audio?.playLampPurr?.();
    }
  }
  onPointerMove(p, input) {
    if (this.adventureActive) { this.adventure.pointerMove(p); return; }
    const hold = this.hold;
    if (!hold) return;
    const up = hold.y - p.y;
    const {height} = this.layout();
    if (up > Math.max(input.isTouch ? 12 : 8,height*.075)) hold.lifting = true;
    if (hold.lifting) {
      hold.height = clamp(up / this.h, 0, Math.min(.42,.75-height/this.h));
      this.deskX = clamp(hold.deskX + (p.x-hold.x)/this.w,.17,.83);
    } else if (this.hitPart(p,input.isTouch) !== "belly") {
      this.onPointerUp(true);
    }
  }
  onPointerUp(cancelled = false, p) {
    if (this.adventureActive) this.adventure.pointerUp(cancelled ? null : p);
    if (cancelled) this.petTail = 0;
    if (!cancelled && this.petting) {
      if (this.petCharge === 1) {
        this.sleepStarted = this.time;
        this.didNightlightFlag = true;
      } else {
        this.petTail = .14;
      }
    }
    this.hold = null;
  }

  update(dt) {
    this.time += dt;
    this.bounce = Math.max(0,this.bounce-dt);
    if (this.isSleeping) {
      const elapsed = this.time-this.sleepStarted-SNORE_DELAY;
      if (Math.floor(elapsed/SNORE_INTERVAL) > Math.floor((elapsed-dt)/SNORE_INTERVAL)) {
        this.audio?.playLampSnore?.();
      }
    }
    this.petTail = Math.max(0,this.petTail-dt);
    this.landTime = Math.max(0,this.landTime-dt);
    if (this.hold?.lifting) {
      this.fallSpeed = this.landTime = 0;
      this.lift += (this.hold.height-this.lift)*Math.min(1,dt*23);
      if (Math.abs(this.lift-this.hold.height) < .001) this.lift = this.hold.height;
    } else if (this.lift > 0) {
      this.lift -= (this.fallSpeed + .5*FALL_GRAVITY*dt)*dt;
      this.fallSpeed += FALL_GRAVITY*dt;
      if (this.lift <= 0) {
        this.lift = this.fallSpeed = 0;
        this.landTime = LAND_DURATION;
      }
    }
    const leanTarget = this.petting ? Math.sign(this.hold.x-this.w*(this.deskX+.035))*.055 : 0;
    this.lean += (leanTarget-this.lean)*Math.min(1,dt*18);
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
    const tableY = this.h*.79;
    const bulbX = x-w*.10, bulbY = y-h*(this.isSleeping ? .65 : .72);
    halo(ctx,x,tableY,w*(.62+this.lift*.3),h*.09,`rgba(36,23,20,${.54-this.lift})`);
    const light = this.lightLevel;
    if (light) {
      ctx.save();
      ctx.globalAlpha *= light;
      if (this.night) {
        const spread = (this.isSleeping ? .45 : this.lit ? 1 : .66) * (1+this.lift*3);
        const beam = ctx.createLinearGradient(0,bulbY,0,tableY);
        beam.addColorStop(0,"rgba(255,220,139,.53)");
        beam.addColorStop(1,"rgba(255,199,96,.03)");
        ctx.fillStyle = beam;
        ctx.globalAlpha = light*.32;
        for (const edge of [.9,.97,1.04,1.11]) {
          ctx.beginPath(); ctx.moveTo(bulbX-w*.22,bulbY); ctx.lineTo(bulbX+w*.20,bulbY);
          ctx.lineTo(bulbX+w*.72*spread*edge,tableY); ctx.lineTo(bulbX-w*.90*spread*edge,tableY); ctx.fill();
        }
        ctx.globalAlpha = light;
        halo(ctx,bulbX,tableY,w*spread,h*.13*spread,"rgba(255,202,111,.56)");
      }
      halo(ctx,bulbX,bulbY,w*.75,h*.45,"rgba(255,216,135,.52)");
      halo(ctx,x,y-h*.34,w*(.72+.05*Math.sin(this.time*3)),h*.4,this.petting?"#ffa55b99":"#ffda8555");
      ctx.restore();
    }
    const alternateStride = this.runTime && Math.floor((RUN_DURATION - this.runTime)*8) % 2;
    const state = this.state;
    const img = alternateStride && this.sprites.run2?.naturalWidth ? this.sprites.run2
      : state === "sleep" && !this.sprites.sleep?.naturalWidth ? this.sprites.pet : this.sprites[state];
    if (!img?.naturalWidth) return;
    ctx.save();
    ctx.translate(x,y);
    if (this.lean) ctx.rotate(this.lean);
    const impact = Math.sin(Math.PI*this.landTime/LAND_DURATION)*.06;
    const squash = Math.sin((.33-this.bounce)*29)*this.bounce*.20 + impact;
    ctx.scale((this.runTime ? this.runDirection : 1)*(1+squash),1-squash);
    if (this.night && !this.lit && (state === "pet" || state === "sleep") && typeof ctx.filter === "string") {
      ctx.filter = `brightness(${.70+light*.46})`;
    }
    ctx.drawImage(img,-w/2,-h,w,h);
    ctx.restore();
    if (this.night && light && state !== "run") {
      halo(ctx,bulbX,bulbY,w*.16,h*.11,`rgba(255,218,142,${light*.65})`);
    }
  }
  drawForeground(ctx,w,h) {
    if (this.adventureActive) return;
    if (this.blackout) { ctx.fillStyle="#03040a"; ctx.fillRect(0,0,w,h); return; }
    if (this.isSleeping) {
      const age = this.time-this.sleepStarted-SNORE_DELAY;
      if (age < 0) return;
      const phase = age % SNORE_INTERVAL;
      const lamp = this.layout();
      ctx.save();
      ctx.textAlign = "center";
      ctx.fillStyle = "#fff3d9";
      ctx.shadowColor = "#523a60";
      ctx.shadowBlur = 5;
      for (let i=0;i<3;i++) {
        const drift = (phase-i*.23)/1.38;
        if (drift < 0 || drift >= 1) continue;
        ctx.globalAlpha = Math.sin(Math.PI*drift)*.94;
        ctx.font = `800 ${Math.max(10,lamp.height*(.065+.04*drift))}px system-ui`;
        ctx.fillText(i===2 ? "z" : "Z",lamp.x+lamp.width*(.17+.60*drift),lamp.y-lamp.height*(.96+.23*drift));
      }
      ctx.restore();
      return;
    }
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
