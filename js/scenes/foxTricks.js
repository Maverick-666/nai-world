// 奇遇与日常共用世界坐标和场景时钟。灰度只记本次探索，不写正式图鉴。
// 同一组坐标用于落地判定、掩体、掀叶和重绘。back 表示底图中已有的远处叶堆。
const piles = [
  [202,677,239,0], [510,640,190,2], [731,463,280,0,true],
  [977,556,172,1], [1179,459,221,2,true], [1240,672,211,0],
  [1703,554,211,2], [1945,451,173,0], [2124,670,234,1],
  [2475,463,190,2,true], [2690,679,204,0], [2861,542,186,1],
].map(([x,y,width,frame,back])=>({x,y,width,frame,back}));

const stone={kind:"stone",x:614,y:560};
const places=[
  stone, {kind:"root",x:905,y:436}, {kind:"root",x:2332,y:421},
  {kind:"hollow",x:2748,y:413},
  ...piles.filter(p=>!p.back).map(p=>({...p,kind:"leaves"})),
];
const pick=items=>items[Math.floor(Math.random()*items.length)];

function pileAt(pt) {
  return piles.find(p=>Math.abs(p.x-pt.x)<p.width*.47 && pt.y>p.y-p.width*.37 && pt.y<p.y+24);
}
const near = (p,q,w,h) => q && Math.abs(p.x-q.x)<w && Math.abs(p.y-q.y)<h;

export class FoxTricks {
  constructor(fox,dock,notify) {
    this.f = fox;
    this.dock = dock;
    this.notify = notify;
    this.found = new Set();
    this.meals = this.misses = 0;
    this.trail = [];
  }
  record(...names) {
    // 同一掀可能发现两个彩蛋，合并提示，避免后一条覆盖前一条。
    const fresh=names.filter(name=>!this.found.has(name));
    if (!fresh.length) return;
    for (const name of fresh) this.found.add(name);
    this.notify?.(fresh.join(" · "));
  }
  get busy() {
    return this.mode != null;
  }
  get stolen() {
    return !!this.dock?.stolen || (this.mode==="chase" && this.f.state!=="release");
  }
  get crossing() {
    return this.f.state==="windup" || this.f.state==="snatch";
  }
  get atWater() {
    return ["mirror","lookDown","stare","retrieve"].includes(this.f.state);
  }
  pause(state,time) {
    this.f.state = state;
    this.f.target = null;
    this.f.timer = time;
  }
  finish() {
    this.mode = null;
    this.trail = [];
    this.pause("idle",0);
  }
  cancelTheft() {
    if (this.mode!=="steal" && this.mode!=="chase") return;
    this.dock.reset();
    this.finish();
  }
  afterBite(x) {
    const f=this.f;
    this.meals++;
    if (this.meals===1 || this.mound || (x>885 && this.meals%3!==0)) return false;
    this.mode = "bury";
    this.secretRun = x<=885 && this.outsmarted;
    this.interruptions = this.unwatched = this.misses = 0;
    this.patience = 12;
    this.site=this.fake=null;
    f.go("approach",x<=885?785:Math.min(2660,x),604);
    return true;
  }
  afterMeal() {
    const f=this.f;
    if (this.meals<4 || this.meals%3!==1 || !this.dock ||
        Math.abs(f.camera-f.x)>f.half-50 || f.press) return;
    this.mode = this.dock.available() ? "steal" : "chase";
    this.misses = this.waves = 0;
    this.useHand();
    if (this.mode==="chase") {
      f.sound.play("chuckle",.67,f.x);
      this.escape();
      return;
    }
    f.face = this.dock.direction?.(f) || 1;
    this.pause("windup",1.08);
  }
  useHand() {
    this.f.onPointerUp(true);
    this.f.useHand();
  }
  afterLeaf() {
    const f=this.f;
    if (f.state==="caught") this.misses=0;
    else this.misses++;
    if (this.misses<2) return false;
    this.misses=0;
    this.mode="hide";
    this.round=0;
    this.checked=new Set();
    const ends=[piles[2],piles[9]];
    this.ends=f.x>1600?ends:ends.reverse();
    this.useHand();
    this.hide();
    return true;
  }
  hide() {
    this.spot=this.ends[this.round];
    this.trail=[];
    this.f.go("hideRun",this.spot.x,this.spot.y);
  }
  get searching() {
    return this.round===2 && this.f.state==="hidden";
  }
  landingPile() {
    const f=this.f;
    return pileAt(f.aim) || pileAt({x:f.landing.x+f.face*54,y:f.landing.y-8});
  }
  startBlind() {
    this.trail=[];
    const f=this.f;
    // 若只从画幅边缘点中耳尖，让叼叶动作也能完整入镜。
    this.cameraShift=Math.sign(f.x-f.camera)*Math.max(0,Math.abs(f.x-f.camera)+165-f.half);
    this.pause("blind",2.55);
    this.f.sound.play("leaves",.47,this.f.x);
  }
  blind(dt) {
    const f=this.f;
    if (f.timer>2.18) f.pan(f.camera+this.cameraShift*dt/.37);
    if (f.timer<=1.65 && f.timer+dt>1.65) f.sound.play("leaves",.78,f.x,.77);
    // 待枫叶完全遮住镜头才选地点。镜头不跟随，也不生成路径和方位音。
    if (f.timer<=1.04 && this.spot===this.ends[1]) {
      const options=piles.filter(p=>!this.ends.includes(p) && Math.abs(p.x-f.x)>800);
      this.spot=options[Math.floor(Math.random()*options.length)];
      f.x=this.spot.x;
      f.y=this.spot.y;
    }
    if (f.timer<=0) {
      f.onPointerUp(true);
      this.pause("hidden",0);
    }
  }
  liftPile(pile) {
    if (!pile || this.checked.has(pile)) return;
    this.lift=pile;
    this.pause("lift",.54);
    this.f.sound.play("leaves",.68,pile.x,1.15);
  }
  arrive() {
    const f=this.f;
    switch(f.state) {
      case "approach":
        f.face=f.camera>f.x ? 1 : -1;
        this.pause("watch",0);
        break;
      case "sneak":
        this.startDig();
        break;
      case "deliver":
        this.prize={x:f.x-90,y:f.y+12};
        this.pause("sulk",2.6);
        this.record("螳螂捕蝉");
        break;
      case "hideRun":
        this.pause("hidden",0);
        f.sound.play("leaves",.74,f.x);
        break;
      case "escape":
        f.face=f.x>f.camera?-1:1;
        this.pause("rest",2.8);
        f.sound.play("leaves",.5,f.x);
        break;
      case "mockRun":
        this.pause("roll",1.8);
        f.sound.play("chuckle",.64,f.x);
        break;
      case "confess":
        this.pause("exposed",1.6);
        break;
      default: return false;
    }
    return true;
  }
  step() {
    const f=this.f;
    if (!["hideRun","escape"].includes(f.state)) return;
    this.trail.push({x:f.x,y:f.y,face:f.face});
    if (this.trail.length>26) this.trail.shift();
  }
  handTarget(pt) {
    const f=this.f;
    if (f.state==="mirror") return near(pt,{x:435,y:493},122,57);
    if (this.searching) return !!pileAt(pt);
    if (f.state==="hidden") return near(pt,{x:f.x,y:f.y-72},138,104);
    if (f.state==="rest") return near(pt,{x:f.x,y:f.y-82},195*f.size,115*f.size);
    if (f.state==="watch") return near(pt,{x:f.x,y:f.y-75},160,105);
    return (f.state==="idle" || f.state==="walk") && !!(near(pt,this.mound,98,72) || near(pt,this.decoy,95,70));
  }
  tap(pt,tool) {
    const f=this.f;
    if (tool==="secondary" && f.state==="hidden") {
      this.finish();
      return false;
    }
    if (tool!=="primary" || !this.handTarget(pt)) return this.busy;
    if (f.state==="mirror") {
      this.pause("lookDown",1.1);
    } else if (this.searching) {
      this.liftPile(pileAt(pt));
    } else if (f.state==="hidden") {
      f.sound.play("chuckle",.54,f.x);
      this.trail=[];
      if (++this.round===2) this.startBlind();
      else this.pause("peekOut",.16);
    } else if (f.state==="rest") {
      this.recover();
    } else if (f.state==="watch") {
      this.eatHere();
    } else if (near(pt,this.decoy,95,70)) {
      const fake=this.decoy;
      this.decoy=null;
      this.mode="mock";
      f.go("mockRun",fake.x+(fake.x>2450?-155:155),555);
    } else {
      if (this.decoy) this.outsmarted=true;
      this.mode="expose";
      this.prize=this.mound;
      this.mound=this.decoy=null;
      f.sound.play("dig",.85,this.prize.x);
      f.go("confess",this.prize.x+(this.prize.x>2600?-155:155),Math.max(505,this.prize.y));
      this.record("到底谁是狐狸？");
    }
    return true;
  }
  wave(p) {
    const f=this.f, a=f.press;
    if (!this.stolen || !["rest","escape"].includes(f.state) || !a.leaf) return;
    const dx=p.x-a.leaf.x,dy=p.y-a.leaf.y;
    if (Math.hypot(dx,dy)<85) return;
    if (a.axis && dx*a.axis.x+dy*a.axis.y>=0) {
      a.leaf=p;
      return;
    }
    a.axis={x:dx,y:dy};
    a.leaf=p;
    f.sound.play("leaves",.44,p.x,1.1+this.waves*.16);
    if (++this.waves>=3) this.recover();
  }
  recover() {
    const f=this.f;
    this.useHand();
    this.pause("release",.64);
    this.trail=[];
    f.sound.play("leaves",.6,f.x);
    this.dock.reset();
    this.record("胆大包天");
  }
  escape() {
    const f=this.f;
    this.trail=[];
    f.go("escape",f.x>1502?Math.max(238,f.x-845):Math.min(2760,f.x+845),592);
  }
  update(dt) {
    const f=this.f;
    if (!this.busy) return;
    if (this.mode==="steal" && !this.dock.available()) { this.cancelTheft(); return; }
    if (this.mode==="bury" && ["sneak","watch","freeze","dig"].includes(f.state)) {
      f.timer-=dt;
      this.bury(dt);
      return;
    }
    if (f.target) return;
    f.timer-=dt;
    switch(f.state) {
      case "mirror":
        if (Math.floor((f.timer+dt)*2)!==Math.floor(f.timer*2)) f.sound.play("dig",.56,435);
        if (f.timer<=0) {
          f.x=678;f.y=462;
          this.leaveStash(stone);
        }
        break;
      case "lookDown": if (f.timer<=0) this.pause("stare",2); break;
      case "stare":
        if (f.timer<=0) {
          this.pause("retrieve",1.05);
          f.sound.play("dig",.72,435);
        }
        break;
      case "retrieve":
        if (f.timer<=0) {
          f.x=553; f.y=418;
          f.go("deliver",773,618);
        }
        break;
      case "roll":
      case "sulk":
      case "exposed":
      case "flop":
      case "release":
        if (f.timer<=0) { this.prize=null; this.finish(); }
        break;
      case "blind": this.blind(dt); break;
      case "lift":
        if (f.timer>0) break;
        this.checked.add(this.lift);
        if (this.lift===this.spot) {
          this.pause("flop",2);
          f.sound.play("chuckle",.55,f.x);
          if (this.checked.size===1) this.record("你看不见我","你偷看了吧！");
          else this.record("你看不见我");
        } else this.pause("hidden",0);
        break;
      case "hidden":
        if (this.round<2 && f.timer<-3) {
          f.sound.play("leaves",.52,f.x,1.1);
          f.timer=0;
        }
        break;
      case "peekOut": if (f.timer<=0) this.hide(); break;
      case "windup":
        if (f.timer<=0 && !f.press) this.pause("snatch",1.18);
        break;
      case "snatch": {
        const had=this.stolen;
        if (!this.dock.frame(Math.min(1,1-f.timer/1.18),f)) { this.cancelTheft(); break; }
        if (!had && this.stolen) f.sound.play("chuckle",.67,f.x);
        if (f.timer<=0) { this.dock.hide(); this.escape(); }
        break;
      }
      case "rest":
        if (f.timer<=0) this.escape();
        break;
    }
  }
  outside(x) {
    const f=this.f;
    return Math.abs(f.camera-x)>f.half+232*f.size*f.breadth;
  }
  chooseSite() {
    const f=this.f;
    // 只选与狐狸同侧的镜头外地点，不能穿过玩家的视野去挖坑。
    const side=Math.sign(f.x-f.camera);
    const sites=places.filter(p=>this.outside(p.x) && (p.x-f.camera)*side>0);
    const fresh=sites.filter(p=>p!==this.lastSite);
    const pool=fresh.length?fresh:sites;
    if (!pool.length) return;
    this.site=pick(pool);
    this.pendingDecoy=null;
    this.fake=null;
    if (this.found.has("到底谁是狐狸？")) {
      const alternatives=sites.filter(p=>Math.abs(this.site.x-p.x)>280);
      if (alternatives.length) this.fake=pick(alternatives);
    }
    this.runToSite();
  }
  runToSite() {
    const p=this.fake || this.site;
    this.trail=[];
    this.f.go("sneak",p.x,p.y);
  }
  eatHere() {
    this.pendingDecoy=this.fake=this.site=null;
    this.finish();
    this.f.fedUp=true;
    this.pause("eat",1.44);
  }
  bury(dt) {
    const f=this.f;
    const p=this.fake || this.site;
    if (!this.turned || !this.outside(f.x) || (p && !this.outside(p.x)) ||
        (this.pendingDecoy && !this.outside(this.pendingDecoy.x))) {
      this.unwatched=0;
      if (f.state==="dig" || f.state==="sneak") {
        // 被撞见就放弃这次虚晃，等重新离开视野再选址。
        if (this.pendingDecoy) this.pendingDecoy=this.site=null;
        this.pause("freeze",.85);
        this.interruptions++;
      } else if (f.state==="freeze" && f.timer<=0) {
        f.face=f.camera>f.x ? 1 : -1;
        this.pause("watch",0);
      }
      if (Math.abs(f.x-f.camera)<f.half && (this.patience-=dt)<=0) this.eatHere();
      return;
    }
    if (f.state==="sneak") {
      if ((p.x-f.camera)*(f.x-f.camera)<0) this.chooseSite();
      return;
    }
    if (f.state==="dig") {
      if (f.timer>0) return;
      if (this.fake) {
        this.pendingDecoy=this.fake;
        this.fake=null;
        this.runToSite();
      } else this.leaveStash(this.site);
      return;
    }
    if (this.secretRun) {
      // 离开画幅即进入树后，不要求玩家在另一侧停留或二次折返。
      f.x=435; f.y=423; f.face=-1;
      this.trail=[];
      this.pause("mirror",5.5);
      return;
    }
    if ((this.unwatched+=dt)<.45) return;
    if (!p || (p.x-f.camera)*(f.x-f.camera)<=0 || this.interruptions>=2) {
      this.interruptions=0;
      this.chooseSite();
    } else if (f.x!==p.x || f.y!==p.y) this.runToSite();
    else this.startDig();
  }
  startDig() {
    this.pause("dig",this.fake?1.1:1.55);
    this.f.sound.play("dig",.72,this.f.x);
  }
  leaveStash(p) {
    const f=this.f;
    this.lastSite=this.mound=p;
    this.decoy=this.pendingDecoy;
    this.pendingDecoy=null;
    this.site=null;
    this.finish();
    // 有假线索时回空地等，避免坐在真藏点旁直接泄题。
    f.go("walk",this.decoy ? 1490 : p.x+(p.x>2450?-215:208),610);
  }
}

// 图集以独立格裁切，掩体和脚印始终使用地面坐标。
function sprite(c,img,n,x,y,w,h) {
  if (img) c.drawImage(img,(n%2)*627,Math.floor(n/2)*627,627,627,x,y,w,h);
}
function drawPiles(c,f) {
  const a=f.tricks;
  for (const p of piles) {
    const w=p.width;
    if (Math.abs(p.x-f.camera)>f.half+w) continue;
    const here=a.spot===p && f.state==="hidden" && a.round<2;
    const raised=f.state==="lift" && a.lift===p;
    const open=a.mode==="hide" && a.checked.has(p);
    if (p.back && !here && !raised && !open) continue;
    if (f.state==="buried" && f.landingPile===p) continue;
    c.save();
    c.translate(p.x,p.y);
    if (here) {
      const wobble=Math.sin(13*f.timer)*Math.max(0,1+f.timer);
      c.save();
      c.rotate(.12*wobble);
      if (!a.round) sprite(c,f.images.hide,0,-50,-150,129,147);
      else sprite(c,f.images.hide,1,-67,-156+7*wobble,134,122);
      c.restore();
      c.translate(3*wobble,0);
    }
    if (raised || open) {
      // 翻过的叶堆留下摊开的落叶，换视野后仍然认得出来。
      sprite(c,f.images.litter,3,-w*.62,-w*.82,w*1.24,w*1.14);
      if (raised && a.spot===p) sprite(c,f.images.prank,3,-126,-188,252,239);
    }
    if (raised) {
      const t=1-f.timer/.54;
      c.translate(35*t,-157*Math.sin(t*2.48));
      c.rotate(.53*t);
      c.globalAlpha=Math.min(1,3*(1-t));
    }
    if (!open) sprite(c,f.images.litter,p.frame,-w/2,-w*.61,w,w*.86);
    c.restore();
  }
}

// 叶片在画布坐标中靠近镜头，完全遮挡后才允许换藏身点。
export function drawBlind(c,f,w,h) {
  const t=2.55-f.timer;
  const x=(f.x-f.camera+f.half)*f.unit;
  const y=(f.y+f.top)*f.unit;
  if (t<.37) {
    if (f.images.maple) c.drawImage(f.images.maple,x-156*f.unit,y-45*f.unit,56*f.unit,56*f.unit);
    return;
  }
  if (t<.92) return;
  const zoom=Math.min(1,(t-.92)/.49)**2;
  const fall=Math.max(0,(t-1.93)/.62)**2;
  const side=Math.max(w,h)*3.1;
  const width=155*f.unit*(1-zoom)+side*zoom;
  c.save();
  c.translate(x*(1-zoom)+w/2*zoom,(y-150*f.unit)*(1-zoom)+h/2*zoom+fall*side);
  c.rotate(.22*(1-zoom)+fall*.46);
  if (zoom===1) {
    c.fillStyle="#9e2712";
    c.beginPath(); c.arc(0,0,side*.21,0,Math.PI*2); c.fill();
  }
  if (f.images.maple) c.drawImage(f.images.maple,-width*.5,-width*.54,width,width);
  c.restore();
}

export function drawGround(c,f) {
  const a=f.tricks;
  const stoneLift=a.prize===stone?1:0;
  sprite(c,f.images.secret,2,stone.x-76+stoneLift*54,stone.y-96-stoneLift*14,147,111);
  drawPiles(c,f);
  c.save();
  c.fillStyle="#39220e";
  const tracks=a.trail;
  tracks.forEach(({x,y,face},i)=>{
    c.save();
    c.globalAlpha=(.31+.39*i/tracks.length);
    c.translate(x,y+(i%2?9:-6));
    c.scale(face,1);
    c.beginPath();
    for(const [dx,dy,r] of [[0,0,7],[6,-7,2.8],[11,-3,3.3],[11,3,3.3],[6,7,2.8]]) {
      c.moveTo(dx+r,dy);
      c.ellipse(dx,dy,r,r*.73,0,0,Math.PI*2);
    }
    c.fill();
    c.restore();
  });
  c.restore();
  for (const cache of [a.mound,a.decoy]) {
    if (!cache) continue;
    const {x,y,kind}=cache;
    const real=cache===a.mound;
    if (kind==="leaves") {
      sprite(c,f.images.litter,cache.frame,x-94,y-130,188,164);
      sprite(c,f.images.litter,3,x-103,y-88,206,144);
    } else if (kind==="root") {
      sprite(c,f.images.litter,3,x-103,y-99,206,154);
      sprite(c,f.images.secret,2,x-42,y-44,80,50);
    } else if (kind==="hollow") {
      sprite(c,f.images.litter,3,x-103,y-65,197,112);
      sprite(c,f.images.litter,1,x-51,y-32,94,58);
    }
    // 绕路的脚印在假线索旁掉头，真正的藏点只留少量进出的痕迹。
    c.save();
    c.translate(x,y);
    c.scale(x>2500 ? -1 : 1,1);
    c.fillStyle=kind==="stone"?"#392715":"#472509";
    for(let i=0;i<(real?3:6);i++) {
      c.save();
      c.translate(38+i*21,15+i*7+(i%2?6:-5));
      c.scale(1.25,1.25);
      c.rotate(!real && i>2?.6:-2.6);
      c.globalAlpha=(kind==="stone" ? .87 : .76)-i*.045;
      c.beginPath();
      for(const [dx,dy,r] of [[0,0,6],[6,-7,2.8],[11,-3,3],[11,3,3],[6,7,2.8]]) {
        c.moveTo(dx+r,dy);c.ellipse(dx,dy,r,r*.76,0,0,Math.PI*2);
      }
      c.fill();c.restore();
    }
    c.restore();
  }
  if (a.prize) {
    const bounce=f.state==="sulk" ? Math.max(0,(f.timer-2.25)*2.8)
      : f.state==="exposed" ? Math.max(0,(f.timer-1.1)*2) : 1;
    f.drumstick(c,a.prize.x,a.prize.y-24-48*bounce,96);
  }
}

export function drawReaction(c,f) {
  switch (f.state) {
    case "snatch": case "hidden": case "lift": return true;
    case "blind":
      if (f.timer>2.18) {
        c.scale(-.61,.61);
        f.pose(c,"walk",5);
      } else if (f.timer>1.77) sprite(c,f.images.prank,1,-142,-244,296,293);
      else if (f.timer>1.14) {
        const leap=Math.min(1,(1.77-f.timer)*2.4);
        c.translate(0,-leap*74);
        c.scale(1+leap*.38,1+leap*.38);
        sprite(c,f.images.prank,2,-130,-260,260,260);
      }
      return true;
    case "sprawl":
      c.scale(f.face,1-.09*Math.exp(-8*(1.05-f.timer))*Math.cos(23*(1.05-f.timer)));
      sprite(c,f.images.prank,0,-184,-224,326,280);
      return true;
    case "sulk":
      c.scale(1,1+.014*Math.sin(f.timer*5));
      sprite(c,f.images.secret,1,-157,-247,277,266);
      return true;
    case "roll":
      c.translate(0,-98);
      c.rotate(.54*Math.sin(f.timer*13));
      c.translate(0,98);
      // fall through
    case "flop":
      sprite(c,f.images.hide,3,-165,-272,330,328);
      return true;
    case "exposed":
      sprite(c,f.images.hide,2,-135,-249,270,264);
      return true;
    case "peekOut": case "release":
      c.scale(.4,.4);
      f.pose(c,"express",f.state==="release"?0:2);
      return true;
    case "windup":
      if (f.timer>.56) {
        c.scale(-f.face*.4,.4);
        f.pose(c,"meal",3);
      } else {
        c.scale(f.face*.6,.6-.045*Math.sin(f.timer*6));
        f.pose(c,"pounce",2);
      }
      return true;
    default: return false;
  }
}
