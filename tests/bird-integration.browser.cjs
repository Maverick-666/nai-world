// node tests/bird-integration.browser.cjs [发布目录] [webkit]
const {chromium,webkit}=require("playwright");
const assert=require("node:assert/strict");
const fs=require("node:fs"), path=require("node:path");
const root=path.resolve(process.argv[2]||path.join(__dirname,".."));
const apple=process.argv[3]==="webkit";
const legacy=["pet","peck","flap","prop","laugh"];
async function check(browser,classic){
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true});
  const errors=[];
  page.on("pageerror",e=>{errors.push(e.message);console.error(e.message)});
  page.setDefaultTimeout(9500);
  await page.route("**/*",r=>{
    const u=new URL(r.request().url());
    if(u.origin!=="https://test.invalid")return r.abort();
    if(u.pathname.startsWith("/api/"))return r.fulfill({json:{ok:true}});
    const file=path.join(root,u.pathname.slice(1)||"index.html");
    if(!file.endsWith("bird-panorama.html"))return r.fulfill({path:file});
    let body=fs.readFileSync(file,"utf8");
    if(classic)body=body.replace('gl=canvas.getContext','gl=false&&canvas.getContext');
    else body=body.replace("panel.ready({",`
      cancelAnimationFrame(raf)
      window.requestAnimationFrame=()=>1
      let tick=previous
      window.step=(n=0)=>{
        for(let i=0;i<n;i++)draw(tick+=1000/30)
        const b=butterfly
        return {mode,pan:viewX,hold:!!down&&flight?.hand===down,drag:!!down?.butterfly,
          flight:!!flight,down:!!down,bug:[b.x,b.y-(night?0:.46*b.radius)],visible:b.visible,
          mushroom:[mapX(704),mapY(420)],pool:[mapX(286),mapY(624)],
          twig:twigSite()&&[twigX(),mapY(twigSite().y)],
          bird:[origin+X*S,Y-1.49*S],palm:!!palm,exhibit,rain:rain.on,game:!!game,
          night,built,lined,stored:gold.stored,nuts:storedNuts,asleep:asleep(),
          nest:[mapX(2017),mapY(365)],inside:visit?.ready,decor:{...decor},error:gl.getError()}
      }
      panel.ready({`);
    return r.fulfill({body,contentType:"text/html"});
  });
  await page.addInitScript(bird=>{if(window===top&&!localStorage.nai_world_state_dex_v2)localStorage.nai_world_state_dex_v2=JSON.stringify({bird,egg:["sneeze"]})},legacy);
  await page.goto("https://test.invalid/?species=bird");
  await page.tap("#enterGameBtn");
  const ready=id=>page.waitForFunction(id=>startupGate.hidden&&stageLoading.hidden&&document.documentElement.dataset.habitat===id,id);
  const dex=()=>page.evaluate(()=>JSON.parse(localStorage.nai_world_state_dex_v2));
  const panel=page.locator("dialog.panorama iframe");
  await ready("bird");
  assert.deepEqual((await dex()).bird,legacy);
  assert.equal(await panel.count(),classic?0:1);
  if(!classic){
    const step=n=>panel.evaluate((f,n)=>f.contentWindow.step(n),n);
    const box=await panel.boundingBox(),w=box.width,h=box.height;
    // Chromium 发送真实触摸序列，WebKit 用鼠标验证同一组 Pointer Events。
    const cdp=apple?null:await page.context().newCDPSession(page);
    const touch=(type,x,y)=>cdp.send("Input.dispatchTouchEvent",{type,
      touchPoints:x==null?[]:[{x:box.x+x,y:box.y+y,id:1}]});
    const move=(x,y)=>cdp?touch("touchMove",x,y):page.mouse.move(box.x+x,box.y+y);
    const start=async(x,y)=>{
      if(cdp)return touch("touchStart",x,y);
      await move(x,y);await page.mouse.down();
    };
    const end=()=>cdp?touch("touchEnd"):page.mouse.up();
    const switchTo=async id=>{
      await page.evaluate(id=>document.querySelector('[data-species="'+id+'"]').click(),id);
      await ready(id);
    };
    const birdProgress=()=>page.evaluate(async()=>{
      const src=document.querySelector('link[rel=modulepreload][href*="/session-"]')?.href||"./js/session.js";
      const {community}=await import(src);
      const {total,unlocked}=community.getSpeciesStateProgress("bird");
      return [unlocked,total];
    });
    const first=await step(10);
    assert.deepEqual(await birdProgress(),[5,20]);
    await page.evaluate(()=>{
      window.notices=[];
      for(const id of ["toast","toolHintPill"]){
        const el=document.getElementById(id);
        new MutationObserver(()=>window.notices.push([id,el.textContent])).observe(el,{childList:true});
      }
    });
    assert.equal(first.built,0);
    const tapAt=([x,y])=>page.touchscreen.tap(box.x+x,box.y+y);
    const swipe=async(x,y,tx,ty)=>{
      await start(x,y);await move(tx,ty);await end();
    };
    assert(await page.isVisible("#toolPrimary")&&await page.isVisible("#toolSecondary"));
    assert.equal(await panel.evaluate(f=>f.contentDocument.querySelectorAll("header,footer,nav,button:not([hidden])").length),0);
    const [bx,by]=first.bird;
    await swipe(bx,by,bx,by-h*.25);
    assert((await step(33)).exhibit);
    await tapAt([bx,by]);
    assert(!(await step(36)).exhibit);
    await start(bx,by);
    assert.equal((await step(9)).mode,"pet");
    await end();
    await step(135);
    const toasts=()=>page.evaluate(()=>notices.filter(([id])=>id==="toast").map(([,text])=>text));
    assert.deepEqual(await toasts(),[],"已点亮的奶黄蛋挞不重复播报");
    await page.tap("#toolPrimary");
    assert((await step(100)).palm);
    assert.deepEqual(await birdProgress(),[6,20]);
    const palmNotice=["✨ 🐤 解锁「手心里的小团子」(6/20)"];
    assert.deepEqual(await toasts(),palmNotice,"新图鉴播报一次，不附加上榜提醒");
    await page.tap("#toolPrimary");
    assert(!(await step(100)).palm);
    await page.tap("#toolSecondary");
    await tapAt([w*.37,h*.66]);
    assert.equal((await step(1)).mode,"feed");
    assert.equal(await page.getAttribute("#toolPrimary","aria-checked"),"true");
    await step(210);
    await page.tap("#toolSecondary");
    await start(w*.63,h*.74);await move(w*.65,h*.13);
    assert.equal((await step(1)).mode,"tease");
    assert.equal((await step(40)).mode,"snatch");
    await end();
    await step(205);
    assert.deepEqual(await toasts(),palmNotice,"叼米和啄米共用图鉴，不重复播报");
    await page.tap("#toolSecondary");
    await tapAt((await step()).bird);
    assert((await step(2)).game);
    assert.equal(await page.evaluate(()=>notices.filter(([id,msg])=>id==="toolHintPill"&&msg.includes("撒米")).length),1);
    await page.tap("#toolPrimary");
    assert(!(await step(2)).game);
    await switchTo("egg");await switchTo("bird");
    await step(10);
    const pullRain=()=>swipe(w*.31,h*.11,w*.31,h*.37);
    await pullRain();
    const shower=await step(25);
    assert(shower.rain&&shower.mode==="shelter");
    await pullRain();
    assert(!(await step(3)).rain);
    await switchTo("egg");await switchTo("bird");
    const day=await step(10);
    await tapAt(day.mushroom);
    assert.equal((await step(60)).mode,"seek");
    await page.tap("#toolPrimary");
    assert.equal((await step(200)).mode,"idle");
    await switchTo("egg");await switchTo("bird");
    const log=await step(10);
    await swipe(...log.mushroom,w*.96,log.mushroom[1]);
    const left=await step(1);
    assert(left.pan<first.pan-200&&left.mode!=="seek");
    const {pool:[x,y]}=await step(150);
    await page.touchscreen.tap(box.x+x,box.y+y);
    assert.equal((await step(1)).mode,"bath");
    const beforeBath=await birdProgress();
    await step(95);
    assert.deepEqual(await birdProgress(),beforeBath);
    await step(135);
    assert.deepEqual(await birdProgress(),[beforeBath[0]+1,20]);
    await switchTo("egg");await switchTo("bird");
    const beforeNest=await birdProgress();
    await tapAt((await step(10)).twig);
    assert.equal((await step(280)).built,1);
    assert.deepEqual(await birdProgress(),beforeNest);
    await switchTo("egg");await switchTo("bird");
    assert.equal((await step(10)).built,1);
    await switchTo("egg");await switchTo("bird");
    await step(10);
    await page.tap("#toolSecondary");
    await start(w*.74,h*.48);
    await move(w*.49,h*.48);
    const pan=await step(17);
    assert(pan.pan>first.pan&&!pan.flight&&!pan.drag);
    await move(w*.49,h*.12);
    await end();
    assert.equal((await step(1)).mode,"idle");
    assert.equal(await page.getAttribute("#toolSecondary","aria-checked"),"true");
    await switchTo("egg");await switchTo("bird");
    assert.equal(await page.getAttribute("#toolPrimary","aria-checked"),"true");
    await step(5);
    if(cdp){
      await page.tap("#toolSecondary");
      await start(w*.26,h*.68);await move(w*.26,h*.28);
      assert.equal((await step(2)).mode,"tease");
      await touch("touchCancel");
      const clear=await step(5);
      assert(clear.mode==="idle"&&!clear.down);
    }
    await start(w*.27,h*.42);
    assert((await step(13)).hold);
    await move(w*.96,h*.42);
    const edge=await step(44);
    assert(edge.hold&&edge.pan>first.pan&&!edge.drag);
    await end();
    assert(!(await step(1)).down);
    for(const night of [false,true]){
      await switchTo("egg");await switchTo("bird");
      await step(10);
      if(night){
        await page.tap("#themeToggle");
        const {mushroom:[x,y]}=await step(2);
        await page.touchscreen.tap(box.x+x,box.y+y);
        assert.equal((await step(3)).mode,"glow");
        await step(105);
      }
      const a=await step(2);
      assert.equal(a.night,night);
      assert(a.visible);
      await start(...a.bug);
      const b=await step(15);
      assert(b.drag&&!b.hold);
      await move(w*.54,h*.37);
      const c=await step(10);
      assert(c.drag&&!c.hold);
      assert.equal(c.pan,a.pan);
      await end();
      assert(!(await step(1)).down);
    }
    if(cdp){
      const insect=await step(100);
      await start(...insect.bug);
      assert((await step(1)).drag);
      await touch("touchCancel");
      assert(!(await step(3)).down);
    }
    await switchTo("egg");
    await page.evaluate(()=>localStorage.nai_world_state_dex_v2=JSON.stringify({
      ...JSON.parse(localStorage.nai_world_state_dex_v2),bird:["pet","peck","flap","prop","laugh","nest","feather","nut","gold","gift"]}));
    await page.goto("https://test.invalid/?species=bird");
    await page.tap("#enterGameBtn");
    await ready("bird");
    const nest=await step(8);
    assert(nest.built===3&&nest.lined&&nest.stored&&nest.nuts);
    await swipe(w*.86,h*.71,w*.04,h*.71);
    const tree=await step(150);
    const beforePeek=await birdProgress();
    await page.touchscreen.tap(box.x+tree.nest[0],box.y+tree.nest[1]);
    assert((await step(180)).asleep);
    await page.frameLocator(".panorama iframe").locator("#inspect").tap();
    const {cx,cy,scale,pitch}= (await step(120)).inside;
    assert(pitch>.8&&pitch<.94);
    await page.touchscreen.tap(box.x+cx,box.y+cy-scale*.5);
    await start(cx,cy-scale*.5);await move(cx+23,cy-scale*.5);await end();
    await start(cx+scale*1.44,cy);await move(cx,cy);await end();
    await start(cx+scale*.4,cy-scale*2);await move(cx-scale*.4,cy-scale*2);await end();
    const final=await step(3);
    assert(final.decor.angle>0&&final.decor.leaf<0);
    assert.equal(final.error,0);
    assert.deepEqual(await birdProgress(),beforePeek);
    const collected=(await dex()).bird;
    for(const key of ["nap","peek","dreamPoke","dreamPet","decorate"])assert(!collected.includes(key),key);
    await switchTo("egg");await switchTo("bird");
    assert.deepEqual((await step(3)).decor,final.decor);
    await page.setViewportSize({width:844,height:390});
    await page.waitForFunction(()=>document.querySelector(".panorama iframe").contentWindow.innerWidth>450);
    await step(3);
    await panel.evaluate(f=>f.panorama.view.canvas.getContext("webgl2").getExtension("WEBGL_lose_context").loseContext());
    await page.waitForFunction(()=>!document.querySelector(".panorama")&&stageLoading.hidden);
  }
  const saved=await dex();
  assert(legacy.every(k=>saved.bird.includes(k)));
  assert.deepEqual(saved.egg,["sneeze"]);
  assert.deepEqual(errors,[]);
  await page.close();
}
(async()=>{
  const browser=await (apple?webkit:chromium).launch(apple?{}:{channel:"chrome"});
  try{
    for(const classic of [false,true])await check(browser,classic);
    console.log("Bird integration PASS",apple?"webkit":"chromium");
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
