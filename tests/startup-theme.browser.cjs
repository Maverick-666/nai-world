// 用模拟接口和实际打包目录检查首屏、加载、静音和进场后的音频释放。
const {chromium}=require('playwright'),path=require('node:path'),assert=require('node:assert/strict')
const root=path.resolve(process.argv[2])
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required']})
 try {
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  p.setDefaultTimeout(10000)
  const errors=[],audio=[]
  p.on('pageerror',e=>errors.push(e.message))
  const main=/\/main(?:-[A-Z0-9]+)?\.js$/
  let release
  const hold=new Promise(resolve=>{release=resolve})
  await p.route('**/*',async r=>{
   const u=new URL(r.request().url())
   if(u.origin!=='https://test.invalid')return r.abort()
   if(u.pathname.startsWith('/api/'))return r.fulfill({json:{ok:true}})
   if(main.test(u.pathname))await hold
   if(u.pathname.startsWith('/assets/audio/'))audio.push(u.pathname)
   return r.fulfill({path:path.join(root,u.pathname.slice(1)||'index.html')})
  })
  await p.addInitScript(()=>{
   window.notes=0
   window.AudioContext=class extends AudioContext {
    constructor(){super();window.theme??=this;if(location.search.includes('blocked'))this.suspend()}
    resume(){
     if(location.search.includes('blocked')&&!navigator.userActivation.isActive)return Promise.reject(new Error('blocked'))
     return super.resume()
    }
    createOscillator(){if(this===window.theme)notes++;return super.createOscillator()}
   }
  })
  await p.goto('https://test.invalid/?species=cat')
  await p.waitForFunction(()=>notes>0&&startupMusic.getAttribute('aria-pressed')==='true')
  await p.goto('https://test.invalid/?species=cat&blocked=1')
  await p.waitForFunction(()=>theme.state==='suspended'&&startupMusic.getAttribute('aria-pressed')==='true')
  await p.touchscreen.tap(90,250)
  await p.waitForFunction(()=>notes>0&&theme.state==='running')
  await p.tap('#startupMusic')
  await p.waitForFunction(()=>theme.state==='suspended')
  await p.touchscreen.tap(90,250)
  assert(await p.evaluate(()=>theme.state==='suspended'&&startupMusic.getAttribute('aria-pressed')==='false'))
  await p.reload()
  assert(await p.evaluate(()=>!window.theme))
  await p.tap('#startupMusic')
  await p.waitForFunction(()=>notes>0)
  await p.reload()
  await p.waitForFunction(()=>theme.state==='suspended')
  const requested=p.waitForRequest(r=>main.test(new URL(r.url()).pathname))
  await p.tap('#enterGameBtn')
  await requested
  await p.waitForFunction(()=>notes>0)
  assert(await p.evaluate(()=>!startupLoading.hidden&&theme.state==='running'))
  assert.deepEqual(audio,[])
  release()
  await p.waitForFunction(()=>startupGate.hidden&&theme.state==='closed')
  await p.evaluate(()=>localStorage.setItem('nai_world_volume_v1','0'))
  await p.reload()
  assert(await p.evaluate(()=>!window.theme))
  assert.deepEqual(errors,[])
  console.log('Poster, loading, mute and fade PASS')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
