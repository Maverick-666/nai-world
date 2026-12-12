import { viewport } from "../viewport.js?v=4.0.0-p0";
import { loadImageWithRetry } from "../imgLoader.js";
import { PandaSound } from "./pandaSound.js";

const sheets = ["01-touch","02-bamboo","03-apple","04-rest","05-climb","06-endings","07-walk","08-embrace","keeper","props","09-rescue"];
// 500px 动作格的着地行。抱手姿势以脚掌为准，忽略更低的袖子。
const contactRows = [
  [475,475,472,471], [478,478,480,480], [467,467,467,467], [466,461,415,401],
  [], {2:452,3:480}, [454,452,454,454,455,452], {2:461},
];
const clamp = (x, a, b) => Math.max(a, Math.min(x, b));
const ease = t => t*t*(3-2*t);
const path = id => "assets/images/panda-" + id + ".webp";

export class PandaScene {
  constructor(audio, events) {
    this.audio = audio;
    this.sound = new PandaSound(audio);
    this.events = events;
    this.meta = {
      id: "panda", name: "奶熊猫", latin: "Nai-Panda", tag: "NO.19 · 溪畔竹林",
      desc: "抱着竹子慢慢啃，吃饱了还想拉住你的手。左边那棵斜树，它一直惦记着。",
      tips: [
        {label:"轻抚",text:"摸摸脑袋，碰一碰耳朵和脚掌，试着来回揉揉小肚皮。"},
        {label:"竹子",text:"把竹子放在草地上。多放几份，它会按顺序慢慢吃。"},
        {label:"苹果",text:"放在草地上，或举高一点，引它去够一够。"},
        {label:"原声",text:'大熊猫叫声来自 <a href="assets/audio/panda/credits.txt" target="_blank" rel="noopener">Charlton 等人的研究录音及音效署名</a>。'},
      ],
      primaryToolTitle:"饲养员的手", secondaryToolTitle:"嫩竹节", tertiaryToolTitle:"红苹果",
      sizeTitle:"奶熊猫体型", scaleLabel:"大小", plumpLabel:"圆润",
      photoCaption:"溪畔竹林的奶熊猫", dayTag:"BAMBOO GROVE", nightTag:"MOONLIT GROVE",
    };
    this.habitat = { bgLoaded:false };
    this.images = {};
    this.scale = this.plump = 5;
    this.time = this.rubCooldown = this.pokes = this.lastPoke = 0;
    this.x = .52;
    this.face = 1;
    this.meals = [];
    this.enter("idle");
  }

  load(id, priority = "auto") {
    if (this.images[id]) return;
    this.images[id] = loadImageWithRetry(new Image(), path(id), { priority });
  }
  init(w,h) {
    this.w = w;
    this.h = h;
    this.load(sheets[0],"high");
  }
  setNightMode(night) {
    this.night = night;
    this.bg = night ? "grove-night" : "grove-day";
    this.load(this.bg,"high");
  }
  setSizeParams(s,p) { this.scale=s; this.plump=p; }
  getSizeParams() { return {scale:this.scale, plump:this.plump}; }
  getAmbienceMetric() { return .12; }
  isHoveringEasterHotspot() { return false; }
  onKeyAction() {}
  onResize(prevW,prevH,w,h) {
    this.w=w;
    this.h=h;
    if (prevW!==w || prevH!==h) this.onPointerUp(true);
  }
  onToolChange() {
    this.onPointerUp(true);
    this.afterDrop=null;
    if (this.state==="idle") this.t=0;
  }
  dispose() {
    this.sound.stop();
    this.press=null;
    this.images={};
  }
  enter(state) {
    this.state=state;
    this.t=0;
    this.beat=0;
    this.tempo=state==="bamboo" && Math.random()<.5 ? 1.12 : 1;
    if (state==="idle") {
      this.food=null;
      this.pokes=0;
      if (this.meals.length) this.startMeal();
    }
  }
  startMeal() {
    this.food=this.meals.shift();
    this.face=this.targetX>this.x ? -1 : 1;
    this.enter("reach");
  }
  get targetX() {
    const margin=this.width*.5/this.w;
    return this.food.kind==="climb" ? this.treeX/this.w : clamp(this.food.x,margin,1-margin);
  }
  get size() {
    return Math.min(this.h*.51,315*viewport.getEntityScale(this.w),this.w*.42)*(1+(this.scale-5)*.045);
  }
  get width() { return this.size*(1+(this.plump-5)*.032); }
  get treeX() { return this.w*.5-this.h*.31; }
  get treeSize() { return Math.min(this.size*.83,this.h*.45); }
  get gripX() { return this.treeX-this.h*.055+this.treeSize*.33; }
  get treeY() { return this.h*.31; }
  get ground() { return this.h*.835; }
  get onTree() { return ["climb","wait","catch","slip","land"].includes(this.state); }
  get eating() { return this.state==="apple" || this.state==="bamboo"; }
  atTree(p) {
    const trunk=this.w*.5-this.h*(.19+.48*clamp(p.y/this.h,0,.55));
    return p.y<this.h*.53 && Math.abs(p.x-trunk)<Math.max(27,this.h*.145);
  }
  region(p,touch) {
    const m=viewport.hitMult(touch);
    const dx=(p.x-this.x*this.w)/this.width, up=(this.ground-p.y)/this.size;
    if (Math.abs(dx)>.45*m || up<-.04*m || up>.93+.09*m) return "";
    if (up>.69 && Math.abs(dx)>.16) return "ear";
    if (up>.54) return "head";
    if (up<.19 && Math.abs(dx)>.12) return "foot";
    return "belly";
  }
  onPointerDown(p,input) {
    if (this.press || this.state==="reveal") return;
    const tool=input.tool;
    this.afterDrop=null;
    if (this.onTree && (this.state!=="wait" || tool!=="primary")) return;
    if (this.state==="hug") this.enter("idle");
    if (this.state==="idle") this.t=0;
    const zone=this.state==="wait" ? (p.y>this.h*.54 ? "below" : "tree") : this.region(p,input.isTouch);
    this.press={...p, tool, zone, travel:0, duration:0};
    if (tool==="primary" && zone && !this.food) {
      this.enter("touch");
      this.rustle(1);
    }
  }
  rustle(rate) {
    if (this.rubCooldown>0) return;
    this.rubCooldown=.45/rate;
    this.sound.play(Math.random()<.5?"pet-1":"pet-2",.18,rate);
  }
  onPointerMove(p,input,w,h,distance) {
    if (this.afterDrop && Math.hypot(p.x-this.afterDrop.x,p.y-this.afterDrop.y)>12) this.afterDrop=null;
    const press=this.press;
    if (!press || !input.down) return;
    press.travel+=distance;
    if (this.state==="touch" && distance>1) {
      this.rustle(clamp(input.speed/600,.85,1.5));
      if (press.zone==="belly" && press.travel>this.size*.6 && press.duration>.15) {
        this.enter("roll");
      }
    }
  }
  onPointerUp(cancelled,p) {
    const press=this.press;
    if (!press) return;
    this.press=null;
    if (cancelled || !p) {
      if (["touch","roll"].includes(this.state)) this.enter("idle");
      return;
    }
    if (this.state==="wait") {
      const reach=Math.max(this.size*.52,45);
      if (press.zone==="below" && Math.abs(press.x-this.treeX)<reach*1.35) {
        this.enter("catch");
      } else if (press.zone==="tree" && Math.abs(press.x-this.gripX)<reach && Math.abs(press.y-this.treeY)<reach) {
        this.pokes=this.time-this.lastPoke<1.35 ? this.pokes+1 : 1;
        this.lastPoke=this.time;
        this.rustle(1.3);
        if (this.pokes>=3) this.enter("slip");
      }
      return;
    }
    if (press.tool!=="primary") {
      this.afterDrop=p;
      if (this.onTree) return;
      const apple=press.tool==="tertiary";
      const climb=apple && this.atTree(p);
      this.meals.push({
        kind:climb?"climb":apple?"apple":"bamboo",
        x:clamp(p.x/this.w,.055,.945), y:clamp(p.y/this.h,.075,.92), placed:this.time,
      });
      if (!this.food) this.startMeal();
    } else if (this.state==="touch") {
      this.zone=press.zone;
      this.enter("pet");
      if (this.zone==="head") this.events.record("pet");
      if (press.duration>.45 && Math.random()<.4 && this.images["08-embrace"]?.naturalWidth && this.images["09-rescue"]?.naturalWidth) {
        this.enter("hug");
        this.sound.play("panda-bleat",.16);
      }
    }
  }

  update(dt,input,w,h,night,visible) {
    this.paused=!visible;
    this.sound.update(visible,night);
    if (!visible) { this.onPointerUp(true); return; }
    this.habitat.bgLoaded=!!this.images[this.bg]?.naturalWidth;
    if (!this.images[sheets[0]]?.naturalWidth || !this.habitat.bgLoaded) return;
    if (!this.preloaded) {
      this.preloaded=true;
      for (const id of sheets.slice(1)) this.load(id,"low");
    }
    this.input=input;
    this.time+=dt;
    this.t+=dt*this.tempo;
    this.rubCooldown-=dt;
    if (this.press) this.press.duration+=dt;
    const t=this.t;
    switch(this.state) {
      case "idle":
        if (this.press) { this.t=0; break; }
        if (t>=45 && !this.events.found()) {
          this.enter("reveal");
          this.events.unlock();
          this.audio.playSparkleChime(false);
        }
        break;
      case "reveal":
        if (t>=5) { this.enter("idle"); this.t=32; }
        break;
      case "pet": if (t>.78) this.enter("idle"); break;
      case "hug": if (t>1.55) this.enter("idle"); break;
      case "roll":
        if (t>.68 && !this.beat) { this.beat=1; this.events.record("roll"); }
        if (!this.press && t>2.6) this.enter("idle");
        break;
      case "reach":
        if (t>.52) this.enter("walk");
        break;
      case "walk": {
        const delta=this.targetX-this.x;
        const step=dt*this.h*.54/w;
        this.x+=clamp(delta,-step,step);
        if (Math.abs(delta)<=step) {
          this.enter(this.food.kind);
          this.face=1;
          if (this.state==="climb") this.events.hand();
        } else if (t>this.beat*.31) {
          this.sound.play("pet-"+(1+this.beat++%2),.083,1.75);
        }
        break;
      }
      case "bamboo":
      case "apple": {
        const bamboo=this.state==="bamboo";
        const beats=bamboo?[.93,1.97,2.8,3.54,4.22]:[.85,1.82,2.74];
        if (t>=beats[this.beat]) {
          const n=this.beat++;
          this.sound.play(bamboo?(n===0?"bamboo":"chew-"+n):"apple-"+(n+1),.46);
          if (n===1) this.events.record(this.state);
        }
        if (t>(bamboo?5.95:4.12)) this.enter("idle");
        break;
      }
      case "climb":
        if (t>2.26) {
          this.enter("wait");
          this.sound.play("panda-chirp",.15);
          this.events.record("climb");
        } else if (t>=1.65) {
          if (this.beat!==5) {
            this.beat=5;
            this.sound.play("apple-1",.42);
          }
        } else if (t>this.beat*.5) {
          this.sound.play("pet-"+(1+this.beat++%2),.13,.68);
        }
        break;
      case "catch":
        if (t>2.45) { this.events.record("egg_keeper"); this.enter("idle"); }
        break;
      case "slip":
        if (t>.74) { this.enter("land"); this.audio.playThud(); }
        break;
      case "land":
        if (t>3.45) { this.events.record("egg_oops"); this.enter("idle"); }
        break;
    }
  }

  drawBackground(ctx,w,h) {
    const bg=this.images[this.bg];
    if (!bg?.naturalWidth) {
      ctx.fillStyle=this.night?"#142f38":"#96ae72";
      ctx.fillRect(0,0,w,h);
      return;
    }
    // 保持树干纵向锚点相同，窄屏只裁左右两侧。
    const width=Math.max(w,h*bg.naturalWidth/bg.naturalHeight);
    ctx.drawImage(bg,(w-width)/2,0,width,h);
    if (this.night) {
      ctx.save();
      ctx.fillStyle="#fff397";
      ctx.shadowColor="#dfff69";
      ctx.shadowBlur=6;
      for(let i=1;i<=18;i++) {
        ctx.globalAlpha=.4+.38*Math.sin(this.time*1.6+i*5);
        ctx.beginPath();
        ctx.arc(w*((i*.618)%1)+Math.sin(this.time+i)*7,h*(.17+(i*.237)%.5)+Math.cos(this.time*.63+i)*9,h*.003,0,Math.PI*2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  sprite(ctx,sheet,index,x,y,width,height=width,angle=0,flip=1) {
    const img=this.images[sheets[sheet]];
    if (!img?.naturalWidth) return false;
    const walk=sheet===6;
    const col=index%(walk?3:2);
    // 原始步态图第一格脚尖越过 512 分界线，留足透明间距。
    const sx=walk?[0,524,1024][col]:500*col;
    const sy=walk?(index<3?0:480):500*Math.floor(index/2);
    const sw=walk?[524,500,512][col]:500;
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    ctx.scale(flip,1);
    ctx.drawImage(img,sx,sy,sw,500,-width*.5,-height*.5,width,height);
    ctx.restore();
    return true;
  }

  drawMeal(ctx,food) {
    const bamboo=food.kind==="bamboo";
    const d=this.size*(bamboo ? .32 : .24);
    if (food.kind==="climb") {
      const y=Math.min(food.y,.48);
      const x=this.w*.5-this.h*(.19+.48*y);
      const t=food===this.food && this.state==="climb" ? this.t : 0;
      const grab=ease(clamp((t-1.28)/.4,0,1));
      const r=d*(1-ease(clamp((t-1.68)/.52,0,1)));
      if (r>0) this.sprite(ctx,9,1,x+(this.gripX+this.treeSize*.012-x)*grab,
        y*this.h+(this.treeY-this.treeSize*.26-y*this.h)*grab,r);
      return;
    }
    const x=food.x*this.w;
    const fall=clamp((this.time-food.placed)/.42,0,1)**2;
    const bottom=this.ground+d*.13;
    const y=bottom-d*(bamboo?.19:.41);
    ctx.save();
    ctx.fillStyle="rgba(36,28,8,"+(.26*fall)+")";
    ctx.beginPath();
    ctx.ellipse(x,bottom,d*(bamboo?.53:.36),d*.08,0,0,Math.PI*2);
    ctx.fill();
    this.sprite(ctx,9,bamboo?0:1,x,y+Math.min(0,food.y*this.h-y)*(1-fall),d,d,bamboo?.75*fall:0);
    ctx.restore();
  }

  drawEntity(ctx,w,h) {
    const t=this.t, state=this.state;
    const input=this.input;
    let x=this.x*w, floor=this.ground, angle=0, flip=1, sheet=0, pose=0;
    let size=this.size, width=this.width;
    const idle=state==="idle";
    const resting=idle && t>=20 || state==="roll" || state==="reveal";
    const travel=state==="reach" || state==="walk";
    const heightBob=Math.sin(this.time*2.3)*.009;
    if (resting) {
      const r=idle?t-20:state==="roll"?t:12;
      sheet=3;
      pose=r<.35?0:r<.7?1:r<(idle?9:1.9)?2:3;
      if (pose===2) angle=.04*Math.sin(r*5);
    } else if (state==="touch" || state==="pet") {
      const zone=this.press?.zone || this.zone;
      pose={head:1,ear:2,foot:3,belly:0}[zone];
      if (zone==="belly") {
        const squeeze=state==="touch"?-.047:.05*Math.sin(18*t)*Math.exp(-5*t);
        size*=1+squeeze;
        width*=1-squeeze*.5;
      }
      if (state==="touch") angle=clamp((input.x-x)/width,-.4,.4)*.14;
    } else if (state==="hug") {
      sheet=7; pose=2;
    } else if (travel) {
      sheet=state==="walk"?6:2;
      flip=this.face;
      if (sheet===6) {
        pose=Math.floor(t*10)%6;
        size*=.89;
      }
    } else if (this.eating) {
      const bamboo=state==="bamboo";
      sheet=bamboo?1:2;
      pose=bamboo?(t<.92?0:t<1.92?1:t<4.95?2:3):(t<.83?1:t<3.46?2:3);
      if (pose===2) {
        const at=(bamboo?[0,1.97,2.8,3.54,4.22]:[.85,1.82,2.74])[Math.max(0,this.beat-1)];
        const chew=Math.sin(Math.PI*clamp((t-at)/.4,0,1));
        size*=1-.022*chew;
        angle=.035*chew;
      }
    } else if (this.onTree) {
      const treeSize=this.treeSize;
      const progress=state==="climb"?ease(clamp(t/1.65,0,1)):state==="slip"?1-(t/.74)**2:state==="catch"?1-ease(clamp((t-.45)/1.35,0,1)):state==="land"?0:1;
      x=this.treeX-h*.06+(this.gripX-this.treeX+h*.06)*progress;
      size=treeSize+(this.size-treeSize)*(1-progress);
      width=size;
      floor=this.ground+(this.treeY+size*.46-this.ground)*progress;
      sheet=4;
      angle=progress*.24;
      if (state==="climb") {
        pose=t<1.65?Math.floor(t*5)%2:1;
        if (t<1.65) floor+=Math.sin(t*16)*size*.022;
      } else if (state==="wait") {
        pose=2;
        x+=Math.sin(t*4)*size*.013+Math.sin(38*(this.time-this.lastPoke))*size*.06*Math.exp(-6*(this.time-this.lastPoke));
      } else if (state==="catch") {
        sheet=t<.45?5:7;
        pose=t<.45?0:3;
        angle=0;
        x+=h*.15*(1-progress);
      } else if (state==="slip") {
        pose=3;
        angle=-.16;
      } else {
        sheet=5; pose=t<.45?2:3;
      }
      if (state==="land" && t>.45) x=Math.max(width*.5,x);
      this.x=clamp(x/w,this.width*.46/w,1-this.width*.46/w);
    } else if (idle && t>10 && (t<12 || t>16 && t<17)) pose=2;

    const rescue=this.images["09-rescue"];
    x=clamp(x,width*.46,w-width*.46);
    const height=size*(1+heightBob);
    const grounded=!this.onTree || state==="land";
    const mid=grounded ? this.ground-height*(contactRows[sheet][pose]/500-.5) : floor-size*.45;
    ctx.save();
    if (grounded) {
      ctx.save();
      ctx.translate(x-(state==="hug"?width*.085:0),this.ground-height*.021);
      ctx.rotate(angle);
      ctx.scale(width*.52,height*.088);
      const shadow=ctx.createRadialGradient(0,0,0,0,0,1);
      shadow.addColorStop(0,"#141908e0");
      shadow.addColorStop(.55,"#14190899");
      shadow.addColorStop(1,"#12180700");
      ctx.fillStyle=shadow;
      ctx.fillRect(-1,-1,2,2);
      ctx.restore();
    }
    if(this.night) ctx.filter="brightness(.76) saturate(.85)";
    if (sheet===7 && pose===3 && rescue?.naturalWidth) {
      const armHeight=Math.max(size*.96,(w-x)/2.42);
      ctx.drawImage(rescue,x-armHeight*.43,mid-armHeight*.49,armHeight*3,armHeight);
    } else if (state==="hug") {
      // 手与熊猫在同一张图中，袖管也使用相同的呼吸、体型和圆润度变换。
      ctx.save();
      ctx.translate(x-width*.5,mid-height*.5);
      ctx.scale(width,height);
      ctx.save();
      ctx.translate(.775,.794);
      ctx.rotate(.65);
      ctx.drawImage(rescue,440,0,1056,500,0,-.544*.84,2.1,.84);
      ctx.restore();
      ctx.beginPath();
      ctx.moveTo(0,0);
      ctx.lineTo(1,0);
      ctx.lineTo(.92,.73);
      ctx.quadraticCurveTo(.782,.72,.755,.93);
      ctx.lineTo(.72,1);
      ctx.lineTo(0,1);
      ctx.clip();
      this.sprite(ctx,7,2,.5,.5,1);
      ctx.restore();
    } else if (!this.sprite(ctx,sheet,pose,x,mid,width,height,angle,flip)) {
      this.sprite(ctx,0,0,x,this.ground-height*.45,width,height);
    }
    if (sheet===0 && pose===0 && input?.active && this.images[sheets[0]]?.naturalWidth) {
      const dx=(input.x-x)/width, dy=(input.y-mid)/size;
      const distance=Math.max(1,Math.hypot(dx,dy));
      ctx.save();
      ctx.translate(x,mid);
      ctx.rotate(angle);
      ctx.scale(width/500,height/500);
      // 直接使用首格原图坐标，左眼有透视倾角，覆盖原瞳孔后只在眼眶内移动。
      for (const [cx,cy,rx,ry,rot] of [[188.4,125.4,8,11.4,.46],[268,126,11.8,12,0]]) {
        ctx.save();
        ctx.translate(cx-250,cy-250);
        ctx.beginPath();
        ctx.ellipse(0,0,rx+2.4,ry+2.4,rot,0,Math.PI*2);
        ctx.clip();
        ctx.fillStyle="#abb48a";
        ctx.fill();
        ctx.fillStyle="#1d1914";
        ctx.beginPath();
        ctx.ellipse(dx*rx*.26/distance,dy*ry*.22/distance,rx,ry,rot,0,Math.PI*2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
    if (travel || state==="climb") this.drawMeal(ctx,this.food);
    for (const meal of this.meals) this.drawMeal(ctx,meal);
    if (state==="land" && t<.45) {
      this.sprite(ctx,9,3,x,mid-size*(.71-t*.7),size*.21,size*.21,t*3);
    }
    if (state==="bamboo" && t>4.95) {
      for(let i=0;i<5;i++) {
        const q=clamp((t-4.95-i*.09)*1.9,0,1);
        ctx.fillStyle="#fce2a4";
        ctx.fillRect(x+width*(.04+q*(.36+i*.04)),mid+size*(.11+q*q*.33),size*.033,size*.009);
      }
    }
    ctx.restore();
  }

  // 用完整袖管沿肩膀方向延伸，袖口由前景的手掌贴图覆盖。
  drawSleeve(ctx,x,y,diameter,angle) {
    const arm=this.images["09-rescue"];
    if (!arm?.naturalWidth) return;
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    ctx.drawImage(arm,440,0,1056,500,0,-diameter*.61,diameter*5.4,diameter*2.4);
    ctx.restore();
  }

  drawCursor(ctx,input) {
    if (this.paused || !input.active || this.state==="reveal" || this.state==="hug" || this.state==="catch") return;
    if (this.afterDrop || !input.down && (input.tool==="primary" || input.isTouch)) return;
    const food=input.tool!=="primary";
    const poke=this.onTree || ["foot","ear"].includes(this.press?.zone) || this.press?.zone==="belly" && this.press.travel<5;
    const hand=food?2:this.press?.zone==="below"?3:poke?1:0;
    const x=input.x, y=input.y;
    const d=Math.min(350*viewport.handScale,this.h*.63);
    const flip=x<this.w*.46?-1:1;
    const ax=[.07,.05,.067,.04][hand], ay=[.15,.1,.20,.23][hand];
    const left=x-flip*d*ax, top=y-ay*d;
    const sleeve=this.images[sheets[8]];
    ctx.save();
    if (this.night) ctx.filter="brightness(.76)";
    if (sleeve?.naturalWidth) {
      ctx.translate(left,top);
      ctx.scale(flip*d,d);
      const arm=this.images["09-rescue"];
      if (arm?.naturalWidth && !input.isTouch) {
        // 四种手势的袖口位置不同，沿缝线裁掉方形贴图末端。
        const offset=[.029,.001,.021,.033][hand];
        const thickness=[.96,.97,.99,1.07][hand];
        const length=Math.max(2.64,this.h/d/Math.sin(.72));
        ctx.save();
        ctx.translate(.607+offset,.607-offset);
        ctx.rotate(.72);
        ctx.drawImage(arm,440,0,1056,500,0,-.544*thickness,length,thickness);
        ctx.restore();
        ctx.beginPath();
        ctx.moveTo(0,0);
        ctx.lineTo(1,0);
        ctx.lineTo(.80+offset,.55-offset);
        ctx.quadraticCurveTo(.585+offset,.585-offset,.55+offset,.80-offset);
        ctx.lineTo(0,1);
        ctx.clip();
      } else this.drawSleeve(ctx,.77,.77,.36,.70);
      this.sprite(ctx,8,hand,.5,.5,1);
      ctx.restore();
    } else ctx.restore();
    if (food) {
      const stem=input.tool==="secondary";
      const r=(stem?89:62)*viewport.cursorScale;
      this.sprite(ctx,9,stem?0:1,x,y,r,r,stem?-.38:0);
    }
  }
  drawForeground() {}
}
