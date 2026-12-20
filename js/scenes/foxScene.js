import { loadImageWithRetry } from "../imgLoader.js";
import { FoxTricks, drawGround, drawReaction, drawBlind } from "./foxTricks.js";
import { FoxSound } from "./foxSound.js";

const W = 3005, H = 724, HOME = W/2;
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
// 跑步图集每格的左上、身体中轴、地面和嘴尖，坐标均相对整张图。
const run = [
  [0,0,352,350,555,183], [627,0,978,350,1186,191],
  [0,400,350,752,555,579], [627,400,968,765,1174,568],
];

// 两列动作图集，逐帧将躯干中心和着地行对齐。
const poses = {
  walk: [[366,367],[988,376],[366,780],[990,781],[350,1223],[944,1224]],
  carry: [[352,350],[978,353],[350,752],[968,768],[351,1181],[980,1182]],
  express: [[320,606],[913,606],[320,1214],[913,1214]],
  pounce: [[337,405],[912,405],[342,794],[925,748],[326,1221],[940,1238]],
  meal: [[314,601],[928,601],[314,1229],[928,1229]],
  play: [[303,595],[923,595],[315,1229],[927,1238]],
};

function makeForest({bank, glade}) {
  const forest = document.createElement("canvas");
  forest.width = W;
  forest.height = H;
  const c = forest.getContext("2d");
  c.drawImage(glade,493,0);
  const fade = c.createLinearGradient(0,0,W,0);
  for (const [x,alpha] of [[880,0],[921,1],[2093,1],[2136,0]]) {
    fade.addColorStop(x/W, "rgba(0,0,0," + alpha + ")");
  }
  c.globalCompositeOperation = "destination-in";
  c.fillStyle = fade;
  c.fillRect(0,0,W,H);
  c.globalCompositeOperation = "destination-over";
  c.drawImage(bank,0,0,1502,H,0,0,1502,H);
  c.drawImage(bank,669,0,1503,H,1502,0,1503,H);
  return forest;
}

export class FoxScene {
  constructor(audio, useHand, dock, notify, record) {
    this.record = record;
    this.tricks = new FoxTricks(this,dock,notify);
    this.sound = new FoxSound(audio);
    this.useHand = useHand;
    this.meta = {
      id:"fox", name:"奶狐狸", latin:"Nai-Fox", tag:"NO.20 · 落日秋林",
      desc:"它刚才还盯着你，怎么转眼只剩一截白尾巴？",
      tips:[
        {label:"抚摸", text:"轻摸头顶、戳戳肚皮，或按住白尾尖，看它让不让摸。"},
        {label:"鸡腿", text:"点一下草地递鸡腿，看看它要往哪里去。"},
        {label:"枫叶", text:"按住枫叶在它眼前晃晃。等它伏低身子，你会松手吗？"},
        {label:"找它", text:"左右拖动空地，也可以按住 A、D 或左右方向键。"},
        {label:"散步", text:"用手点点地面，带它去你看到的地方。到了溪边，试着点一下水面。"},
        {label:"原声", text:'笑声由赤狐叫声剪辑而成。<a href="assets/audio/fox/credits.txt" target="_blank" rel="noopener">录音来源与许可</a>'},
      ],
      warn:"左右拖动空地探索秋林，也可以用 A、D 或方向键。",
      primaryToolTitle:"轻抚与带路", secondaryToolTitle:"鸡腿", tertiaryToolTitle:"枫叶",
      sizeTitle:"奶狐狸体型", scaleLabel:"大小", plumpLabel:"圆润",
      photoCaption:"落日秋林的奶狐狸", dayTag:"AUTUMN WOODS", nightTag:"AT DUSK",
    };
    this.habitat = {bgLoaded:false};
    this.images = {};
    this.scale = this.plump = 5;
    this.camera = this.x = HOME;
    this.y = 625;
    this.face = -1;
    this.keys = new Set();
    this.time = this.stride = this.ask = this.pat = this.surprise = this.laugh = 0;
    this.state = "idle";
  }
  init(w,h) {
    this.onResize(0,0,w,h);
    const first = ["bank","glade","idle","study","walk","express"];
    let loaded = 0;
    for (const name of first) {
      this.images[name] = loadImageWithRetry(new Image(), "assets/images/autumn-v5/"+name+".webp", {
        priority:"high", onLoad:img => {
          // 秋林的水纹、落脚点和越框动作使用原图像素坐标。
          if (img.src.includes("/light-v51/")) this.light = true;
          if (img.src.includes("/light-v51/") && name !== "idle") {
            const sheet = document.createElement("canvas");
            const bg = name === "bank" || name === "glade";
            sheet.width = bg ? 2172 : 1254;
            sheet.height = bg ? 724 : 1254;
            sheet.getContext("2d").drawImage(img,0,0,sheet.width,sheet.height);
            this.images[name] = sheet;
          }
          if (++loaded !== first.length || this.disposed) return;
          this.forest = makeForest(this.images);
          delete this.images.glade;
          delete this.images.bank;
          this.habitat.bgLoaded = true;
          if (!this.light) this.warmAssets();
        },
      });
    }
  }
  warmAssets() {
    if (this.preloaded) return;
    this.preloaded = true;
    this.pendingImages = new Set();
    const queue = ["carry","pounce","hug","meal","play","maple","hide","dig","litter","prank","oak","secret"];
    if (this.light && !navigator.connection?.saveData) {
      queue.push("idle","walk","express","study","bank","glade");
    }
    const next = () => {
      if (this.disposed || !queue.length) return;
      const key = queue.shift();
      const image = new Image();
      this.pendingImages.add(image);
      // 首次失败即释放队列位置，后台重试成功时只更新图片。
      const advance = () => {
        this.pendingImages.delete(image);
        image.removeEventListener("load", advance);
        image.removeEventListener("error", advance);
        next();
      };
      image.addEventListener("error", advance);
      image.addEventListener("load", advance);
      const path = ["idle","walk","express","study","bank","glade"].includes(key) ? "autumn-v5/" : "fox-";
      loadImageWithRetry(image, "assets/images/"+path+key+".webp", {
        priority:"low", onLoad:img => {
          if (this.disposed) return;
          this.images[key] = img;
          if (this.images.glade && this.images.bank) {
            this.forest = makeForest(this.images);
            delete this.images.glade;
            delete this.images.bank;
          }
        }
      });
    };
    next();
    next();
  }
  dispose() {
    this.tricks.cancelTheft();
    this.sound.stop();
    this.disposed = true;
    for (const image of this.pendingImages || []) {
      image.onerror = null;
      image.removeAttribute("src");
    }
    this.forest = null;
    this.keys.clear();
    this.onPointerUp(true);
  }
  onResize(prevW,prevH,w,h) {
    this.keys.clear();
    this.onPointerUp(true);
    if (w!==prevW || h!==prevH) this.tricks.cancelTheft();
    this.unit = Math.max(h/H, w/(H*1.6));
    this.half = w/(2*this.unit);
    this.top = (h/this.unit-H)*.83;
    this.pan(this.camera);
  }
  getSizeParams() { return {scale:this.scale, plump:this.plump}; }
  setSizeParams(s,p) { this.scale = s; this.plump = p; }
  sizeAt(y) { return (1+(this.scale-5)*.055)*(1+(y-625)*.0008); }
  get size() { return this.sizeAt(this.y); }
  get breadth() { return 1+(this.plump-5)*.045; }
  setNightMode(night) { this.night = night; }
  getAmbienceMetric() { return .1; }
  isHoveringEasterHotspot() { return false; }
  onKeyAction() {}
  onToolChange() { this.onPointerUp(true); }
  setKey(code,down) {
    if (!["KeyA","KeyD","ArrowLeft","ArrowRight"].includes(code)) return false;
    if (down) this.keys.add(code);
    else this.keys.delete(code);
    return true;
  }
  pan(x, manual = false) {
    const previous=this.camera;
    this.camera = clamp(x,this.half,W-this.half);
    if (manual && this.camera!==previous && (this.food || this.state==="taste" || this.tricks.mode==="bury"))
      this.tricks.turned=true;
    if (manual) this.follow = false;
  }
  world(p) {
    return {x:p.x/this.unit+this.camera-this.half, y:p.y/this.unit-this.top};
  }
  onPointerDown(p,input) {
    const {x,y} = this.world(p);
    const clue = input.tool==="primary" && this.tricks.handTarget({x,y});
    const hit = this.state==="idle" && !clue &&
      Math.abs(x-this.x)<(input.isTouch?117:105)*this.size*this.breadth && y>this.y-246*this.size && y<this.y+12;
    this.press = {...p, hit, clue, tool:input.tool, start:this.camera, threshold:input.isTouch?10:6};
    if (clue && this.tricks.searching) this.press.pile={x,y};
    if (this.state==="blind" || this.state==="lift") this.press.tool="pan";
    if (!hit) this.follow = false;
    if (this.tricks.busy) {
      if (this.tricks.stolen && input.tool==="tertiary") this.press.leaf={x,y};
      else if (input.tool==="tertiary") this.press.tool="pan";
      return;
    }
    if (input.tool==="tertiary" && ["idle","walk","reflection"].includes(this.state)) {
      this.press.leaf = {x,y};
      this.sound.play("leaves",.31,x,1.3);
      this.walkTo("stalk",this.ground({x:this.x,y:this.y}));
    }
    if (hit && input.tool==="primary") {
      this.laugh = this.ask = 0;
      const side = (x-this.x)/(this.size*this.breadth)*-this.face;
      const height = (this.y-y)/this.size;
      const pose = side>24 && height<98 ? 0 : height>52 && height<118 ? 1 : -1;
      if (this.pat<.36 || this.touchPose!==pose || pose===1) {
        this.contact = 0;
        this.sound.play(pose===0?"pet-2":"pet-1",.38,this.x);
      }
      this.touchPose = pose;
      this.record?.(pose===0 ? "tail" : pose===1 ? "belly" : "pet");
      this.pat = .83;
    }
  }
  onPointerMove(p) {
    const a = this.press;
    if (!a) return;
    if (a.tool==="tertiary") {
      if (this.tricks.stolen) {
        this.tricks.wave(this.world(p));
        a.cursor=this.world(p);
      } else if (a.leaf) a.leaf = this.world(p);
      return;
    }
    const dx = p.x-a.x;
    if (Math.hypot(dx,p.y-a.y)>a.threshold) a.drag = true;
    if (a.pile && !a.intent && a.drag) a.intent=a.y-p.y>Math.abs(dx)?"lift":"pan";
    if (a.intent==="lift" || this.state==="blind") return;
    if (a.drag && !this.tricks.crossing && !(a.hit && a.tool==="primary")) this.pan(a.start-dx/this.unit,true);
  }
  onPointerUp(cancelled,p) {
    const a = this.press;
    this.press = null;
    if (a?.tool==="tertiary") {
      if (this.tricks.busy) return;
      if (a.leaf && this.state==="out") this.exitBank = {state:"walk",...this.target};
      else if (a.leaf && (cancelled || this.state==="stalk")) {
        this.target = null;
        this.state = "idle";
      }
      return;
    }
    if (cancelled || !a || !p) return;
    if (a.intent==="lift" && this.tricks.searching && a.y-p.y>a.threshold*1.5) {
      this.tricks.tap(a.pile,a.tool);
      return;
    }
    if (a.drag || Math.hypot(p.x-a.x,p.y-a.y)>a.threshold) return;
    if (a.tool==="pan" || this.tricks.tap(this.world(p),a.tool)) return;
    if (a.hit && a.tool==="primary") return;
    if (this.food || ["taste","eat","crouch","pounce","buried","leafHat","caught","sprawl"].includes(this.state)) return;
    const pt = this.world(p);
    if (a.tool==="secondary") {
      this.tricks.misses=0;
      this.food = this.ground(pt);
      this.tricks.turned=false;
      this.feedX=this.food.x;
      this.startCamera = this.camera;
      this.follow = true;
      const meal = this.food;
      const direction = meal.x>=this.x ? 1 : -1;
      this.surprise = this.state==="idle" ? .5 : 0;
      this.face = direction;
      // 以低头帧嘴尖对准鸡腿，身子留在来路一侧。
      const reach = 132*this.sizeAt(meal.y)*this.breadth;
      this.walkTo("fetch",{x:meal.x-direction*reach,y:meal.y});
      this.useHand();
    } else if (pt.x<677 && pt.y>395 && pt.y<592) {
      if (this.state!=="reflection") this.go("bank",714,594);
    } else {
      this.walkTo("walk",this.ground(pt));
    }
  }
  walkTo(state,spot) {
    if (this.x<710 && this.y<520) {
      this.exitBank = {state,...spot};
      this.go("out",714,594);
    } else {
      this.go(state,spot.x,spot.y);
    }
  }
  ground(pt) {
    const x = clamp(pt.x,145,W-145);
    return {x, y:clamp(pt.y,x<710?612:505,666)};
  }
  go(state,x,y) {
    this.ask = this.pat = this.laugh = 0;
    this.state = state;
    this.target = {x,y};
    if (state==="hideRun") this.runCamera=this.camera;
  }
  arrive() {
    this.target = null;
    if (this.tricks.arrive()) return;
    switch (this.state) {
      case "stalk": break;
      case "bank": this.go("peek",701,458); break;
      case "peek":
        this.state = "reflection";
        this.record?.("peek");
        this.rise = 1;
        this.sound.play("leaves",.45,this.x);
        this.face = -1;
        break;
      case "out": this.go(this.exitBank.state,this.exitBank.x,this.exitBank.y); break;
      case "fetch":
        this.face = Math.sign(this.food.x-this.x);
        this.state = "taste";
        this.timer = .61;
        break;
      case "dash":
        this.state = "wait";
        this.timer = 3;
        break;
      case "return":
      case "stash":
        this.state = "idle";
        this.face = -1;
        this.laugh = 1.08;
        this.sound.play("chuckle",.56,this.x);
        break;
      default: this.state = "idle";
    }
  }
  update(dt,input,w,h,night,visible) {
    this.sound.update(visible && !!this.forest,this.camera,this.half,night);
    if (!visible || !this.forest) {
      this.keys.clear();
      if (this.state==="snatch") this.tricks.dock.hide();
      this.onPointerUp(true);
      return;
    }
    this.time += dt;
    if (this.press?.hit && this.press.tool==="primary" && this.pat>0) this.pat = .83;
    else this.pat = Math.max(0,this.pat-dt);
    if (this.pat>0) {
      this.contact += dt;
      if (this.pat>.23 && this.contact>=.68 && this.contact-dt<.68 && this.touchPose!==1)
        this.sound.play("pet-2",.32,this.x,1.15);
    }
    this.ask = Math.max(0,this.ask-dt);
    this.laugh = Math.max(0,this.laugh-dt);
    const right = this.keys.has("KeyD") || this.keys.has("ArrowRight");
    const left = this.keys.has("KeyA") || this.keys.has("ArrowLeft");
    if ((left || right) && !this.press?.leaf && !this.tricks.crossing && this.state!=="blind") this.pan(this.camera+(Number(right)-Number(left))*dt*this.half*1.6,true);
    this.tricks.update(dt);
    if (this.surprise>0) {
      this.surprise = Math.max(0,this.surprise-dt);
      return;
    }
    if (this.state==="taste") {
      this.timer -= dt;
      if (this.timer<.34 && this.food) {
        this.food = null;
        this.record?.("feed");
        this.sound.play("chew-1",.43,this.x,1.12);
      }
      if (this.timer>0) return;
      if (!this.guided && this.startCamera+this.half+100<W-160) {
        this.guided = true;
        this.tricks.meals++;
        this.go("dash",Math.min(W-160,this.startCamera+this.half*1.51+85),603);
      } else if (!this.tricks.afterBite(this.feedX)) {
        this.state = "eat";
        this.timer = 1.44;
      }
      return;
    }
    if (this.state==="eat") {
      this.timer -= dt;
      for (const [at,id] of [[.96,"chew-2"],[.48,"chew-3"]]) {
        if (this.timer<=at && this.timer+dt>at) this.sound.play(id,.36,this.x,1.1);
      }
      if (this.timer<=0) {
        if (this.fedUp) {
          this.fedUp=false;
          this.state="glare";
          this.timer=1.3;
          return;
        }
        this.state = "idle";
        this.ask = 1.2;
        this.tricks.afterMeal();
      }
      return;
    }
    if (this.state==="glare" && (this.timer-=dt)<=0) this.state="idle";
    if (this.state==="wait") {
      if (this.camera>this.startCamera+this.half*.57) this.go("stash",W-267,540);
      else if ((this.timer-=dt)<=0) this.go("return",this.camera+this.half*.12,610);
    }
    if (this.state==="reflection") {
      // 从溪口向右探看时，狐狸才从叶堆后面抬起头。
      const reveal = clamp((this.camera-this.half-45)/235,0,1);
      this.rise += (reveal-this.rise)*(1-Math.exp(-dt*6));
    }
    this.updateLeaf(dt);
    if (!this.target) return;
    const dx = this.target.x-this.x, dy = this.target.y-this.y;
    const distance = Math.hypot(dx,dy);
    const sprint = this.state==="hideRun";
    const speed = ["dash","stash","return","sneak","mockRun","escape"].includes(this.state)?580:360;
    let travel = dt*speed;
    if (sprint) {
      // 同向追镜时保持相对速度，反向滑动不把狐狸拖回去。
      travel = dt*1700 + Math.max(0,(this.camera-this.runCamera)*Math.sign(dx));
      this.runCamera = this.camera;
    }
    const step = Math.min(distance,travel);
    if (distance>0) {
      this.x += dx*step/distance;
      this.y += dy*step/distance;
      if (this.state==="fetch") this.face = Math.sign(this.food.x-this.target.x);
      else if (Math.abs(dx)>1) this.face = Math.sign(dx);
      const previous = Math.floor(this.stride*2);
      this.stride += step/((sprint ? 385 : speed===580 ? 205 : 180)*this.size);
      const beat = Math.floor(this.stride*2);
      if (beat!==previous) this.tricks.step();
      if (beat!==previous) this.sound.play(beat%2?"step1":"step2",.46,this.x,sprint || speed===580?1.18:1);
    }
    if (this.state==="dash" && this.follow) {
      this.pan(this.startCamera+clamp((this.x-this.startCamera)*.35,0,this.half*.39));
    }
    if (step>=distance) this.arrive();
  }

  updateLeaf(dt) {
    const leaf = this.press?.leaf;
    if (this.state==="stalk") {
      const dx = leaf.x-this.x;
      this.face = Math.sign(dx) || this.face;
      if (Math.abs(dx)>325) {
        this.target = this.ground({x:leaf.x-this.face*275,y:leaf.y+90});
        return;
      }
      this.target = null;
      this.state = "crouch";
      this.timer = .68;
      this.aim = leaf;
    }
    if (this.state==="crouch") {
      // 蓄势前半段跟手，后半段锁定扑击点，留给玩家抽走的时间。
      if (leaf && this.timer>.34) {
        this.aim = leaf;
        this.face = Math.sign(leaf.x-this.x) || this.face;
      }
      if ((this.timer-=dt)>0) return;
      this.takeoff = {x:this.x,y:this.y};
      this.landing = this.ground({x:this.aim.x-this.face*Math.min(112*this.size*this.breadth,Math.abs(this.aim.x-this.x)*.46),y:this.aim.y+63});
      // 扑击帧自带一堆落叶，提前对齐真实叶堆，避免着地时凭空多出一堆。
      this.landingPile = this.tricks.landingPile();
      if (this.landingPile) this.landing = {x:this.landingPile.x,y:this.landingPile.y};
      this.state = "pounce";
      this.timer = .42;
      this.sound.play("step2",.5,this.x,1.32);
    } else if (this.state==="pounce") {
      this.timer = Math.max(0,this.timer-dt);
      const t = 1-this.timer/.42;
      this.x = this.takeoff.x+(this.landing.x-this.takeoff.x)*t*(2-t);
      this.y = this.takeoff.y+(this.landing.y-this.takeoff.y)*t;
      if (this.timer>0) return;
      const caught = this.withinReach(leaf);
      if (this.press) this.press.leaf = null;
      const pile = !caught && this.landingPile;
      this.state = caught ? "caught" : pile ? "buried" : "sprawl";
      this.record?.(caught ? "catch" : "miss");
      this.timer = caught ? 1.12 : pile ? .68 : 1.05;
      if (caught || pile) this.sound.play("leaves",caught ? .49 : .78,this.x,caught?1.18:.85);
      else this.sound.play("step1",.7,this.x,.62);
    } else if (this.state==="buried" && (this.timer-=dt)<=0) {
      this.state = "leafHat";
      this.timer = 1.22;
      this.sound.play("leaves",.48,this.x,1.25);
    } else if ((this.state==="caught" || this.state==="leafHat" || this.state==="sprawl") && (this.timer-=dt)<=0) {
      if (!this.tricks.afterLeaf()) this.state = "idle";
    }
  }

  transform(c) {
    c.scale(this.unit,this.unit);
    c.translate(this.half-this.camera,this.top);
  }
  // 近岸波纹更宽。水面和狐狸倒影共用同一列波峰，拖镜时相位不变。
  ripple(y) {
    const t = this.time;
    return Math.sin(y*.42-t*3)*1.85 + Math.sin(y*1.17-t*1.9)*1.1 + Math.sin(y*.13-t*1.4);
  }
  drawWater(c) {
    const t = this.time;
    c.save();
    // 绕开两岸、前景大石和溪心的苔石。
    c.beginPath();
    c.moveTo(0,459); c.lineTo(103,435); c.lineTo(248,427); c.lineTo(391,426);
    c.lineTo(462,443); c.lineTo(554,457); c.lineTo(641,485); c.lineTo(636,510);
    c.lineTo(562,537); c.lineTo(420,562); c.lineTo(204,585); c.lineTo(190,578);
    c.quadraticCurveTo(196,532,164,524); c.lineTo(140,506);
    c.quadraticCurveTo(61,458,0,474); c.closePath();
    c.moveTo(227,471); c.quadraticCurveTo(268,443,312,458);
    c.lineTo(331,475); c.quadraticCurveTo(273,484,227,471); c.closePath();
    c.clip("evenodd");
    c.globalAlpha = .8;
    for (let y=426;y<586;y+=2) {
      const depth = (y-426)/160;
      const dx = this.ripple(y)*(.45+depth);
      const dy = Math.sin(y*.24-t*2.4)*(.5+depth);
      c.drawImage(this.forest,0,y+dy,650,2,dx,y,650,2.1);
    }
    // 只向水域遮罩内反射树根，给狐狸的倒影留出一层较暗的底色。
    if (this.images.oak) {
      c.save();
      c.scale(1,-1);
      for (let i=0;i<148;i+=3) {
        c.globalAlpha=.46*(1-i/148);
        c.drawImage(this.images.oak,0,1536-(i+3)*6,1024,18,277+this.ripple(438+i)-i*.2,-441-i,316,3.1);
      }
      c.restore();
    }
    // 阳光下流动的碎光，随水波交错出现。
    c.fillStyle = "#fff2c1";
    for (let i=0;i<42;i++) {
      const y = 435+(i*53)%147;
      const phase = t*1.8+i*7.31;
      const x = (i*179+t*12)%650;
      const glint = Math.max(0,Math.sin(phase));
      c.globalAlpha = glint*glint*.47;
      c.beginPath();
      c.ellipse(x+this.ripple(y),y+Math.sin(phase)*1.4,2+glint*(i%10),.7,0,0,Math.PI*2);
      c.fill();
    }
    c.restore();
    // 倒木下的浅瀑比静水流得快，泡沫沿落差向下走。
    c.save();
    c.beginPath();
    c.moveTo(112,418); c.lineTo(176,416); c.lineTo(168,429); c.lineTo(123,431); c.clip();
    for (let x=112;x<176;x+=2) {
      const fall = (t*1.9+x*.073)%1;
      c.globalAlpha = Math.sin(fall*Math.PI)*.83;
      c.drawImage(this.forest,x,414,2,20,x,411+fall*7,2,20);
    }
    c.restore();
  }
  drawBackground(c) {
    if (!this.forest) return;
    c.save();
    this.transform(c);
    c.drawImage(this.forest,0,0);
    if (this.camera-this.half<650) this.drawWater(c);
    // 远林在地平线处与地面同速，树冠随镜头轻微错动。
    const shift = (this.camera-HOME)*.014;
    c.transform(1,0,-shift/400,1,shift,0);
    c.drawImage(this.forest,0,0,W,400,0,0,W,400);
    c.restore();
  }
  drumstick(c,x,y,width) {
    c.drawImage(this.images.study,72,839,490,375,x-width/2,y-width*.38,width,width*.76);
  }
  drawSecondaryCursor(c,input) {
    if (this.forest && !this.press?.drag) this.drumstick(c,input.x,input.y,65);
  }
  withinReach(leaf) {
    return leaf && Math.hypot(this.aim.x-leaf.x,this.aim.y-leaf.y)<83*this.size;
  }
  drawTertiaryCursor(c,input) {
    if (!this.images.maple || input.down) return;
    c.save();
    c.translate(input.x,input.y);
    c.rotate(Math.sin(this.time*5)*.14);
    c.globalAlpha = .74;
    c.drawImage(this.images.maple,-18,-18,36,36);
    c.restore();
  }
  drawLeaf(c,leaf) {
    let {x,y} = leaf;
    if (this.state==="pounce" && this.withinReach(leaf)) {
      // 俯冲最后一段把枫叶带到嘴边，再接上叼叶坐姿。
      const grip = clamp(1-this.timer/.2,0,1);
      x += (this.x+this.face*125*this.size*this.breadth-x)*grip;
      y += (this.y-this.lift-42*this.size-y)*grip;
    }
    c.translate(x,y);
    c.rotate(Math.sin(this.time*5)*.16);
    c.drawImage(this.images.maple,-32,-32,64,64);
  }
  get lift() {
    return clamp(this.y-this.aim.y-35,64,270)*Math.sin(Math.PI*this.timer/.42);
  }
  pose(c,key,frame) {
    if (!this.images[key]) return c.drawImage(this.images.idle,-296,-595,625,625);
    const [cx,floor] = poses[key][frame];
    const row = Math.floor(frame/2);
    const [y,end] = key==="express" ? (row===0 ? [0,625] : [625,1262]) :
      key==="pounce" ? [[0,410],[410,808],[808,1254]][row] :
      key==="meal" || key==="play" ? [row*627,(row+1)*627] :
      [[0,399],[400,809],[810,1254]][row];
    const x = frame%2 ? 610 : 0;
    const width = x ? this.images[key].width-x : 610;
    c.drawImage(this.images[key],x,y,width,end-y,x-cx,y-floor,width,end-y);
  }
  seated(c) {
    c.scale(-this.face,1+.009*Math.sin(this.time*2));
    const pet = this.pat>.23;
    if (this.state==="glare") {
      c.translate(0,-4*Math.sin(Math.PI*this.timer/1.3));
      c.rotate(-.10);
      c.drawImage(this.images.idle,-130,-247,260,260);
    } else if (this.images.meal && (this.state==="eat" || this.ask>0)) {
      const frame = this.ask ? 3 : Math.floor((1.44-this.timer)/.48);
      c.scale(.405,.405+.009*Math.sin((this.ask || this.timer)*(this.ask?7:22)));
      this.pose(c,"meal",frame);
    } else if (this.images.play && pet && (this.touchPose===1 ? this.contact<.31 : this.contact>=.68)) {
      const spring = this.touchPose===1 ? Math.sin(this.contact/.31*Math.PI)*.065 : 0;
      c.scale(.405+spring*.4,.405-spring);
      this.pose(c,"play",this.touchPose===1 ? 1 : this.touchPose===0 ? 2 : 0);
    } else if (pet && this.touchPose===0 && this.images.hug) {
      c.drawImage(this.images.hug,-136,-256,276,276);
    } else if (pet && this.touchPose===1 && this.images.pounce) {
      c.scale(.62,.62);
      this.pose(c,"pounce",1);
    } else if (this.images.express && (this.surprise || this.pat || this.laugh)) {
      const smile = this.laugh>.31;
      const frame = this.surprise ? 0 : smile ? 2 : this.pat>.23 ? 1 : 3;
      const bob = smile ? .016*Math.sin(38*this.laugh) : 0;
      c.scale(.405,.405+bob);
      this.pose(c,"express",frame);
    } else c.drawImage(this.images.idle,-130,-247,260,260);
  }
  hunting(c) {
    if (this.state==="caught" && this.images.play) {
      c.scale(-this.face*.405,.405);
      this.pose(c,"play",3);
      return;
    }
    if (!this.images.pounce || this.state==="caught") return this.seated(c);
    if (this.state==="crouch") {
      const sway = Math.sin(this.timer*31)*.035;
      c.scale(this.face*.6,.6+sway);
      c.transform(1,0,sway,1,0,0);
      this.pose(c,"pounce",2);
    } else if (this.state==="pounce") {
      c.translate(0,-this.lift/this.size);
      c.scale(this.face*.61,.61);
      this.pose(c,"pounce",3);
    } else if (this.state==="buried") {
      if (this.images.maple) {
        const t = 1-this.timer/.68;
        for (let i=0;i<7;i++) {
          c.save();
          c.translate((i-3)*(20+t*42),-Math.sin(Math.PI*t)*(86+(i*37)%80)-5);
          c.rotate(i+t*(i%2?6:-5));
          c.globalAlpha = .85*(1-t*t);
          c.drawImage(this.images.maple,-12,-12,24,24);
          c.restore();
        }
      }
      c.scale(this.face*.6,.6+.025*Math.sin(this.timer*32));
      this.pose(c,"pounce",4);
    } else {
      const t = 1.22-this.timer;
      c.scale(-this.face*.58,.58-.09*Math.exp(-12*t)*Math.cos(t*27));
      this.pose(c,"pounce",5);
    }
  }
  moving(c) {
    const frame = Math.floor(this.stride*4)%4;
    const tasting = this.state==="taste";
    const holding = tasting && !this.food;
    const carrying = holding || ["dash","wait","stash","return","watch","sneak","approach","deliver","escape","rest"].includes(this.state);
    c.scale(this.face*.68,.68);
    if (carrying && this.images.carry) {
      const stopped = ["wait","watch","rest"].includes(this.state) || holding;
      const glance = this.state==="wait" ? this.timer<2.1 && this.timer>1.25 : stopped && !holding && Math.sin(this.time*4)>.05;
      this.pose(c,"carry",stopped ? (glance ? 5 : 4) : frame);
    } else if (!carrying && this.images.walk) {
      this.pose(c,"walk",tasting ? (this.timer>.48 ? 4 : 5) : frame);
    } else {
      // 新动作异步到达前仍可使用首屏图集。
      const [sx,sy,cx,floor,mx,my] = run[this.state==="wait"?2:frame];
      c.drawImage(this.images.study,sx,sy,627,400,sx-cx,sy-floor,627,400);
      if (carrying) this.drumstick(c,mx-cx-30,my-floor+19,101);
    }
  }
  digFrame(frame) {
    const sx = frame%2*627, sy = Math.floor(frame/2)*627;
    return [sx,sy,sx+326,sy+531];
  }
  drawSecret(c) {
    const {state,timer,images}=this;
    // 镜头正对树干，身子完全在树后时只画它映在水里的那一面。
    const peeking=state==="lookDown", stare=state==="stare";
    const emerged=peeking ? clamp((.97-timer)/.45,0,1) : stare ? 1 : state==="retrieve" ? clamp((timer-.67)/.38,0,1) : 0;
    const x=435+168*emerged;
    const digging=emerged===0;
    const img=digging?images.dig:peeking?images.secret:images.hide;
    if (!img) {
      if (images.oak) c.drawImage(images.oak,277,-35,316,474);
      return;
    }
    const frame=digging ? Math.floor(this.time*8)%4 : peeking?0:2;
    const sx=frame%2*627, sy=Math.floor(frame/2)*627;
    const floor=digging?536:peeking?520:597;
    const scale=digging?.346:.32;
    const y=425+14*emerged+Math.sin(this.time*4)*1.6;
    if (emerged>0) {
      c.drawImage(img,sx,sy,627,627,x-306*scale,y-floor*scale,627*scale,627*scale);
    }
    if (images.oak) c.drawImage(images.oak,277,-35,316,474);
    c.save();
    // 水线下的倒像按深度衰减，逐行反向采样，保留干岸与苔石。
    c.beginPath();
    c.moveTo(299,438);c.lineTo(398,434);c.lineTo(555,464);c.lineTo(640,488);
    c.lineTo(562,537);c.lineTo(420,562);c.lineTo(318,570);
    c.lineTo(338,492);c.closePath();c.clip();
    const depth=digging?4.15:5.1;
    c.scale(1,-1);
    for (let i=0;i<110;i+=2) {
      const row=444+emerged*29+i;
      const dx=this.ripple(row)*(.55+i*.012)-i*.22-emerged*30;
      c.globalAlpha=.9*clamp((110-i)/35,0,1);
      c.drawImage(img,sx,sy+floor-(i+2)*depth,627,2*depth,x+dx-306*scale,-row-2,627*scale,2.08);
    }
    c.restore();
    if (peeking) {
      const t=1.1-timer;
      c.save();
      c.strokeStyle="rgba(255,236,185,"+(1-t/1.1)*.85+")";
      c.lineWidth=2;
      c.beginPath(); c.ellipse(435,493,8+108*t,3+39*t,0,0,2*Math.PI);c.stroke();
      c.restore();
    }
  }
  drawAtCreek(c) {
    const [sx,sy,cx,floor]=run[2];
    const sheet=this.images.study;
    const scale=.47+this.rise*.08;
    const breath = Math.sin(this.time*3)*3;
    c.save();
    // 只在叶堆以上绘制狐狸，避免还原底图时覆盖流水。
    c.beginPath();
    c.moveTo(573,458); c.lineTo(626,442); c.lineTo(667,416); c.lineTo(704,405);
    c.lineTo(746,406); c.lineTo(778,415); c.lineTo(818,440); c.lineTo(889,458);
    c.lineTo(889,200); c.lineTo(573,200); c.closePath(); c.clip();
    // 白尾尖留在原位，身体以尾根为轴向叶堆深处伏下。
    const duck = 1-this.rise;
    c.translate(this.x+121+22*duck,this.y+66*duck+breath);
    c.rotate(-.43*duck);
    c.translate(-121,0);
    c.scale(-scale,scale);
    c.drawImage(sheet,sx,sy,627,400,sx-cx,sy-floor,627,400);
    c.restore();
    c.save();
    c.beginPath();
    c.moveTo(290,452); c.lineTo(495,443); c.lineTo(640,470);
    c.lineTo(655,492); c.lineTo(596,528); c.lineTo(473,566); c.lineTo(290,581);
    c.closePath();
    c.clip();
    for (let i=0;i<100;i+=2) {
      const ripple = this.ripple(this.y-9+i);
      c.globalAlpha = .78*clamp((98-i)/24,0,1);
      c.save();
      c.translate(this.x-66-i*.93+ripple, this.y-9+i);
      c.scale(-scale,1);
      const slice = 3.4;
      c.drawImage(sheet,sx,floor-(i+2)*slice+breath,627,2*slice,sx-cx,0,627,2.08);
      c.restore();
    }
    c.restore();
  }
  drawEntity(c) {
    if (!this.forest) return;
    c.save();
    this.transform(c);
    if (!this.tricks.atWater && this.images.oak && this.camera-this.half<620) {
      c.drawImage(this.images.oak,277,-35,316,474);
    }
    drawGround(c,this);
    if (this.food) {
      c.save();
      const size = this.sizeAt(this.food.y);
      c.translate(this.food.x,this.food.y-17*size);
      c.scale(this.x>this.food.x ? size : -size,size);
      this.drumstick(c,0,0,68);
      c.restore();
    }
    if (this.tricks.atWater) {
      this.drawSecret(c);
      c.restore();
      return;
    }
    if (this.state==="reflection") {
      this.drawAtCreek(c);
      c.restore();
      return;
    }
    c.save();
    c.translate(this.x,this.y);
    c.scale(this.size*this.breadth,this.size);
    c.save();
    if (["snatch","hidden","blind","lift"].includes(this.state)) c.globalAlpha=0;
    c.scale(this.target ? 1.34 : 1,.16);
    const shade = c.createRadialGradient(0,0,0,0,0,143);
    shade.addColorStop(0,"#241301c9"); shade.addColorStop(1,"#27190b00");
    c.fillStyle = shade;
    c.fillRect(-143,-143,286,286);
    c.restore();
    if (this.state==="deliver" || (this.state==="walk" && this.tricks.mound?.kind==="hollow" && this.y<590)) {
      const scale=clamp(.44+(this.y-426)*.0033,.4,1);
      c.scale(scale,scale);
    }
    if (this.state==="dig" && this.images.dig) {
      const [sx,sy,cx,floor]=this.digFrame(Math.floor(this.time*8)%4);
      c.scale(this.face*.53,.53);
      c.drawImage(this.images.dig,sx,sy,627,627,sx-cx,sy-floor,627,627);
    } else if (this.surprise || ["idle","eat","freeze","glare"].includes(this.state)) this.seated(c);
    else if (["crouch","pounce","caught","buried","leafHat"].includes(this.state)) this.hunting(c);
    else if (!drawReaction(c,this)) this.moving(c);
    c.restore();
    if (this.images.maple && this.press?.leaf) this.drawLeaf(c,this.press.cursor || this.press.leaf);
    c.restore();
  }
  drawForeground(c,w,h) {
    if (!this.forest) return;
    c.save();
    this.transform(c);
    for (const [x,dir] of [[779,-1],[2226,1]]) {
      c.save();
      c.translate(x-(this.camera-HOME)*.28,-12);
      c.scale(dir*.55,.55);
      c.rotate(.025*Math.sin(this.time*1.2));
      c.drawImage(this.images.study,630,804,624,450,-460,-70,624,450);
      c.restore();
    }
    c.restore();
    if (this.night) {
      c.save();
      c.globalCompositeOperation = "multiply";
      const moon = c.createLinearGradient(0,0,0,h);
      moon.addColorStop(0,"#344278");
      moon.addColorStop(.65,"#697bb3");
      moon.addColorStop(1,"#3e4a7c");
      c.fillStyle = moon;
      c.fillRect(0,0,w,h);
      c.globalCompositeOperation = "screen";
      c.fillStyle = "#06132a";
      c.fillRect(0,0,w,h);
      c.restore();
    }
    if (this.state==="blind") drawBlind(c,this,w,h);
  }
}
