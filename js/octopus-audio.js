// 珊瑚浅湾。首个手势才建音频图，音效与配乐共用静音开关。
function createBayAudio(){
  let ctx,out,foam,band,mix,next,step,enabled=naiHost.volume>0
  const volume=1.92
  let lastSand=-1,lastWipe=-1,lastFull=-1,lastReturn=-1,run=0
  const now=()=>ctx.currentTime
  function wake(){
    if(!enabled||!window.AudioContext)return
    if(!ctx){
      ctx=naiHost.createAudioContext()
      if(!ctx)return
      out=ctx.createGain()
      out.gain.value=volume*naiHost.volume
      out.connect(ctx.destination)
      // 独立的噪声源，避免声音开关影响喷墨概率和出珠顺序。
      foam=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
      const data=foam.getChannelData(0)
      let seed=389
      for(let i=0;i<data.length;i++){
        seed=seed*16807%2147483647
        data[i]=seed/1073741824-1
      }
      const water=ctx.createBufferSource(),tide=ctx.createBiquadFilter(),swell=ctx.createOscillator()
      water.buffer=foam;water.loop=true
      tide.type='lowpass';tide.frequency.value=317;tide.Q.value=1.75
      const depth=ctx.createGain(),bed=ctx.createGain()
      swell.frequency.value=.106;depth.gain.value=102
      swell.connect(depth).connect(tide.frequency)
      bed.gain.value=.049
      water.connect(tide).connect(bed).connect(out)
      water.start();swell.start()
    }
    if(ctx.state==='suspended'||ctx.state==='interrupted')ctx.resume()
  }
  function adjust(value){
    enabled=value>0
    if(!ctx)return
    if(enabled)wake()
    out.gain.setTargetAtTime(value*volume,now(),.009)
  }
  function dispose(){
    enabled=false
    if(ctx){out.disconnect();ctx.close().catch(()=>{});ctx=null}
  }
  document.addEventListener('visibilitychange',()=>{
    if(!ctx)return
    if(document.hidden)ctx.suspend()
    else if(enabled)wake()
  })

  // 共用短包络。音高、滤波扫频和起音全部按声卡时钟安排。
  function voice(at,dur,level,from,to,type='sine',bus=out,attack=.006){
    const gain=ctx.createGain(),air=type==='air'
    const src=air?ctx.createBufferSource():ctx.createOscillator()
    const node=air?ctx.createBiquadFilter():src
    if(air){
      src.buffer=foam;src.connect(node)
      node.type='bandpass';node.Q.value=1.18
    }else src.type=type
    node.frequency.setValueAtTime(from,at)
    node.frequency.exponentialRampToValueAtTime(to,at+dur*.8)
    gain.gain.setValueAtTime(0,at)
    gain.gain.linearRampToValueAtTime(level,at+attack)
    gain.gain.exponentialRampToValueAtTime(.0001,at+dur)
    node.connect(gain).connect(bus)
    if(air)src.start(at,at%1)
    else src.start(at)
    src.stop(at+dur)
  }
  function cue(event){
    if(!enabled||!ctx||document.hidden)return
    const t=now()
    const bubble=(f,v,delay=0)=>voice(t+delay,.135,v,f,f*2.16)
    const wash=(a,b,d,v,delay=0)=>voice(t+delay,d,v,a,b,'air',out,Math.min(.062,d*.23))
    const ring=(f,v,delay=0)=>{
      voice(t+delay,.66,v,f,f)
      voice(t+delay,.15,v*.28,f*2.74,f*2.74)
      voice(t+delay+.092,.49,v*.23,f*1.005,f)
    }
    const shell=(f,v,delay=0)=>{
      voice(t+delay,.26,v,f,f*.92,'triangle')
      voice(t+delay,.19,v*.47,f*1.49,f*1.47)
      voice(t+delay,.074,v*.6,f*2.27,f*2.19)
      wash(2050,800,.07,v*.82,delay)
    }
    switch(event){
      case 'sand':
      case 'carry':
        if(t-lastSand<.19)return
        lastSand=t
        wash(1050+346*Math.sin(t*11),305,.28,.061+.009*Math.cos(t*13))
        if(event==='carry')shell(223,.044)
        else bubble(173+31*Math.sin(t*9),.024,.04)
        break
      case 'touch':voice(t,.26,.14,357+39*Math.sin(t*7),144,'triangle');bubble(296,.046,.058);break
      case 'grip':
        wash(570,1560,.14,.16);bubble(395,.102,.037);bubble(535,.045,.096)
        break
      case 'release':voice(t,.19,.11,733,178);bubble(320,.07,.061);break
      case 'ripple':bubble(255,.087);wash(780,340,.23,.085);break
      case 'bait':voice(t,.19,.087,721,257);bubble(357,.065,.086);break
      case 'bite':
        wash(2630,750,.15,.25);wash(1720,470,.12,.21,.094);wash(1240,490,.1,.18,.144)
        voice(t+.14,.31,.14,301,99);bubble(238,.077,.31);bubble(399,.038,.39)
        break
      case 'jet':
        voice(t,.41,.18,184,51,'triangle')
        wash(330,1520,.32,.45);wash(1250,142,.93,.38,.079)
        wash(476,115,.97,.25,.17);wash(993,305,.57,.146,.41)
        bubble(272,.074,.19);bubble(389,.056,.27);bubble(513,.041,.39)
        break
      case 'splat':
        wash(1640,215,.58,.47);voice(t,.34,.153,264,65)
        bubble(168,.12,.075);bubble(263,.066,.2);bubble(194,.046,.34);break
      case 'clear':wash(950,190,.56,.13);bubble(393,.06);bubble(536,.047,.091);break
      case 'wipe':
        if(t-lastWipe<.13)return
        lastWipe=t;wash(730,1360+420*Math.sin(17*t),.247,.142);break
      case 'land':wash(850,176,.39,.19);voice(t,.23,.1,165,68);break
      case 'pot':shell(224,.15);shell(151,.056,.082);break
      case 'knock':shell(318+14*Math.sin(t*5),.131);break
      case 'roll':wash(860,240,.47,.14);shell(246,.104,.18);shell(272,.066,.265);break
      case 'close':shell(193,.2);shell(352,.119,.083);wash(550,235,.34,.13);break
      case 'found':bubble(382,.11);ring(740,.084,.076);ring(988,.088,.2);break
      case 'take':bubble(327,.088);ring(740,.085,.042);break
      case 'pass':ring(880,.073);wash(633,1250,.22,.089);break
      case 'home':ring(988,.095);ring(1175,.081,.095);ring(1480,.057,.19);break
      case 'launch':shell(478,.068);bubble(490,.044,.03);break
      case 'reach':wash(660,1520,.19,.102);bubble(280,.042);break
      case 'catch':bubble(248,.074);ring(880,.082,.019);break
      case 'send':shell(590,.052);break
      case 'throw':wash(485,1870,.25,.13);bubble(535,.033,.063);break
      case 'return':
        // 连还时每颗只留一个音，依次往上走，给下一次接珠留出空隙。
        run=t-lastReturn<.48?(run+1)%6:0
        lastReturn=t
        ring([988,1175,1319,1480,1760,1976][run],.077-.005*run)
        break
      case 'full':
        if(t-lastFull<.25)return
        lastFull=t;shell(189,.133);shell(172,.115,.106);break
      case 'miss':
        voice(t,.44,.178,407,94,'triangle')
        voice(t+.068,.28,.09,220,76);wash(970,192,.29,.173,.048)
        break
      case 'end':{
        shell(213,.13)
        const notes=[587,494,440,294]
        notes.forEach((f,i)=>voice(t+.12+i*.16,i===3?.82:.33,.12,f,f*.994,'triangle'))
        bubble(294,.052,.84)
        break
      }
    }
  }

  // 《六只手不够用》 · D 大调，112 BPM。四小节问句、变奏、桥段、回到开头。
  // 和声每小节给出低音、五度和三声部短和弦。旋律按八分音符记，0 留白。
  const chords=[
    [38,45,54,59,64],[35,42,54,57,62],[40,47,55,59,62],[33,40,55,59,61],
    [42,49,57,61,64],[35,42,57,63,66],[43,50,54,59,62],[33,40,55,61,66]
  ]
  const bars=[0,1,2,3,4,5,2,7,6,3,4,1,2,7,0,3]
  const tune=[
    [74,0,69,71,0,74,78,0],[76,74,0,71,0,0,66,69],
    [71,0,67,71,0,74,76,0],[73,0,0,69,0,0,71,73],
    [74,0,69,71,0,74,78,81],[0,78,75,71,0,0,69,71],
    [76,0,74,71,0,67,71,0],[69,0,0,0,0,69,71,73],
    [74,0,0,79,0,78,74,0],[76,0,73,0,69,0,0,76],
    [81,0,0,78,0,76,73,0],[74,0,71,0,66,0,69,0],
    [67,71,74,0,0,71,76,0],[78,76,0,73,0,69,71,73],
    [74,0,0,69,0,66,62,0],[0,0,64,67,0,69,0,73]
  ]
  const hz=n=>440*2**((n-69)/12)
  function beat(at,i,stress){
    const bar=i>>4,k=i%16,chord=chords[bars[bar]]
    const play=(f,d,v,type='sine',end=f)=>voice(at,d,v,f,end,type,band)
    // 贝壳木琴的短泛音，桥段换成稍柔和的长音。
    const n=tune[bar][k>>1]
    if(k%2===0&&n){
      const f=hz(n),soft=bar>=8&&bar<12
      play(f,soft?1.16:.81,.095,soft?'sine':'triangle')
      play(f*3.01,.092,.019)
      play(f*1.005,.54,.037)
    }
    if(k===0||k===6||k===10){
      const f=hz(chord[k===6?1:0])
      play(f,k===0?.84:.5,.125,'triangle',f*.989)
      play(2*f,.39,.058)
    }
    if(k===3||k===9||k===14){
      for(let j=2;j<5;j++)play(hz(chord[j]),k===9?.62:.45,.035,'triangle')
    }
    if(k===0||k===8)play(137,.21,.115,'sine',42)
    if(k===4||k===12){play(855,.071,.046,'triangle',706);play(1820,.084,.09,'air',970)}
    if(k%4===2)play(5150,.12,.086,'air',2700)
    // 持珠越多，空拍里越能听见沙锤与小手鼓，旋律速度保持不变。
    if(stress>.02&&k%2)play(4110,.078,.051*stress,'air',2220)
    if(stress>.02&&(k===7||k===13||k===15))play(k===7?395:311,.18,.067*stress,'sine',172)
  }
  function music(stress){
    if(!ctx||document.hidden||(!band&&!enabled))return
    const t=now()
    if(!band){
      band=ctx.createGain()
      mix=ctx.createGain()
      mix.gain.value=.91
      band.connect(mix).connect(out)
      // 短促的水下回声只给乐器，不拖长连点反馈。
      const delay=ctx.createDelay(),echo=ctx.createGain()
      delay.delayTime.value=60/112*3/4
      echo.gain.value=.16
      band.connect(delay).connect(echo).connect(mix)
      next=t+.012;step=0
    }
    // 提前排一个短窗口，掉帧或切回页面时不补播积压音符。
    if(next<t)next=t
    while(next<t+.112){
      if(enabled)beat(next,step,stress)
      next+=60/112/4*(step%2?.89:1.11)
      step=(step+1)%256
    }
  }
  function stopMusic(){
    if(!band)return
    mix.gain.setTargetAtTime(0,now(),.021)
    band=mix=null
  }
  return {wake,adjust,cue,music,stopMusic,dispose}
}
