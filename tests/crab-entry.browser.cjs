// 拦住 3D 地图或 iframe，验证重试、经典入口、收藏顺序与继续游玩。
const {chromium,webkit}=require("playwright");
const assert=require("node:assert/strict"), path=require("node:path");
const root=path.resolve(process.argv[2]);
const apple=process.argv[3]==="webkit";
(async()=>{
  const browser=await (apple?webkit:chromium).launch(apple?{}:{channel:"chrome"});
  try {
    const p=await browser.newPage({viewport:{width:320,height:640},isMobile:true,hasTouch:true});
    const errors=[], diagnostics=[];
    p.on("pageerror",error=>errors.push(error.message));
    const {OCTOPUS_RELEASE_AT}=await import("../js/release.js");
    await p.clock.setFixedTime(new Date(Date.parse(OCTOPUS_RELEASE_AT)+60000));
    let mode="wait", requests=0, resume;
    const wait=new Promise(resolve=>resume=resolve);
    await p.route("**/*",async r=>{
      const u=new URL(r.request().url());
      if(u.origin!=="https://test.invalid")return r.abort();
      if(u.pathname==="/api/performance"){
        const event=r.request().postDataJSON();
        if(event.phase==="crabLoad")diagnostics.push(event.bucket);
      }
      if(u.pathname.startsWith("/api/"))return r.fulfill({json:{ok:true}});
      if(u.pathname.endsWith("crab-tide-v1.webp")){
        requests++;
        if(mode==="wait")await wait;
      }
      if(mode==="error"&&u.pathname.endsWith("crab-panorama.html"))return r.fulfill({status:503,body:"offline",contentType:"text/html"});
      return r.fulfill({path:path.join(root,u.pathname.slice(1)||"index.html")});
    });
    const ready=()=>p.waitForFunction(()=>startupGate.hidden&&stageLoading.hidden&&document.documentElement.dataset.habitat==="crab");
    await p.goto("https://test.invalid/?species=crab");
    await p.tap("#enterGameBtn");
    await p.locator("#startupClassic").waitFor({timeout:18000});
    assert.equal(requests,1);
    assert.match(await p.innerText("#startupProgressText"),/海滩/);
    await p.tap("#startupClassic");
    await ready();
    resume();
    assert.equal(await p.locator("dialog.panorama").count(),0);
    mode="error";
    await p.reload();
    await p.tap("#enterGameBtn");
    await p.locator("#startupRetry").waitFor({timeout:6000});
    mode="normal";
    await p.tap("#startupRetry");
    await ready();
    assert.equal(await p.locator("dialog.panorama").count(),1);
    const order=()=>p.evaluate(()=>Array.from(speciesDockTrack.querySelectorAll("[data-species]"),e=>e.dataset.species));
    await p.tap("#galleryBtn");
    await p.tap('[data-favorite="egg"]');
    assert.deepEqual((await order()).slice(0,2),["egg","octopus"]);
    assert.equal(await p.locator('[data-favorite="egg"]').count(),1);
    assert.equal(await p.locator('[data-series-section="favorites"] [data-favorite="egg"]').getAttribute("aria-pressed"),"true");
    assert(await p.evaluate(()=>!galleryModal.hidden&&document.documentElement.dataset.habitat==="crab"));
    await p.goto("https://test.invalid/");
    await p.tap("#enterGameBtn");
    await ready();
    assert.deepEqual((await order()).slice(0,3),["egg","octopus","crab"]);
    await p.tap("#galleryBtn");
    assert(await p.evaluate(()=>Array.from(document.querySelectorAll(".gallery-entry")).every(card=>{
      const star=card.querySelector(".gallery-favorite").getBoundingClientRect();
      return Array.from(card.querySelectorAll(".gallery-badge")).every(el=>{
        const r=el.getBoundingClientRect();
        return r.right<=star.left||r.top>=star.bottom||!r.width;
      });
    })),"星标遮挡徽章");
    await p.tap('[data-favorite="egg"]');
    assert.equal((await order())[0],"octopus");
    assert.deepEqual(diagnostics,["beachSlow","classic","pageError"]);
    assert.deepEqual(errors,[]);
    console.log("Weak network, retry and favorites PASS");
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
