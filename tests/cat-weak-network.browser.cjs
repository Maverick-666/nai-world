// Run against a built directory. No remote requests or player data.
const {chromium,webkit}=require('playwright'),path=require('node:path'),assert=require('node:assert/strict')
const root=path.resolve(process.argv[2])
;(async()=>{
 const browser=process.argv[3]==='webkit'?await webkit.launch():await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
  const errors=[]
  let scriptFailures=0,blocked=0
  p.on('pageerror',e=>errors.push(e.message))
  let release
  const delay=new Promise(resolve=>{release=resolve})
  await p.route('**/*',async r=>{
   const u=new URL(r.request().url())
   if(u.origin!=='https://test.invalid')return r.abort()
   if(u.pathname.startsWith('/api/'))return r.fulfill({json:{ok:true}})
   if(u.pathname.endsWith('/panoramaAudio.js')&&u.pathname!=='/js/panoramaAudio.js'){
    errors.push('wrong module path: '+u.pathname)
    return r.fulfill({status:404})
   }
   if(u.pathname.endsWith('catChase.js')&&scriptFailures++===0)return r.abort()
   if(/(yard|effects|kitchen|finish)-v51.flac|chase-music.json/.test(u.pathname)){
    blocked++
    await delay
    return r.abort().catch(()=>{})
   }
   return r.fulfill({path:path.join(root,u.pathname.slice(1)||'index.html')})
  })
  await p.goto('https://test.invalid/?species=cat')
  await p.tap('#enterGameBtn')
  await p.waitForFunction(()=>startupGate.hidden&&stageLoading.hidden&&document.documentElement.dataset.habitat==='cat')
  const f=p.frames().find(fr=>fr.url().includes('cat-panorama'))
  const dot=await f.evaluate(()=>{
   naiHost.view.tool('tertiary')
   follow=false;left=W-view
   return [(1910-left)/view,530/H]
  })
  const r=await f.locator('canvas').first().boundingBox()
  const tap=()=>p.touchscreen.tap(r.x+dot[0]*r.width,r.y+dot[1]*r.height)
  await tap()
  await f.waitForFunction(()=>round!==null,null,{timeout:8500})
  assert(scriptFailures>=2)
  await f.waitForFunction(()=>round.phase==='ready')
  assert.deepEqual(errors,[])
  assert(blocked>0)
  await f.evaluate(()=>{round.lead=6;phase('done','完成','');document.querySelector('#toYard').click()})
  await f.waitForFunction(()=>round.yard)
  assert(!await f.evaluate(()=>!!music.src))
  release()
  await f.click('#leave')
  await f.waitForFunction(()=>round===null)
  await f.evaluate(()=>naiHost.view.resume({role:'mouse',hard:false,lead:6}))
  assert(await f.evaluate(()=>round.yard&&round.role==='mouse'))
  await f.click('#leave')
  assert.deepEqual(errors,[])
  console.log('PASS laser at mouse → kitchen → yard → resume with sound unavailable, first script request lost')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})
