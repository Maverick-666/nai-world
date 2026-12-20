// 手机模拟。保留旧场景的引用，检查移除 iframe 时是否主动放掉画布和图源。
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path')
const root=path.resolve(process.argv[2]||path.join(__dirname,'..'))
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
  const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('crash',()=>errors.push('crash'))
  await p.route('**/*',r=>{
   const u=new URL(r.request().url())
   if(u.origin!=='https://test.invalid')return r.abort()
   if(u.pathname.startsWith('/api/'))return r.fulfill({json:{ok:true}})
   return r.fulfill({path:path.join(root,u.pathname.slice(1)||'index.html')})
  })
  await p.addInitScript(()=>{
   if(window===top)return
   window.Image=class extends Image{
    constructor(...args){super(...args);top.images.push(this)}
   }
  })
  await p.goto('https://test.invalid/?species=dog')
  await p.evaluate(()=>window.images=[])
  await p.tap('#enterGameBtn')
  const ready=id=>p.waitForFunction(id=>startupGate.hidden&&stageLoading.hidden&&document.documentElement.dataset.habitat===id,id)
  await ready('dog')
  for(let i=0;i<Number(process.argv[3]||1);i++){
   await p.frameLocator('dialog.panorama iframe').locator('canvas').first().tap({position:{x:80+180*(i%2),y:200}})
   await p.waitForTimeout(3000)
  }
  const route=['cat','turtle','mouse','scorpion','dog']
  const rounds=Number(process.argv[4]||1)
  for(let n=0;n<rounds;n++)for(const id of route){
   await p.evaluate(id=>{
    window.oldCanvas=document.querySelector('dialog.panorama iframe').panorama.view.canvas
    window.oldImages=images
    window.images=[]
    document.querySelector('[data-species="'+id+'"]').click()
   },id)
   await ready(id)
   const state=await p.evaluate(()=>[oldCanvas.width,oldImages.filter(img=>img.hasAttribute('src')).length,document.querySelectorAll('dialog.panorama iframe').length])
   assert.deepEqual(state,[0,0,1],id)
  }
  assert.deepEqual(errors,[])
  console.log('Panorama release PASS',rounds*route.length,'switches')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
