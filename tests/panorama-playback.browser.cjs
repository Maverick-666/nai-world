// 本地打包目录。检查首次操作、音效切点、兼容回退和移动端动作图裁切。业务接口全部隔离。
const {chromium}=require('playwright'),path=require('node:path'),assert=require('node:assert/strict')
const root=path.resolve(process.argv[2])
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2})
  p.setDefaultTimeout(10000)
  const errors=[],paths=[]
  let fallback=false
  p.on('pageerror',e=>errors.push(e.message))
  await p.route('**/*',r=>{
   const u=new URL(r.request().url())
   if(u.origin!=='https://test.invalid')return r.abort()
   if(u.pathname.startsWith('/api/'))return r.fulfill({json:{ok:true}})
   paths.push(u.pathname)
   if(fallback&&(u.pathname.endsWith('.flac')||/\/(motion|light)-v51\//.test(u.pathname)))return r.abort()
   return r.fulfill({path:path.join(root,u.pathname.slice(1)||'index.html')})
  })
  await p.addInitScript(downlink=>{
   Object.defineProperty(navigator,'connection',{value:{downlink}})
   window.voicesStarted=[]
   const play=AudioBufferSourceNode.prototype.start
   AudioBufferSourceNode.prototype.start=function(...args){
    window.voicesStarted.push([this.buffer.length,...args])
    return play.apply(this,args)
   }
   const draw=CanvasRenderingContext2D.prototype.drawImage
   CanvasRenderingContext2D.prototype.drawImage=function(img,...a){
    if(a.length===8&&/\/(motion|light)-v51\//.test(img.src)){
     const [x,y,w,h]=a
     if(x<0||y<0||x+w>img.naturalWidth+.01||y+h>img.naturalHeight+.01)throw Error('裁切越界 '+img.src+' '+a)
    }
    return draw.call(this,img,...a)
   }
  },process.argv.includes('--weak')?1:8)
  await p.goto('https://test.invalid/?species=dog')
  for(const id of ['dog','mouse','scorpion','turtle','cat','dog','cat']){
   if(!paths.some(v=>v.endsWith('panorama.html')))await p.tap('#enterGameBtn')
   else await p.locator('[data-species="'+id+'"]').first().evaluate(b=>b.click())
   await p.waitForFunction(id=>startupGate.hidden&&stageLoading.hidden&&document.documentElement.dataset.habitat===id,id)
   const f=p.frames().find(f=>f.url().includes(id+'-panorama'))
   if(id!=='turtle'){
    const ready=await f.evaluate(id=>!!(['cat','mouse'].includes(id)?sound.bank:bank),id)
    assert(ready,id+' 拟音未就绪')
   }
   const box=await f.locator(id==='scorpion'?'#stage':'canvas').first().boundingBox()
   await p.touchscreen.tap(box.x+box.width*.76,box.y+box.height*.82)
   await f.waitForFunction(id=>(id==='scorpion'?audioCtx:id==='turtle'?audio:sound.ctx)?.state==='running',id)
   // 同步遍历整张动作图，覆盖普通点按不一定触发的末帧。
   await f.evaluate(id=>{
    if(id==='dog')for(let i=0;i<9;i++)pose(3,i,200,.89)
    if(id==='mouse')for(const n of [2,3,4,6])for(let i=0;i<anchors[n].length;i++)sprite(n,i,300,600)
    if(id==='scorpion')for(let i=0;i<4;i++)sprite(files[6],i,2,0,0,1)
    if(id==='turtle')for(const sheet of [bounds,restingRabbit])for(let i=0;i<12;i++)drawRabbit(sheet,i,300,260,140)
   },id)
   if(id==='turtle'){
    await f.waitForFunction(()=>water&&buffers.race)
    assert(!paths.some(v=>v.endsWith('7d379ef14077de7e.mp3')))
    await f.evaluate(()=>{reset(1);startRun(false);end(true);reset(0)})
    await f.waitForFunction(()=>buffers.sprint&&buffers.win)
    await f.tap('#rematch')
    assert(await f.evaluate(()=>day===2&&score.src.buffer===buffers.sprint))
   }else{
    const first=await f.evaluate(id=>{
     window.voicesStarted=[]
     if(id==='dog')foley('front')
     if(id==='mouse')sound.playClip('bell')
     if(id==='cat')sound.playClip('wood')
     if(id==='scorpion')sound('claw')
     return window.voicesStarted[0]
    },id)
    assert.equal(first?.[0],{dog:52800,cat:105720,mouse:89760,scorpion:115584}[id])
    if(id==='mouse')assert.deepEqual(first.slice(2),[53040/24000,15120/24000])
   }
   if(id==='cat'){
    await f.evaluate(()=>naiHost.view.resume({role:'mouse',hard:false,lead:6}))
    await f.waitForFunction(()=>tracks.yard&&tracks.effects)
    assert(await f.evaluate(()=>tracks.yard.length===640000&&tracks.effects.length===142560&&!tracks.kitchen))
    if(!fallback)assert(!paths.some(s=>s.endsWith('/kitchen-v51.flac')))
    await f.evaluate(()=>{
     for(let i=0;i<9;i++){
      crashPose(i,400,420,120,false)
      stamp(sprint,i,400,420,120)
     }
     finishYard('cat')
    })
    await f.click('#replay')
    await f.waitForFunction(()=>music.track==='kitchen'&&music.src?.buffer?.length===781017)
    await f.click('#leave')
    if(!fallback)assert(!paths.some(v=>v.endsWith('.wav')||v.endsWith('chase-music.json')))
    fallback=true
   }
   console.log(id,'PASS')
  }
  assert(paths.some(v=>v.endsWith('dog-v51.wav')))
  assert(paths.some(v=>v.endsWith('chase-music.json')))
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
