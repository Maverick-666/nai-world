// node tests/action-hints.browser.cjs [独立打包目录]。只在本地模拟站点操作。
const {chromium}=require('playwright'),path=require('node:path'),assert=require('node:assert/strict')
const root=path.resolve(process.argv[2]||__dirname+'/..')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.setDefaultTimeout(10000)
  await p.route('**/*',r=>{
   const u=new URL(r.request().url())
   if(u.origin!=='https://test.invalid')return r.abort()
   if(u.pathname.startsWith('/api/'))return r.fulfill({json:{ok:true}})
   return r.fulfill({path:path.join(root,u.pathname.slice(1)||'index.html')})
  })
  const ready=id=>p.waitForFunction(id=>startupGate.hidden&&stageLoading.hidden&&document.documentElement.dataset.habitat===id,id)
  const toggle=async value=>{
   await p.tap('#infoBtn')
   await p.locator('#actionHints').setChecked(value)
   await p.tap('#infoBtn')
  }
  const hint=p.locator('#toolHintPill')
  await p.goto('https://test.invalid/?species=dog')
  await p.tap('#enterGameBtn')
  await ready('dog')
  assert(!await p.isChecked('#actionHints'))
  await p.tap('#toolSecondary')
  assert.match(await hint.innerText(),/飞盘/)
  await p.tap('#toolPrimary');await p.tap('#toolSecondary')
  assert(!await hint.isVisible())
  await toggle(true)
  assert(await hint.isVisible())
  await p.reload()
  await p.tap('#enterGameBtn')
  await ready('dog')
  assert(await p.isChecked('#actionHints'))
  const {SPECIES_CATALOG}=await import('../js/community.js')
  for(const {id} of SPECIES_CATALOG){
   await p.locator('[data-species="'+id+'"]').first().evaluate(b=>b.click())
   await ready(id)
   const isBay=id==='octopus'
   const tip=isBay?p.frameLocator('.panorama iframe').locator('#hint'):hint
   assert(await tip.isVisible(),id)
   assert((await tip.textContent()).length>0,id)
   if(id==='bird')assert.match(await tip.textContent(),/长按带飞/)
   if(isBay)assert(!await hint.isVisible())
   for(const tool of ['Secondary','Tertiary','Quaternary']){
    const btn=p.locator('#tool'+tool)
    if(!await btn.isVisible()||!await btn.isEnabled())continue
    await btn.tap()
    assert(await tip.isVisible(),id+tool)
    assert(!await p.evaluate(()=>[eggOracleBar,snakeFluteBar].some(el=>!el.hidden&&el.getBoundingClientRect().top<toolHintPill.getBoundingClientRect().bottom)),id)
   }
  }
  await toggle(false)
  await p.reload();await p.tap('#enterGameBtn');await ready('dog')
  assert(!await p.isChecked('#actionHints'))
  await p.tap('#toolSecondary')
  assert(!await hint.isVisible())
  assert.deepEqual(errors,[])
  console.log('PASS',SPECIES_CATALOG.length,'species, teaching once, pin, reload, overlays')
 }finally{await browser.close()}
})()
