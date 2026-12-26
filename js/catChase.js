// 仅在进入追捕时载入，沿用奶猫页面的画布、音效与动画循环。
function openChase(preparing=false){
 naiHost?.host.coach.clear()
 if(naiHost)naiHost.gameArea=null
 toy=scene=press=goal=null
 selectTool('')
 if(!round)naiHost?.chase(true,preparing)
 $('main').classList.add('chasing')
 $('main').classList.remove('done','yard','finished')
 $('#status').classList.remove('low')
}
function beginChase(){
 openChase()
 loadChase('yard').catch(()=>{})
 $('#title').textContent='厨房追捕'
 canvas.setAttribute('aria-label','厨房追捕，点击画面换边闪避番茄，换杯后点击藏着奶鼠的杯子')
 round={n:0,hits:0,side:-1,pos:-1,move:1,aim:-1,order:[0,1,2],swaps:0}
 $('#score').replaceChildren()
 phase('rush','抓住它！','奶鼠往厨房跑了！')
 music.set('kitchen')
 sound.playClip('mouse_startle',.74)
}
function phase(name,title,hint){
 round.phase=name;round.t=0
 $('main').classList.toggle('skip',!naiHost&&name==='ready')
 if(name==='ready'||name==='done')$('#toYard').textContent=name==='ready'?'先试庭院':'进入庭院'
 if(name==='cups'||name==='pick'||name==='ready'||name==='done')music.level(.46)
 if(name==='fly'||name==='swap'||name==='reveal')music.level(.78)
 $('#status').textContent=title
 $('#tip').textContent=hint
}
const roomLabel=canvas.getAttribute('aria-label')
$('#leave').onclick=()=>{
 naiHost?.host.coach.clear()
 music.set(null)
 round=null
 naiHost?.chase(false)
 $('main').classList.remove('chasing','done','skip','yard','finished')
 $('#title').textContent='午后阳光房'
 canvas.setAttribute('aria-label',roomLabel)
 play(routine())
}
$('#replay').onclick=async()=>{
 const previous=round
 if(!kitchen.naturalWidth||!dodges.naturalWidth||!mouseAct.naturalWidth){
  $('#replay').disabled=true
  $('#replay').textContent='准备厨房…'
  try{await loadChase('kitchen')}catch{naiHost?.host.hint('厨房加载失败，请重试');return}
  finally{$('#replay').disabled=false;$('#replay').textContent='重玩厨房'}
 }
 if(round===previous)beginChase()
}
const progress=t=>clamp(t,0,1)
const lane=()=>Math.min(171,view*.24)
const spacing=()=>Math.min(201,view*.306)
const windTime=n=>.7-.039*n
const flightTime=n=>.88-.06*n
function chaseTap(a,b){
 const r=round
 if(r.yard){yardTap(a,b);return}
 if(r.phase==='pick'){
  const i=Math.round(a/spacing())+1
  if(i<0||i>2||Math.abs(a-(i-1)*spacing())>spacing()*.49||Math.abs(b-405)>94)return
  r.pick=i;r.found=r.order[i]===1
  r.lead=2+r.hits+(r.found?0:2)
  sound.playClip('mouse_swish',.92)
  phase('reveal','揭开看看…','奶猫伸出了爪子。')
  return
 }
 if(r.phase==='cups'){
  swapCups();return
 }
 if(!['ready','wind','fly'].includes(r.phase)||r.move<.6)return
 if(r.phase==='ready'){
  r.aim=r.side
  phase('fly','第 1 颗','红圈出现时，点画面换边。')
  sound.playClip('mouse_land',1.16,1.45)
 }
 r.from=r.pos;r.side*=-1;r.move=0
 sound.playClip('mouse_swish',1.12,1.14)
}
function swapCups(){
 const r=round
 // 交换的是实体杯子，奶鼠始终藏在同一只杯子里。
 const pairs=[[0,1],[0,2],[1,2]].filter(pair=>pair.join()!==r.pair?.join()&&
  (r.swaps%2===1||pair.includes(r.order.indexOf(1))))
 r.pair=pairs[Math.floor(Math.random()*pairs.length)]
 r.swaps++
 sound.playClip('mouse_skid',.87,.75)
 phase('swap','盯住杯子','等杯子停下来，再找奶鼠。')
}
function updateChase(dt){
 const r=round
 if(r.yard){updateYard(dt);return}
 r.t+=dt
 const t=r.t
 const crosses=at=>t-dt<at&&t>=at
 if(r.move<1){
  const old=r.move
  r.move=progress(old+dt/.285)
  r.pos=mix(r.from,r.side,smooth(r.move))
  if(old<.78&&r.move>=.78)sound.playClip('wood',1.12,1.12)
 }
 switch(r.phase){
  case 'rush':
   if(crosses(.21)||crosses(.42)||crosses(.6))sound.playClip('mouse_toe',.76,1.04)
   if(crosses(.36))sound.playClip('mouse_swish',1.12,.85)
   if(t>.91)phase('arrive','厨房里的动静','奶鼠盯上了那篮小番茄。')
   break
  case 'arrive':
   if(crosses(.65))sound.playClip('wood',1.18,.92)
   if(t>1.28){
    $('#score').innerHTML='<i></i>'.repeat(volley)
    phase('ready','小心番茄！','点一下闪开！每次出现红圈，都可以点画面换边。')
   }
   break
  case 'wind':
   if(crosses(windTime(r.n)*.17))sound.playClip('wool',.62,1.68)
   if(crosses(windTime(r.n)*.58))sound.playClip('wood',.75,1.45)
   if(t>=windTime(r.n)){
    sound.playClip('mouse_land',1.16,1.45)
    phase('fly','第 '+(r.n+1)+' 颗','红圈出现时，点画面换边。')
   }
   break
  case 'fly':
   if(t>=flightTime(r.n)){
    r.hit=Math.abs(r.pos-r.aim)<.85
    $('#score').children[r.n].className=r.hit?'hit':'safe'
    r.n++
    if(r.hit){
     r.hits++
     sound.playClip('mouse_bite',1.35,.76)
     sound.playClip('mouse_chew',.87,.87,.043)
     sound.playClip('mew',.92,1.34,.065)
    }else sound.playClip('mouse_swish',1.24,.89)
    phase('rest',r.hit?'啪叽！':'躲开了！','红圈出现时，点画面换边。')
   }
   break
  case 'rest':
   if(r.hit&&crosses(.37))sound.playClip('fur',.9,1.7)
   if(t>(r.hit ? .63 : .33)){
    if(r.n===volley){
     $('#score').replaceChildren()
     sound.playClip('mouse_skid',1)
     phase('tumble','篮子空了！','快看，它往哪儿跑了？')
    }else{
     r.aim=r.side
     phase('wind','第 '+(r.n+1)+' 颗','红圈出现时，点画面换边。')
    }
   }
   break
  case 'tumble':
   if(crosses(.23)||crosses(.41)||crosses(.56))sound.playClip('mouse_heel',.78,1.11)
   if(crosses(.78))sound.playClip('pane',1.05,1.26)
   if(crosses(1.37))sound.playClip('pane',.91,1.4)
   if(t>1.95)phase('cups','它藏进去了','记住这个杯子，点一下开始换杯。')
   break
  case 'swap':
   if(t>=.66-.05*r.swaps){
    const [i,j]=r.pair
    ;[r.order[i],r.order[j]]=[r.order[j],r.order[i]]
    sound.playClip('pane',.49,1.38+.1*i)
    if(r.swaps<5)swapCups()
    else phase('pick','奶鼠在哪？','点一只杯子，看看它藏在哪里。')
   }
   break
  case 'reveal':
   if(crosses(.33)||!r.found&&crosses(.93))sound.playClip('mouse_skid',.7,1.21)
   if(crosses(.8)||!r.found&&crosses(1.4))sound.playClip('pane',.74,1.37)
   if(crosses(r.found ? .65 : 1.19)){
    sound.playClip(r.found?'trill':'mouse_happy',.95)
    $('#status').textContent=r.found?'逮到你啦！':'扑了个空！'
    $('#tip').textContent=r.found?'奶猫抄了近路！':'奶鼠趁机又跑了两步。'
   }
   if(t>2.04){
    phase('done','躲开 '+(volley-r.hits)+' / '+volley+'  ·  '+(r.found?'猜中了':'猜错了'),'下一站 · 庭院　奶鼠领先 '+r.lead+' 步')
    $('main').classList.add('done')
   }
 }
}

function shade(a,b,w){
 ctx.save();ctx.translate(a,b);ctx.scale(w,w*.21)
 const g=ctx.createRadialGradient(0,0,0,0,0,1)
 g.addColorStop(0,'#50230999');g.addColorStop(1,'#50230900')
 ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()
}
// 以每格脚底为锚点，空中帧独立控制高度。
const soles=new Map([
 [mouseAct,[392,392,393,368,379,374,338,336,382]],
 [catAct,[375,377,376,370,364,376,387,386,384]],
 [kicks,[403,396,404,407,410,406,389,355,351]],
 [dodges,[387,385,355,300,359,351,363,374,382]],
 [runner,[390,391,390,368,378,379,388,345]],
 [surprised,[403,403,403,402,402,395,402,402,361]]
])
function stamp(img,i,a,b,width,mirror=false,angle=0){
 ctx.save();ctx.translate(a,b);ctx.rotate(angle)
 const scale=width/418
 ctx.scale(mirror?-scale:scale,scale)
 // 疾跑图的伸爪越过了格线，按实际分界裁切，避免隔壁出现半只爪。
 const sx=img===sprint?[0,418,816,0,418,836,0,399,823][i]:i%3*418
 const sw=img===sprint?[418,398,438,418,418,418,399,424,431][i]:418
 const ratio=img.naturalWidth/1254
 ctx.drawImage(img,sx*ratio,Math.floor(i/3)*418*ratio,sw*ratio,418*ratio,-sw/2,-soles.get(img)[i],sw,418)
 ctx.restore()
}
function tomato(a,b,size,angle=0){
 ctx.save();ctx.translate(a,b);ctx.rotate(angle)
 stamp(kicks,6,0,size*.52,size*1.25)
 ctx.restore()
}
function drawBasket(a,b,w,count){
 shade(a,b,w*.52)
 stamp(kicks,7,a,b,w)
 for(let i=0;i<count;i++){
  const row=Math.floor(i/3)
  tomato(a+(i%3-1+row*.12)*w*.225,b-w*(.41+row*.123),w*.265,i*.77)
 }
 // 前沿盖住底层番茄。
 ctx.save();ctx.beginPath();ctx.rect(a-w/2,b-w*.29,w,w*.33);ctx.clip()
 stamp(kicks,7,a,b,w);ctx.restore()
}
function drawRush(t){
 const p=progress(t/.9),a=1909+280*p,b=532+72*smooth(progress(p*3))
 const center=clamp(1875+185*p,view/2,W-view/2)
 ctx.save();ctx.translate(-center+view/2,0)
 ctx.drawImage(naiHost?naiHost.background(room):room,0,0,W,H)
 shade(a,b,42)
 stamp(runner,Math.floor(16*p)%8,a,b-27*Math.sin(Math.PI*progress(p*3)),39+89*smooth(progress(p*3)),true)
 const k=progress((p-.17)/.83),cat=1788+420*k*k
 shade(cat,616,108)
 stamp(dodges,k<.16?1:k<.35?2:k<.78?3:4,cat,616-46*Math.sin(Math.PI*k),247,true)
 ctx.restore()
}
function drawCat(r,w){
 const a=r.pos*lane(),p=r.move,t=r.t
 const moving=p<1,hit=r.phase==='rest'&&r.hit
 const height=hit?17*Math.sin(Math.PI*progress(t/.24)):moving?42*Math.sin(Math.PI*p):0
 shade(a,664,w*.51)
 if(hit&&t>.37){
  stamp(catAct,8,a,664,w,false,-.06*Math.sin((t-.37)*18))
  return
 }
 const frame=hit?(t<.18?7:8):moving?(p<.13?1:p<.32?2:p<.68?3:p<.86?4:5):
  r.phase==='fly'&&r.aim===r.side?6:0
 stamp(dodges,frame,a,664-height,w,!hit&&r.side>0)
}
function drawVolley(r){
 const t=r.t,arriving=r.phase==='arrive',ready=r.phase==='ready',wind=r.phase==='wind',fly=r.phase==='fly'
 const size=Math.min(1,view/442),bx=-133*size
 const aim=r.aim*lane(),p=fly?progress(t/flightTime(r.n)):0
 const prep=wind?progress(t/windTime(r.n)):arriving?progress((t-.68)/.6):1
 const taking=(wind||arriving)&&prep>0
 const approach=arriving?progress(t/.68):1
 const reach=smooth(progress(prep/.2))*(1-smooth(progress((prep-.21)/.23)))
 const mx=mix(-view/2-65,0,smooth(approach))-reach*58*size
 drawBasket(bx,321,119*size,volley-r.n-(ready||fly||taking&&prep>.2?1:0))
 shade(mx,316,65*size)
 if(approach<1){
  const stride=approach*24
  stamp(runner,Math.floor(stride)%8,mx,316-8*Math.sin(Math.PI*(stride%4)/4),166*size,true)
 }else if(taking&&prep<.5){
  stamp(mouseAct,prep<.2?0:prep<.36?1:2,mx,316,173*size)
 }else{
  const key=fly?(p<.12?3:p<.29?4:p<.52?5:0):wind&&prep>.75?2:taking?1:r.n===volley?5:0
  stamp(kicks,key,0,316,173*size,r.aim>0)
 }
 if(ready||taking&&prep>=.5){
  const drop=progress((prep-.5)/.24)
  tomato(0,316-size*(58-40*drop*drop+7*Math.sin(Math.PI*progress((prep-.74)/.26))),size*35,drop*.5)
 }
 if(ready||wind||fly){
  const pulse=ready?(.5+.5*Math.sin(t*6)):wind?t/windTime(r.n):p
  ctx.save();ctx.translate(aim,660)
  ctx.beginPath();ctx.ellipse(0,0,(98+6*pulse)*size,(25+3*pulse)*size,0,0,Math.PI*2)
  ctx.lineWidth=5;ctx.strokeStyle='#fff6d8';ctx.fillStyle='#ed352244';ctx.fill();ctx.stroke()
  ctx.setLineDash([15,7]);ctx.lineDashOffset=-t*23;ctx.lineWidth=4;ctx.strokeStyle='#d63d23';ctx.stroke()
  ctx.restore()
 }
 if(!arriving)drawCat(r,202*size)
 else{
  const q=progress((approach-.22)/.78),a=mix(-view/2-120,-lane(),smooth(q))
  shade(a,664,94*size);stamp(dodges,q<.6?3:q<.87?4:q<1?5:0,a,664-54*Math.sin(Math.PI*q),202*size,true)
 }
 if(fly||r.phase==='rest'&&!r.hit){
  const f=fly?p:1+t/flightTime(r.n-1)
  const a=aim*f,b=mix(298,664-147*size,f)-63*4*f*(1-f)
  shade(a,321+340*f,24+19*f)
  tomato(a,b,(36+39*f)*size,f*r.aim*5)
 }
}

function drawCups(r,offset){
 const t=r.t,gap=spacing(),w=gap*.92,base=452
 const falling=r.phase==='tumble',reveal=r.phase==='reveal'||r.phase==='done'
 const time=r.phase==='done'?2.2:t,mouse=r.order.indexOf(1)
 const shift=r.phase==='swap'?smooth(progress(t/(.66-.05*r.swaps))):0
 const bounce=falling?Math.sin(Math.PI*progress((t-.78)/.59)):0
 if(falling){
  const leftCup=panDistance()-offset-gap
  shade(leftCup,base,w*.44)
  stamp(kicks,8,leftCup,base,w)
 }
 // 杯沿被顶起，奶鼠贴地钻到下面。
 if(falling&&t<1.37){
  const size=Math.min(1,view/442),run=progress(t/.78)
  const slide=smooth(progress((t-.8)/.39))
  const b=mix(316,base,smooth(run))+22*Math.sin(Math.PI*progress((t-.37)/.75))
  const u=mix(0,panDistance()-w*.76,smooth(run))-offset+w*.76*slide
  const width=mix(173*size,w*.79,smooth(run))
  const i=t<.53?3:t<.75?4:t<.95?5:t<1.17?6:7
  shade(u,b,width*.43)
  if(t<.44)stamp(runner,Math.floor(t*29)%8,u,b-8*Math.abs(Math.sin(t*22)),width,true)
  else stamp(mouseAct,i,u,b,width)
 }
 const cups=r.order.map((_,i)=>{
  const [a,b]=r.pair||[]
  const d=i===a?b-a:i===b?a-b:0
  const z=Math.sign(d)*Math.sin(Math.PI*shift)
  const u=(i-1+d*shift)*gap+(falling?panDistance()-offset:0)
  let v=base+z*w*.51,scale=1+z*.08
  let angle=i===1?-bounce*.58:0
  let lift=i===1?bounce*w*.58:0
  if(r.phase==='cups'&&i===1&&t<.44){
   angle=.125*Math.sin(t*14)*Math.sin(Math.PI*t/.44)
   lift=Math.abs(angle)*w*.42
  }
  if(reveal&&(i===r.pick||i===mouse)){
   const p=progress((time-(i===r.pick ? .33:.93))/.47)
   v-=smooth(p)*(w*.87+29)
   scale-=.19*smooth(p)
   angle=(i===mouse ? .23:-.21)*Math.sin(Math.PI*p)
   lift=46*4*p*(1-p)
  }
  return {i,u,v,lift,angle,scale}
 })
 for(const {i,u,v,lift,angle,scale} of cups.sort((a,b)=>a.v-b.v)){
  if(falling&&i===0)continue
  shade(u,v,w*.44*scale)
  stamp(kicks,8,u,v-lift,w*scale,false,angle)
 }
 if(reveal&&time>(r.found ? .49:1.09)){
  const a=(mouse-1)*gap,hop=progress((time-(r.found ? .49:1.09))/.44)
  shade(a,base,w*.4)
  if(hop<.17)stamp(mouseAct,7,a,base,w*.69)
  else stamp(r.found?surprised:mouseAct,r.found?4:8,a,base-20*Math.sin(Math.PI*hop),w*.84)
 }
 const size=Math.min(183,view*.397)
 let a=0,b=666,i=1
 if(falling){
  const q=smooth(progress((t-.15)/.81))
  a=mix(r.pos*lane(),0,q)
  shade(a,b,size*.5)
  if(t<.95)stamp(dodges,q<.1?0:q<.35?2:q<.7?3:5,a,b-37*Math.sin(Math.PI*q),size,r.pos<0)
  else stamp(catAct,t<1.42?3:1,a,b,size)
  return
 }
 if(r.phase==='swap')i=shift<.43?r.pair[0]:r.pair[1]
 if(r.phase==='pick')i=Math.floor(t*1.55)%2?1:r.pair[1]
 if(reveal){
  const spring=smooth(progress((time-.09)/.26))*(1-smooth(progress((time-.58)/.41)))
  a=gap*(r.pick-1)*spring*.88
  b-=spring*(666-base-size*.85)
  i=time<.1?3:time<.28?4:time<.65?5:time<1.21?1:r.found?6:7
 }
 shade(a,b,size*.52)
 stamp(catAct,i,a,b,size,i===5&&r.pick===0)
}
// 跟拍到厨房右侧，杯子固定在地板上，篮子和橱柜随镜头一起移出。
const panDistance=()=>Math.min(684,Math.max(424,view*.78))
function drawChase(){
 const r=round
 if(r.yard){drawYard();return}
 if(r.phase==='rush'){drawRush(r.t);return}
 const cups=['tumble','cups','swap','pick','reveal','done'].includes(r.phase)
 const distance=panDistance()
 const offset=!cups?0:r.phase==='tumble'?distance*smooth(progress(r.t/.87)):distance
 const k=Math.max((view+distance)/kitchen.width,H/kitchen.height)
 ctx.drawImage(kitchen,(view+distance-kitchen.width*k)/2-offset,(H-kitchen.height*k)*.29,kitchen.width*k,kitchen.height*k)
 ctx.save();ctx.translate(view/2,0)
 if(cups){
  const size=Math.min(1,view/442)
  drawBasket(-133*size-offset,321,119*size,0)
  drawCups(r,offset)
 }else{
  for(let i=-1;i<=1;i++){
   const a=distance+i*spacing()
   shade(a,452,spacing()*.405)
   stamp(kicks,8,a,452,spacing()*.92)
  }
  drawVolley(r)
 }
 ctx.restore()
}

// 追捕专用配乐。与拟音共用总音量，独立淡入淡出，切回阳光房即停止。
const music={
 enabled:true,volume:.78,track:null,
 set(name){
  this.track=name
  const {ctx,masterGain}=sound
  if(!ctx)return
  const now=ctx.currentTime
  if(this.src){
   this.gain.gain.cancelScheduledValues(now)
   this.gain.gain.setTargetAtTime(0,now,.045)
   this.src.stop(now+.25)
   this.src=null
  }
  if(!name||!tracks[name]||!this.enabled||document.hidden)return
  this.src=ctx.createBufferSource()
  this.src.buffer=tracks[name]
  this.src.loop=name!=='finish'
  this.gain=ctx.createGain()
  this.gain.gain.setValueAtTime(0,now)
  this.src.connect(this.gain);this.gain.connect(masterGain)
  this.src.start()
  this.level(name==='finish'?1:.78,.028)
 },
 level(v,fade=.12){
  this.volume=v
  if(this.src)this.gain.gain.setTargetAtTime(v,sound.ctx.currentTime,fade)
 },
 duck(){
  if(!this.src)return
  const now=sound.ctx.currentTime
  this.gain.gain.cancelScheduledValues(now)
  this.gain.gain.setTargetAtTime(.32,now,.018)
  this.gain.gain.setTargetAtTime(this.volume,now+.19,.15)
 }
}
$('#music').onclick=()=>{
 music.enabled=!music.enabled
 $('#music').textContent=music.enabled?'音乐开':'音乐关'
 $('#music').setAttribute('aria-pressed',music.enabled)
 const volume=music.volume
 music.set(music.track)
 music.level(volume)
}
document.addEventListener('visibilitychange',()=>{
 if(!round)return
 if(document.hidden){resetControls();sound.ctx?.suspend()}
 else{last=performance.now();unlock()}
})

const [garden,sprint,dogBall,dogRun,snack,crashArt,splatArt,charm]=art.slice(23)
soles.set(sprint,[365,366,316,380,362,362,385,322,373])
soles.set(dogBall,[379,381,339,335,357,355,380,363,306])
soles.set(dogRun,[372,360,360,355,341,351,351,347,343])
soles.set(snack,[392,399,399,398,398,398,398,398,317])

// 坐标与俯视图的像素一致。角色位置取脚底，长椅底下仅奶鼠能通过。
const boxes=[ [286,315,437,387], [605,466,845,594] ]
const bench=[886,303,1250,410]
const crate={x:360,y:351}
const den={x:104,y:1004},flowers={x:362,y:730,rx:198,ry:111}
const solid=[...boxes,bench,flowers]
const inFlowers=p=>Math.hypot((p.x-flowers.x)/flowers.rx,(p.y-flowers.y)/flowers.ry)<1
function inside(p,wall){
 if(wall===flowers)return inFlowers(p)
 const [l,t,r,b]=wall
 return p.x>l&&p.x<r&&p.y>t&&p.y<b
}
// 在椭圆的单位坐标里检查整段位移，冲刺和撞翻也不能切过边缘。
function crossesFlowers(a,b){
 const u=(a.x-flowers.x)/flowers.rx,v=(a.y-flowers.y)/flowers.ry
 const dx=(b.x-a.x)/flowers.rx,dy=(b.y-a.y)/flowers.ry
 const t=progress(-(u*dx+v*dy)/(dx*dx+dy*dy||1))
 return (u+t*dx)**2+(v+t*dy)**2<1
}
const flowerRoute=Array.from({length:10},(_,i)=>{
 const a=i*Math.PI/5
 return {x:flowers.x+flowers.rx*1.09*Math.cos(a),y:flowers.y+flowers.ry*1.09*Math.sin(a)}
})
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const wet=p=>Math.hypot((p.x-1067)/184,(p.y-728)/71)<1
function heading(dx,dy){
 const length=Math.hypot(dx,dy)||1
 return {x:dx/length,y:dy/length}
}
function clearWay(a,b,walls){
 return !walls.some(wall=>{
  if(wall===flowers)return crossesFlowers(a,b)
  const [l,t,r,h]=wall
  const dx=b.x-a.x||1e-8,dy=b.y-a.y||1e-8
  const u=(l-a.x)/dx,v=(r-a.x)/dx,s=(t-a.y)/dy,z=(h-a.y)/dy
  return Math.max(0,Math.min(u,v),Math.min(s,z))<Math.min(1,Math.max(u,v),Math.max(s,z))
 })
}
// 草地直走。遇障碍时，在障碍角点和花丛外圈找最短路。
function waypoint(p,target,walls=p.walls){
 if(clearWay(p,target,walls))return target
 const nodes=[target,...walls.flatMap(wall=>{
  if(wall===flowers)return flowerRoute
  const [l,t,r,b]=wall
  return [
  {x:l-5,y:t-5},{x:r+5,y:t-5},{x:l-5,y:b+5},{x:r+5,y:b+5}
  ]
 }).filter(q=>inside(q,[71,142,1377,1013]))]
 const costs=nodes.map(()=>Infinity)
 costs[0]=0
 let best=Infinity,next=p
 while(nodes.length){
  const cost=Math.min(...costs)
  if(cost>=best)break
  const i=costs.indexOf(cost),a=nodes.splice(i,1)[0]
  costs.splice(i,1)
  if(clearWay(p,a,walls)&&cost+gap(p,a)<best){best=cost+gap(p,a);next=a}
  nodes.forEach((b,j)=>{
   if(cost+gap(a,b)<costs[j]&&clearWay(a,b,walls))costs[j]=cost+gap(a,b)
  })
 }
 return next
}
const cheeseCount=5,dogStart=2.7,hardSeconds=60
function yardScore(r){
 return '奶酪 '+r.collected+'/'+cheeseCount+' · '+(r.practice?'练习':r.hard?Math.ceil(hardSeconds-r.time)+' 秒':'不限时')
}
// 每次拾取才抽下一片。候选点覆盖四角及两侧，错开道具、出生点和鼠洞。
const spots=[
 [130,231],[205,448],[140,539],[550,223],[433,193],[126,350],
 [1099,215],[1294,172],[991,206],[1185,194],[1335,345],[1300,505],
 [114,673],[116,743],[132,818],[302,984],[397,980],[523,933],[628,826],
 [1320,621],[1340,808],[1220,952],[1030,909],[899,943],[823,975],[1299,943]
].map(([x,y])=>({x,y}))
function spawnCheese(r){
 const prev=r.cheese
 const choices=spots.filter(q=>!r.used.has(q)&&(prev?
  Math.abs(q.x-prev.x)>=490&&Math.abs(q.y-prev.y)>=343&&gap(q,prev)>=765:
  gap(q,r.players.mouse)>=520))
 const free=choices.filter(q=>gap(q,r.players.cat)>165&&gap(q,r.players.dog)>135)
 const pool=free.length?free:choices
 r.cheese=pool[Math.floor(Math.random()*pool.length)]
 r.used.add(r.cheese)
 r.appeared=r.time
}
// 只根据角色已经走过的方向估计前方位置，不读取玩家输入。
function predict(p,seconds){
 if(!p.moving||!p.motion)return p
 const q={x:clamp(p.x+p.motion.x*seconds,72,1376),y:clamp(p.y+p.motion.y*seconds,143,1012)}
 return clearWay(p,q,p.walls)?q:p
}
// 普通按当前威胁选路，困难也评估奶猫即将到达的位置。保留上次绕行方向以减少折返。
function evade(r,mouse,cat){
 const goal=r.cheese||den
 const d=gap(mouse,cat)
 // 守路时，将奶猫附近视作临时障碍，先找到整条绕行路线，再做近身闪避。
 const guarding=!cat.moving&&cat.rest<=0&&!cat.vault&&cat.dash<=0
 const radius=Math.min(r.hard?175:133,d*.68,gap(cat,goal)*.68)
 const zone=[cat.x-radius,cat.y-radius,cat.x+radius,cat.y+radius]
 const q=guarding&&radius>70?waypoint(mouse,goal,[...boxes,zone]):waypoint(mouse,goal)
 const direct=heading(q.x-mouse.x,q.y-mouse.y)
 if((guarding&&d>145&&q!==mouse)||cat.rest>.4||cat.vault||d>(r.hard?365:290)){
  mouse.escape=null
  return direct
 }
 if(mouse.escape&&r.time<mouse.rethink&&!(r.hard&&cat.dash>0))return mouse.escape
 const ahead=r.hard?predict(cat,cat.dash>0?cat.dash:.45):cat
 const safe=guarding?112:r.hard?190:125
 let best=-Infinity,dir=direct
 for(let i=0;i<16;i++){
  const a=Math.atan2(direct.y,direct.x)+i*Math.PI/8
  const v={x:Math.cos(a),y:Math.sin(a)}
  const probe=t=>({x:mouse.x+t*v.x,y:mouse.y+t*v.y})
  const near=probe(46),far=probe(119)
  if(!inside(near,[71,142,1377,1013])||!clearWay(mouse,near,boxes))continue
  const risk=Math.max(0,safe-gap(near,cat))+Math.max(0,safe-gap(far,ahead))
  let score=gap(mouse,q)-gap(far,q)-risk*3.2
  if(!inside(far,[71,142,1377,1013])||!clearWay(mouse,far,boxes))score-=60
  if(mouse.escape)score+=28*(v.x*mouse.escape.x+v.y*mouse.escape.y)
  if(r.hard&&wet(far))score-=35
  if(r.hard&&cat.dash>0&&gap(near,ahead)<106)score-=260
  if(score>best){best=score;dir=v}
 }
 mouse.escape=dir;mouse.rethink=r.time+(r.hard? .09:.17)
 // 仅在路线畅通、整段冲刺都能避开奶猫时加速。
 const end={x:mouse.x+dir.x*220,y:mouse.y+dir.y*220}
 const along=clamp((cat.x-mouse.x)*dir.x+(cat.y-mouse.y)*dir.y,0,220)
 const closest={x:mouse.x+along*dir.x,y:mouse.y+along*dir.y}
 if(!guarding&&d<(r.hard?265:192)&&mouse.cool<=0&&mouse.dash<=0&&mouse.rest<=0&&mouse.slip<=0&&
    gap(closest,cat)>Math.min(95,d-1)&&inside(end,[72,143,1376,1012])&&clearWay(mouse,end,boxes)&&!wet(end)&&!wet(mouse)){
  mouse.aim=dir;launch(mouse)
 }
 return dir
}
// 搜索只依据花丛边界与奶狗的位置，丛内奶鼠的坐标对奶猫不可见。
function searchBush(cat,dog,dt){
 const a=Math.atan2((cat.y-730)/164,(cat.x-362)/263)
 const edge=t=>({x:362+263*Math.cos(t),y:730+164*Math.sin(t)})
 if(!cat.search){
  cat.trail=null
  interrupt(cat,Math.max(0,cat.rest))
  cat.search=1
 }
 if(gap(cat,dog)<240&&dog.rest<=0){
  cat.search=gap(edge(a+.62),dog)>gap(edge(a-.62),dog)?1:-1
 }
 const next=edge(a+cat.search*.38)
 const q=waypoint(cat,next)
 advanceRacer(cat,heading(q.x-cat.x,q.y-cat.y),gap(cat,dog)<220?181:132,dt)
}
function racer(x,y,dir,walls){
 return {x,y,dir,walls,step:0,moving:false,dash:0,rest:0,cool:0,slip:0,wind:0}
}
function enterYard(){
 naiHost?.host.coach.clear()
 $('#again').textContent='再跑一场'
 const lead=round?.lead??6
 const hard=round?.hard??false
 round={yard:true,lead,hard,pounced:false,time:0,keys:new Set(),players:{
  cat:racer(225,204,1,solid),mouse:racer(410+lead*19,204,1,boxes),dog:racer(1294,214,-1,solid)
 },collected:0,used:new Set(),ball:{x:688,y:694}}
 spawnCheese(round)
 $('#difficulty').hidden=false
 $('main').classList.remove('done','finished')
 $('main').classList.add('yard')
 $('#helpers').classList.remove('playing')
 $('#stick i').style.transform=''
 $('#title').textContent='庭院大追捕'
 $('#score').textContent=''
 canvas.setAttribute('aria-label','庭院大追捕，选择奶猫或奶鼠后点草地移动')
 phase('line','奶鼠领先 '+lead+' 步','')
 setDifficulty(round.hard)
 music.set('yard');music.level(.58)
 sound.playDogBark(false)
}
$('#toYard').onclick=async()=>{
 const previous=round,btn=$('#toYard'),text=btn.textContent
 btn.disabled=true;btn.textContent='准备庭院…'
 try{
  await loadChase('yard')
  if(round===previous)enterYard()
 }catch{naiHost?.host.hint('庭院加载失败，点「进入庭院」重试')}
 finally{btn.disabled=false;btn.textContent=text}
}
function replayRole(practice){
 const role=round.role
 enterYard()
 round.practice=practice
 chooseRole(role)
}
$('#again').onclick=()=>round.practice?replayRole(false):enterYard()
for(const b of document.querySelectorAll('[data-role]'))b.onclick=()=>chooseRole(b.dataset.role)
function setDifficulty(hard){
 round.hard=hard
 $('#tip').textContent=hard?'困难 · '+hardSeconds+' 秒。对手跑得更快，奶狗也会偏帮对手。':'普通 · 不限时。只有奶鼠能钻进花丛。'
 for(const b of document.querySelectorAll('#difficulty button'))b.setAttribute('aria-pressed',String((b.value==='hard')===hard))
}
for(const b of document.querySelectorAll('#difficulty button'))b.onclick=()=>setDifficulty(b.value==='hard')
function chooseRole(id){
 $('#difficulty').hidden=true
 const r=round
 r.role=id;r.me=r.players[id]
 if(!r.practice)naiHost?.host.challenge({type:'yard',role:id,hard:r.hard,lead:r.lead})
 $('#helpers').classList.add('playing')
 $('#burst').setAttribute('aria-disabled','false')
 $('#burst').textContent=id==='cat'?'飞扑':'冲刺'
 phase('readyRun',id==='cat'?'奶猫 · 追上奶鼠':'奶鼠 · 收集奶酪','移动后开跑。白圈是你，红线是追兵的扑击方向。')
 if(r.practice)$('#tip').textContent='慢速练习 · 不限时，不计图鉴或隐藏奖励。移动后开跑。'
 $('#score').textContent=yardScore(r)
}
const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1],
 KeyA:[-1,0],KeyD:[1,0],KeyW:[0,-1],KeyS:[0,1]}
function canRun(){return round?.yard&&round.role&&!round.winner}
function yardTap(a,b){
 if(!canRun())return
 const p={x:clamp((a/view+.5)*1448,72,1376),y:clamp(b/H*1086,143,1012)}
 const pickup=round.cheese
 if(pickup&&gap(p,{x:pickup.x,y:pickup.y-36})<69){p.x=pickup.x;p.y=pickup.y}
 if(gap(p,crate)<98){
  const n=heading(round.me.x-crate.x,round.me.y-crate.y)
  p.x=crate.x+104*n.x;p.y=crate.y+104*n.y
 }
 if(round.role==='cat'&&inside(p,bench)){
  const above=round.me.y<356
  round.target={x:clamp(p.x,918,1218),y:above?280:433,cross:above?1:-1}
  return
 }
 if(round.me.walls.some(w=>inside(p,w)))return
 round.target=p
}
window.addEventListener('keydown',e=>{
 if(!canRun()||e.altKey||e.ctrlKey||e.metaKey)return
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)burst()}
 if(directions[e.code]){e.preventDefault();round.target=null;round.keys.add(e.code)}
})
window.addEventListener('keyup',e=>round?.keys?.delete(e.code))
const stick=$('#stick')
function tilt(e){
 const rect=stick.getBoundingClientRect()
 const a=e.clientX-rect.left-rect.width/2,b=e.clientY-rect.top-rect.height/2
 const d=Math.min(1,24/(Math.hypot(a,b)||1))
 $('#stick i').style.transform='translate('+a*d+'px,'+b*d+'px)'
 round.target=null
 round.axis=Math.hypot(a,b)>6?heading(a,b):null
}
function releaseStick(){
 round.pointer=round.axis=null
 $('#stick i').style.transform=''
}
function resetControls(){
 if(!canRun())return
 round.keys.clear();round.target=null
 releaseStick()
}
window.addEventListener('blur',resetControls)
window.addEventListener('pagehide',resetControls)
stick.onpointerdown=e=>{
 if(!canRun()||e.button!==0)return
 // 新按下的手指可以直接接管，避免上一次手势漏掉抬手后锁死。
 stick.setPointerCapture(e.pointerId)
 round.pointer=e.pointerId;tilt(e)
}
stick.onpointermove=e=>{if(round?.pointer===e.pointerId)tilt(e)}
function endStick(e){
 if(round?.pointer===e.pointerId)releaseStick()
}
stick.onlostpointercapture=endStick
window.addEventListener('pointerup',endStick,true)
window.addEventListener('pointercancel',endStick,true)
// 只拦截操作区的浏览器手势。冷却时仍接收触摸，由 burst 判断是否能出招。
const controls=$('#controls')
controls.addEventListener('touchstart',e=>{if(e.cancelable)e.preventDefault()},{passive:false})
function endControlTouch(e){
 if(e.cancelable)e.preventDefault()
 if(round?.pointer!=null&&![...e.touches].some(t=>stick.contains(t.target)))releaseStick()
}
controls.addEventListener('touchend',endControlTouch,{passive:false})
controls.addEventListener('touchcancel',endControlTouch)
function steering(){
 const r=round,p=r.me
 if(r.axis)return r.axis
 let a=0,b=0
 for(const code of r.keys){a+=directions[code][0];b+=directions[code][1]}
 if(a||b)return heading(a,b)
 if(r.target){
  if(gap(p,r.target)<9){
   if(r.target.cross){
    if(p.cool>0||p.rest>0||p.slip>0||p.vault)return
    jumpBench(p,r.target.cross)
   }
   r.target=null;return
  }
  const q=waypoint(p,r.target)
  return heading(q.x-p.x,q.y-p.y)
 }
}
function burst(){
 if(!canRun())return
 const {me,players}=round
 if(me.cool>0||me.rest>0||me.slip>0||me.vault)return
 me.aim=steering()||heading(players.mouse.x-players.cat.x,players.mouse.y-players.cat.y)
 if(me.vault)return
 if(me===players.cat&&me.x>905&&me.x<1230&&me.y>222&&me.y<490&&me.aim.y*(356-me.y)>13){
  jumpBench(me,Math.sign(me.aim.y))
 }else launch(me)
 music.duck()
}
$('#burst').onpointerdown=e=>{e.preventDefault();burst()}
$('#burst').onclick=e=>{if(!e.detail)burst()}
function jumpBench(p,dir){
 round.pounced=true
 p.vault={age:0,from:p.y,to:dir>0?448:266}
 p.dash=p.slip=0
 p.cool=2.5
 sound.playClip('mouse_swish',1.1,.92)
}
function launch(p){
 const {dog,mouse,cat}=round.players
 if(p===cat&&p===round.me)round.pounced=true
 p.dash=p===dog? .56:.34
 p.cool=p===dog?4.8:p===mouse?3.3:p===round.me?2.5:round.hard?2.9:4.3
 sound.playClip(p===dog?'dog_air':'mouse_swish',1.12,p===mouse?1.24:.94)
}
function advanceRacer(p,dir,speed,dt){
 const {dog,cat,mouse}=round.players
 p.moving=false
 p.cool=Math.max(0,p.cool-dt)
 if(p.rest>0){p.rest-=dt;return}
 if(p.vault){
  const v=p.vault
  v.age+=dt
  p.y=mix(v.from,v.to,smooth(progress(v.age/.43)))
  if(v.age>=.43){p.vault=null;sound.playClip('dog_land',.95,1.1)}
  return
 }
 if(p.wind>0){
  p.wind-=dt
  if(p.wind<=0)launch(p)
  return
 }
 if(p.slip>0){
  dir=p.slide;speed=370*p.slip/.49;p.slip-=dt
 }else if(p.dash>0){
  dir=p.aim;speed=p===dog?582:624
  p.dash-=dt
  if(p.dash<=0){
   p.rest=p===dog? .91:p===cat? (p===round.me? .36:.68):.04
   sound.playClip(p===mouse?'mouse_land':'dog_land',1.03,p===cat?1.15:.93)
  }
 }else{
  if(round.practice&&p!==round.me&&(p!==dog||round.role==='cat'))speed*=.75
  else if(round.hard&&p!==round.me)speed*=p===dog?(round.role==='cat'?1.15:.85):1.12
  if(wet(p))speed*=.66
 }
 if(!dir)return
 if(p===mouse&&p.dash<=0&&p.slip<=0&&p.swift>round.time)speed*=1.68
 const x=p.x,y=p.y
 p.x=clamp(x+dir.x*speed*dt,72,1376)
 p.y=clamp(y+dir.y*speed*dt,143,1012)
 if(!clearWay({x,y},p,p.walls)){
  if(clearWay({x,y},{x:p.x,y},p.walls))p.y=y
  else{
   p.x=x
   if(!clearWay({x,y},p,p.walls))p.y=y
  }
 }
 const distance=Math.hypot(p.x-x,p.y-y)
 if(distance>.01){
  if(Math.abs(dir.x)>.08)p.dir=Math.sign(dir.x)
  p.step+=distance/89;p.moving=true
  p.motion={x:(p.x-x)/dt,y:(p.y-y)/dt}
 }
 if(speed>400&&wet(p)){
  p.slide=dir;p.slip=.49;p.dash=0;p.rest=0
  sound.playClip('mouse_skid',1.3,.74)
 }
}
function huntTarget(p,target,speed,dt){
 const {dog}=round.players
 if(p===dog&&round.ball&&gap(p,round.ball)<170)target=round.ball
 const aiReady=p.rest<=0&&p.slip<=0&&p.wind<=0&&p.dash<=0
 if(p===round.players.cat){
  if(round.hard){
   const ahead=predict(target,.34)
   if(!inFlowers(ahead)&&!inside(ahead,bench))target=ahead
  }else{
   // 普通难度保持短暂的追踪延迟，急转弯能骗过追兵。
   if(!p.trail||round.time>=p.trail.until)p.trail={x:target.x,y:target.y,until:round.time+.55}
   target=p.trail
  }
 }
 if(aiReady&&p.cool===0&&target!==round.ball&&gap(p,target)<(p===dog?278:205)&&clearWay(p,target,solid)){
  p.wind=p===dog? .59:round.hard? .46:.63
  p.aim=heading(target.x-p.x,target.y-p.y)
  if(p===dog)sound.playDogBark(false)
  else sound.playClip('trill',1,.85)
 }
 const q=waypoint(p,target)
 advanceRacer(p,heading(q.x-p.x,q.y-p.y),speed,dt)
}
// 撞倒、失去目标和被番茄击中都会打断蓄力，清掉旧方向和滑行。
function interrupt(p,rest){
 p.wind=p.dash=p.slip=0
 p.aim=null;p.moving=false;p.rest=rest
 p.cool=Math.max(p.cool,rest+.85)
}
function useGarden(r){
 const {me,players:{dog,mouse,cat}}=r
 const chaser=me===mouse?cat:dog
 if(inside(mouse,bench)){
  if(!(mouse.swift>r.time))sound.playClip('mouse_swish',1,1.36)
  mouse.swift=r.time+.83
 }
 const near=!r.impact&&gap(me,crate)<142
 const inRange=gap(chaser,crate)<408&&(chaser!==dog||r.time>=dogStart)
 if(near&&!r.atCrate&&inRange&&chaser.rest<=0&&!(r.refill>r.time)){
  r.shot={start:r.time,target:chaser}
  r.refill=r.time+6
  sound.playClip('wood',1.4,1.05)
 }
 r.atCrate=near
 if(r.shot&&r.time-r.shot.start>=.5){
  if(!r.impact&&!chaser.hasBall&&inRange){
   interrupt(chaser,1.55)
   chaser.splat=r.time+1.55
   sound.playClip('mouse_bite',1.35,.72)
  }
  r.shot=null
 }

}
function collide(r){
 const {cat,dog}=r.players
 const axis=gap(cat,dog)<1?{x:dog.dir,y:0}:heading(cat.x-dog.x,cat.y-dog.y)
 const push=(p,sign,other)=>{
  // 在障碍和边界旁向两侧弹开，留出足够的起身空间。
  const from={x:p.x,y:p.y}
  let best=from
  for(const angle of [0,.83,-.83,1.57,-1.57,2.33,-2.33]){
   const dx=axis.x*Math.cos(angle)-axis.y*Math.sin(angle)
   const dy=axis.y*Math.cos(angle)+axis.x*Math.sin(angle)
   const to={x:p.x+sign*dx*72,y:p.y+sign*dy*72}
   if(inside(to,[875,261,1260,429]))continue
   if(inside(to,[72,143,1376,1012])&&clearWay(p,to,solid)&&gap(to,other)>gap(best,other))best=to
  }
  return {from,to:best}
 }
 const fall=push(cat,1,dog)
 r.impact={age:0,cat:fall,dog:push(dog,-1,fall.to)}
 cat.dir=dog.dir=axis.x<0?-1:1
 interrupt(cat,1.75);interrupt(dog,2.14)
 r.shot=null
 music.duck()
 sound.playClip('dog_brake',1.1,.94)
 sound.playClip('mew',.83,1.3,.04)
 sound.playClip('dog_land',1.35,.78,.32)
}
function rebound(r,dt){
 const hit=r.impact
 hit.age+=dt
 const t=1-(1-progress(hit.age/.38))**2
 for(const id of ['cat','dog']){
  const {from,to}=hit[id],p=r.players[id]
  p.x=mix(from.x,to.x,t);p.y=mix(from.y,to.y,t)
 }
 if(hit.age>=1.72&&!r.winner)r.impact=null
}
// 独立试玩与主游戏的发现记录互不影响。
const catFindKey='nai:preview:yard:quiet-cat'
let catFound=false
function discoverCat(r){
 if(naiHost)r.firstFind=naiHost.host.quietCat()
 else{
  try{catFound=catFound||localStorage.getItem(catFindKey)==='1'}catch{}
  r.firstFind=!catFound
 }
 $('#status').textContent='绝密 · 闲庭信步'
 $('#score').textContent=r.firstFind?'首次发现':'已发现'
 $('#tip').textContent='奶鼠等了一路，也没等到那一扑。'
 if(!r.firstFind)return
 if(!naiHost){
  catFound=true
  try{localStorage.setItem(catFindKey,'1')}catch{}
 }
 sound.playClip('bell',1.08,1,.34)
 sound.playClip('bell',.9,1.5,.57)
}
function drawCatFind(r){
 if(r.t>=4.75)return
 const cat=r.players.cat
 const appear=smooth(progress(r.t/1.05)),fly=smooth(progress((r.t-3.55)/1.2))
 const y=cat.y<510?758:307
 const x=mix(mix(cat.x,724,appear),1310,fly)
 const h=mix(mix(cat.y-48,y,appear),-35,fly)
 const size=203*(.2+.8*appear)*(1-.72*fly)
 ctx.save()
 ctx.translate(x,h);ctx.rotate(-.13*Math.sin(r.t*3))
 ctx.globalAlpha=appear*(1-fly)
 ctx.shadowColor='#ffdc50';ctx.shadowBlur=19
 ctx.drawImage(charm,-size/2,-size/2,size,size)
 ctx.restore()
}
function finishYard(id){
 const r=round
 if(naiHost)naiHost.gameArea=null
 r.winner=id
 if(!r.practice&&id===r.role)naiHost?.host.challenge(null)
 if(!r.practice)naiHost?.host.chaseEnd(id===r.role?r.role:null,r.hard)
 $('main').classList.add('finished')
 const outcome={cat:'奶猫逮到小尾巴了！',mouse:'带着奶酪溜回家！',dog:'奶狗截住了奶猫！',timeout:hardSeconds+' 秒到了！'}
 phase('finish',id===r.role?'你赢了！':'追捕结束','用时 '+r.time.toFixed(1)+' 秒　·　奶酪 '+r.collected+'/'+cheeseCount)
 $('#score').textContent=outcome[id]
 music.set('finish')
 if(!r.practice&&id==='cat'&&r.role==='cat'&&!r.hard&&!r.pounced)discoverCat(r)
 if(r.practice){
  $('#status').textContent=id===r.role?'练习成功！':'练习结束'
  $('#again').textContent='正式挑战'
  $('#tip').textContent='本局练习不计图鉴或隐藏奖励。'
 }
 if(naiHost){
  const coach=naiHost.host.coach
  const count=coach.result('yard:'+r.role+':'+r.hard,id===r.role,r.practice)
  const steps=r.role==='mouse'?
   [id==='timeout'?'先认准下一片奶酪':'看到红线，向侧面移动','钻进花丛，等奶猫走开','冲刺捡奶酪，集齐回左下角']:
   [id==='dog'?'奶狗蓄力时向侧面躲':'先绕到奶酪前面','跟着奶鼠转向，贴近再飞扑','扑空后绕开奶狗再追']
  coach.offer($('footer'),count,r.role,steps,()=>replayRole(true))
 }
 if(id==='dog')sound.playDogBark()
 else sound.playClip(id==='cat'?'mew':id==='mouse'?'mouse_happy':'mouse_sigh')
}
function updateYard(dt){
 const r=round,{mouse,cat,dog}=r.players
 r.t+=dt
 if(r.impact)rebound(r,dt)
 if(!canRun())return
 const input=steering(),asCat=r.role==='cat'
 if(r.phase==='readyRun'){
  if(!input&&!r.me.dash&&!r.me.vault)return
  naiHost?.startChallenge('yard')
  phase('race','','')
  music.level(.79)
 }
 const beat=Math.floor(r.time*6)
 r.time+=dt
 if(!r.practice&&r.hard&&r.time>=hardSeconds-1e-8){
  r.time=hardSeconds
  return finishYard('timeout')
 }
 advanceRacer(r.me,input,asCat?157:153,dt)
 if(r.me.moving&&Math.floor(r.time*6)!==beat)sound.playClip(asCat?'dog_front':'mouse_toe',.5,1.21)
 useGarden(r)
 const hidden=inFlowers(mouse)
 if(asCat){
  advanceRacer(mouse,evade(r,mouse,cat),142,dt)
 }else if(hidden){
  searchBush(cat,dog,dt)
 }else{
  cat.search=0
  if(inside(mouse,bench)){cat.trail=null;advanceRacer(cat,null,0,dt)}
  else huntTarget(cat,mouse,139,dt)
 }
 const concealed=inFlowers(mouse)
 if(concealed&&!r.inBush)sound.playClip('fur',1.45,.83)
 r.inBush=concealed
 if(dog.rest<=0)dog.hasBall=false
 if(r.time>dogStart){
  if(cat.vault)advanceRacer(dog,null,0,dt)
  else huntTarget(dog,cat,128,dt)
 }
 if(r.ball&&dog.rest<=0&&gap(dog,r.ball)<58){
  r.ball=null;dog.hasBall=true;dog.rest=3.4;dog.dash=dog.wind=dog.slip=0
  sound.playClip('dog_catch',1.4)
 }
 if(r.cheese&&gap(r.cheese,mouse)<57){
  r.collected++
  if(r.collected<cheeseCount)spawnCheese(r)
  else r.cheese=null
  sound.playClip('mouse_bite',1.1);sound.playClip('bell',.82,1.26,.09)
 }
 if(!concealed&&!inside(mouse,bench)&&!cat.vault&&cat.rest<=.36&&gap(cat,mouse)<53&&!crossesFlowers(cat,mouse))return finishYard('cat')
 if(!r.cheese&&gap(mouse,den)<73)return finishYard('mouse')
 if(!r.impact&&!cat.vault&&gap(cat,dog)<70&&!crossesFlowers(cat,dog)&&dog.rest<=0&&cat.rest<=.36){
  collide(r)
  if(asCat)return finishYard('dog')
 }
 const set=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text}
 set('#score',yardScore(r))
 const event=r.impact?'撞成一团！':r.me.slip>0?'脚底打滑！':r.me.vault?'飞越长椅！':r.target?.cross&&gap(r.me,r.target)<9?'等飞扑恢复…':concealed?(asCat?'奶鼠藏起来了':'藏好了 · 奶猫在搜寻'):
  r.shot?'番茄出击！':(asCat?dog:cat).splat>r.time?'番茄击中追兵！':mouse.swift>r.time?'钻椅加速！':dog.wind>0?'小心奶狗冲刺！':cat.wind>0?'奶猫要扑了！':dog.hasBall?'奶狗在玩球':''
 set('#status',event||(asCat?'奶猫 · 抓住奶鼠':'奶鼠 · 躲开奶猫'))
 set('#tip',!r.cheese?(asCat?'快去拦住左下角的鼠洞！':'奶酪齐了，快回左下角的鼠洞！'):asCat?'点长椅翻过去，追兵靠近时碰果箱，别让奶狗追上。':'钻椅加速，追兵靠近时碰果箱，躲进花丛避开奶猫。')
 const cd=r.me.cool
 if($('#burst').getAttribute('aria-disabled')!==String(cd>0))$('#burst').setAttribute('aria-disabled',String(cd>0))
 set('#burst',cd>0?(Math.ceil(cd*10)/10).toFixed(1)+' 秒':asCat?'飞扑':'冲刺')
}
function circleMark(p,radius,color){
 ctx.beginPath();ctx.arc(p.x,p.y,radius,0,Math.PI*2)
 ctx.lineWidth=6;ctx.strokeStyle=color;ctx.stroke()
}
function drawRacer(id,p){
 const r=round,mouse=id==='mouse',dog=id==='dog',right=p.dir>0
 const w=(mouse?101:dog?119:112)*(canvas.clientWidth<500?1.16:1)*(.92+p.y*.00013)
 const happy=r.winner===id
 if(mouse&&inFlowers(p)&&p!==r.me&&!r.winner)return
 if(!mouse&&r.impact){drawCrash(p,dog,w,r.impact.age);return}
 const jump=p.vault?94*Math.sin(Math.PI*p.vault.age/.43):happy?Math.abs(Math.sin(r.t*6))*19:p.dash>0?Math.sin(Math.PI*p.dash/(dog? .56:.34))*30:0
 const b=p.y-jump-(p.moving?4*Math.abs(Math.sin(p.step*Math.PI)):0)
 shade(p.x,p.y,w*.51)
 if(p===r.me||happy){
  ctx.save();ctx.translate(p.x,p.y);ctx.scale(1,.41)
  circleMark({x:0,y:0},w*.56,happy?'#ffda4e':'white')
  ctx.restore()
 }
 if(p.wind>0&&!r.winner&&p.rest<=0){
  ctx.save();ctx.translate(p.x,p.y);ctx.rotate(Math.atan2(p.aim.y,p.aim.x))
  ctx.fillStyle='#ff483d88';ctx.fillRect(0,-25,dog?326:212,50)
  ctx.setLineDash([19,12]);ctx.strokeStyle='#fffbdf';ctx.lineWidth=5
  ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(dog?326:212,0);ctx.stroke();ctx.restore()
 }
 ctx.save()
 if(mouse&&inside(p,bench)&&p.y>360){
  ctx.beginPath();ctx.rect(0,0,1448,1086);ctx.rect(913,279,307,80)
  ctx.clip('evenodd')
 }
 if(mouse&&(inFlowers(p)||inside(p,bench)))ctx.globalAlpha=.52
 const run=dog?dogRun:mouse?runner:sprint
 const stride=p.step%1
 const count=dog?9:mouse?8:6
 if(happy)stamp(dog?dogBall:mouse?snack:catAct,mouse?3:6,p.x,b,w)
 else if(r.winner)stamp(dog?dogBall:mouse?surprised:catAct,mouse?4:7,p.x,b,w)
 else if(p.splat>r.time){
  const t=1.55-(p.splat-r.time)
  const size=w*1.12
  ctx.translate(p.x,b-13*Math.sin(Math.PI*progress(t/.2)))
  if(!right)ctx.scale(-1,1)
  const cell=splatArt.naturalHeight
  ctx.drawImage(splatArt,dog?cell:0,0,cell,cell,-size/2,-size*.9,size,size)
 }
 else if(dog&&p.rest>0){
  if(p.hasBall)stamp(dogBall,6,p.x,b,w)
  else crashPose(8,p.x,b,w,!right)
 }
 else if(p.vault)stamp(sprint,7,p.x,b,w,right)
 else if(mouse&&p.slip>0)stamp(surprised,4,p.x,b,w)
 else if(id==='cat'&&(p.dash>0||p.rest>0||p.slip>0))stamp(sprint,p.dash>0?7:8,p.x,b,w,right)
 else if(!p.moving)stamp(dog?dogBall:mouse?surprised:sprint,dog?0:mouse?0:6,p.x,b+1.7*Math.sin(r.t*4),w,dog?!right:right)
 else stamp(run,Math.floor(stride*count),p.x,b,w,dog?!right:right)
 ctx.restore()
 if(p.slip>0&&!r.winner){
  ctx.save();ctx.translate(p.x,p.y);ctx.scale(1,.5)
  circleMark({x:0,y:0},75-65*p.slip,'#e2faffad')
  ctx.restore()
 }
 if(p===r.me&&!r.winner){
  ctx.fillStyle='#fff';ctx.shadowColor='#523510';ctx.shadowBlur=5
  ctx.beginPath();ctx.moveTo(p.x-16,b-w-24);ctx.lineTo(p.x+16,b-w-24);ctx.lineTo(p.x,b-w-4);ctx.fill()
  ctx.shadowBlur=0
 }
}
// 新动作图的九个格子以实际脚底对齐，防止滚翻时截到邻格的耳朵。
function crashPose(i,x,y,w,mirror){
 const sx=[0,426,817,0,435,822,0,414,846][i],sy=i<3?0:i<6?389:797
 const sw=[426,391,437,435,387,432,414,432,408][i]
 const h=[351,347,335,746,763,754,1170,1151,1191][i]-sy
 ctx.save();ctx.translate(x,y);ctx.scale((mirror?-1:1)*w/418,w/418)
 const ratio=crashArt.naturalWidth/1254
 ctx.drawImage(crashArt,sx*ratio,sy*ratio,sw*ratio,h*ratio,-sw/2,-h,sw,h)
 ctx.restore()
}
function drawCrash(p,dog,w,t){
 const i=dog?(t<.1?5:t<.34?6:t<1.24?7:8):(t<.12?0:t<.34?1:t<.76?2:t<1.31?3:4)
 const hop=Math.sin(Math.PI*progress(t/.36))*(dog?37:55)
 shade(p.x,p.y,w*.46)
 crashPose(i,p.x,p.y-hop,w,p.dir<0)
 if(t<.3||t>1.4)return
 ctx.fillStyle='#fff6ab'
 for(let n=0;n<3;n++){
  const a=t*8+n*2.094
  ctx.beginPath();ctx.arc(p.x+36*Math.cos(a),p.y-w*.78+10*Math.sin(a),7,0,Math.PI*2);ctx.fill()
 }
}
function drawGarden(r){
 const mouse=r.role==='mouse'
 if(!r.role||r.phase==='readyRun'){
  ctx.font='bold 39px system-ui';ctx.textAlign='center'
  for(const [x,y,label] of [[360,247,'弹番茄'],[1065,205,mouse?'钻椅加速':r.role?'飞越长椅':'钻或跳'],[360,894,'藏奶鼠']]){
   ctx.fillStyle='#1c382adb';ctx.beginPath();ctx.roundRect(x-106,y-45,212,62,26);ctx.fill()
   ctx.fillStyle='#fffadc';ctx.fillText(label,x,y)
  }
 }
 if(r.shot){
  const t=progress((r.time-r.shot.start)/.5),p=r.shot.target
  if(t<1)tomato(mix(crate.x,p.x,t),mix(308,p.y-73,t)-120*Math.sin(Math.PI*t),72,t*6)
 }
 if(r.inBush){
  ctx.fillStyle='#ffc6bc'
  for(let i=0;i<11;i++){
   const a=i*2.4,d=180+24*Math.sin(r.time*7+i)
   ctx.beginPath();ctx.ellipse(flowers.x+Math.cos(a)*d,flowers.y+Math.sin(a)*d*.64-23,12,7,a+r.time,0,Math.PI*2);ctx.fill()
  }
 }
}
function drawYard(){
 const r=round
 ctx.save();ctx.scale(view/1448,H/1086)
 ctx.drawImage(garden,0,0,1448,1086)
 if(r.target&&!r.winner)circleMark(r.target,18,'#ffffffbb')
 if(!r.cheese)circleMark(den,51+6*Math.sin(r.t*6),'#ffea7f')
 if(r.cheese){
  const q=r.cheese
  const age=r.time-r.appeared
  if(age<.72)circleMark(q,51+age*50,'rgba(255,247,148,'+(1-age/.72)+')')
  shade(q.x,q.y,43)
  ctx.shadowColor='#fff7ad';ctx.shadowBlur=8
  stamp(snack,8,q.x,q.y-4+5*Math.sin(r.t*4),112)
  ctx.shadowBlur=0
 }
 if(r.ball){
  shade(r.ball.x,r.ball.y,33)
  stamp(dogBall,8,r.ball.x,r.ball.y,98)
 }
 const order=Object.entries(r.players).sort((a,b)=>a[1].y-b[1].y)
 for(const [id,p] of order)if(id!==r.winner)drawRacer(id,p)
 if(r.players[r.winner])drawRacer(r.winner,r.players[r.winner])
 if(!r.winner)drawGarden(r)
 if(r.firstFind)drawCatFind(r)
 ctx.restore()
}
