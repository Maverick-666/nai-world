// 对打包目录模拟首屏、进入和首次打开更新日志，业务接口不访问线上。
const {chromium}=require("playwright"),path=require("node:path"),assert=require("node:assert/strict")
const root=path.resolve(process.argv[2])
;(async()=>{
 const browser=await chromium.launch({channel:"chrome"})
 try{
  for(const width of [390,1280]){
   const p=await browser.newPage({viewport:{width,height:844},isMobile:width===390,hasTouch:width===390})
   const paths=[],errors=[]
   p.setDefaultTimeout(12000)
   p.on("pageerror",e=>errors.push(e.message))
   await p.route("**/*",r=>{
    const u=new URL(r.request().url())
    if(u.origin!=="https://test.invalid")return r.abort()
    paths.push(u.pathname)
    if(u.pathname.startsWith("/api/"))return r.fulfill({json:{ok:true,visits:42}})
    return r.fulfill({path:path.join(root,u.pathname.slice(1)||"index.html")})
   })
   await p.goto("https://test.invalid/?species=cat")
   assert(!paths.includes('/css/style.css'))
   assert.equal(await p.locator('.app').count(),0)
   assert.equal(await p.locator('#enterGameBtn').isVisible(),true)
   const poster=paths.filter(url=>url.includes("/adventure-"))
   assert.equal(poster.length,11)
   assert(poster.every(url=>url.includes(width===390?"/adventure-mobile-v514/":"/adventure-desktop-v52/")))
   assert(!paths.some(url=>/main[-.]|panorama|changelog-|raceQuest-|crossQuest-/.test(url)))
   await p.screenshot({path:path.join(process.argv[3],width+"-poster.jpg")})
   await p.click("#enterGameBtn")
   await p.waitForFunction(()=>startupGate.hidden&&stageLoading.hidden)
   assert.equal(await p.locator('.app').count(),1)
   assert(!paths.some(url=>/changelog-|raceQuest-|crossQuest-|catChase|loading-v51\/cat.webp/.test(url)))
   assert.equal(paths.filter(url=>url==="/api/visit").length,1)
   assert.equal(paths.filter(url=>/^\/assets\/start\/main-[A-Z0-9]+\.js$/.test(url)).length,1)
   assert.equal(paths.filter(url=>url.includes('/session-')).length,1)
   assert(!paths.some(url=>/panda-stem|panda-fruit|qr-douyin|qr-xhs/.test(url)))
   await p.evaluate(()=>document.querySelector("#changelogBtn").click())
   await p.waitForSelector("#changelogList .changelog-entry")
   assert.equal(paths.filter(url=>url.includes("/changelog-")).length,1)
   await p.evaluate(()=>document.querySelector("#changelogCloseBtn").click())
   await p.evaluate(()=>document.querySelector('[data-species="panda"]').click())
   await p.waitForFunction(()=>document.documentElement.dataset.habitat==="panda"&&
     [...document.querySelectorAll(".icon-panda")].every(img=>img.naturalWidth>0))
   assert.deepEqual(errors,[])
   console.log(width,"PASS")
   await p.close()
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
