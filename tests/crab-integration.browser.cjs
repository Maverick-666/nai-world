// node tests/crab-integration.browser.cjs [发布目录] [webkit]
// 手势走真实的观察箱，测试时只替换动画时钟和网络响应。
const { chromium, webkit } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const root = path.resolve(process.argv[2] || path.join(__dirname, ".."));
const apple = process.argv[3] === "webkit";
const keys = ["pet","burrow","pinch","prop","laugh"];

async function check(browser, classic) {
  const p = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:3});
  p.setDefaultTimeout(8000);
  const errors = [];
  p.on("pageerror", e=>{errors.push(e.message);console.error(e.message)});
  await p.route("**/*", r=>{
    const u = new URL(r.request().url());
    if(u.origin!=="https://test.invalid") return r.abort();
    if(u.pathname.startsWith("/api/")) return r.fulfill({json:{ok:true}});
    const file = path.join(root,u.pathname.slice(1)||"index.html");
    if(!file.endsWith("crab-panorama.html")) return r.fulfill({path:file});
    let body = fs.readFileSync(file,"utf8");
    if(classic) body=body.replace("const gl=canvas.getContext","const gl=false&&canvas.getContext");
    else body=body.replace("  panel.ready({",`
      cancelAnimationFrame(raf)
      window.requestAnimationFrame=()=>1
      let clock=1000
      last=clock
      window.pullTwig=(dx)=>{
        const x=drag.x,y=drag.y
        for(let i=0;i<=4;i++){
          const e=new PointerEvent("pointermove",{pointerId:drag.id,clientX:x+dx*i/4,clientY:y,pointerType:"touch"})
          Object.defineProperty(e,"timeStamp",{value:500+i*25})
          canvas.dispatchEvent(e)
        }
        return !!drag?.held
      }
      window.slide=(dx,delay,move)=>{
        Object.assign(lump,{x:1,z:5,vx:0,vz:0,r:.5,phase:'roll',play:'',age:0})
        const send=(type,x,timeStamp)=>{
          const event=new PointerEvent(type,{pointerType:'touch',pointerId:9,clientX:origin[0]+scale*(1+x),clientY:origin[1]+scale*(5*h-v*.47)})
          Object.defineProperty(event,'timeStamp',{value:timeStamp})
          canvas.dispatchEvent(event)
        }
        const capture=canvas.setPointerCapture
        canvas.setPointerCapture=()=>{}
        send('pointerdown',0,10)
        if(move)send('pointermove',dx,650)
        send('pointerup',dx,650+delay)
        canvas.setPointerCapture=capture
        return lump.x
      }
      window.findTreasure=index=>{
        Object.assign(lump,{phase:'pile',r:.22,x:3.38,z:3.05})
        const p=prizes[index]
        manual=true
        pan=boundPan(p.x)
        for(let i=0;i<310&&visiblePrize(p)<.7;i++){updateTide(1/30);ebbPrize()}
        drawFrame(t)
        return [origin[0]+scale*p.x,origin[1]+scale*(h*p.z-.28)]
      }
      window.step=n=>{
        for(let i=0;i<n;i++){
          render(clock+=1000/30)
          if(rescue.yaw){
            // CLAMP_TO_EDGE 会把边界像素一直拉到屏幕尽头。
            for(const box of [[0,0,384,1],[0,191,384,1],[0,0,1,192],[383,0,1,192]]){
              if(shadow.getImageData(...box).data.some((n,j)=>j%4===3&&n))throw Error("取宝投影触及纹理边界")
            }
          }
        }
        return {x:origin[0],y:origin[1],s:scale,g:gait.x,paused,held:!!drag?.held,
          ball:lump.x,mode:rescue.mode,z:rescue.z,yaw:rescue.yaw,w:flood.age,hit:flood.hit,pixels:canvas.width*canvas.height,error:gl.getError(),volume:panel.volume}
      }
      panel.ready({`);
    return r.fulfill({body,contentType:"text/html"});
  });
  const old = classic ? keys : ["burrow"];
  await p.addInitScript(crab=>{
    if(window===top) localStorage.nai_world_state_dex_v2=JSON.stringify({crab,egg:["sneeze"]});
  },old);
  await p.goto("https://test.invalid/?species=crab");
  await p.tap("#enterGameBtn");
  const ready = id=>p.waitForFunction(id=>startupGate.hidden&&stageLoading.hidden&&document.documentElement.dataset.habitat===id,id);
  const dex = ()=>p.evaluate(()=>JSON.parse(localStorage.nai_world_state_dex_v2));
  await ready("crab");
  assert.deepEqual((await dex()).crab,old);
  const panel = p.locator("dialog.panorama iframe");
  if(classic){
    assert.equal(await panel.count(),0);
    await p.tap("#toolSecondary");
    assert.deepEqual((await dex()).crab,keys);
  }else{
    assert.equal(await panel.count(),1);
    const step = n=>panel.evaluate((f,n)=>f.contentWindow.step(n),n);
    const box=await panel.boundingBox();
    const a=await step(2);
    const at=(x,y)=>[box.x+a.x+x*a.s,box.y+a.y+y*a.s];
    const move=(x,y)=>p.mouse.move(...at(x,y));
    assert(a.pixels<=900000 && !a.error);
    await p.touchscreen.tap(...at(0,-1.16));
    assert((await step(2)).paused);
    await p.touchscreen.tap(...at(0,-1.16));
    await step(10);
    await p.touchscreen.tap(...at(1.05,-.23));
    await step(18);
    assert.deepEqual((await dex()).crab,old);
    await p.evaluate(()=>volumeMuteBtn.click());
    assert.equal((await step(2)).volume,0);
    await move(0,-1.16);await p.mouse.down();
    for(let i=0;i<24;i++){await move(.55*Math.sin(i*.52),-1.16);await step(3)}
    await p.mouse.up();
    assert((await dex()).crab.includes("pet"));
    assert.match(await p.locator("#toast.is-visible").textContent(),/解锁「揉背吐泡」/);
    await move(0,-1.16);await p.mouse.down();
    for(let i=0;i<13;i++){await move(i%2?-.55:.55,-1.16);await step(6)}
    await p.mouse.up();
    await step(145);
    assert((await dex()).crab.includes("laugh"));
    await p.evaluate(()=>volumeMuteBtn.click());
    assert((await step(2)).volume>0);
    await p.tap("#toolSecondary");
    await step(2);
    await move(-3.23,.73);await p.mouse.down();
    await p.mouse.move(...at(-1.25,.23),{steps:8});
    assert((await step(12)).held);
    assert((await dex()).crab.includes("pinch"));
    assert(await panel.evaluate(f=>f.contentWindow.pullTwig(-102)),"普通横拉不应脱钳");
    for(let j=0;j<34;j++){await move(-1.62-1.04*Math.sin(j*.43),.23);await step(3)}
    await p.mouse.up();
    assert((await step(1)).w);
    assert(!(await dex()).crab.includes("prop"));
    assert((await step(50)).hit);
    assert.deepEqual((await dex()).crab.sort(),[...keys].sort());
    assert.deepEqual((await dex()).egg,["sneeze"]);
    assert.equal((await step(156)).error,0);
    const slide=(dx,delay,move)=>panel.evaluate((f,args)=>f.contentWindow.slide(...args),[dx,delay,move]);
    for(const dx of [-1,1]){
      const end = await slide(dx,0,false);
      assert(Math.abs(end-(1+dx))<.05,"合帧滑动也要跟手");
      assert(((await step(9)).ball-end)*dx>.7,"抬手后继续滚动");
    }
    const stay=await slide(1,350,true);
    assert.equal((await step(8)).ball,stay,"拖停后再松手应留在原地");
    const find=i=>panel.evaluate((f,i)=>f.contentWindow.findTreasure(i),i);
    const [px,py]=await find(0);
    await p.touchscreen.tap(box.x+px,box.y+py);
    assert.equal((await step(1)).mode,"seek");
    let state=await step(16);
    for(let i=0;i<50&&Math.abs(state.yaw)<2.9;i++)state=await step(2);
    assert(Math.abs(state.yaw)>2.9,"转身朝向宝物");
    for(let i=0;i<100&&state.mode==="seek";i++)state=await step(2);
    assert.equal(state.mode,"present");
    const shore=state.z;
    state=await step(38);
    assert.equal(Math.abs(state.yaw),0);
    assert(state.z>shore,"转回来后带着宝物靠岸");
    assert(!(await dex()).crab.includes("shell"));
    assert.equal((await step(65)).error,0);
    assert((await dex()).crab.includes("shell"));
    for(const [i,key] of [[1,"pearl"],[2,"star"]]){
      await step(18);
      const [x,y]=await find(i);
      await p.touchscreen.tap(box.x+x,box.y+y);
      assert.equal((await step(1)).mode,"seek");
      for(let n=0;n<12&&!(await dex()).crab.includes(key);n++)await step(30);
      assert((await dex()).crab.includes(key));
      await step(48);
    }
    await p.tap("#themeToggle");
    assert(await panel.evaluate(f=>f.contentDocument.body.classList.contains("moon")));
    const stamp=await p.evaluate(()=>{
      const labels=[];
      const write=CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText=function(text,...args){
        labels.push(text);
        write.call(this,text,...args);
      };
      const click=HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click=function(){};
      photoBtn.click();
      HTMLAnchorElement.prototype.click=click;
      CanvasRenderingContext2D.prototype.fillText=write;
      return labels.at(-1);
    });
    assert.match(stamp,/MOONLIGHT TIDE/);
    await p.setViewportSize({width:844,height:390});
    await p.waitForFunction(()=>document.querySelector(".panorama iframe").contentWindow.innerWidth>450);
    assert.equal((await step(3)).error,0);
    for(const id of ["egg","crab"]){
      await p.evaluate(id=>document.querySelector('[data-species="'+id+'"]').click(),id);
      await ready(id);
    }
    await panel.evaluate(f=>f.panorama.view.canvas.getContext("webgl2").getExtension("WEBGL_lose_context").loseContext());
    await p.waitForFunction(()=>!document.querySelector("dialog.panorama") && stageLoading.hidden);
    assert.deepEqual((await dex()).crab.sort(),[...keys,"shell","pearl","star"].sort());
  }
  assert.deepEqual(errors,[]);
  await p.close();
}
(async()=>{
  const browser=await (apple?webkit:chromium).launch(apple?{}:{channel:"chrome"});
  try{
    for(const classic of [false,true]) await check(browser,classic);
    console.log("Crab integration PASS",apple?"webkit":"chromium");
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
