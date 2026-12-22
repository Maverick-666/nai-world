// 本地发行包 + 模拟接口，覆盖强制横屏、老照片补奖和拼图活跃。
const {chromium}=require("playwright")
const assert=require("node:assert/strict"),path=require("node:path")
const root=path.resolve(process.argv[2]||path.join(__dirname,".."))
const base="https://test.invalid/"
const reward="nai_world_puzzle_first_reward_v1"
;(async()=>{
 const browser=await chromium.launch({channel:"chrome"})
 try{
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:"reduce"})
  p.setDefaultTimeout(6000)
  const plays=[],stats=[],errors=[]
  p.on("pageerror",e=>errors.push(e.message))
  await p.route("**/*",r=>{
   const url=new URL(r.request().url())
   if(url.origin!=="https://test.invalid")return r.abort()
   if(url.pathname==="/api/stats")stats.push(url.searchParams.get("view"))
   if(url.pathname==="/api/activity"){
    const {kind}=r.request().postDataJSON()
    if(kind!=="open")plays.push(kind)
   }
   if(url.pathname.startsWith("/api/"))return r.fulfill({json:{ok:true,visits:100,myRank:2}})
   return r.fulfill({path:path.join(root,url.pathname.slice(1)||"index.html")})
  })
  await p.addInitScript(()=>{
   if(window!==top)return
   const value=location.search.includes("valid=1")?{0:true}:{99:true,0:false}
   localStorage.setItem("nai_puzzle_fusion_v2",JSON.stringify(value))
  })
  const open=async valid=>{
   await p.goto(base+"?species=cat&valid="+valid)
   await p.tap("#enterGameBtn")
   await p.waitForFunction(()=>startupGate.hidden&&stageLoading.hidden&&document.querySelector(".panorama iframe"))
  }
  const check=async selector=>{
   const actual=await p.locator(selector).evaluate(d=>{
    const {x,y,width,height}=d.getBoundingClientRect()
    return [x,y,width,height,d.querySelector("iframe").clientWidth]
   })
   console.log(selector,actual)
   assert.deepEqual(actual,[0,0,390,844,844])
  }
  await open(0)
  const cat=()=>p.frameLocator(".panorama iframe").locator("canvas").first()
  await cat().tap({position:{x:64,y:180}})
  const audioState=()=>p.evaluate(()=>document.querySelector(".panorama iframe").panorama.audioContext?.state)
  assert.equal(await audioState(),"running")
  const photo=await p.evaluate(()=>{
   const lines=[],ctx=CanvasRenderingContext2D.prototype
   const original=ctx.fillText,click=HTMLAnchorElement.prototype.click
   ctx.fillText=function(text,...args){lines.push(text);return original.call(this,text,...args)}
   HTMLAnchorElement.prototype.click=()=>{}
   try{photoBtn.click()}finally{ctx.fillText=original;HTMLAnchorElement.prototype.click=click}
   return lines
  })
  assert(photo.some(line=>line.includes("第 2 名")&&line.includes("nai-world.pages.dev")))
  const room=p.frames().find(f=>f.url().includes("cat-panorama"))
  assert.equal(await room.evaluate(()=>{
   const ctx=sound.ctx
   let calls=0
   Object.defineProperty(ctx,"state",{configurable:true,value:"interrupted"})
   ctx.resume=async()=>{calls++}
   try{unlock()}finally{delete ctx.resume;delete ctx.state}
   return calls
  }),1)
  await p.tap("#landscapeBtn")
  await room.evaluate(async()=>{await loadChase();beginChase();enterYard();chooseRole("cat")})
  await check("dialog.panorama:modal")
  assert.equal(await room.evaluate(()=>{
   const r=document.querySelector("#burst").getBoundingClientRect()
   canvas.onpointerdown({pointerType:"touch",isPrimary:true,button:0,clientX:r.left-3,clientY:r.top+r.height/2})
   return !round.target
  }),true)
  await room.evaluate(()=>document.querySelector("#leave").click())
  assert.equal(await p.locator(".panorama").evaluate(d=>getComputedStyle(d).transform),"none")
  await p.evaluate(()=>{
   commentTextInput.closest(".modal-backdrop").hidden=false
   commentTextInput.closest(".about-panel").hidden=false
   commentTextInput.focus()
  })
  const rotated=()=>p.evaluate(()=>document.body.classList.contains("is-forced-landscape"))
  assert.equal(await rotated(),false)
  await p.evaluate(()=>{
   document.activeElement.blur()
   commentTextInput.closest(".modal-backdrop").hidden=true
   commentTextInput.closest(".about-panel").hidden=true
  })
  await p.waitForFunction(()=>document.body.classList.contains("is-forced-landscape"))
  await p.tap("#galleryBtn")
  await p.tap("#puzzleBtn")
  await check("#puzzleDialog")
  const puzzle=p.frameLocator("#puzzleDialog iframe")
  await puzzle.locator("#start:enabled").waitFor()
  assert.equal(await p.evaluate(k=>localStorage.getItem(k),reward),null)
  assert.equal(await audioState(),"suspended")
  await p.evaluate(()=>puzzleDialog.close())
  await p.waitForFunction(()=>document.querySelector(".panorama iframe").panorama.audioContext.state==="running")
  plays.length=0
  await open(1)
  await p.tap("#galleryBtn")
  await p.tap("#puzzleBtn")
  await p.waitForFunction(k=>localStorage.getItem(k)==="1",reward)
  await puzzle.locator("#status").waitFor()
  assert.match(await puzzle.locator("#status").innerText(),/补发/)
  assert.deepEqual(plays,[])
  await puzzle.locator("#start:enabled").click()
  const board=p.frames().find(f=>f.url().includes("puzzle.html"))
  await board.waitForFunction(()=>view==="game")
  await board.evaluate(()=>fit(0,1))
  assert.deepEqual(plays,[])
  await Promise.all([
   p.waitForResponse(r=>r.url()===base+"api/activity"&&r.request().postDataJSON()?.kind==="game"),
   puzzle.locator("#assist").click()
  ])
  await board.evaluate(()=>{for(let i=0;i<25&&!finishing;i++)helpOne()})
  await board.waitForFunction(()=>view==="finish")
  const lines=await board.evaluate(()=>{
   const lines=[],ctx=CanvasRenderingContext2D.prototype
   const original=ctx.fillText,click=HTMLAnchorElement.prototype.click
   ctx.fillText=function(text,...args){lines.push(text);return original.call(this,text,...args)}
   HTMLAnchorElement.prototype.click=()=>{}
   try{document.getElementById("save").click()}finally{ctx.fillText=original;HTMLAnchorElement.prototype.click=click}
   return lines
  })
  assert(lines.includes("nai-world.pages.dev"))
  assert.deepEqual(plays,["game"])
  assert(stats.length>=2&&stats.every(view=>view==="home"))
  await p.goto(base+"?species=mouse")
  await p.tap("#enterGameBtn")
  await p.waitForFunction(()=>startupGate.hidden&&stageLoading.hidden&&document.querySelector(".panorama iframe")?.panorama?.view)
  const mouse=p.frames().find(f=>f.url().includes("mouse-panorama"))
  const box=await mouse.locator("canvas:visible").first().boundingBox()
  const client=await p.context().newCDPSession(p)
  const touch=(type,dx)=>client.send("Input.dispatchTouchEvent",{type,touchPoints:dx==null?[]:[
   {x:box.x+box.width*.5+dx,y:box.y+box.height*.65,id:1}
  ]})
  await touch("touchStart",0)
  await mouse.waitForFunction(()=>drag?.threshold===12)
  await touch("touchMove",9)
  assert.equal(await mouse.evaluate(()=>!!drag?.panned),false)
  await touch("touchCancel")
  await mouse.waitForFunction(()=>drag===null)
  await touch("touchStart",0)
  await touch("touchMove",55)
  await mouse.waitForFunction(()=>drag?.panned)
  await touch("touchEnd")
  await mouse.waitForFunction(()=>drag===null)
  assert.deepEqual(errors,[])
  console.log("stability PASS")
 }finally{await browser.close()}
})()
