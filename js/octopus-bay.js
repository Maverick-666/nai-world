// 与八腕试模共用模型。沙面坐标绕画面中心，腕足路径相对身体。
function startBay({canvas,viewportObserver,pose,at,ease,mix,add,sub,mul,draw}){
  const {max,min,sin,cos,PI,hypot,exp,pow}=Math
  const fx=$('fx'),ctx=fx.getContext('2d')
  const limit=(n,r)=>min(r,max(-r,n))
  const pulse=(t,a,b,c,d)=>ease(t,a,b)-ease(t,c,d)
  let t=0,last=0,width,scale,base,w,h
  let center=[-.85,0,0],lower=pose(0,0,0),lookX=0,lookY=0,focus,drag,walk,meal,touch
  let jet,ripple,bubbles,pats=[],ordinaryJets=0,tool='hand'
  const {wake,adjust,cue,music,stopMusic,dispose}=createBayAudio()
  const sand=[]
  // 背景和碰撞共用浅湾坐标。旋转手机只改变取景宽度。
  const edge=24,bank=edge-2.65
  const bay=$('bay'),locate=$('locate'),seek=$('seek')
  let game,camera=center[0],following=true,panLimit,search,previousSpot
  const sites=[
    {x:-15.85,z:.85,name:'陶罐旁',color:[.83,.70,.54]},
    {x:-7.45,z:-1.3,name:'浅沙滩',color:[.83,.77,.63]},
    {x:.94,z:-1.3,name:'贝壳湾',color:[.78,.69,.56]},
    {x:14.25,z:.19,name:'拱门下',color:[.74,.68,.55]}
  ]
  // 月光和珊瑚旁的浮游微光共用一张小画布。只在首次入夜绘制，随海床一起平移。
  let moonlight
  function night(on){
    if(!on||moonlight)return
    moonlight=document.createElement('canvas')
    moonlight.id='moonlight'
    moonlight.setAttribute('aria-hidden','true')
    moonlight.width=1440;moonlight.height=480
    const g=moonlight.getContext('2d')
    function glow(x,y,r,color){
      const light=g.createRadialGradient(x,y,0,x,y,r)
      light.addColorStop(0,color)
      light.addColorStop(1,'transparent')
      g.fillStyle=light
      g.fillRect(x-r,y-r,2*r,2*r)
    }
    for(const x of [305,695,1190])glow(x,92,223,'#71eaff70')
    for(const [x,y] of [[105,297],[397,254],[577,282],[873,304],[988,231],[1338,304]]){
      glow(x,y,86,'#37d9ed48')
      for(let i=0;i<15;i++){
        const u=x+57*sin(37*i+x),v=y-65*sin(i*4+y)-i*3
        glow(u,v,4+i%6,'#42ffef99')
        glow(u,v,1+i%3,'#cbfffe')
      }
    }
    bay.append(moonlight)
    sizeMoonlight()
    pan(camera)
  }
  function sizeMoonlight(){
    moonlight.style.width=2*edge*scale+'px'
    moonlight.style.height=max(h,2*edge*scale/3)+'px'
  }
  function pan(x){
    camera=limit(x,panLimit)
    const offset=(edge+camera)*scale-w/2
    bay.style.backgroundPosition=-offset+'px bottom'
    if(moonlight)moonlight.style.transform='translateX('+(-offset)+'px)'
  }
  function scrollToX(x){
    following=false
    pan(x)
  }
  canvas.onwheel=e=>{
    if(game||e.ctrlKey||search?.cover||search?.end)return
    const dx=e.deltaX||e.shiftKey&&e.deltaY
    if(dx){e.preventDefault();scrollToX(camera+dx/scale)}
  }
  locate.onclick=()=>{
    if(search)feedback('听到动静了，去「'+search.site.name+'」看看。留心沙地上的眼睛。')
  }
  function follow(dt){
    if(!following)return
    const lead=(pot||passage)&&walk?limit((pot?jarX:archX)-center[0],width*.27):0
    const x=limit(center[0]+lead,panLimit)
    const next=camera+limit((x-camera)*(1-exp(-dt*5)),1.25*width*dt)
    if(x!==camera)pan(Math.abs(next-x)<.006?x:next)
  }
  const keys={'罐子里有人':'jar','穿过珊瑚门':'arch','双腕还珠':'pearl','接不住啦':'catch','椰壳搬家':'egg_home','我明明藏好了':'egg_hide'}
  const found=new Set(Object.keys(keys).filter(name=>naiHost.host.unlocked(keys[name])))
  const metric=key=>naiHost.host.bay?.event(key)
  function stamp(name){
    if(keys[name]!=='catch')metric(keys[name])
    if(found.has(name))return
    found.add(name)
    naiHost.host.discover(keys[name])
  }
  const hint=$('hint'),seenKey='nai:octopus:tips:v1'
  let reminder,pinned=naiHost.host.pinned,tipId='',tipText='',seen=new Set()
  try{
    seen=new Set(JSON.parse(localStorage.getItem(seenKey)||'[]'))
  }catch{}
  function renderTip(){
    clearTimeout(reminder)
    if(!pinned&&(!tipId||seen.has(tipId))){
      hint.textContent=''
      return
    }
    hint.textContent=tipText
    if(tipId&&!seen.has(tipId)){
      seen.add(tipId)
      try{localStorage.setItem(seenKey,JSON.stringify([...seen]))}catch{}
    }
    if(!pinned)reminder=setTimeout(()=>{hint.textContent=''},3600)
  }
  function tip(id='',text=''){
    if(tipId===id&&tipText===text)return
    tipId=id;tipText=text
    renderTip()
  }
  // 主动求助和结果反馈不消耗教学提示，结束后恢复当前操作。
  function feedback(text){
    clearTimeout(reminder)
    hint.textContent=text
    reminder=setTimeout(renderTip,3600)
  }
  function setPinned(on){
    pinned=on
    renderTip()
  }
  let backdrop=reef
  bay.style.backgroundImage='url('+reef.src+')'
  // 首帧用轻量海床，等角色可玩后再按视口补清晰图。
  function sharpen(){
    if(navigator.connection?.saveData)return
    const img=new Image()
    naiHost.images.add(img)
    img.fetchPriority='low'
    img.src='../assets/images/panorama/octopus-bay'+(w<640||naiHost.light?'-small':'')+'.webp'
    img.decode().then(()=>{
      if(!naiHost.frame.isConnected)return
      backdrop=img
      bay.style.backgroundImage='url('+img.src+')'
    }).catch(()=>{})
  }

  function layout(){
    drag=null
    w=canvas.clientWidth;h=canvas.clientHeight
    width=game?Math.max(14.6,12*w/h):Math.max(14.6,12*w/h)/naiHost.zoom
    scale=w/width;base=h*.775
    panLimit=edge-width/2
    bay.style.backgroundSize=2*edge*scale+'px '+max(h,2*edge*scale/3)+'px'
    pan(camera)
    if(moonlight)sizeMoonlight()
    if(fx.width!==canvas.width)fx.width=canvas.width
    if(fx.height!==canvas.height)fx.height=canvas.height
    ctx.setTransform(fx.width/w,0,0,fx.height/h,0,0)
  }
  const observer=new ResizeObserver(layout)
  observer.observe(canvas)
  layout()
  const project=([x,y,z])=>[w/2+(x-camera)*scale,base+(.3*z-.954*y)*scale]
  const floor=([x,y])=>[camera+(x-w/2)/scale,0,(y-base)/(.3*scale)]
  function status(label){
    if($('status').textContent!==label)$('status').textContent=label
  }
  function changeTool(key){
    const id=key==='secondary'?'bait':'hand'
    if(search||passage||game){
      naiHost.host.select(tool==='hand'?'primary':'secondary')
      return
    }
    if(tool===id)return
    if(pearl)finishPearl()
    tool=id
    shellHint()
  }

  // 朝向和行进方向分开。每条腕沿沙地有自己的落点序列，推进侧先撑住再伸长。
  const rest=pose(0,0,0)
  let leanWalk=0,dipWalk=0
  function go(point,stop=false){
    following=true
    const end=stop?center:[limit(point[0],bank-3.86),0,limit(point[2],1.38)]
    const delta=sub(end,center),distance=hypot(...delta)
    if(distance<.06&&!stop){walk=null;return}
    const dir=stop?walk.dir:mul(delta,1/distance),effort=min(1,distance/1.6)
    const arms=rest.map((path,i)=>{
      const [x,,z]=path[3]
      const facing=(x*dir[0]+z*dir[2])/hypot(x,z)
      const plants=[]
      let anchor=0
      while(anchor<distance){
        // 腕腹贴地时支点不动。各腕单独决定何时揭起、跨多远再落下。
        const variation=sin(i*4.1+plants.length*2.42+x)
        const span=min(distance-anchor,1.77+.44*variation+.14*facing)
        const next=distance-anchor-span<.45?distance:anchor+span
        const mid=(anchor+next)/2+.39-.86*facing*effort+.31*variation
        const start=max(0,min(distance+.15,mid-.57))
        const stop=min(distance+1.08,start+1.14+.17*cos(i*3.7+anchor))
        plants.push({start,stop,anchor,next})
        anchor=next
      }
      return {facing,plants}
    })
    walk={start:t+(first&&!walk ? .43 : 0),origin:center,dir,distance,effort,arms,speed:2.27+2.05*ease(distance,5,22),
      previous:walk?lower:null}
  }

  function crawl(){
    const {start,origin,dir,distance,effort,arms,previous,speed}=walk
    const clock=max(0,(t-start)*speed)
    // 起步时先探腕，身体连续滑过各个支点，抵达后腕尖晚一点收回。
    const ramp=min(.43,distance*.46)
    const run=max(0,min(distance+2*ramp,clock-.1))
    const coast=min(run,distance+2*ramp-run)
    const travel=coast<2*ramp?coast*coast/(4*ramp):coast-ramp
    const d=run<distance/2+ramp?travel:distance-travel
    // 两次推进的持续时间略有差异，两端的速度和偏移都归零。
    const surge=.083*sin(d*3.8)+.055*sin(d*2.65)
    const s=d+surge*ease(min(d,distance-d),0,.76)
    center=add(origin,mul(dir,s))
    const active=effort*pulse(clock,0,.63,max(.64,distance-.16),distance+1.35)
    const paths=pose(t,0,0,active)
    let thrust=0
    const feet=first?[]:null
    paths.forEach((path,i)=>{
      const {plants,facing}=arms[i]
      let offset=-s
      for(const step of plants){
        offset+=(step.next-step.anchor)*ease(clock,step.start,step.stop)
      }
      // 搬壳沿用爬行的沙地落点。支撑期抵消身体位移，抬腕后才换到下一个落点。
      if(feet){
        let wave=0
        for(const step of plants){
          const p=ease(clock,step.start,step.stop)
          wave+=sin(PI*p)
          if(!step.landed&&p===1&&effort>.35&&i>=2&&i<=5){
            step.landed=true
            cue('carry')
            sand.push({start:t,p:add(center,lower[i].at(-2)),side:i%2?1:-1})
          }
        }
        feet.push({offset,lift:wave*effort})
        return
      }
      const strain=offset*facing
      const side=i%2?1:-1
      const drive=max(0,-facing)*max(0,strain)
      thrust+=drive
      // 依次旋转末端短节松开卷尖，抬腕波从根部传向腕尖。
      let dx=0,dz=0,px=path[0][0],pz=path[0][2]
      const radial=Math.atan2(path[3][2],path[3][0])
      const stretch=active*(.18+.23*Math.abs(facing)+.19*max(0,strain))
      const margin=edge-.26
      let angle=radial
      for(let j=1;j<path.length;j++){
        const p=path[j],u=j/(path.length-1)
        const vx=p[0]-px,vz=p[2]-pz
        px=p[0];pz=p[2]
        const turn=Math.atan2(vz,vx)-angle
        angle+=Math.atan2(sin(turn),cos(turn))
        let wave=0
        for(const step of plants){
          const phase=ease(clock-.27*(u-.55),step.start,step.stop)
          wave=max(wave,sin(PI*phase))
        }
        const tip=ease(u,.55,1)
        const release=ease(u,.55,.96)*min(.88,stretch+.21*wave*effort)
        const arc=angle+(radial-angle)*release
        const length=hypot(vx,vz)
        dx+=length*cos(arc)-vx
        dz+=length*sin(arc)-vz
        const contact=ease(u,.03,.54)
        const buckle=effort*wave*sin(PI*u)*(1-tip)
        const shift=offset*contact-.16*ease(u,.57,.89)*wave*effort
        p[0]+=dx+dir[0]*shift+side*.18*buckle
        p[2]+=dz+dir[2]*shift+(i<2||i>5?-1:1)*.31*buckle
        // 靠近边界时腕尖向上卷，保留可触摸的余量。
        const edge=max(0,Math.abs(p[0]+center[0])-margin+.58)
        const fold=edge-.58*Math.tanh(edge/.58)
        p[0]-=Math.sign(p[0]+center[0])*fold
        p[3]*=1-limit(.14*strain,.17)*sin(PI*u)
        p[1]=max(.012,.83*p[3],p[1]-.10*strain*sin(PI*u)
          +.10*tip*active*sin(i+clock*2.6-u*5))+.73*fold
          +effort*wave*(.42*sin(PI*u)+(.44+.16*cos(i*4))*tip)
        if(previous&&clock<.52){
          const q=previous[i][j],v=ease(clock,0,.52)
          for(let k=0;k<4;k++)p[k]=q[k]+(p[k]-q[k])*v
        }
      }
      for(const step of plants){
        if(step.landed||clock<step.stop||effort<=.35||facing>.45)continue
        step.landed=true
        cue('sand')
        sand.push({start:t,p:add(center,at(path,.62)),side})
      }
    })
    if(clock>=distance+(feet?1.76:1.36))walk=null
    if(feet&&walk)return {paths,feet,dir,clock,distance,previous}
    return {paths,bob:active*(-.19+.065*thrust),sway:dir[0]*active*(.21-.052*thrust)}
  }

  // 距离按腕的整段轮廓算，允许在细尖附近点按。
  function nearest(paths,point,screen){
    let best={distance:Infinity}
    paths.forEach((path,i)=>{
      for(let j=10;j<=39;j++){
        const p=at(path,j/40)
        const [x,y]=screen?project(add(center,p)):[p[0],p[2]]
        const distance=hypot(x-point[0],y-point[1])/(screen?scale:1)-p[3]
        if(distance<best.distance)best={i,u:j/40,distance}
      }
    })
    return best
  }
  function hit(point){
    const [x,y]=project(center),dx=(point[0]-x)/scale,dy=(y-point[1])/scale
    if(hypot(dx/1.22,(dy-1.57)/1.55)<1||hypot(dx/1.22,(dy-.58)/.65)<1)return {i:-1}
    const arm=nearest(lower,point,true)
    return arm.distance<max(.13,9/scale)?arm:null
  }
  // 离沙时以外套膜领向，八腕分批向身后收拢。触沙后才交还日常操作。
  function jetAway(age){
    const {origin,end,dir,arms,shell}=jet
    if(age>=.17&&!jet.fired){
      jet.fired=true;cue('jet')
      if(shell)cue('knock')
    }
    if(search&&age>=.4&&!jet.splashed){jet.splashed=true;cue('splat')}
    const burst=ease(age,.17,.65)
    const glide=ease(age,.36,1.24)
    const travel=search?ease(age,.29,1.03):.78*burst+.22*glide
    center=mix(origin,end,travel)
    // 壳内受惊直接接上喷射。靠出口的半边先抬高，另一边尚在壳内时就出墨。
    const rise=ease(age,0,.34)
    const lift=shell?(shell.lift*(1-rise)+1.76*rise+.21*sin(PI*rise))*(1-ease(age,.63,1.38)):
      1.52*pulse(age,.155,.61,.66,1.38)+(jet.jar?.lift||0)*(1-rise)
    const tilt=dir*(1.03*pulse(age,.17,.55,.66,1.31)-.075*pulse(age,1.27,1.41,1.46,1.7))
      +(shell?shell.tilt*(1-rise)+dir*.49*pulse(age,0,.21,.23,.52):0)+(jet.jar?.tilt||0)*(1-rise)
    const paths=pose(t,0,0)
    const drift=1-ease(age,0,.29)
    const brace=pulse(age,0,.15,.17,.43)
    paths.forEach((path,i)=>{
      const side=i%2?1:-1
      const front=i>=2&&i<=5?1:-1
      const lane=(i>=4?1:.42)*front
      const lag=.025*((i*3)%5)
      const spread=.76+lag+(side===dir?0:.105)
      const length=3.38+.23*(i%4)+.24*front
      const settle=ease(age,spread,1.44+lag)
      path.forEach((p,j)=>{
        const u=j/(path.length-1)
        const fold=pulse(age,.05+.205*u+lag,.37+.29*u+lag,spread+.11*u,1.31+.27*u+lag)
        const tail=sin(8*u-9*age+i*.67)
        // 腕根跟随身体升高，末端晚离沙、晚展开，保留每条腕的前后层次。
        const x=dir*(.27*(1-u)-length*u-.46*sin(PI*u))
        const y=.64+lift*(1-.42*u)-.39*sin(PI*u)+.21*tail*u+side*(.19+.105*u)
        const z=lane*(.13+1.25*u)+side*.09+.14*tail*u
        const tuck=brace*(1-u*.28)
        const free=1-ease(u,.03,.72)
        p[0]*=1-.13*tuck
        p[1]+=lift*free+.17*tuck*u
        p[2]*=1-.16*tuck
        const joint=mix(p,[x,y,z],fold)
        // 迎向水流的一侧绕过身体收回，避免腕尖突然缩进腹下。
        if(side===dir)joint[2]+=front*1.6*sin(PI*fold)*u
        joint[1]+=sin(PI*settle)*.34*u
        joint[1]=max(.83*p[3],joint[1])
        let v
        if(shell){
          // 从当前搭在壳上的姿势直接收束成流线，不能中途混入平铺在沙上的姿势。
          const delay=(side===dir?0:.075)+lag*.53
          const release=ease(age,delay+.038*u,.33+delay+.11*u)
          const start=arms[i][j].slice()
          // 完全合壳时先顺着壳内壁提腕，再向外散开。
          const clear=shell.closed?ease(age,.18,.39):1
          start[1]+=rise*(1.76-shell.lift)*(1-u*clear)
          const trail=mix([x*(.31+.69*clear),y+1.26*u,z],joint,ease(age,.5,.83))
          v=mix(start,trail,release)
          v[1]+=u*sin(PI*release)*(shell.closed ? .75 : 1.18)
          v[2]+=front*.69*u*sin(PI*release)*clear
        }else if(jet.jar){
          // 急退时先把腕从口沿拔出，再顺着水流向身后伸，不经过沙地待机姿势。
          const release=ease(age,lag+.035*u,.31+lag+.14*u)
          const trail=mix([x,y,z],joint,ease(age,.45,.78))
          v=mix(arms[i][j],trail,release)
          v[1]+=.48*u*sin(PI*release)
        }else v=mix(joint,arms[i][j],drift)
        path[j]=[...v,p[3]*(1-.085*fold)]
      })
    })
    if(!search&&age>=1.31&&!jet.landed){
      jet.landed=true
      for(const i of [2,3,4,5])sand.push({start:t,p:add(center,at(paths[i],.44)),side:i%2?1:-1})
      cue('land')
    }
    const pot=jet.jar&&age<.34?jarMask(sub(rimPoint(),center),jet.jar.squeeze*(1-rise),.56+.44*rise):null
    return {paths,lift,tilt,pot}
  }

  // 从支点起逐节卷腕，保留每段长度。越靠近尖端，转过的角度越大。
  function roll(path,from,bend,turn){
    const n=path.length-1,start=Math.floor(n*from)
    let prev=path[start]
    for(let j=start+1;j<=n;j++){
      const p=path[j],d=sub(p,prev),u=(j-start)/(n-start)
      const pitch=Math.atan2(d[1],hypot(d[0],d[2]))+bend*u*u
      const yaw=Math.atan2(d[2],d[0])+turn*u
      const length=hypot(...d)
      prev=p
      const v=add(path[j-1],mul([cos(pitch)*cos(yaw),sin(pitch),cos(pitch)*sin(yaw)],length))
      path[j]=[v[0],max(.83*p[3],v[1]),v[2],p[3]]
    }
  }

  // 大部分腕足始终贴沙。玩家接手时渐隐，恢复后从当前时刻继续。
  const order=[5,2,7,4,3,6,0,1]
  let quiet=1
  function idle(paths,dt,busy){
    quiet=max(0,min(1,quiet+dt*(busy?-4.8:1.7)))
    if(!quiet)return
    const slot=Math.floor(t/1.94)
    for(let s=max(0,slot-1);s<=slot;s++){
      const i=order[s%8],age=t-1.94*s,side=i%2?1:-1
      if(age>2.6)continue
      const lift=pulse(age,.17,.89,1.11,2.59)
      const coil=pulse(age,.39,1.24,1.47,2.19)
      const sweep=sin(PI*ease(age,.08,2.56))
      const bend=(.72+.24*cos(s*3))*lift+1.47*coil
      roll(paths[i],i<4?.46:.53,quiet*bend,quiet*side*sweep*(.93*sin(age*2.3+s)-.35))
    }
  }

  function startle(){
    pats=pats.filter(v=>t-v<1.6)
    pats.push(t)
    if(pats.length<4)return false
    const dir=center[0]>0?-1:1
    metric('ink')
    jet={start:t,origin:center,end:[center[0]+dir*5.3,0,first ? .56 : -1],dir,
      arms:lower,squash:touch?.amount||0}
    if(first){
      setDown()
      spill(.09)
      jet.shell={side:first,closed:stage==='hide',lid,lift:seatLift,tilt:seatTilt,height:seatHeight,initial:busy()?shellPose:null}
      first=lid=reach=0
    }
    pats=[];touch=walk=meal=null
    if(pearl)finishPearl()
    stageTo('')
    following=true
    // 连续两次普通逃跑后，下次一定朝镜头喷墨。
    if(ordinaryJets>=2||Math.random()<.5){
      ordinaryJets=0
      startSearch()
    }else ordinaryJets++
    return true
  }
  function respond(paths){
    const {i,start,u,offset}=touch,age=t-start
    const held=i>=0&&drag?.grab===touch
    if(!held)touch.release??=t
    const release=t-(touch.release??t)
    const squash=i<0?max(pulse(age,0,.14,.23,.67),touch.initial*(1-ease(age,0,.14))):0
    if(i===-1){
      touch.amount=squash
      paths.forEach((path,n)=>path.forEach((p,j)=>{
        const a=j/(path.length-1),lag=.13*(n%3)+.11*a
        const v=a*a*pulse(age-lag,0,.18,.21,.51)
        p[0]*=1-.12*v;p[1]+=(.26+.11*sin(n*3))*v;p[2]*=1-.13*v
      }))
    }else{
      const path=paths[i],side=i%2?1:-1
      const grip=ease(age,0,.09)*(1-ease(release,.03,.51))
      const curl=pulse(age,0,.28,.31,.62)
      const wrap=ease(age,.08,.37)*(1-ease(release,.06,.48))
      // 轻点从触点向腕尖传递。按住后让吸盘贴着手指，松手时腕尖最后落沙。
      const bend=wrap*(1.98+.19*sin(age*5))+.94*curl
      roll(path,max(.46,min(.71,u)),bend,side*(-.81*wrap+.23*curl))
      const anchor=at(path,u)
      const dx=touch.hit[0]-anchor[0]+offset[0]
      const dy=touch.hit[1]-anchor[1]+offset[1]+.315*(anchor[2]-touch.hit[2])
      path.forEach((p,j)=>{
        const a=j/(path.length-1),dist=Math.abs(a-u)
        const weight=ease(a,.05,u)*(1-.26*ease(dist,.1,.7))
        const wave=pulse(age-.27*dist,0,.13,.19,.65)
        const free=ease(dist,0,.24)
        const lift=.41*wave*(1-grip+.78*free)+.17*wrap*free
        p[0]+=weight*dx*grip
        p[1]=max(.83*p[3],p[1]+weight*(dy*grip+lift))
      })
    }
    if(touch.previous&&age<.15){
      const blend=ease(age,0,.15)
      paths.forEach((path,n)=>path.forEach((p,j)=>{
        const old=touch.previous[n][j]
        for(let k=0;k<3;k++)p[k]=old[k]+(p[k]-old[k])*blend
      }))
    }
    if(!held&&release>.89)touch=null
    return {squash,held:held&&age>.31}
  }
  function feed(point){
    const p=floor(point)
    p[0]=limit(p[0],bank-.6)
    p[2]=max(-1.9,min(4.45,p[2]))
    // 落到头部投影内的小虾沿面前下沉，不藏在背后。
    if(Math.abs(p[0]-center[0])<1.65)p[2]=max(p[2],center[2]+2.35)
    if(first)p[2]=min(4.45,max(p[2],center[2]+3.04,2.1))
    const d=sub(p,center)
    p[1]=.22
    meal={drop:t,p,side:d[0]<0?-1:1}
    if(hypot(...d)>3.95){
      const toward=mul(d,3.15/hypot(...d))
      go(sub(p,toward))
    }else if(walk){
      go(add(center,mul(walk.dir,.23)))
    }
    naiHost.host.feedback()
    metric('feed');cue('bait')
  }
  function eat(paths,lean,breathe){
    const {drop,p}=meal,age=t-drop
    const target=sub(p,center)
    let food=target.slice()
    food[1]+=1.95*(1-ease(age,0,.68))+.10*sin(PI*ease(age,.68,.91))
    food[0]+=.23*sin(PI*ease(age,0,.68))
    if(!walk&&age>.35&&meal.start==null){
      meal.start=t
      meal.i=nearest(paths,[target[0],target[2]],false).i
    }
    if(meal.start==null)return {food,size:ease(age,0,.12)}
    const k=t-meal.start
    const result=takeBite(paths,lean,breathe,meal,k,target,food)
    if(k>=3.36)meal=null
    return result
  }
  function takeBite(paths,lean,breathe,item,k,target,food){
    const {i,side}=item
    const reach=ease(k,0,.76),close=ease(k,.76,1.01)
    const tug=ease(k,.91,1.23),carry=ease(k,1.14,2.03)
    const bite=ease(k,2.02,2.27),release=ease(k,2.26,3.36)
    const swallow=pulse(k,2.02,2.22,2.28,2.58)
    const open=pulse(k,1.78,2,2.13,2.33)
    const size=1-bite
    const path=paths[i],n=path.length-1
    // 虾先留在沙上。腕尖越过虾、向下回钩，吸住后才带它离沙。
    const hold=mix(target,[target[0]*.81,.62,target[2]*.78+.42],tug)
    // 等嘴巴腾空时腕尖仍托着虾轻轻起伏。
    if(item.serve)hold[1]+=.063*sin(3*t+i)*pulse(k,.94,1.14,1.14,1.47)
    const hand=mix(hold,[lean+side*.085,2.42+breathe,1.24],carry)
    const arc=sin(PI*carry)
    hand[0]+=side*(target[2]<.5?1.36:.88)*arc
    hand[1]+=.31*arc
    hand[2]+=arc*(target[2]<.5?1.94:.59)
    const hook=add(hand,[side*(.43+.07*sin(PI*close)),.38-.405*close,-.08])
    const pad=add(hand,[side*(.49-.32*close),.10-.275*close,.025])
    const curl=add(hand,[side*(.29-.41*close),.13-.26*close,.03])
    const tip=add(hand,[side*(.25-.52*close),.26-.23*close,.065])
    // 腕中段先拱起，再在身体外侧折回。送到嘴边时腕根仍贴沙。
    const arch=pulse(k,.03,.55,.71,1.18)
    const base=path[0]
    const a=mix([side*1.35,.48+.68*arch,target[2]*.32],
      [side*2.43,.27,1.32],ease(k,.91,1.75))
    const b=add(hook,[side*(-.42+1.18*carry),.55+.36*arch-.53*carry,.12+.77*carry])
    const uncurl=sin(PI*release),blend=reach*(1-release)
    if(!feast)paths.forEach((other,m)=>{
      if(m===i||m%2!==i%2)return
      other.forEach((v,j)=>{
        const brace=ease(j/(other.length-1),.14,.8)*pulse(k,.05,.59,1.75,2.94)
        v[0]+=side*.15*brace
        v[1]=max(v[3]*.84,v[1]-.066*brace)
        v[2]+=(m<2||m>5?-.28:.16)*brace
      })
    })
    path.forEach((v,j)=>{
      const u=j/(n-3),r=1-u
      const q=j===n?tip:j===n-1?curl:j===n-2?pad:
        add(add(mul(base,r**3),mul(a,3*u*r*r)),add(mul(b,3*r*u*u),mul(hook,u**3)))
      const f=j/n
      q[1]+=.48*sin(PI*reach)*f+.31*uncurl*f
      const joint=mix(v,q,blend)
      joint[0]+=side*.92*f*uncurl
      joint[2]+=(i<2||i>5?1.65:.37)*f*uncurl
      joint[1]=max(v[3]*.85,joint[1])
      path[j]=[...joint,v[3]]
    })
    if(k>=.76){
      food=mix(hand,[lean,2.395+breathe,.82],bite)
      if(k>=.91&&!item.held){item.held=true;cue('grip')}
    }
    if(k>=2.18&&!item.bitten){
      item.bitten=true
      bubbles={start:t,p:add(center,[lean,2.39+breathe,.96])}
      cue('bite')
    }
    const tilt=.24*sin(PI*close)-.25*sin(PI*tug)+.16*arc-.15*carry
    return {food,size,open,swallow,tilt}
  }

  // 收过壳沿才算藏好。落点留在沙地坐标中，喷墨游开时不会跟着身体走。
  let stash=0,feast
  function spill(delay){
    if(!stash)return
    const arms=[4,5,2,3].slice(0,stash).map((i,j)=>{
      const side=i%2?1:-1
      return {i,side,left:Math.ceil((stash-j)/4),slot:0}
    })
    feast={origin:center,start:t+delay,arms}
    stash=0
  }
  function dine(m,lean,breathe){
    const {origin,start,arms}=feast
    const age=t-start
    if(age<0)return {}
    if(!first&&!jet&&!search&&!feast.returning){
      feast.returning=true
      go(origin)
    }
    const ready=feast.returning&&!walk&&age>1.36
    const back=sub(origin,center)
    m.snacks=[]
    let open=0,swallow=0,chew=0
    for(const arm of arms){
      const {i,side,left}=arm
      if(!left)continue
      // 四腕一起取，先夹在腕弯等上一只送完。收腕后立刻去捡下一只。
      if(ready&&!arm.item){
        const start=t+(i<4?.12:0)
        const serve=max(start+1.14,feast.next||0)
        arm.item={i,side,start,serve}
        feast.next=serve+1.12
      }
      // 每处最多露出三只，叠在底下的仍按实数逐只取，避免撑爆移动端几何缓冲。
      for(let j=0;j<min(left,3);j++){
        const slot=(arm.slot+j)%3
        const offset=sin(i*4.7+slot*2.3)
        const x=(i<4?3.14:1.33)+[0,.83,-.59][slot]+.13*offset
        const z=(i<4?1.45:3.04)+[0,.46,.83][slot]+.38*cos(i*2.8+slot)
        const target=add(back,[side*x,.22,z])
        if(!j&&arm.item){
          const {start,serve}=arm.item
          const k=min(t-start,1.14)+max(0,t-serve)
          const bite=takeBite(m.paths,lean,breathe,arm.item,k,target,target)
          m.paths[i].feeding=true
          open=max(open,bite.open)
          swallow=max(swallow,bite.swallow)
          chew=max(chew,chewing(k))
          if(bite.size>0)m.snacks.push({...bite,side,tilt:bite.tilt+.33*offset*(1-ease(k,.76,1.13))})
          if(left<=3||k<.93)continue
        }
        const elapsed=age-.055*(i-2)-.075*slot
        if(elapsed<0)continue
        const u=ease(elapsed,0,.74+.06*slot)
        const food=mix(add(back,[side*x*.26,1.97,1.51]),target,u)
        food[1]+=(1.52+.22*offset)*sin(PI*u)+.17*sin(PI*ease(elapsed,.74+.06*slot,1+.06*slot))
        m.snacks.push({food,size:ease(elapsed,0,.12),side,tilt:side*sin(PI*u)*1.24+.33*offset})
      }
      if(arm.item&&t-arm.item.serve>=2.22){
        arm.left--
        arm.slot=(arm.slot+1)%3
        arm.item=null
      }
    }
    if(ready)m.label='一只一只吃'
    if(arms.every(a=>!a.left)){feast=null;shellHint()}
    return {open,swallow,chew}
  }
  function chewing(age){
    return pulse(age,2.34,2.44,2.47,2.57)+.64*pulse(age,2.62,2.72,2.74,2.88)
  }

  // 拱门和海葵取自同一张全景，纵向从海床底边量起。
  const archX=17.26,shore=[14.76,0,.08]
  const archFloor=()=>max(h/scale,16)*.376-.225*h/scale
  let passage
  function onArch(p){
    const dx=camera+(p[0]-w/2)/scale-archX,dy=(base-p[1])/scale-archFloor()
    return hypot(dx/3.1,(dy-2.08)/2.45)<1
  }
  function crossArch(){
    if(!passage){
      touch=null;pats=[]
      if(stage==='inspect')stageTo('')
      naiHost.host.feedback()
      passage={phase:'walk'}
      if(hypot(...sub(shore,center))<.06)walk=null
      else go(shore)
      $('leave').textContent='先不去了'
    }else if(passage.phase==='walk'){
      passage=null
      if(walk)go(center,true)
    }else if(passage.phase==='far'){
      passage={phase:'back',since:t,wave:passage.wave}
      cue('ripple')
    }else return
    following=true
    $('leave').hidden=passage?.phase!=='walk'
    if($('leave').hidden)$('leave').textContent='放下椰壳'
    shellHint()
  }
  const archDepth=k=>.22*ease(k,.36,1.46)+.34*ease(k,1.31,2.69)+.44*ease(k,2.54,4.24)
  function archFrame(m){
    if(walk)return
    if(passage.phase==='walk'){
      passage={phase:'in',since:t}
      tip()
      $('leave').hidden=true
    }
    const back=passage.phase==='back',age=t-passage.since
    const k=back?max(0,4.48-1.28*age):age
    // 三次推进之间留出换支点的时间。向远处爬时先收窄轮廓。
    const depth=archDepth(k)
    const zoom=1-.49*depth,high=archFloor(),rise=(high+.82)*depth
    const effort=sin(PI*depth),sway=sin(PI*6*depth)
    center=mix(shore,[archX,0,0],depth)
    center[0]+=.16*effort*sway
    const brush=back?0:pulse(k,.82,1.56,2.04,3.32)
    const yaw=back?-.43*effort:-.78*pulse(k,0,.74,1.04,1.85)+1.28*pulse(k,1.13,2.34,3.33,4.21)
    m.passage={zoom,rise,coral:brush,yaw}
    m.tilt=-.21*pulse(k,.04,.86,1.15,2.02)+.18*pulse(k,1.72,2.16,2.38,3.12)+.11*effort*sway
    m.bob=-.31*effort+.095*sway
    m.sway=.19*sway-.22*pulse(k,.25,.89,1.1,1.94)
    m.label=back?'爬回来啦':k<1.45?'试探海葵':k<4.23?'穿过拱门':'在这儿！'
    // 两侧腕依次触岩，接触期间由画面上的落点反解局部关节位置。
    const left=back?0:pulse(k,0,.85,1.13,2.02),right=pulse(k,1.17,1.99,2.54,3.28)
    const wave=back?passage.wave*(1-ease(age,0,.52)):pulse(k,4.04,4.65,5.57,6.19)
    if(!back)passage.wave=wave
    m.paths.forEach((path,i)=>{
      const side=i%2?1:-1
      // 腕尖着地后锁住沙地落点。下一次揭腕时才移向新支点。
      const clock=(back?-k:k)+[.21,.66,.47,.09,.06,.52,.61,.14][i]
      const phase=clock-Math.floor(clock)
      const plant=archDepth(k+(back?-1:1)*(.21-phase+ease(phase,.45,1)))
      const delta=(plant-depth)*ease(effort,0,.28)
      const stride=delta*(high+.82)/(.3*zoom)
      const brace=i===0?left:i===1?right:i===3?wave:0
      let route
      if(brace){
        const x=((i===0?12.06:19.94)-center[0])/zoom
        const y=((high+(i===0?1.88:1.09)-rise)/zoom-.54)/.954
        const curl=sin(9*t)
        const tip=i===3?[2.55+.58*curl,3.3+.19*cos(9*t),.43]:[x,y,-1.8]
        const bend=add(tip,[-side*.4,-.46,.36])
        route=[path[0],[1.54*side,.42,-.06],[2.27*side,.78,-.45],
          add(mix(bend,[2.27*side,.78,-.45],.48),[side*(.49+.23*sin(6*t)),.36,.32]),bend,tip,add(tip,[-.39*side,.21*curl,.33])]
      }
      path.forEach((v,j)=>{
        const u=j/(path.length-1),near=ease(u,.02,.69),stroke=effort*near
        const peel=sin(PI*ease(phase,.31+.19*u,.83+.15*u))
        const narrow=1-.26*effort
        const q=[v[0]*narrow+near*delta*(archX-shore[0]-.49*v[0]*narrow)/zoom,
          v[1]+stroke*peel*(.38+.39*u),
          v[2]-near*stride]
        q[0]+=side*.28*stroke*peel
        q[2]+=(back?1:-1)*.56*stroke*peel
        const f=brace?ease(brace,.18*(1-u),1-.16*u):0
        if(f){
          q[1]+=.62*sin(PI*u)*sin(f*PI)
          q[0]+=.35*side*u*sin(PI*f)
        }
        path[j]=[...(f?mix(q,at(route,u),f):q),v[3]*(1-.11*stroke-.08*f)]
      })
    })
    if(back&&age>=.66&&!passage.pushed){passage.pushed=true;cue('reach')}
    if(back&&age>=2.32&&!passage.loose){passage.loose=true;cue('release')}
    if(!back&&k>=.84&&!passage.brushed){
      passage.brushed=true;cue('grip')
      bubbles={start:t,p:[12.06,(high+1.88)/.954,0]}
    }
    if(!back&&k>=2&&!passage.braced){
      passage.braced=true;cue('release')
      bubbles={start:t,p:[19.94,(high+1.09)/.954,0]}
    }
    if(passage.phase==='in'&&k>=4.24){
      passage.phase='far';stamp('穿过珊瑚门');cue('found')
      $('leave').textContent='叫它回来';$('leave').hidden=false
      shellHint()
    }
    if(back&&k===0){
      passage=null;cue('sand');shellHint()
    }
  }

  // 陶罐的口沿与全景共用坐标，竖屏时按背景的底边重新定位。
  const jarX=48*354/2172-edge,porch=[jarX+2.77,0,.16]
  const rimHeight=()=>max(h/scale,16)*(724-418)/724-.225*h/scale
  const rimPoint=()=>[jarX,(rimHeight()-.3*2.65)/.954,-2.65]
  function jarMask(lip,squeeze,shadow){
    return {rim:[lip[0],.954*lip[1]-.3*lip[2],lip[2]],squeeze,shadow}
  }
  let pot
  function onJar(p){
    const [x,y]=project(rimPoint())
    return hypot((p[0]-x)/(2.22*scale),(p[1]-y)/(2.49*scale))<1
  }
  function leaveJar(flee=false){
    if(pot.phase==='walk'){
      pot=null
      if(walk)go(center,true)
    }else{
      if(pot.phase!=='inside'||pot.bait)return
      pot.phase='out';pot.since=t;pot.flee=flee
    }
    following=true
    $('leave').hidden=true
    $('leave').textContent='放下椰壳'
    shellHint()
  }
  function tapJar(p){
    if(!pot){
      touch=null;pats=[]
      if(stage==='inspect')stageTo('')
      naiHost.host.feedback()
      pot={phase:'walk'}
      if(hypot(...sub(porch,center))<.06){walk=null;following=true}
      else go(porch)
      $('leave').hidden=false
      $('leave').textContent='先不去了'
      shellHint()
      return
    }
    if(pot.phase!=='inside'||pot.bait)return
    if(tool==='bait'){
      const target=floor(p)
      target[0]=jarX+limit(target[0]-jarX,3.15)
      target[2]=limit(target[2],1.32)
      pot.bait={start:t,target}
      $('leave').hidden=true
      metric('feed');cue('bait')
    }else if(onJar(p)){
      pats=pats.filter(v=>t-v<1.6)
      pats.push(t)
      pot.knock=t;cue('pot')
      bubbles={start:t,p:rimPoint()}
      if(pats.length>=4)leaveJar(true)
    }else if(p[1]>h*.57)leaveJar()
  }

  // 左后腕先探，第二条腕扣下沿。远侧两腕到最后才撤掉沙地支点。
  const tuckOrder=[.12,1.66,.86,2.14,1.38,2.49,.57,1.1]
  function jarFrame(m){
    if(walk)return
    if(pot.phase==='walk'){
      pot.phase='in';pot.since=t;pot.knock=-10
      $('leave').hidden=true
      tip()
    }
    const out=pot.phase==='out',age=t-pot.since
    const k=out?4.18-age*(pot.flee?3.25:1.73):age
    const rim=rimPoint(),move=ease(k,1.12,3.12),turn=ease(k,1.78,3.28)
    const knocked=pulse(t-pot.knock,0,.18,.62,1.18)
    const curious=pulse((age+1.4)%6.8,1.55,2.47,3.45,4.5)
    const snack=pot.bait?pulse(t-pot.bait.start,0,.47,2.25,2.93):0
    // 罐口朝右前方。先侧身过口，再沿同一条轴线后缩、探头或退出。
    if(!out)pot.peek=ease(k,3.97,4.68)*(1-knocked)*(1+.12*curious+.12*snack)
    const peek=pot.peek
    const retreat=(1-peek)*ease(k,3.02,3.94)
    m.tilt=-.39*pulse(k,.38,1.21,1.42,2.56)+(1.24-.065*peek)*turn
    center=[porch[0]-2.77*move-2.08*turn-2.14*retreat,0,.16-2.81*move-1.49*ease(k,1.91,2.92)-1.04*retreat]
    // 以双眼中点定位，转身时补偿倾角和景深造成的投影偏移。
    const eyes=.48+2.23*cos(m.tilt)
    const height=(rimHeight()-.06+.3*(center[2]+.66))/.954-eyes
    m.lift=max(0,height)*ease(k,1.36,2.78)
    const lip=sub(rim,center)
    m.pot=jarMask(lip,pulse(k,1.55,2.5,3.11,3.85),1-ease(k,1.52,3.4))
    m.label=out?'钻出来了':k<1.28?'探探罐口':k<3.9?'挤一挤':knocked>.35?'谁在敲门？':'罐子里有人'
    if(!out&&k>=.86&&!pot.gripped){pot.gripped=true;cue('grip')}
    if(!out&&k>=2.63&&!pot.slid){pot.slid=true;cue('roll');bubbles={start:t,p:rim}}
    if(!out&&k>=4.55&&pot.phase==='in'){
      pot.phase='inside'
      stamp('罐子里有人')
      $('leave').hidden=false
      $('leave').textContent='叫它出来'
      shellHint()
    }
    // 过口时，先松开腕根一侧，保留搭在罐沿上的末端。
    const anchor=mul(sub(porch,center),1-ease(k,1.6,2.98))
    m.paths.forEach((path,i)=>{
      const side=i%2?1:-1
      const start=out?[1.64,1.25,2.34,1.93,2.55,2.27,1.03,.68][i]:tuckOrder[i]
      const hook=ease(k,start,start+.86)
      const pull=ease(k,start+.58,start+1.38)
      const lane=[-.84,.79,-.58,.91,-.32,.39,-.13,.26][i]
      const grip=add(lip,[lane,-1.41+.47*lane*lane+.32*pull-.32*turn,.16])
      const feel=i===0?.34*sin(9*k)*pulse(k,.45,.84,1.04,1.57):0
      const root=add(path[0],[0,m.lift,0])
      root[0]*=1-.69*turn
      root[1]-=.55*path[0][0]*turn
      const knot=add(grip,[.18*side,-.13+.27*pull,.45-.36*pull])
      const tip=add(grip,[feel-lane*pull*.77,.18-.69*pull+.14*sin(i*2),-.48-1.44*pull])
      const elbow=add(mix(root,knot,.56),[.18*side,.15*pull,0])
      elbow[0]=max(elbow[0],lip[0]-.49)
      elbow[1]=max(elbow[1],lip[1]-1.27)
      elbow[2]=min(elbow[2],lip[2]-.42*turn+.57*(1-turn))
      const route=[root,elbow,knot,grip,add(mix(grip,tip,.51),[.17*side,.08,-.06]),tip]
      const fold=ease(k,1.88+.16*(i%4),3.12+.16*(i%4))
      path.forEach((v,j)=>{
        const u=j/(path.length-1)
        const planted=mul(anchor,ease(u,0,.62))
        planted[1]=m.lift*(1-ease(u,.03,.66))
        const loose=add(v,planted)
        const curl=sin(PI*hook)*u
        loose[1]+=curl*(.39+.17*sin(6*u+i))
        loose[0]+=side*.24*curl
        const q=mix(loose,at(route,u),ease(hook,.24*(1-u),1-.14*u))
        const tucked=add(root,[side*(.56*sin(PI*u)+.13*u),.55*u,-1.01*u])
        // 出口附近的腕段先绕过下沿，再随身体向左收，避免横穿陶壁。
        const wrap=turn*ease(u,0,.37)*(1-ease(u,.62,.91))
        q[0]+=max(0,lip[0]-.34-q[0])*wrap
        q[1]+=max(0,lip[1]-1.51-q[1])*wrap
        path[j]=[...mix(q,tucked,fold*pull),v[3]*(1-.18*hook)]
      })
    })
    if(out&&(k<=0||pot.flee&&k<2.11)){
      const flee=pot.flee
      pot=null;pats=[]
      if(flee){
        metric('ink')
        jet={start:t,origin:center,end:[center[0]+6.3,0,-.5],dir:1,arms:m.paths,squash:0,jar:{lift:m.lift,tilt:m.tilt,squeeze:m.pot.squeeze}}
      }else cue('land')
      shellHint()
    }
  }

  function jarBait(m,lean,breathe){
    const {target,start}=pot.bait,k=t-start
    const i=target[0]<jarX?4:5,side=i===4?-1:1
    const path=m.paths[i],p=sub(target,center)
    p[1]+=.22+1.87*(1-ease(k,0,.56))
    const curl=ease(k,.86,1.08),take=ease(k,1.03,1.97),bite=ease(k,1.97,2.24)
    // 与模型共用腕根转轴。小虾抵达侧转后的唇缘才入口。
    const c=cos(m.tilt),s=sin(m.tilt),dy=2.398+breathe-.48
    const mouth=[c*lean+s*dy,.48+m.lift+c*dy-s*lean,.91]
    const gate=add(sub(rimPoint(),center),[.68*side,-1.49,.17])
    const arch=add(gate,[.44*side,-.54,1.32])
    const hand=at([p,mix(p,arch,.68),arch,add(gate,[-.26*side,.26,.25]),add(mouth,[.05*side,-.04,.37])],take)
    const pad=add(hand,[.13*side,.2-.37*curl,-.06])
    const route=[path[0],add(gate,[.15*side,-.15,-.77]),gate,mix(arch,gate,take),
      add(mix(mix(arch,gate,take),pad,.56),[.32*side,-.1,0]),pad,add(pad,[side*(.24-.51*curl),-.19+.28*curl,.04])]
    const reach=pulse(k,.2,.9,2.12,2.79)
    path.forEach((v,j)=>{path[j]=[...mix(v,at(route,j/(path.length-1)),reach),v[3]]})
    m.feedingArm=i;m.shrimpSide=side;m.shrimpTilt=-side*m.tilt*take
    m.label=k<1.08?'卷住小虾':k<2.14?'送到嘴边':'嚼一嚼'
    if(k>=.92&&!pot.bait.held){pot.bait.held=true;cue('grip')}
    if(k>=2.15&&!pot.bait.eaten){pot.bait.eaten=true;cue('bite');bubbles={start:t,p:add(center,mouth)}}
    if(k>=2.94){$('leave').hidden=false;pot.bait=null}
    return {food:mix(hand,mouth,bite),size:ease(k,0,.11)*(1-bite),open:pulse(k,1.75,1.97,2.09,2.29),swallow:pulse(k,2.11,2.24,2.33,2.58)}
  }

  // 两半壳始终保留原尺寸。first 是先拿起的壳所在的一侧，另一侧作盖。
  const banks={'-1':-bank,1:bank}
  // 中段落壳停在爬行带后方。最靠后的落脚点 z=-1.38，搬壳时也要留出两只半壳的直径。
  const dock=side=>[banks[side],1.88,-5.85+2.75*ease(Math.abs(banks[side]),bank-2.4,bank)]
  // 放下时壳只滚到身旁，下一次拾取仍从实际落点开始。
  function setDown(){
    const both=stage==='hide'||stage==='cover'||(stage==='drop'&&paired)
    for(const side of [-1,1]){
      if(both||side===first)banks[side]=limit(center[0]+side*4.6,bank)
    }
    if(!both)banks[first]=first*max(first*banks[first],first*banks[-first]+5.1)
  }
  let shellPose,inspectSide=0,first=0,paired=false,seatHeight=0,seatLift=0,seatTilt=0,stage='',since=0,lid=0,reach=0,lastKnock=-10
  const busy=()=>['approach','lift','cover','drop'].includes(stage)
  function stageTo(next){
    stage=next;since=t
    $('leave').hidden=stage!=='carry'&&stage!=='hide'
    $('leave').classList.toggle('shell',!$('leave').hidden)
    shellHint()
  }
  function shellHint(){
    if(feast)return tip()
    if(passage?.phase==='walk'||pot?.phase==='walk')return tip('cancel','点沙地取消前往')
    if(passage?.phase==='far')return tip('arch','点拱门或沙地叫它回来')
    if(pot?.phase==='inside'){
      if(tool==='bait')return tip('jarBait','点罐口附近的沙地喂小虾')
      return tip('jar','轻敲陶罐逗它，点沙地叫它出来')
    }
    if(pot||passage)return tip()
    if(tool==='bait')return tip('bait','点沙地放一只小虾')
    if(stage==='inspect')return tip('inspect','再点一下椰壳，看看它想干什么')
    if(stage==='carry')return tip('carry','滑动浅湾，点另一半椰壳带它过去')
    if(stage==='hide')return tip('hide','轻敲椰壳，或按住壳缝慢慢拖动')
    if(stage)return tip()
    tip('','点沙地带路 · 左右滑动探索浅湾')
  }
  function pickShell(p){
    for(const side of [-1,1]){
      if(first===side||stage==='hide')continue
      const [x,y]=project(dock(side))
      if(hypot((p[0]-x)/(2.06*scale),(p[1]-y-.58*scale)/(1.42*scale))>1)continue
      if(stage==='inspect'&&side===inspectSide){
        first=side;stageTo('lift');cue('roll')
      }else{
        touch=null;pats=[];inspectSide=side
        go([banks[side]-side*3.86,0,-1.12])
        stageTo('approach')
      }
      naiHost.host.feedback()
      if(stage!=='lift')cue('knock')
      return true
    }
    if(stage==='inspect')stageTo('')
    return false
  }
  function touchShell(p){
    if(!first)return false
    const [x,y]=project(add(center,[0,2.1,0]))
    if(stage!=='hide'){
      const [hx,hy]=project(add(center,[seatTilt*2,seatLift+2.46,.52]))
      if(hypot(hx-p[0],hy-p[1])<1.12*scale){
        drag.head=true
        return true
      }
    }
    if(hypot(x-p[0],y-p[1])>scale*2.23)return false
    if(stage==='hide')drag.shell=p
    else cue('knock')
    return true
  }
  function leaveShell(){
    if(busy()||!first||meal)return
    if(drag?.shell||drag?.head)drag=null
    if(walk)go(center,true)
    setDown()
    paired=stage==='hide'
    spill(1.08)
    stageTo('drop')
    cue('knock')
  }
  $('leave').onclick=()=>passage?crossArch():pot?leaveJar():pearl?returnPearl():leaveShell()

  // 壳留在起跳点，底壳向反方向滚，盖子绕后沿翻开。喷射位移不带着壳走。
  function recoil(m,age){
    const {origin,dir,shell:{side,closed,lid,height}}=jet
    const back=sub(origin,center)
    const docked=s=>({p:sub(dock(s),center),pitch:.055,spin:s*.13})
    const bottom=docked(closed?-dir:side),cap=docked(closed?dir:-side)
    const roll=ease(age,.02,.31),settle=ease(age,.35,1.38)
    const push=add(back,[-dir*.79*roll,2.065+(height-2.065)*(1-roll),-.34*roll])
    bottom.p=mix(push,bottom.p,settle)
    bottom.p[2]+=(dock(closed?-dir:side)[2]-center[2]-bottom.p[2])*ease(age,.19,.74)
    bottom.spin+=(-dir*.79*roll-bottom.spin)*(1-settle)+.13*sin(PI*2*settle)
    bottom.pitch*=settle
    if(closed){
      const turn=lid+(PI-lid)*ease(age,0,.53),land=ease(age,.24,1.21)
      const hinge=add(back,[0,height+2.06*sin(turn),2.06*(cos(turn)-1)])
      cap.p=mix(hinge,cap.p,land)
      cap.pitch=turn+.055*land
      cap.spin=-side*PI-cap.spin*land
    }
    m.shells=[bottom,cap]
    // 入壳、合盖或放下途中被打断，壳从上一帧的实际位置滚开。
    if(jet.shell.initial&&age<.46){
      const u=ease(age,0,.46)
      m.shells.forEach((piece,i)=>{
        const prev=jet.shell.initial[i]
        piece.p=mix(add(back,prev.p),piece.p,u)
        piece.spin=prev.spin+(piece.spin-prev.spin)*u
        piece.pitch=prev.pitch+(piece.pitch-prev.pitch)*u
      })
    }
  }

  // 后腕扫过落壳时沿外壁收拢。仅约束壳外的腕段，翻壳、钻壳仍走原动作。
  function clearShells(m){
    if(!m.shells||pot||passage||search)return
    for(const {p:[x,y,z]} of m.shells){
      if(Math.abs(x)>7||z>-3)continue
      for(const path of m.paths)for(const v of path){
        if(v[2]>=0)continue
        const r=2.2+v[3],dx=v[0]-x,dy=v[1]-y
        const span=r*r-dx*dx-dy*dy
        if(span>0)v[2]=max(v[2],z+Math.sqrt(span))
      }
    }
  }
  function shells(m,dt){
    if(stage==='approach'&&!walk)stageTo(first?'cover':'inspect')
    const age=t-since
    if(jet?.shell&&t-jet.start<1.73){
      recoil(m,t-jet.start)
      return
    }
    if(stage==='lift'&&age>=2.06){stageTo('carry');metric('coconut');cue('land')}
    if(stage==='cover'&&age>=2.12){stamp('椰壳搬家');stageTo('hide');lastKnock=t;cue('close')}
    if(stage==='drop'&&age>=2.72){
      first=0;stageTo('')
    }
    const dropping=stage==='drop'
    const hiding=stage==='hide'
    // 先把凹面翻向自己，再侧身滑进去。主动放下时反向从低侧退出。
    const entry=stage==='lift'?age:dropping?(2.72-age)*1.14:first?2.1:0
    const pull=ease(entry,0,.63),carry=ease(entry,.48,1.39)
    const roll=1.19*pull*(1-ease(entry,.74,1.53))
    const cover=hiding?1:stage==='cover'?ease(age,.27,2.06):dropping&&paired?1-ease(age,0,.92):0
    const fold=ease(cover,.04,.68)
    const side=first||inspectSide||-1
    const moving=m.feet?(m.previous?1:ease(t-walk.start,-.43,.13))*(1-ease(m.clock,m.distance+.71,m.distance+1.73)):0
    const beat=m.feet?m.clock*4:0
    const step=ease(moving,.65,1)*(.19+.053*sin(beat))
    const high=2.065+step
    const grip=drag?.shell&&t-drag.start>.31
    if(grip&&reach>.74&&!drag.stuck){drag.stuck=true;cue('grip')}
    const peek=hiding&&(grip||(!walk&&!meal&&t-lastKnock>.92))
    const opening=peek ? .418 : meal?.start!=null ? .38 : .29*moving
    lid+=((hiding?opening:0)-lid)*(1-exp(-dt*(peek?8:21)))
    reach+=((grip?1:0)-reach)*(1-exp(-dt*10))
    const lip=mix(sub(dock(side),center),[side*2.35,2.045,-.59],pull)
    const bottom=mix(lip,[0,high,0],carry)
    const rock=stage==='inspect'?.15*sin(9*age)*pulse(age,.25,.5,.65,1.4):0
    const bowl={p:bottom,pitch:.055*(1-carry),spin:side*(.13*(1-pull)+roll+rock)}
    const top=mix(sub(dock(-side),center),[0,high+2.06*sin(lid),2.06*(cos(lid)-1)],cover)
    top[1]+=3.04*sin(PI*cover)
    const cap={p:top,spin:-side*(.13+(PI-.13)*cover),pitch:.055*(1-cover)+lid}
    m.shells=shellPose=[bowl,cap]
    if(!first&&stage!=='inspect')return
    const inspect=stage==='inspect'?ease(age,0,.45):
      (stage==='lift'||dropping)?(1-ease(entry,.51,1.02))*(dropping?pull:1):0
    const hold=stage==='cover'?pulse(age,0,.34,1.54,1.96):
      dropping&&paired?pulse(age,0,.16,.32,.56):0
    const leanIn=pulse(entry,.03,.76,.78,1.56)
    const sit=ease(entry,.42,1.25)
    const rise=ease(moving,.49,.99)
    m.lift=.55*sit+.27*leanIn+step+1.01*rise*(1-fold)-.125*fold
    m.tilt=side*(.47*leanIn-.065*pulse(entry,1.28,1.57,1.6,1.99))
      +moving*(1-fold)*(.052*sin(beat*.52)+.07*(m.dir?.[0]||0))
    if(m.previous){
      const blend=ease(m.clock,0,.51)
      m.lift=seatLift+blend*(m.lift-seatLift)
      m.tilt=seatTilt+blend*(m.tilt-seatTilt)
    }
    seatHeight=high;seatLift=m.lift;seatTilt=m.tilt
    m.label=({inspect:'翻一翻',lift:'捡到半个家',approach:'去找另一半',cover:'还差一个盖',drop:'出来透透气',
      carry:walk?'踮脚搬家':'窝好啦',hide:grip?'吸住啦':walk?'椰子在走路':lid>.24?'偷偷看':'藏好了'})[stage]
    // 坐好时腕腹搭在壳沿，末梢沿外壁垂到半腰。先放下腕尖，再把身体撑起来。
    const drape=[[.61,.98],[1.18,1.74],[1.61,2.31],[1.99,2.36],[2.21,2.08],
      [2.19,1.66],[2.04,1.29],[1.88,1.05],[1.86,1.15]]
    const legs=[[.64,1.99],[1.26,2.36],[1.93,2.54],[2.41,2.26],[2.63,1.68],
      [2.82,.87],[3.04,.25],[3.34,.095],[3.57,.16]]
    m.paths.forEach((path,i)=>{
      const sign=i%2?1:-1
      const angle=[-1.96,1.96,-1.18,1.18,-.39,.39,-2.72,2.72][i]
      const near=sign===side
      const gather=near?ease(entry,.04,.59):0
      const delay=(near?0:.39)+[.03,.03,.18,.18,.28,.28,0,0][i]
      const stride=ease(moving,.052*(i%4),.55+.079*(i%4))
      const tuck=fold*(1-((hiding||dropping)&&i>=2&&i<=5?stride:0))
      const foot=m.feet?.[i]
      path.forEach((v,j)=>{
        const u=j/(path.length-1)
        const [r,y]=at(drape,u),[wide,tall]=at(legs,u)
        const tip=ease(u,.43,.96)
        const curl=sign*(.29+.073*sin(2.32*t+i)*(1-stride))*ease(u,.55,1)
        const dir=angle+curl*(1-.72*stride)
        const radius=r+stride*(wide-r)
        const out=[radius*sin(dir),y+(tall-y)*stride+step*(1-tip),radius*cos(dir)]
        if(foot){
          const contact=stride*ease(u,.46,.82)
          out[0]+=m.dir[0]*foot.offset*contact
          out[2]+=m.dir[2]*foot.offset*contact
          // 换步时腕腹先弯，末端后收，伸到下一处再摊开。
          const bend=foot.lift*sin(PI*ease(u,.28,1))*stride
          out[0]+=sin(dir)*.29*bend
          out[2]+=cos(dir)*.29*bend
          out[1]+=(.29+.37*tip)*contact*foot.lift+.13*bend
        }
        const inside=[sin(angle+u)*(.49+.85*u),.84+.65*u,cos(angle+u)*(.49+.85*u)]
        const tucked=mix(out,inside,tuck)
        tucked[1]+=sin(PI*tuck)*(hiding?1.84:1.79)*u
        // 近侧先攀上壳沿，远侧撑沙送身，最后才卷回腕尖。
        const follow=ease(entry,.39+(near ? .41 : delay*u),1.2+(.19+delay)*u)
        const coil=[sign*(.44+.36*sin(PI*u)),.44+m.lift+.6*u,(i>=2&&i<=5?1:-1)*(.36+.91*u)]
        let p=mix(mix(v,coil,gather),tucked,follow)
        p[1]+=sin(PI*follow)*(.33+(near ? .94 : 1.25)*u)
        if(!near)p[1]=max(v[3]*.85,p[1]-.54*pulse(entry,.47,.88,1.01,1.39)*tip)
        if(!near)p[0]+=side*leanIn*(.06+.16*u)
        if(m.previous&&m.clock<.51)p=mix(m.previous[i][j],p,ease(m.clock,0,.51))
        path[j]=[...p,v[3]]
      })
      // 托壳时以实际旋转后的壳沿为接触点，避免壳盖和腕尖分离。
      if(i<2&&(sign===side?inspect:hold)){
        const part=sign===side?bowl:cap
        const x=-sign*(sign===side?1.63:1.17)
        const z=Math.sqrt(1.98**2-x*x),y=x*sin(part.spin)
        const rim=add(part.p,[x*cos(part.spin),y*cos(part.pitch)+z*sin(part.pitch),z*cos(part.pitch)-y*sin(part.pitch)])
        const root=path[0]
        const normal=[-sin(part.spin),cos(part.spin)*cos(part.pitch),-cos(part.spin)*sin(part.pitch)]
        const bend=[root,[sign*1.29,1.36+.68*carry,.13],mix([sign*2.23,2.73,.54],add(rim,[0,.64,0]),roll/1.19),
          add(rim,mul(normal,.62)),add(rim,mul(normal,.14)),add(rim,mul(normal,.03))]
        path.forEach((v,j)=>{path[j]=[...mix(v,at(bend,j/(path.length-1)),sign===side?inspect:hold),v[3]]})
      }
    })
    if(hiding&&reach>.005&&!meal){
      const hand=drag?.shell||focus.p
      const [x,y]=project(center)
      const dx=limit((hand[0]-x)/scale,1.56)
      const dy=limit(((y-hand[1])/scale+.3*3.48)/.954-2.56,1.53)
      const arm=m.paths[5]
      // 接触点按屏幕投影反算。末端向外翻，吸盘在腕尖收住前贴到指下。
      const hook=[[0,1,0],[.45+.12*dx,1.82,1],[.55+.3*dx,2.59,1.63],[.23+.53*dx,2.62,2.33],
        [.82*dx+.23,2.53+dy*.47,2.85],[dx+.21,2.42+dy,3.25],[dx,2.56+dy,3.48],
        [dx-.17,2.69+dy,3.39],[dx-.18,2.76+dy,3.24]]
      m.press=ease(reach,.64,.96)
      arm.forEach((v,j)=>{
        const point=at(hook,reach*j/(arm.length-1))
        arm[j]=[...mix(v,point,ease(reach,0,.42)),v[3]*(1+.72*m.press*pulse(j,5,7,8,10))]
      })
    }
  }

  // 只从壳缝伸出一条腕，虾越过壳沿后才藏到壳内。
  function steal(m){
    const {p,side,drop}=meal
    const dest=sub(p,center)
    if(!walk&&t-drop>.5)meal.start??=t
    const k=meal.start==null?0:t-meal.start
    const arm=m.paths[side>0?5:4]
    const lift=ease(k,1,1.46),back=ease(k,1.38,1.92)
    const extent=ease(k,.04,.85)*(1-ease(k,1.79,2.14))
    const elbow=[side*.99,2.78,2.12]
    const hand=mix(mix(dest,elbow,lift),[side*.38,1.58,1.22],back)
    const pad=[side*.87,2.59,1.81]
    const bend=[arm[0],[side*.69,2.17,1.17],pad,elbow,
      add(mix(elbow,hand,.62),[.35*side,.38,.36]),add(hand,[side*.34,.12,0]),add(hand,[0,-.11,.07])]
    if(extent)arm.forEach((v,j)=>{
      const u=j/(arm.length-1)
      const q=at(bend,u*extent)
      arm[j]=[...mix(v,q,ease(extent,0,.4)),v[3]]
    })
    if(k>=.85&&!meal.held){meal.held=true;cue('grip')}
    const food=add(hand,[0,1.56*(1-ease(t-drop,0,.55)),0])
    const size=ease(t-drop,0,.12)*(1-ease(k,1.76,1.93))
    if(!walk)m.label=k<.86?'有虾！':'悄悄拿走'
    if(k>=1.93&&!meal.stored){meal.stored=true;stash++;cue('knock')}
    if(k>2.22){meal=null;lastKnock=t}
    return {food,size}
  }

  // 珍珠一直使用同一个球心。内壳的位置对齐 2172 × 724 全景中的贝壳。
  let pearl
  const nest=()=>[3.29,((724-461)*48/2172-.225*h/scale-.45)/.954,-1.5]
  // 只有靠近且看得见扇贝时，才替换日常操作提示。
  const invitation='点粉色扇面，挑战「接不住啦」'
  function updateInvitation(){
    if(!found.has('双腕还珠'))return
    const [x,,z]=nest()
    const near=hypot(center[0]-x,center[2]-z)<(t<invite?4.8:3.4)
    const visible=Math.abs(x-camera)<width/2-1.35
    const free=!stage&&!search&&!jet&&!pot&&!passage&&!meal&&!feast&&!pearl&&tool==='hand'
    if(near&&visible&&free&&!walk)tip('invite',invitation)
    else if(tipId==='invite')shellHint()
  }
  function finishPearl(){
    if(pearl.phase==='call'&&walk)go(center,true)
    if(pearl.returned){
      invite=t+10
      bubbles={start:t,p:nest()}
    }
    pearl=null
    $('leave').textContent='放下椰壳'
    $('leave').hidden=true
    shellHint()
  }
  function onPearl(p){
    const [x,y]=project(pearl?.p?add(center,pearl.p):nest())
    return hypot(p[0]-x,p[1]-y)<=max(22,.62*scale)
  }
  function onScallop(p){
    const [x,y]=project(nest())
    return hypot((p[0]-x)/1.86,(p[1]-y+.62*scale)/1.62)<=scale
  }
  const pearlDock=[-.85,0,0]
  function returnPearl(){
    if(pearl.send)return
    pearl.send=true
    pearl.destination=null
    following=true
    if(pearl.phase==='hold')go(pearlDock)
    tip()
  }
  function tapPearl(p){
    if(!pearl){
      if(first||meal||tool!=='hand')return false
      const play=found.has('双腕还珠')&&(t<invite||!onPearl(p))&&onScallop(p)
      if(!play&&!onPearl(p))return false
      if(stage==='inspect')stageTo('')
      if(play){
        startCatch()
        return true
      }
      touch=null;pats=[]
      naiHost.host.feedback()
      pearl={phase:'call'}
      $('leave').textContent='送回珍珠'
      $('leave').hidden=false
      tip()
      go(pearlDock)
    }else if(pearl.returned){
      if(onScallop(p))pearl.challenge=true
    }else if(!pearl.send){
      if(onScallop(p)||onPearl(p)){
        if(pearl.picked)returnPearl()
      }else if(p[1]>h*.57){
        const target=markSand(p)
        if(pearl.phase==='hold')go(target)
        else pearl.destination=target
      }
    }
    return true
  }

  // 腕根留在体侧，中段拱起。末端四个控制点沿珠面包住下半球。
  function cradle(m,i,p,amount,release=0){
    if(!amount)return
    let path=m.paths[i]
    const s=i%2?1:-1
    const base=path[0],heel=add(p,[s*.34,-.61,.06])
    const a=[s*1.67,.31,1.5]
    const b=[heel[0]+s*.08,max(.21,heel[1]-.92),heel[2]-.32]
    const lane=channels[i>>1]
    const reach=ease(heel[2],lane[3][2]-1.68,4.35)
    const cross=ease(-p[0]*s,-.6,3.7)
    for(let j=1;j<=10;j++){
      let q
      if(game&&j<=5){
        const guide=lane[min(j,4)-1]
        const curl=j===5?.52:j===4?.17:0
        const anchor=[guide[0]*s,guide[1],guide[2]]
        anchor[2]+=cross*reach*(j>=4?1.7:j===3?.68:0)
        if(j>=3){
          anchor[1]+=(1-reach)*(heel[1]-anchor[1])*(j===3?.30:.58)
          anchor[0]+=(1-reach)*s*(i<2?.12:i<4?.03:.98)*(j===3?.42:1)
          anchor[2]+=(1-reach)*(heel[2]-anchor[2])*(j===3?.32:.82)
        }
        if(i<2)anchor[1]+=(1-reach)*(j===2?.19:j===3?.12:0)
        q=mix(anchor,heel,curl)
      }else if(j<=6){
        const u=j/6,r=1-u
        q=add(add(mul(base,r*r*r),mul(a,3*r*r*u)),add(mul(b,3*r*u*u),mul(heel,u*u*u)))
      }else{
        const angle=.64+.49*(j-7)-.075*s-release*(.14+.28*(j-7))
        const radius=.413+path[j][3],wrap=.28+.24*(j-7)-.11*s
        q=add(p,[s*radius*sin(angle)*cos(wrap),-radius*cos(angle),radius*sin(angle)*sin(wrap)])
      }
      const u=game?amount+.16*sin(PI*amount)*(1-j/6):amount
      const v=path[j],joint=mix(v,q,u)
      const swing=sin(PI*u)*j/10
      joint[0]+=s*.42*swing
      joint[1]=max(v[3]*.86,joint[1]+.27*swing)
      if(game){
        joint[0]+=s*swing*(i<2?1.4:i<4?.82:-.57)
        joint[1]+=swing*(i<2?.58:i<4?.76:.08)
        joint[2]+=cross*swing*(i<2?3.31:1.43)
        // 高举的两腕送珠后从前方卸力，避开外侧仍在托珠的腕尖。
        if(i===2||i===3)joint[2]+=1.22*release*swing
      }
      path[j]=[...joint,v[3]]
    }
    if(game){
      // 保留包住珍珠的四个腕尖控制点，只柔化中段转弯。
      for(let pass=0;pass<2;pass++){
        let last=path[0]
        for(let j=1;j<=5;j++){
          const v=path[j]
          const smooth=mix(v,mix(last,path[j+1],.5),amount*.43)
          path[j]=[...smooth,v[3]]
          last=v
        }
      }
    }
    m.gem.hands[i]={p,amount}
  }
  function pearlFrame(m){
    const shell=nest()
    if(!pearl&&Math.abs(shell[0]-camera)>width/2+2)return
    const home=sub(shell,center)
    const gem=m.gem={home,p:home,opening:0,hands:[]}
    if(!pearl||(pearl.phase==='call'&&walk)){
      if(!pearl&&invite){
        if(t>=invite)invite=0
        else gem.opening=1.22*pow(.5+.5*sin(11*t),3)
      }
      return
    }
    if(pearl.phase==='call'){pearl.phase='take';pearl.start=t}
    // 收腕时就可以点第二下。等左腕托稳再送回，避免打断交接。
    if(pearl.send&&!walk&&pearl.phase==='hold'&&t-pearl.start>=2.56){
      pearl.phase='pass';pearl.start=t
    }
    const k=t-pearl.start
    const held=[-.36+.047*sin(2*t)+.5*leanWalk,1.61+.046*sin(2.9*t)+.5*dipWalk,2.04]
    if(pearl.phase!=='pass'){
      // 右腕先贴住珠面，再向身前收。左腕兜稳，右腕才松开。
      const take=ease(k,.77,2.06)
      gem.p=mix(home,held,take)
      gem.p[1]+=.4*sin(PI*take)-.075*pulse(k,1.97,2.21,2.21,2.56)
      gem.p[2]+=1.06*sin(PI*take)
      gem.opening=pulse(k,0,.62,.9,1.46)
      gem.dip=.11*pulse(k,.1,.69,.77,1.46)+.06*pulse(k,1.94,2.23,2.23,2.57)
      pearl.grip=ease(k,0,.73)-ease(k,2.27,3.09)
      cradle(m,5,gem.p,pearl.grip)
      cradle(m,4,gem.p,ease(k,1.2,2.02))
      if(k>=.76&&!pearl.picked){pearl.picked=true;cue('take')}
      if(k>=2.06&&pearl.phase==='take'){
        pearl.phase='hold';metric('pickup')
        if(pearl.destination)go(pearl.destination)
        if(!pearl.send)tip('pearlWalk','点沙地带珠走，点珍珠或贝壳送回')
      }
      m.label=pearl.phase==='hold'?'捧着珍珠':'取珍珠'
    }else{
      const handoff=mix(held,[.43,1.92,1.99],ease(k,0,.81))
      handoff[1]-=.08*pulse(k,.7,.95,.95,1.35)
      const send=ease(k,1.21,2.74)
      gem.p=mix(handoff,home,send)
      gem.p[1]+=.55*sin(PI*send)
      gem.p[2]+=.68*sin(PI*send)
      gem.dip=.063*pulse(k,.68,.98,.98,1.36)+.084*pulse(k,2.1,2.74,2.88,3.56)
      cradle(m,4,handoff,1-ease(k,1.04,1.89))
      const right=pearl.grip+(1-pearl.grip)*ease(k,0,.67)
      cradle(m,5,gem.p,right-ease(k,2.87,3.82))
      gem.opening=pulse(k,1.86,2.48,2.94,3.67)
      if(k>=.78&&!pearl.passed){pearl.passed=true;cue('pass')}
      if(k>=2.74&&!pearl.returned){
        pearl.returned=true;stamp('双腕还珠')
        feedback('珍珠回家了！')
        bubbles={start:t,p:shell};cue('home')
      }
      m.label=pearl.returned?'物归原主':'送回贝壳'
      if(k>3.86){
        const play=pearl.challenge
        finishPearl()
        if(play)startCatch()
      }
    }
    gem.active=true
    if(pearl)pearl.p=gem.p
  }

  // 珊瑚浅湾 · 接不住啦。后面两腕撑沙，另外六腕各自预约、兜住、抛还。
  let invite=0,best=0
  const perches=[[-4.15,2.42,-.46],[4.62,1.68,.61],[-2.13,3.59,.6],[2.12,3.66,.51],[-1.25,1.54,2.1],[1.31,1.64,2.03]]
  const slots=perches.map(()=>$('slots').appendChild(document.createElement('i')))
  function scoreboard(){
    $('score').textContent=game.score
    $('lives').textContent='♥'.repeat(game.lives)+'♡'.repeat(3-game.lives)
    const used=game.balls.filter(b=>b.arm!=null)
    slots.forEach((el,i)=>el.classList.toggle('busy',used.some(b=>b.arm===i)))
    $('slots').setAttribute('aria-label',(6-used.length)+' 条空腕')
    if(used.length===6)tip('full','腕足都忙着！点珍珠送回贝壳')
    else if(!game.score)tip('catch','点沙上的光圈接珠，漏掉三颗就结束')
    else tip('return','点腕上的珍珠归还，腾出空腕')
  }
  function startCatch(){
    if(game?.end)metric('again')
    metric('start')
    wake()
    invite=0;touch=drag=null;pats=[]
    game={balls:[],score:0,lives:3,next:t+.53,stress:0}
    $('daily').classList.add('playing')
    $('daily').classList.remove('finished')
    $('result').hidden=true
    $('leave').hidden=true
    if(!naiHost.panel.matches(':modal'))naiHost.chase(true)
    layout()
    go([-.85,0,0])
    scoreboard()
  }
  $('again').onclick=startCatch
  $('pearlBoard').onclick=()=>{ $('quit').click(); naiHost.host.openPearlBoard() }
  $('quit').onclick=()=>{
    if(game&&!game.end)metric('quit')
    stopMusic()
    game=null
    $('daily').classList.remove('playing','finished')
    $('result').hidden=true
    naiHost.chase(false)
    layout()
    shellHint()
  }
  function launch(){
    // 前三颗留给玩家熟悉操作。只调整下一颗的节奏，不改变在途珍珠。
    const n=max(0,game.score-3)
    const lanes=[-5.04,-2.55,0,2.55,5.04].filter(x=>x!==game.last&&!game.balls.some(b=>b.phase==='fall'&&b.target[0]===x))
    const x=game.last=lanes[Math.floor(Math.random()*lanes.length)]
    const duration=2.04-.82*ease(n,0,58)
    game.balls.push({phase:'fall',start:t,due:t+duration,target:[x,.96,4.52+.23*cos(x)],arch:4.17+Math.random()*1.08,size:1})
    game.next=t+max(.48,.4+1.77*exp(-n/22))
    game.shake=t
    cue('launch')
  }
  const here=p=>project(add(center,p))
  function catchTap(p){
    if(game.end)return
    let pick,dist=Infinity
    for(const b of game.balls){
      if(b.send!=null||(b.phase!=='hold'&&(b.phase!=='fall'||b.arm!=null)))continue
      // 手指连点沙地时，不把刚从同一光圈捞起的珠子误抛回去。
      if(b.phase==='hold'&&p[1]>base+.93*scale)continue
      const [x,y]=here(b.phase==='hold'?b.p:[b.target[0],0,b.target[2]])
      const d=hypot(p[0]-x,p[1]-y)
      if(d<dist&&d<max(24,scale*(b.phase==='hold'?.79:1.04))){pick=b;dist=d}
    }
    if(!pick)return
    if(pick.phase==='hold'){
      // 连点时先完成手上的收腕，再依次蓄力。入壳前仍占用原腕。
      const start=max(t,pick.start+pick.lift,game.release||0)
      pick.send=start
      game.release=start+.17
      cue('send')
    }else{
      let nearest=Infinity
      perches.forEach(([x,,z],i)=>{
        if(game.balls.some(b=>b.arm===i))return
        const d=hypot(x-pick.target[0],z-pick.target[2])+(x*pick.target[0]<0?0:0)
        if(d<nearest){pick.arm=i;nearest=d}
      })
      if(pick.arm==null){cue('full');return}
      pick.reach=t
      pick.span=min(.95,.52+.06*nearest)
      pick.lift=.49+.052*nearest
      // 末段点击时从当前高度减速下沉，给腕尖留下到达时间。
      pick.progress=(t-pick.start)/(pick.due-pick.start)
      pick.due=max(pick.due,t+pick.span)
      cue('reach')
    }
    scoreboard()
  }
  // 六腕从后到前分三对，各有自己的出腕方向。直达落点容易切过身侧的其他腕。
  const channels=[
    [[1.55,.41,-.66],[2.72,.53,-.92],[4,.8,-.55],[4.57,1.08,1.2]],
    [[1.41,.43,.4],[2.2,.76,.51],[2.48,1.06,1.1],[2.24,1.2,2.54]],
    [[.73,.34,1.26],[.92,.28,2.17],[1.07,.23,2.96],[1.12,.24,3.72]]
  ]
  // 只调整腕中段。按与相邻腕段的最近距离让位，限速回弹，避免腕尖带着珠子跳开。
  function separateArms(m,dt){
    const hands=m.gem.hands,paths=m.paths
    game.bends??=Array.from({length:6},()=>Array.from({length:6},()=>[0,0,0]))
    for(let i=0;i<6;i++){
      const path=paths[i],bend=game.bends[i]
      for(let j=2;j<=5;j++){
        const p=path[j],v=bend[j]
        const q=add(p,mul(v,.78))
        for(let k=0;k<6;k++){
          if(k===i||(!hands[i]&&!hands[k]))continue
          const other=paths[k]
          for(let l=1;l<other.length;l++){
            const a=other[l-1],b=other[l]
            const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
            let x=q[0]-a[0],y=q[1]-a[1],z=q[2]-a[2]
            const margin=p[3]+a[3]+.18
            if(Math.abs(x)>Math.abs(dx)+margin||Math.abs(z)>Math.abs(dz)+margin)continue
            const f=max(0,min(1,(dx*x+dy*y+dz*z)/max(.0001,dx*dx+dy*dy+dz*dz)))
            x-=dx*f;y-=dy*f;z-=dz*f
            const radius=p[3]+a[3]+(b[3]-a[3])*f+.16
            const r=x*x+y*y+z*z
            if(r>=radius*radius)continue
            const force=(radius/Math.sqrt(r+.0001)-1)*.83
            q[0]+=force*x;q[1]+=force*y;q[2]+=force*z
          }
        }
        const delta=sub(sub(q,p),v)
        bend[j]=add(v,mul(delta,min(1-exp(-dt*12),2.2*dt/(hypot(...delta)||1))))
        for(let k=0;k<3;k++)p[k]+=bend[j][k]
        p[1]=max(.86*p[3],p[1])
      }
    }
  }
  function catchFrame(m,dt){
    const home=sub(nest(),center)
    const gem=m.gem={home,hands:[],balls:game.balls,opening:0,dip:0}
    m.label=game.end?'挑战结束':'接不住啦'
    if(!game.end)music(game.stress)
    if(walk){game.next=t+.52;return}
    // 前四腕原有九个点，空闲和发力时统一采样，让同一处弯曲能平滑复位。
    for(let i=0;i<4;i++){
      const path=m.paths[i]
      m.paths[i]=Array.from({length:11},(_,j)=>at(path,j/10))
    }
    if(!game.end&&t>=game.next)launch()
    const elapsed=t-(game.shake??-5)
    gem.opening=1.45*pulse(elapsed,0,.12,.17,.51)
    const over=game.end?t-game.end:0
    let focusBall,load=0
    for(const b of game.balls){
      const age=t-b.start
      if(b.phase==='fall'){
        const u=b.arm==null?min(1,age/(b.due-b.start)):b.progress+(1-b.progress)*min(1,(t-b.reach)/(b.due-b.reach))
        b.p=mix(add(home,[.53,0,1.02]),b.target,u)
        b.size=ease(u,0,.09)
        b.p[1]+=4*b.arch*u*(1-u)
        b.p[2]+=1.09*sin(PI*u)
        if(t>=b.due){
          b.start=t;b.p=b.target
          if(b.arm!=null){
            b.phase='hold';game.score++
            cue('catch')
          }else{
            b.phase='miss';game.lives--
            cue('miss')
          }
          scoreboard()
        }else{
          if(b.arm!=null)cradle(m,b.arm,b.target,ease(t-b.reach,0,b.span))
          focusBall??=b
          continue
        }
      }
      if(b.phase==='hold'&&b.send!=null&&t>=b.send){
        b.phase='send';b.start=t;b.from=b.p
      }
      const k=t-b.start
      if(b.phase==='miss'){
        b.p=[b.target[0],.96-.61*ease(k,0,.13)+.14*pulse(k,.13,.21,.21,.33),b.target[2]]
        b.size=1-ease(k,.24,.55)
        if(k>.55)b.done=true
        continue
      }
      if(b.phase==='hold'){
        const to=perches[b.arm].slice(),u=ease(k,.09,b.lift)
        to[1]+=.083*sin(t*2.64+b.arm*2)+game.stress*.112*sin(t*7+b.arm)
        to[0]+=.063*sin(t*1.92+b.arm)
        b.p=mix(b.target,to,u)
        b.p[0]=b.target[0]+(to[0]-b.target[0])*ease(u,.12,1)
        const across=Math.abs(b.target[0]-to[0])
        b.p[1]+=(.28+1.22*ease(across,1,5))*sin(PI*u)-.13*pulse(k,0,.1,.1,.32)
        // 跨侧收腕时从胸前绕过，避开躯干。
        b.p[2]+=(b.arm<2?1.32:b.arm<4?.84:.15)*sin(PI*u)
        gem.dip=max(gem.dip,.12*pulse(k,0,.12,.12,.45))
        cradle(m,b.arm,b.p,1)
        load++
      }else if(b.phase==='send'){
        // 先压腕再弹出，珠子离开后腕尖顺势向上跟送。
        const push=ease(k,.12,.47),dip=pulse(k,0,.12,.12,.31)
        const flick=[(home[0]-b.from[0])*.12,.8,-.07]
        const hand=add(b.from,mul(flick,push))
        hand[1]-=.17*dip
        const u=ease(k,.32,1.16)
        if(k<=.32)b.p=hand
        else{
          if(!b.thrown){b.thrown=true;cue('throw')}
          const start=add(b.from,mul(flick,ease(.32,.12,.47)))
          b.p=mix(start,add(home,[-.51,0,-.13]),u)
          b.p[1]+=2.02*sin(PI*u)+.84*sin(PI*(k-.32)/.84)
          b.p[2]+=(b.arm<2?-1.84:b.arm<4?-1.19:.16)*sin(PI*u)*(1-ease(u,.62,1))
          b.size=1-ease(u,.82,1)
        }
        cradle(m,b.arm,hand,1-ease(k,.36,1.14),ease(k,.17,.36))
        if(u===1){
          b.done=true;game.shake=t;bubbles={start:t,p:nest()}
          stamp('接不住啦')
          cue('return')
        }
      }else if(b.phase==='drop'){
        const fall=k-(b.arm??0)*.035
        const u=ease(fall,0,.58)
        b.p=mix(b.from,[b.from[0]*1.17,.37,3.6],u)
        b.p[1]+=.34*sin(PI*u)
        b.size=1-ease(k,.78,1.2)
        if(b.grip)cradle(m,b.arm,b.grip.p,b.grip.amount*(1-ease(fall,0,.62)))
      }
    }
    if(game.balls.some(b=>b.done)){
      game.balls=game.balls.filter(b=>!b.done)
      scoreboard()
    }
    separateArms(m,dt)
    if(!game.lives&&!game.end){
      metric('finish')
      game.end=t
      best=naiHost.host.recordPearls(game.score)
      for(const b of game.balls){
        b.grip=gem.hands[b.arm]
        b.phase='drop';b.start=t;b.from=b.p
      }
      stopMusic()
      cue('end')
    }
    if(over>1.19&&$('result').hidden){
      $('record').textContent='接住 '+game.score+' 颗　·　个人最佳 '+best+' 颗'
      $('daily').classList.add('finished')
      $('result').hidden=false
      tip()
    }
    game.stress+=((game.end?1-ease(over,.49,1.25):ease(load,2,6))-game.stress)*(1-0.78)
    m.alert=game.stress
    m.sway=.086*sin(t*8)*m.alert+.23*sin(over*9)*pulse(over,0,.26,.26,.78)
    gem.dip+=.37*pulse(over,.18,.49,.55,1.09)-.12*m.alert
    game.aim=focusBall?.p||(!game.end?home:null)
  }

  function catchRings(){
    if(game.end)return
    ctx.save()
    ctx.textAlign='center'
    ctx.font='bold '+max(16,scale*.5)+'px system-ui'
    ctx.lineCap='round'
    for(const b of game.balls){
      if(b.phase==='fall'){
        const [x,y]=here([b.target[0],0,b.target[2]])
        const r=max(18,scale*.86),remaining=(b.due-t)/(b.due-b.start)
        const ready=b.arm!=null
        ctx.save()
        ctx.translate(x,y)
        ctx.scale(1,.62)
        ctx.beginPath();ctx.arc(0,0,r,0,2*PI)
        ctx.fillStyle=ready?'#147f6fe0':'#073f51bd';ctx.fill()
        ctx.lineWidth=2;ctx.strokeStyle='#fffde0';ctx.stroke()
        ctx.beginPath();ctx.arc(0,0,r*.79,-PI/2,-PI/2+2*PI*remaining)
        ctx.lineWidth=max(3,r*.15)
        ctx.strokeStyle=ready?'#aaffd5':remaining<.25?'#ff9178':'#ffdc55';ctx.stroke()
        ctx.restore()
        ctx.fillStyle='#fffde0'
        if(ready)ctx.fillText('✓',x,y+6)
        else{
          ctx.beginPath();ctx.arc(x,y,3.5+.9*sin(t*8),0,PI*2);ctx.fill()
          const dy=y-r*.85+2*sin(t*7)
          ctx.beginPath();ctx.moveTo(x-7,dy-6);ctx.lineTo(x,dy);ctx.lineTo(x+7,dy-6)
          ctx.lineWidth=4;ctx.strokeStyle='#075063';ctx.stroke()
          ctx.lineWidth=2;ctx.strokeStyle='#fff9ae';ctx.stroke()
        }
      }else if(b.phase==='hold'||b.phase==='miss'){
        const [x,y]=here(b.p),age=t-b.start
        if(age<.46){
          ctx.globalAlpha=1-ease(age,.28,.46)
          ctx.strokeStyle=b.phase==='hold'?'#10534b':'#9c3924';ctx.lineWidth=3
          const label=b.phase==='hold'?'+1':'−1'
          const top=y-scale*(.7+age)
          ctx.fillStyle='#fffdea';ctx.strokeText(label,x,top);ctx.fillText(label,x,top)
          ctx.globalAlpha=1
        }
      }
    }
    ctx.restore()
  }

  function finishSearch(win,p){
    search.end=t
    search.win=win
    const [x,y]=project(center)
    search.tap=p?[(p[0]-x)/scale,(y-p[1])/scale]:[0,1]
    if(win){stamp('我明明藏好了');cue('found')}
    following=true
    locate.hidden=seek.hidden=true
    tip()
    feedback(win?'找到啦！它刚才藏在'+search.site.name+'。':'奶章鱼又游回来了。')
  }
  seek.onclick=()=>finishSearch(false)
  function startSearch(){
    metric('search')
    following=false
    // 避开上一次和椰壳附近，优先藏到视野外。
    const open=sites.filter(s=>s!==previousSpot&&Math.abs(s.x-banks[-1])>4&&Math.abs(s.x-banks[1])>4)
    const far=open.filter(s=>Math.abs(s.x-camera)>width/2+1.8)
    const choices=far.length?far:open
    const site=choices[Math.floor(Math.random()*choices.length)]
    previousSpot=site
    jet.end=[site.x,0,site.z]
    jet.dir=Math.sign(site.x-center[0])||jet.dir
    const [x,y]=project(add(center,[0,jet.shell?2.22:1.15,1]))
    const size=128
    search={site,start:t,cover:true,x:x/w,y:y/h,mask:{size,data:new Uint8Array(size*size),dirty:true,cleared:0}}
    tip('wipe','来回擦开屏幕上的墨水')
  }

  // 线段两端用软边圆头。只统计新擦开的面积，来回擦同一条不会提前结束。
  function wipe(a,b){
    const mask=search.mask
    const {size,data}=mask
    const dx=b[0]-a[0],dy=b[1]-a[1],length=dx*dx+dy*dy
    if(!length||search.drain)return
    const before=mask.cleared
    const r=.165*min(w,h)
    const x0=max(0,Math.floor((min(a[0],b[0])-r)*size/w)),x1=min(size,(max(a[0],b[0])+r)*size/w)
    const y0=max(0,Math.floor((min(a[1],b[1])-r)*size/h)),y1=min(size,(max(a[1],b[1])+r)*size/h)
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      const px=(x+.5)*w/size-a[0],py=(y+.5)*h/size-a[1]
      const u=max(0,min(1,(px*dx+py*dy)/length))
      const i=x+y*size,d=hypot(px-dx*u,py-dy*u)/r
      const value=Math.round(255*(1-ease(d,.52,1)))
      if(value<=data[i])continue
      const weight=1-ease(hypot((x+.5)/size-.5,(y+.5)/size-.5),.39,.65)
      mask.cleared+=weight*(value-data[i])/(255*size*size)
      data[i]=value
      mask.dirty=true
    }
    if(mask.cleared>before+.001)cue('wipe')
    if(mask.cleared>.43){search.drain=max(t,search.start+1.34);cue('clear')}
  }

  function searchFrame(m){
    const {site,start,end,win}=search
    const age=t-start
    if(search.cover){
      const fade=search.drain?1-ease(t-search.drain,0,.58):1
      if(age>=.17)m.ink={x:search.x,y:search.y,age:age-.17,fade,mask:search.mask}
      m.label=age<.68?'噗！':search.drain?'墨散开了':'来回擦掉墨水'
      if(age<1.73)return
      if(!fade){
        search.cover=false
        locate.hidden=seek.hidden=false
        tip('search','左右滑动，找找沙地上的轮廓和眼睛')
      }
    }
    const elapsed=end?t-end:0
    const flat=1-ease(elapsed,.16,.94)
    m.camouflage={flat,color:site.color,tap:search.tap||[0,0],reveal:end?ease(elapsed,0,.9)*9:-1}
    if(!search.cover)m.label=end?(win?'我明明藏好了！':'回来啦'):'藏好啦，来找我'
    m.paths.forEach((path,i)=>{
      // 腕尖往身侧卷，错开松腕的时间，减少放射状轮廓。
      const sign=i%2?1:-1
      const curl=1-ease(elapsed,.06+.036*i,.62+.034*i)
      roll(path,.5,0,sign*(i<2||i>=6?-1:1)*curl*(1.48+.33*sin(site.x+i)))
      path.forEach((v,j)=>{
        const u=j/(path.length-1)
        const pressing=1-ease(elapsed,.05+.038*i,.59+.038*i+.27*u)
        const tuck=1-.18*pressing*ease(u,.1,.95)
        v[0]*=tuck
        v[2]*=tuck
        v[1]=max(.82*v[3],v[1]*(1-.24*pressing))
        v[1]+=.14*pulse(elapsed,.12+.031*i,.45+.04*i,.48+.04*i,.96+.034*i)*u
        v[2]+=.19*pressing*sin(i+5*u)*u
      })
    })
    if(elapsed>1.32){
      search=null
      shellHint()
    }
  }
  function findAt(p){
    const [x,y]=project(center)
    const hitBody=hypot((p[0]-x)/(1.72*scale),(p[1]-y+.66*scale)/(.96*scale))<=1
    if(hitBody||nearest(lower,p,true).distance<max(.16,9/scale))finishSearch(true,p)
    else{ripple={p:floor(p),start:t};cue('ripple')}
  }

  function point(e){
    const b=canvas.getBoundingClientRect()
    return [e.clientX-b.left,e.clientY-b.top]
  }
  function watch(p){focus={p,until:t+1.8}}
  canvas.onpointerdown=e=>{
    if(e.button!==0)return
    wake()
    if(game){catchTap(point(e));return}
    if(!e.isPrimary||drag)return
    const p=point(e)
    watch(p)
    if(search?.end)return
    drag={id:e.pointerId,p,camera,start:t}
    canvas.setPointerCapture(e.pointerId)
    if(search){if(search.cover)drag.wipe=p;return}
    if(feast||jet&&t-jet.start<1.73){drag.locked=true;return}
    if(passage){drag.cross=passage;return}
    if(touchShell(p)){drag.used=true;return}
    // 躲猫猫可能结束在罐口前，优先响应前景的脑袋和腕足。
    const part=!first&&!pot?hit(p):null
    const free=!part&&!first&&!busy()&&!meal&&!pearl&&tool==='hand'
    if(!pot&&free&&onArch(p)){drag.cross=true;return}
    if(pot||free&&onJar(p)){
      drag.jar=pot||true
      return
    }
    if(part?.i===-1&&p[1]<project(center)[1]-1.03*scale)drag.head=true
    if(pearl){
      // 珍珠在胸前时，手机上扩大的点击区可能碰到头部。
      if(onPearl(p))drag.head=false
      drag.used=!!drag.head
      return
    }
    if(busy()||meal){drag.locked=!drag.head;drag.used=!!drag.head;return}
    // 空手路过贝壳时，腕尖可能正好挡在珍珠上。保留拖动视角，抬手后再取珠。
    if(part?.i>=0&&!first&&tool==='hand'&&onPearl(p))return
    if(part&&tool==='hand'){
      metric('touch')
      naiHost.host.feedback()
      if(stage==='inspect')stageTo('')
      const previous=touch&&lower
      if(part.i<0){
        touch={i:-1,start:t,initial:touch?.amount||0}
        cue('touch')
      }else{
        if(walk)go(add(center,mul(walk.dir,.18)))
        touch=drag.grab={...part,start:t,hit:at(lower[part.i],part.u),offset:[0,0,0]}
        cue('grip')
      }
      if(previous)touch.previous=previous
      drag.used=true
    }
  }
  canvas.onpointermove=e=>{
    if(!e.isPrimary)return
    const p=point(e)
    watch(p)
    if(drag?.wipe){
      if(search?.cover&&t-search.start>.46)wipe(drag.wipe,p)
      drag.wipe=p
      return
    }
    if(drag&&!drag.used){
      const dx=p[0]-drag.p[0]
      if(Math.abs(dx)>7||drag.panning){
        drag.panning=true
        scrollToX(drag.camera-dx/scale)
      }
      return
    }
    if(drag?.shell)drag.shell=p
    if(!drag?.grab)return
    drag.grab.target=[limit((p[0]-drag.p[0])/scale,1.42),limit((drag.p[1]-p[1])/scale,1.22),0]
  }
  function markSand(p){
    metric('sand')
    naiHost.host.feedback()
    ripple={p:floor(p),start:t}
    cue('ripple')
    return ripple.p
  }
  function end(e){
    if(drag?.id!==e.pointerId)return
    if(drag.panning||drag.locked){drag=null;return}
    if(search){
      if(e.type==='pointerup'&&!drag.wipe&&!search.cover&&!search.end)findAt(point(e))
      drag=null;return
    }
    const p=point(e)
    if(drag.cross||drag.jar){
      const tap=e.type==='pointerup'&&hypot(p[0]-drag.p[0],p[1]-drag.p[1])<14
      if(tap&&drag.jar===(pot||true)){
        if(pot?.phase==='walk'&&p[1]>h*.57&&!onJar(p))leaveJar()
        else tapJar(p)
      }
      if(tap&&drag.cross===(passage||true)){
        const sand=p[1]>h*.57&&!onArch(p)
        if(!passage||sand||passage.phase==='far'&&onArch(p))crossArch()
      }
      drag=null;return
    }
    if(drag.stuck)cue('release')
    if((drag.shell||drag.head)&&e.type==='pointerup'&&t-drag.start<.31&&hypot(p[0]-drag.p[0],p[1]-drag.p[1])<14){
      if(first){lastKnock=t;cue('knock')}
      if(startle()){drag=null;return}
    }
    if(drag.grab&&t-drag.grab.start>.31)cue('release')
    if(e.type==='pointerup'&&!drag.used&&!meal){
      if(tapPearl(p)){drag=null;return}
      if(tool==='hand'&&pickShell(p)){drag=null;return}
      if(tool==='bait'){if(stage==='inspect')stageTo('');feed(p)}
      else if(p[1]>h*.57)go(markSand(p))
    }
    drag=null
  }
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=end
  function stop(){drag=null;last=0}
  canvas.addEventListener('webglcontextlost',stop)
  canvas.addEventListener('webglcontextrestored',()=>{
    if(search?.cover)search.mask.dirty=true
  })
  window.addEventListener('blur',stop)
  document.addEventListener('visibilitychange',stop)
  canvas.oncontextmenu=e=>e.preventDefault()

  let overlayUsed=false
  function effects(){
    if(overlayUsed)ctx.clearRect(0,0,w,h)
    if(ripple&&t-ripple.start>=.55)ripple=null
    if(bubbles&&t-bubbles.start>=1.24)bubbles=null
    overlayUsed=!!(game||ripple||bubbles||sand.length)
    if(ripple){
      const age=t-ripple.start
      ctx.strokeStyle='rgba(255,255,255,'+.86*(1-ease(age,.08,.55))+')'
      ctx.lineWidth=2
      ctx.beginPath();ctx.ellipse(...project(ripple.p),(.12+age)*scale,(.06+age*.45)*scale,0,0,2*PI);ctx.stroke()
    }
    while(sand.length&&t-sand[0].start>.52)sand.shift()
    for(const puff of sand){
      const [x,y]=project(puff.p),d=(t-puff.start)/.52
      ctx.fillStyle='rgba(255,232,178,'+.52*sin(PI*d)+')'
      for(let i=0;i<10;i++){
        const dx=puff.side*(.1+.64*d)*(1+.53*cos(i*4))
        const dy=.08+.1*sin(i)-sin(d*PI)*(.15+.16*sin(i*5))
        ctx.beginPath();ctx.arc(x+dx*scale,y+dy*scale,.028*scale,0,2*PI);ctx.fill()
      }
    }
    if(bubbles){
      const [x,y]=project(bubbles.p)
      for(let i=0;i<3;i++){
        const a=t-bubbles.start-.12*i
        if(a<=0||a>=1)continue
        const bx=x+(.32*sin(a*6+i)-a*.66)*scale,by=y-scale*a*(1.8+i*.3)
        const r=scale*(.092-i*.018)*ease(a,0,.16)
        ctx.lineWidth=max(1,r*.23)
        ctx.strokeStyle='rgba(255,255,255,'+.9*sin(a*PI)+')'
        ctx.fillStyle='rgba(103,215,225,'+.42*sin(a*PI)+')'
        ctx.beginPath();ctx.arc(bx,by,r,0,2*PI);ctx.fill();ctx.stroke()
      }
    }
  }
  // 跟随原有帧循环。持续低帧时平滑退回静态海床，切后台的间隔不参与判断。
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  let raf,lastPose,slow=0,light=0
  function frame(ms){
    raf=requestAnimationFrame(frame)
    if(document.hidden||gl.isContextLost()||ms<last)return
    const dt=last?min(.06,(ms-last)/1000):0
    if(last&&ms-last<150&&light>.95)slow=min(2,max(0,slow+(ms-last>39?dt:-dt*2)))
    last=ms;t+=dt
    const sunlight=!reduced.matches&&!naiHost.night&&!game&&slow<2
    light=max(0,min(1,light+(sunlight?dt:-dt)*1.8))
    const flightTime=jet?t-jet.start:-1
    const airborne=jet&&flightTime<1.73
    const motion=airborne?jetAway(flightTime):walk?crawl():{paths:pose(t,0,0)}
    if(passage)archFrame(motion)
    if(pot)jarFrame(motion)
    if(game)catchFrame(motion,dt)
    const {paths,bob=0,sway=0}=motion
    follow(dt)
    if(jet&&search&&flightTime>=1.73)jet=null
    if(jet&&!search&&flightTime>=.17){
      const [px,py]=project(add(jet.origin,jet.shell?[-jet.dir*.24,2.18,1.29]:[-jet.dir*.44,1.03,.93]))
      motion.cloud={x:px/w,y:py/h,age:flightTime-.17,dir:jet.dir}
      if(flightTime>3.22)jet=null
    }
    lower=paths
    if(!passage&&!pot&&!game&&!airborne&&!first&&!search&&!pearl)idle(lower,dt,walk||meal||feast||touch)
    if(drag?.grab?.target){
      drag.grab.offset=mix(drag.grab.offset,drag.grab.target,1-exp(-29*dt))
    }
    if(!game){
      shells(motion,dt)
      if(search)searchFrame(motion)
      pearlFrame(motion)
      updateInvitation()
    }
    const {squash=0,held}=touch?respond(lower):{}
    const age=pot?.bait?t-pot.bait.start:meal?.start==null?0:t-meal.start
    const glance=meal?1-ease(age,1.48,2.07):0
    const [x,y]=project(center)
    const aim=passage?.phase==='walk'?project([archX,archFloor()/.954,0]):
      pot&&pot.phase!=='inside'?project(rimPoint()):game?.aim?here(game.aim):airborne?project(jet.origin):stage==='inspect'?project(dock(inspectSide)):meal?project(meal.aim||meal.p):pearl?.p?project(add(center,pearl.p)):focus&&t<focus.until?focus.p:null
    const gx=motion.passage?motion.passage.yaw*.54:aim?limit((aim[0]-x)/scale*.52,1):.39*sin(t*1.04)
    const gy=motion.passage?-.26+.17*sin(t*2):aim?limit((y-aim[1])/scale*.56-1,1):.16*sin(t*1.47)
    lookX+=(gx*(meal?glance:1)-lookX)*(1-exp(-9*dt))
    lookY+=(gy*(meal?glance:1)-lookY)*(1-exp(-9*dt))
    leanWalk+=(sway-leanWalk)*(1-exp(-12*dt))
    dipWalk+=(bob-dipWalk)*(1-exp(-14*dt))
    const lean=lookX*.16+.034*sin(t*1.73)+leanWalk
      +(meal?meal.side*(.11*pulse(age,.15,.75,.85,1.27)+.095*pulse(age,1.55,1.99,2.1,2.32)):0)
    const duck=airborne?max(jet.squash*(1-ease(flightTime,0,.17)),pulse(flightTime,0,.15,.17,.37)):0
    const land=pulse(flightTime,1.19,1.37,1.39,1.65)
    const breathe=.03*sin(t*2.45)+dipWalk-.34*squash-.32*duck-.18*land-.13*glance-.105*pulse(age,.55,.83,.89,1.15)+.09*pulse(age,.96,1.21,1.25,1.56)
    const {food,size=0,open=0,swallow=0,tilt=0,chew:multiChew}=pot?.bait?jarBait(motion,lean,breathe):
      meal?(first?steal(motion):eat(lower,lean,breathe)):feast?dine(motion,lean,breathe):{}
    if(meal){
      meal.aim=add(center,food)
      motion.feedingArm=meal.i
      motion.shrimpSide=meal.side
      motion.shrimpTilt=tilt
    }
    clearShells(motion)
    const blink=max(stage==='carry'?pulse(t-lastKnock,0,.05,.09,.19):0,meal?0:pow(max(0,cos(t*1.73+1.7)),180),squash,swallow,duck,pulse(flightTime,1.29,1.37,1.42,1.55))
    const chew=first?0:multiChew??chewing(age)
    const label=airborne?'溜了溜了':held?'吸住啦':touch?touch.i<0?'眯起眼睛':'卷卷腕尖':
      walk?meal?'闻到虾味了':'贴沙爬行':meal?age<.76?'探腕找虾':age<2.12?'卷起小虾':'嚼一嚼':'晒太阳'
    status(motion.label||label)
    if(light>0)motion.sun={t,amount:light,camera,height:h/scale}
    lastPose={motion,lower,lean,breathe:breathe-(motion.gem?.dip||0)+.078*swallow-.048*chew,blink,open:open+.31*chew+pow(motion.alert||0,3),food,size,width,cx:x/w,cy:y/h,lookX,lookY}
    draw(lastPose)
    effects()
    if(game)catchRings()
  }
  shellHint()
  // 同步画首帧，等浏览器首次回调再开始计时，避免慢编译时镜头和颈部反向插值。
  frame(0)
  const detailTimer=setTimeout(sharpen,naiHost.light?1800:500)
  naiHost.ready({
    canvas,overlay:fx,volume:adjust,tool:changeTool,setPinned,night,
    draw:layout,
    leave(){if(game)$('quit').click()},
    background(context,pad,width,height){
      const bw=2*edge*scale,bh=max(h,bw/3)
      context.save()
      const layer=image=>context.drawImage(image,((edge+camera)*scale-w/2)/bw*image.width,(1-h/bh)*image.height,
        w/bw*image.width,h/bh*image.height,pad,pad,width,height)
      layer(backdrop)
      if(naiHost.night){
        context.globalCompositeOperation='multiply'
        context.fillStyle=getComputedStyle(bay).backgroundColor
        context.fillRect(pad,pad,width,height)
        context.globalCompositeOperation='source-over'
        layer(moonlight)
      }
      context.restore()
      if(lastPose)draw(lastPose)
    },
    dispose(){
      cancelAnimationFrame(raf)
      clearTimeout(reminder);clearTimeout(detailTimer)
      observer.disconnect();viewportObserver.disconnect()
      dispose()
      bay.style.backgroundImage='none'
    }
  })
}
