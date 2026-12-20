// 传入本地打包目录，第二个参数可指定截图目录。拦截全部业务请求。
const {chromium}=require('playwright'),path=require('node:path'),assert=require('node:assert/strict')
const root=path.resolve(process.argv[2]),out=process.argv[3]
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'})
  // 此用例验证普通网络的预览图和高清补图。弱网由 scene-order 覆盖。
  await p.addInitScript(()=>Object.defineProperty(navigator,'connection',{value:{downlink:8}}))
  const errors=[],requests=[]
  let releaseDay
  const pendingDay=new Promise(resolve=>{releaseDay=resolve})
  p.on('pageerror',e=>errors.push(e.message))
  await p.route('**/*',async r=>{
   const u=new URL(r.request().url())
   if(u.origin!=='https://test.invalid')return r.abort()
   if(u.pathname.startsWith('/api/'))return r.fulfill({json:{ok:true}})
   requests.push(u.pathname)
   if(u.pathname.endsWith('/mobile-v51/d1c710107e276e7a.webp'))await pendingDay
   if(u.pathname.endsWith('/mobile-v51/deb49c40a505f03f.webp'))return r.abort()
   return r.fulfill({path:path.join(root,u.pathname.slice(1)||'index.html')})
  })
  await p.goto('https://test.invalid/?species=dog')
  await p.tap('#enterGameBtn')
  await p.waitForFunction(()=>startupGate.hidden&&stageLoading.hidden)
  const dog=p.frames().find(f=>f.url().includes('dog-panorama'))
  assert.deepEqual(await dog.evaluate(()=>art.slice(0,2).map(i=>i.naturalWidth)),[1086,1086])
  assert(!requests.some(s=>s.endsWith('/mobile-v51/deb49c40a505f03f.webp')))
  const failedNight=p.waitForEvent('requestfailed',r=>r.url().endsWith('/mobile-v51/deb49c40a505f03f.webp'))
  await p.tap('#themeToggle')
  await failedNight
  assert(await dog.evaluate(()=>night&&naiHost.background(art[1])===art[1]))
  await p.tap('#themeToggle')
  const before=await dog.evaluate(()=>canvas.toDataURL())
  releaseDay()
  await dog.waitForFunction(()=>art[0].detail?.naturalWidth===2172)
  assert.notEqual(await dog.evaluate(()=>canvas.toDataURL()),before)
  await p.evaluate(()=>localStorage.setItem('nai:last-challenge:v1',JSON.stringify({type:'yard',species:'cat',role:'mouse',hard:true})))
  await p.tap('#galleryBtn')
  const issues=[]
  for(const [width,height] of [[390,844],[320,568],[375,667],[430,932],[568,320],[844,390]]){
   await p.setViewportSize({width,height})
   for(const tab of ['all','nature','ancient','mashup']){
    await p.tap('[data-gallery-series='+tab+']')
    if(out&&['all','nature'].includes(tab))await p.screenshot({path:path.join(out,width+'-'+tab+'.png')})
    const layout=await p.evaluate(()=>{
     const body=galleryModal.querySelector('.modal-body')
     const cards=galleryGrid.querySelectorAll('.gallery-card')
     const cramped=[gallerySeriesTabs,body,galleryResumeBtn,...cards,...galleryGrid.querySelectorAll('.gallery-card-foot,.gallery-section-head')].filter(e=>e.scrollWidth>e.clientWidth+1)
     return {count:cards.length,columns:[...cards].filter(e=>e.getBoundingClientRect().top===cards[0].getBoundingClientRect().top).length,overflow:cramped.map(e=>e.id||e.className),height:body.clientHeight,top:body.scrollTop}
    })
    if(!layout.count||layout.columns<Math.min(2,layout.count)||layout.overflow.length||layout.height<145||layout.top>0)issues.push({width,tab,...layout})
    await p.evaluate(()=>galleryModal.querySelector('.modal-body').scrollTop=450)
   }
  }
  await p.tap('#galleryCloseBtn')
  await p.setViewportSize({width:390,height:844})
  await p.tap('#themeToggle')
  await p.tap('#landscapeBtn')
  await p.tap('#galleryBtn')
  await p.tap('[data-gallery-series=nature]')
  await p.waitForFunction(()=>gallerySeriesTabs.scrollWidth<=gallerySeriesTabs.clientWidth)
  assert(await p.evaluate(()=>document.body.classList.contains('is-forced-landscape')&&document.documentElement.dataset.theme==='night'))
  if(out)await p.screenshot({path:path.join(out,'rotated.png')})
  await p.tap('[data-jump-species=turtle].gallery-card')
  await p.waitForFunction(()=>galleryModal.hidden&&stageLoading.hidden&&document.documentElement.dataset.habitat==='turtle')
  const turtle=p.frames().find(f=>f.url().includes('turtle-panorama'))
  assert(!requests.some(s=>s.endsWith('/mobile-v51/b84d6cd5657357c9.webp')))
  await turtle.evaluate(()=>{reset(1);draw()})
  assert(await turtle.evaluate(()=>raceBank.naturalWidth===1086))
  await turtle.waitForFunction(()=>raceBank.detail?.naturalWidth===2172)
  assert.deepEqual(errors,[])
  assert.deepEqual(issues,[])
  console.log('Gallery and mobile panorama PASS')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
