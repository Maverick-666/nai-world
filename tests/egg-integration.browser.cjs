// node tests/egg-integration.browser.cjs [发布目录] [webkit]
// 只在测试页控制动画时钟，手势仍走观察箱和 WebGL 拾取。
const { chromium, webkit } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const root = path.resolve(process.argv[2] || path.join(__dirname, ".."));
const apple = process.argv[3] === "webkit";

async function check(browser, classic) {
  const page = await browser.newPage({ viewport: {width:390,height:844}, isMobile:true, hasTouch:true, deviceScaleFactor:3 });
  const errors = [], requests = [], visits = [];
  let allowNight;
  const night = new Promise(resolve=>{ allowNight=resolve; });
  page.setDefaultTimeout(12000);
  page.on("pageerror", e => { errors.push(e.message); console.error(e.stack); });
  await page.route("**/*", async r => {
    const u = new URL(r.request().url());
    if (u.origin !== "https://test.invalid") return r.abort();
    if (u.pathname === "/api/bay") visits.push(r.request().postDataJSON());
    if (u.pathname.startsWith("/api/")) return r.fulfill({json:{ok:true}});
    const file = path.join(root,u.pathname.slice(1)||"index.html");
    requests.push(u.pathname);
    if (file.endsWith("bg-egg-night.webp")) await night;
    if (/chickenScene(-\w+)?\.js$/.test(file)) {
      const body = fs.readFileSync(file,"utf8").replace(/get catchActive\(\)\s*\{/, "$&window.yard=this;");
      return r.fulfill({body,contentType:"application/javascript"});
    }
    if (!file.endsWith("egg-panorama.html")) return r.fulfill({path:file});
    let body = fs.readFileSync(file,"utf8");
    if (classic) body = body.replace("const gl=canvas.getContext","const gl=false&&canvas.getContext");
    else body = body.replace("  animate(32)", `
      window.requestAnimationFrame=cb=>window.next=cb
      window.inspectEgg=()=>({level,textureReady,now,asking,busy,cryAt,thanksAt,napAt,wakeAt,
        held:hold?.side,lift:hold?.y.x,feather:feather?.mode,dream:dream?.kind,calmed:dream?.calm,card:reply?.shown,snoring:!!snore, volume, state:audio?.state,
        width:canvas.width,height:canvas.height,glError:gl.getError()})
      animate(32)`);
    return r.fulfill({body,contentType:"text/html"});
  });
  await page.addInitScript(classic => {
    if (window !== top) return;
    localStorage.nai_world_state_dex_v2 = JSON.stringify(classic ? {egg:["duo_catch"],chicken:["duo_catch"]} : {egg:[],chicken:[]});
    localStorage.nai_world_dex_mig_v3_0_chicken = "1";
  },classic);
  await page.goto("https://test.invalid/?species=egg");
  const tap = id => page.tap("#"+id);
  await tap("enterGameBtn");
  await page.waitForFunction(()=>startupGate.hidden && stageLoading.hidden && document.documentElement.dataset.habitat==="egg");
  const dex = () => page.evaluate(()=>JSON.parse(localStorage.nai_world_state_dex_v2));
  assert.deepEqual((await dex()).egg,classic ? ["duo_catch"] : []);
  if (classic) {
    assert.equal(await page.locator("dialog.panorama").count(),0);
    await tap("toolSecondary");
    assert(await page.locator("#eggOracleBar").isVisible());
  } else {
    const frame = page.frames().find(f=>f.url().includes("egg-panorama"));
    assert(frame,"3D 奶蛋已接入");
    const step = n => frame.evaluate(n=>{
      for(let i=0;i<n;i++) window.next((window.clock=(window.clock||32)+40));
      return window.inspectEgg();
    },n);
    const point = async (x,y) => {
      const b = await frame.locator("canvas").boundingBox();
      const scale = Math.min(b.height*.23,b.width*.321);
      return [b.x+b.width*(b.width<b.height?.5:.48)+x*scale,b.y+b.height*.66-(y+.976)*scale];
    };
    const sceneVolume = v => page.evaluate(v=>document.querySelector(".panorama iframe").panorama.setVolume(v),v);
    assert.match(await page.locator("#toolHintPill").innerText(),/小手/);
    const initial = await step(2);
    assert(initial.width*initial.height<985000);
    assert(!requests.some(url=>url.endsWith("bg-egg-night.webp")));
    await page.mouse.move(...await point(1.16,0));
    await page.mouse.down();
    await page.mouse.move(...await point(.22,.05),{steps:5});
    assert.equal((await step(12)).feather,"drag");
    await page.mouse.move(...await point(0,.56),{steps:5});
    assert.equal((await step(12)).feather,"sneeze");
    await page.mouse.up();
    await sceneVolume(0);
    await step(24);
    assert(!(await dex()).egg.includes("sneeze"),"憋喷嚏时还没解锁");
    await step(12);
    assert.deepEqual((await dex()).egg,["sneeze"],"静音时也在打出喷嚏时点亮");
    assert.match(await page.locator("#toast.is-visible").textContent(),/解锁「阿嚏！」/);
    await sceneVolume(.4);
    await step(60);
    for(const side of [-1,1]){
      await page.mouse.move(...await point(side*1.04,-.43));
      await page.mouse.down();
      assert.equal((await step(9)).held,side);
      await page.mouse.move(...await point(side*1.04,.88),{steps:6});
      assert((await step(16)).lift>.3);
      await page.mouse.up();
      assert.equal((await step(82)).held,undefined);
    }
    const belly = await point(0,0);
    for(let i=0;i<6;i++) await page.touchscreen.tap(...belly);
    assert.notEqual((await step(32)).cryAt,null);
    assert.equal((await step(1)).state,"running");
    await page.mouse.move(...await point(0,.35));
    await page.mouse.down();
    assert.notEqual((await step(44)).thanksAt,null);
    await page.mouse.up();
    await step(100);
    await page.mouse.move(...belly);
    await page.mouse.down();
    await page.mouse.move(...await point(.04,-.4),{steps:5});
    await step(6);
    await page.mouse.up();
    await step(60);
    await page.mouse.move(...belly);
    await page.mouse.down();
    await page.mouse.move(...await point(.52,0),{steps:3});
    await page.mouse.up();
    await step(135);
    await tap("toolSecondary");
    await page.fill("#eggOracleInput","今天会开心吗？");
    await tap("eggOracleSubmitBtn");
    assert(!(await page.locator("#eggOracleBar").isVisible()));
    assert((await step(99)).card);
    assert(await page.isDisabled("#toolSecondary"));
    await step(114);
    assert(!(await page.isDisabled("#toolSecondary")));
    await tap("themeToggle");
    assert.match(await page.locator("#toolHintPill").innerText(),/头顶/);
    const crown = await point(0,.78);
    await page.touchscreen.tap(...crown);
    assert.equal((await step(2)).level,0);
    allowNight();
    await frame.waitForFunction(()=>window.inspectEgg().textureReady,null,{polling:50});
    await step(24);
    for(let i=0;i<3;i++) await page.touchscreen.tap(...crown);
    assert.equal((await step(12)).level,3);
    const saved = await dex();
    assert.deepEqual(saved.egg.sort(),["cry","egg_comfort","egg_nightlight","oracle","sneeze","squish"]);
    assert.deepEqual(saved.chicken,[]);
    const sleep = await step(490);
    assert(sleep.snoring,JSON.stringify(sleep));
    await sceneVolume(0);
    assert(!(await step(3)).snoring);
    await sceneVolume(.4);
    assert((await step(4)).snoring);
    await frame.evaluate(()=>{ Math.random=()=>.97; });
    assert.equal((await step(73)).dream,"scare");
    await page.mouse.move(...await point(0,.15));
    await page.mouse.down();
    await step(12);
    await page.mouse.move(...await point(.25,.22),{steps:5});
    await page.mouse.up();
    const calm=await step(52);
    assert(calm.calmed>0 && calm.snoring && calm.wakeAt===null);
    await page.touchscreen.tap(...belly);
    assert(!(await step(6)).snoring);
    assert.equal((await step(45)).napAt,null);
    await page.setViewportSize({width:844,height:390});
    await frame.waitForFunction(()=>innerWidth>innerHeight,null,{polling:50});
    const landscape = await step(10);
    assert.equal(landscape.glError,0);
    assert(landscape.width>landscape.height);
    await page.evaluate(()=>document.querySelector('[data-species="chicken"]').click());
    await page.waitForFunction(()=>stageLoading.hidden && document.documentElement.dataset.habitat==="chicken");
    await page.waitForFunction(()=>window.yard?.sprites.egg.naturalWidth && yard.sprites["egg-glow"].naturalWidth);
    assert(requests.some(url=>url.endsWith("egg-remake4.webp")));
    assert(!JSON.stringify(visits).includes("今天会开心吗"));
    assert.equal(visits.at(-1).species,"egg");
    assert.deepEqual(visits.at(-1).counts,{squish:1,rock:1,feather:1,sneeze:1,hand:2,tap:6,cry:1,comfort:1,oracle:1,lamp:3,calm:1,nestle:1,wake:1});
    assert(requests.some(url=>url.endsWith("egg-remake4-glow.webp")));
    // 跳过等待掉蛋的时间，用第五关最后一颗的真实碰撞触发联动。
    await page.evaluate(()=>{ yard.startCatch(); yard.beginCatchLevel(5); });
    assert.deepEqual((await dex()).egg.sort(),saved.egg);
    await page.evaluate(()=>{
      const game=yard.catchGame;
      game.phase="playing";
      game.score=game.target-4;
      game.items=[{kind:"bright",fall:1,elapsed:1,points:4,x:game.basket}];
    });
    await page.waitForFunction(()=>JSON.parse(localStorage.nai_world_state_dex_v2).egg.includes("duo_catch"));
    const completed=await dex();
    assert(completed.chicken.includes("duo_catch"));
    assert.deepEqual(completed.egg.sort(),[...saved.egg,"duo_catch"].sort());
  }
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(classic ? "No WebGL fallback PASS" : "Egg mobile integration PASS");
}
(async()=>{
  const browser = apple ? await webkit.launch() : await chromium.launch({channel:"chrome"});
  try { await check(browser,false); await check(browser,true); }
  finally { await browser.close(); }
})().catch(e=>{ console.error(e); process.exitCode=1; });
