// 传入打包目录。拦截业务请求，模拟慢速手机和乱序返回。
const {chromium}=require('playwright'),path=require('node:path'),assert=require('node:assert/strict')
const root=path.resolve(process.argv[2])
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  p.setDefaultTimeout(6000)
  const paths=[],errors=[]
  let releaseElephant,releaseCat,releaseRoom
  const elephant=new Promise(resolve=>{releaseElephant=resolve})
  const cat=new Promise(resolve=>{releaseCat=resolve})
  const room=new Promise(resolve=>{releaseRoom=resolve})
  let holdPictures=false
  let release,fail=true
  const blocked=new Promise(resolve=>{release=resolve})
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(()=>Object.defineProperty(navigator,'connection',{value:{downlink:1}}))
  await p.route('**/*',async r=>{
   const u=new URL(r.request().url())
   if(u.origin!=='https://test.invalid')return r.abort()
   if(u.pathname.startsWith('/api/'))return r.fulfill({json:{ok:true}})
   paths.push(u.pathname)
   if(holdPictures){
    if(u.pathname.endsWith('/loading-v51/dog.webp'))return r.abort()
    if(u.pathname.endsWith('/loading-v51/elephant.webp'))await elephant
    if(u.pathname.endsWith('/loading-v51/cat.webp'))await cat
    if(u.pathname.includes('elephantScene')||u.pathname.includes('cat-panorama'))await room
   }
   if(u.pathname.includes('foxScene'))await blocked
   if(u.pathname.includes('bird-panorama')&&fail){fail=false;return r.abort()}
   return r.fulfill({path:path.join(root,u.pathname.slice(1)||'index.html')})
  })
  const ready=id=>p.waitForFunction(id=>startupGate.hidden&&stageLoading.hidden&&document.documentElement.dataset.habitat===id,id)
  const select=id=>p.locator('[data-species="'+id+'"]').first().evaluate(b=>b.click())
  await p.goto('https://test.invalid/?species=cat')
  await p.tap('#enterGameBtn')
  await ready('cat')
  assert(!paths.some(s=>/Scene-|catChase|hand-cat|cat-laugh|prop-cloth/.test(s)))
  assert(paths.some(s=>s.includes('/light-v51/')))
  const pending=p.waitForRequest(/foxScene/)
  await select('fox')
  await pending
  // 旧图仍可用、新图卡住、再切奶猫，奶象迟到也不能被放大裁切。
  await p.locator('.loading-picture img').waitFor({state:'visible'})
  holdPictures=true
  const image=p.locator('.loading-picture img')
  await select('elephant')
  assert.match(await p.locator('#loadingCaption').textContent(),/奶象/)
  assert(!await image.isVisible())
  await select('cat')
  const elephantDone=p.waitForEvent("requestfinished",r=>r.url().endsWith("/loading-v51/elephant.webp"))
  releaseElephant()
  await elephantDone
  assert.match(await p.locator('#loadingCaption').textContent(),/奶猫/)
  assert(!await image.isVisible())
  releaseCat()
  await image.waitFor({state:'visible'})
  assert(await image.evaluate(img=>img.currentSrc.endsWith('/cat.webp')&&img.naturalWidth===432&&Math.abs(img.clientWidth-img.parentElement.clientWidth*3)<=2))
  releaseRoom()
  await ready('cat')
  const failed=p.waitForEvent('requestfailed',r=>r.url().endsWith('/loading-v51/dog.webp'))
  await select('dog')
  await failed
  assert(await image.evaluate(img=>img.hidden))
  await ready('dog')
  const loaded=p.waitForEvent('requestfinished',r=>r.url().includes('foxScene'))
  release()
  await loaded
  const dog=p.frames().find(f=>f.url().includes('dog-panorama'))
  await dog.waitForFunction(()=>art[2].naturalWidth===768&&art[0].detail?.naturalWidth===2172)
  assert.equal(await p.evaluate(()=>localStorage['nai:last-species:v1']),'dog')
  await select('bird')
  await p.waitForFunction(()=>!sceneRetry.hidden)
  await p.locator('#sceneRetry').click()
  await ready('bird')
  await select('fox')
  await ready('fox')
  assert.deepEqual(errors,[])
  console.log('PASS')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
