// 在有 Playwright 和 Chrome 的环境运行 node tests/octopus.browser.cjs。固定步长只验玩法，不测帧率。
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {resolve}=require('node:path')
const root=resolve(process.argv[2]||__dirname+'/..')
async function check(browser,mobile){
  const viewport=mobile?{width:390,height:844}:{width:1020,height:860}
  const page=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile})
  const errors=[],visits=[]
  page.on('pageerror',err=>errors.push(err.message))
  const {SPECIES_CATALOG}=await import('../js/community.js')
  const oldDex=Object.fromEntries(SPECIES_CATALOG.slice(0,20).map(s=>[s.id,s.states.map(x=>x.key)]))
  await page.addInitScript(dex=>{
    if(window!==top||localStorage.nai_world_state_dex_v2)return
    localStorage.nai_world_state_dex_v2=JSON.stringify(dex)
    localStorage.nai_world_hourly_order_v1=JSON.stringify(Object.keys(dex))
    for(const tag of ['2_3','2_4_3','2_5_0','2_6_1','3_0_chicken','3_2_elephant','4_1_lamp_four_levels']){
      localStorage.setItem('nai_world_dex_mig_v'+tag,'1')
    }
  },oldDex)
  // 只在测试页读出屏幕触点和状态。通过真实控件完成操作，不直接改游戏状态。
  await page.route('**/*',route=>{
    const url=new URL(route.request().url())
    if(url.origin!=='https://test.invalid')return route.abort()
    if(url.pathname==='/api/bay')visits.push(route.request().postDataJSON())
    if(url.pathname.startsWith('/api/'))return route.fulfill({json:{ok:true}})
    const path=resolve(root,url.pathname.slice(1)||'index.html')
    if(!/octopus-(bay\.js|panorama\.html)$/.test(path))return route.fulfill({path})
    const source=readFileSync(path,'utf8').replace('function startBay(',`window.requestAnimationFrame=fn=>window.renderFrame=fn
    window.frameNo=performance.now()*24/1000
    Math.random=()=>.1
    window.bites=[]
    function startBay(`).replaceAll("cue('bite')","window.bites.push(t);cue('bite')")
    const body=source.replace('    effects()',`    effects()
    window.moveCamera=scrollToX
    window.bayState={
      x:center[0],carried:!!motion.gem?.hands[4]&&motion.gem.active&&motion.gem.p[2]>1.9,
      stored:stash,bites:window.bites,
      dining:!!feast,served:motion.snacks?.length||0,
      tips:[4,5,2,3].map(i=>lower[i].at(-1)[1]),
      t,lean,cx:lastPose.cx,light:motion.sun?.amount||0,
      pot:pot?.phase,passage:passage?.phase,jar:project(rimPoint()),arch:project([archX,(archFloor()+2)/.954,0]),
      home:project(nest()),pearl:pearl?.p&&here(pearl.p),phase:pearl?.phase,
      shell:project(dock(camera<0?-1:1)),stage,center:project(center),scale,walking:!!walk,site:search?.site.x,
      ring:game?.balls[0]&&here([game.balls[0].target[0],0,game.balls[0].target[2]]),
      ball:game?.balls[0]&&here(game.balls[0].p)
    }
    `)
    return route.fulfill({body,contentType:path.endsWith('.html')?'text/html':'application/javascript'})
  })
  await page.goto('https://test.invalid/?species=octopus')
  const enter=async()=>{
    await page.click('#enterGameBtn')
    await page.waitForFunction(()=>startupGate.hidden&&stageLoading.hidden&&document.querySelector('.panorama iframe')?.panorama.view)
    return page.frames().find(f=>f.url().includes('octopus-panorama'))
  }
  let f=await enter(),box
  let state
  const advance=async frames=>{
    box=await f.locator("#bay").boundingBox()
    state=await f.evaluate(n=>{
      for(let i=0;i<n;i++)window.renderFrame(++window.frameNo*1000/24)
      return window.bayState
    },frames)
  }
  const tap=async([x,y],dy=0)=>{
    const input=mobile?page.touchscreen:page.mouse
    await input[mobile?'tap':'click'](box.x+x,box.y+y+dy*state.scale)
    await advance(1)
  }
  const pan=async x=>{
    await f.evaluate(x=>window.moveCamera(x),x)
    await advance(2)
  }
  const button=id=>id==='bait'||id==='hand'?page.click(id==='bait'?'#toolSecondary':'#toolPrimary'):f.locator('#'+id).click({timeout:2000})
  const progress=async n=>{
    const dex=await page.evaluate(()=>JSON.parse(localStorage.nai_world_state_dex_v2))
    for(const id of Object.keys(oldDex))assert.deepEqual(dex[id],oldDex[id],id)
    assert.equal(dex.octopus?.length||0,n)
  }
  assert(await f.evaluate(()=>!!gl), 'WebGL2 unavailable')
  const hint=()=>f.locator('#hint').textContent()
  const leave=async()=>{
    assert.equal(await f.locator('#leave').isVisible(),!mobile)
    if(mobile)await tap([box.width*.64,box.height*.89])
    else await button('leave')
  }
  const pin=async enabled=>{
    await page.click('#infoBtn')
    await page.locator('#actionHints').setChecked(enabled)
    await page.click('#infoBtn')
  }
  assert.equal(await f.locator('#locate').isVisible(),false)
  // 首次编译着色器可能很慢，首个动画回调的时间戳早于同步绘制。
  const initial=await f.evaluate(()=>{
    const frames=[window.bayState]
    for(const ms of [1,601,600,617]){
      window.renderFrame(ms)
      frames.push(window.bayState)
    }
    window.frameNo=617*24/1000
    return frames
  })
  assert.equal(initial[1].t,0)
  assert.equal(initial[3].t,initial[2].t)
  for(const {cx,lean} of initial){
    assert(Math.abs(cx-.5)<.001&&Math.abs(lean)<.05)
  }
  await advance(20);assert.equal(state.light,1)
  await page.emulateMedia({reducedMotion:'reduce'})
  await advance(20);assert.equal(state.light,0)
  await page.emulateMedia({reducedMotion:'no-preference'})
  await advance(20);assert.equal(state.light,1)
  await advance(80);assert.equal(state.light,0) // 固定 24 帧持续低帧后退回静态海床。
  // 夜间横拖和拍照应取自同一段海床。反复切换只保留一张微光层。
  const photo=()=>f.evaluate(()=>{
    const c=document.createElement('canvas'),g=c.getContext('2d')
    naiHost.view.background(g,0,120,80)
    return g.getImageData(60,65,1,1).data[1]
  })
  const day=await photo()
  for(let i=0;i<2;i++){
    await page.click('#themeToggle');await advance(2)
    assert(await photo()<day)
    await pan(12)
    assert.equal(await f.locator('#moonlight').count(),1)
    assert(await f.evaluate(()=>Math.abs($('moonlight').getBoundingClientRect().x-$('bay').getBoundingClientRect().x-parseFloat($('bay').style.backgroundPositionX))<1))
    await page.click('#themeToggle');await advance(2)
    assert(!await f.locator('#moonlight').isVisible())
    await pan(-.85)
  }
  await pan(-24);await tap(state.jar);await advance(18);await leave();await advance(30)
  assert(!state.pot)
  await progress(0)
  await pan(-24);await tap(state.jar);await advance(260);await progress(1)
  assert.match(await hint(),/沙地/)
  await button('bait');assert.match(await hint(),/小虾/)
  assert.equal(await page.locator('#toolHintPill').isVisible(),false)
  await tap(state.jar,2);await advance(78);await button('hand')
  assert.equal(await hint(),'')
  await pin(true);assert.match(await hint(),/沙地/)
  await pin(false);assert.equal(await hint(),'')
  await leave();await advance(68);assert(!state.pot)
  await pan(-24);await tap(state.shell,.58);await advance(105);assert.equal(state.stage,'inspect')
  await pan(0);await tap(state.home);assert.equal(state.phase,'call');await advance(15)
  // 取珠路上先点目的地，持珠中途换方向，最后从远处走回扇贝。
  await pan(-12);await tap([box.width*.5,box.height*.86])
  for(let i=0;i<30&&state.phase==='call';i++)await advance(8)
  assert.equal(state.phase,'take')
  await advance(65)
  assert(state.walking&&state.carried)
  await advance(110);assert(state.x< -10&&state.carried)
  await pan(12);await tap([box.width*.5,box.height*.86]);await advance(36)
  assert(state.walking&&state.carried&&state.x> -10)
  await pan(-15);await tap([box.width*.5,box.height*.86]);await advance(120)
  assert(!state.walking&&state.carried&&state.x< -13)
  if(mobile)await tap(state.pearl)
  else {await pan(0);await tap(state.home)}
  await advance(34);assert(state.walking&&state.carried)
  for(let i=0;i<24&&state.phase==='hold';i++)await advance(5)
  assert.equal(state.phase,'pass');assert(Math.abs(state.x+.85)<.01)
  await advance(55);await progress(1);await advance(47);await progress(2)
  assert.match(await hint(),/接不住啦/)
  await pan(-24)
  assert.doesNotMatch(await hint(),/接不住啦/)
  await pan(0)
  assert.equal(await hint(),'')
  await tap(state.home);assert.match(await hint(),/光圈/);await advance(25);await tap(state.ring);await advance(68);await progress(2)
  await tap(state.ball);await advance(10);await progress(2);await advance(30);await progress(3)
  await advance(240)
  assert(await f.locator('#result').isVisible())
  assert.equal(await f.locator('#hint').isVisible(),false)
  const personal=await page.evaluate(()=>Number(localStorage.getItem('nai:octopus:best:v1')))
  assert(personal>0)
  await button('again');await advance(20)
  assert.equal(await f.locator('#result').isVisible(),false)
  assert.equal(await hint(),'')
  await button('quit');await advance(8)
  await pan(24);await tap(state.arch);await advance(10);await leave();await advance(24)
  assert(!state.passage)
  await pan(24);await tap(state.arch);await advance(265);await progress(4)
  await leave();await advance(94);assert(!state.passage)
  assert.doesNotMatch(await hint(),/接不住啦/)
  await pan(24);await tap(state.shell,.58);await advance(105)
  await tap(state.shell,.58);await advance(59);assert.equal(state.stage,'carry')
  const storeShrimp=async n=>{
    await button('bait')
    for(let i=1;i<=n;i++){
      await tap([box.width*(i%2?.46:.54),box.height*.88])
      await advance(128)
      assert.equal(state.stored,i,'只计入已经收到壳里的虾')
    }
    await button('hand')
  }
  await storeShrimp(1)
  await pan(-24);await tap(state.shell,.58);await advance(320);await progress(5)
  assert.equal(state.stored,1)
  const before=state.bites.length
  assert(await f.locator('#leave').isVisible())
  for(let i=0;i<4;i++){await tap(state.center,-2.1);await advance(2)}
  await advance(45)
  for(const y of [.45,.22,.72,.58]){
    await page.mouse.move(box.x+10,box.y+box.height*y)
    await page.mouse.down()
    await page.mouse.move(box.x+box.width-10,box.y+box.height*y,{steps:10})
    await page.mouse.up()
  }
  await advance(30)
  assert(await f.locator('#locate').isVisible())
  // 擦掉墨水后，伪装中的章鱼不能让扇贝透明边缘露出白色方框。
  await pan(0)
  const shellEdge=await f.evaluate(()=>{
    window.renderFrame(++window.frameNo*1000/24)
    const {home:[x,y],scale}=window.bayState
    const pixel=new Uint8Array(4)
    gl.readPixels((x+.88*scale)*canvas.width/canvas.clientWidth,canvas.height-y*canvas.height/canvas.clientHeight,
      1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
    return [...pixel]
  })
  assert(Math.max(...shellEdge.slice(0,3))<=shellEdge[3]+1,'扇贝边缘应保留预乘透明度 '+shellEdge)
  for(let i=0;i<2;i++){await button('locate');assert.match(await hint(),/听到动静/)}
  await pan(state.site);await tap(state.center,-.8);await advance(46)
  assert.equal(await f.locator('#locate').isVisible(),false)
  await progress(6)
  assert.equal(state.stored,0)
  assert(state.dining)
  await advance(440)
  assert(!state.dining)
  assert.equal(state.bites.length,before+1,'躲猫猫结束后回到落虾处')
  await pan(0);await tap(state.home);await advance(245);await tap(state.pearl);await advance(120)
  await progress(6)
  assert.equal(await f.evaluate(()=>gl.getError()),0)
  assert.deepEqual(errors,[])
  await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')))
  await page.waitForTimeout(100)
  const last=visits.at(-1)
  assert(last?.gl&&last.ready)
  for(const key of ['jar','arch','ink','pickup','pearl','search','egg_hide','egg_home','coconut','feed'])assert(last.counts[key]>0,key)
  assert.deepEqual(['start','finish','again','quit'].map(k=>last.counts[k]),[2,1,1,1])
  await page.reload();f=await enter()
  await advance(2);await pan(-24);await tap(state.jar);await advance(260)
  assert.equal(state.pot,'inside')
  assert.equal(await hint(),'')
  await pin(true)
  await page.reload();f=await enter()
  assert(await page.isChecked('#actionHints'))
  await advance(2);await pan(-24);await tap(state.jar);await advance(260)
  assert.match(await hint(),/沙地/)
  await pin(false)
  await progress(6)
  await page.reload();f=await enter()
  await advance(5);await pan(24);await tap(state.shell,.58);await advance(195)
  await tap(state.shell,.58);await advance(89);assert.equal(state.stage,'carry')
  await storeShrimp(6)
  assert.equal(state.bites.length,0)
  await button('leave');await advance(59)
  assert.equal(state.stored,0)
  assert.equal(state.served,6)
  await advance(42)
  assert(state.tips.every(y=>y>.34),'四条腕一起拿虾')
  await advance(72)
  assert(state.bites.length>0&&state.bites.length<4&&state.served>0)
  assert(state.tips[0]>.34,'第一条腕在其他腕送餐时再次取虾')
  await advance(176)
  assert(!state.dining)
  assert.equal(state.bites.length,6)
  state.bites.slice(1).forEach((at,i)=>assert(at-state.bites[i]>1))
  assert.equal(await f.evaluate(()=>gl.getError()),0)
  await progress(6)
  const summary=await page.evaluate(async()=> (await import(document.querySelector('link[rel=modulepreload][href*="/session-"]')?.href||'./js/session.js')).community.getDexProgress())
  assert.equal(summary.unlockedStates,162)
  assert.equal(summary.unlocked,21)
  assert.deepEqual(errors,[])
  await page.reload();f=await enter()
  await advance(4);await pan(0);await tap(state.home,-1.15);await advance(320)
  await button('pearlBoard')
  assert(await page.locator('[data-board="pearl"][aria-pressed="true"]').isVisible())
  assert.equal(await page.locator('#lbMeStats').innerText(),'单局接住最多 · '+personal+' 颗')
  assert(!await page.locator('dialog.panorama').evaluate(el=>el.matches(':modal')))
  await page.click('#communityCloseBtn')
  assert.deepEqual(errors,[])
  await page.close()
  console.log(viewport.width,'浅湾六项连续互动通过')
}

;(async()=>{
  const browser=await chromium.launch({channel:'chrome'})
  try{await Promise.all([check(browser,true),check(browser,false)])}
  finally{await browser.close()}
})()
