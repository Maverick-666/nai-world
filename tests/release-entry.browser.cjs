// 本地发行包，验证从上一版回访、公告直达、NEW 边界和无 WebGL 2 降级。
const {chromium}=require('playwright')
const assert=require('node:assert/strict'),path=require('node:path')
const root=path.resolve(process.argv[2])
;(async()=>{
  const {SPECIES_CATALOG}=await import(path.join(root,'js/community.js'))
  const start=Date.parse(SPECIES_CATALOG.find(s=>s.id==='octopus').releasedAt)
  const browser=await chromium.launch({channel:'chrome'})
  try{
    for(const mobile of [false,true]){
      const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:840},isMobile:mobile,hasTouch:mobile})
      p.setDefaultTimeout(8000)
      const errors=[]
      p.on('pageerror',e=>errors.push(e.message))
      await p.route('**/*',r=>{
        const url=new URL(r.request().url())
        if(url.origin!=='https://test.invalid')return r.abort()
        if(url.pathname.startsWith('/api/'))return r.fulfill({json:{ok:true}})
        return r.fulfill({path:path.join(root,url.pathname.slice(1)||'index.html')})
      })
      await p.addInitScript(mobile=>{
        if(mobile){
          const get=HTMLCanvasElement.prototype.getContext
          HTMLCanvasElement.prototype.getContext=function(kind,...args){
            return kind==='webgl2'?null:get.call(this,kind,...args)
          }
        }
        if(window!==top||localStorage.nai_world_device_id_v1||location.search.includes('fresh'))return
        localStorage.nai_world_device_id_v1='d_release52'
        localStorage.nai_world_release_5_0='1'
        localStorage['nai:last-species:v1']='dog'
      },mobile)
      const ready=id=>p.waitForFunction(id=>startupGate.hidden&&stageLoading.hidden&&document.documentElement.dataset.habitat===id,id)
      const open=async(ms,id,query='')=>{
        await p.clock.setFixedTime(new Date(start+ms))
        await p.goto('https://test.invalid/'+query)
        await p.click('#enterGameBtn')
        await ready(id)
        assert.equal(await p.locator('#speciesOctopus .species-new-badge').evaluate(el=>!el.hidden),ms>=0&&ms<86400000)
      }
      await open(0,'dog')
      await p.click('#announceV5Btn',{timeout:3000})
      await ready('octopus')
      assert.equal(await p.locator('#announceModal').isVisible(),false)
      if(mobile){
        assert.match(await p.frameLocator('.panorama iframe').locator('#hint').innerText(),/WebGL 2/)
        await p.evaluate(()=>document.querySelector('[data-species="cat"]').click())
        await ready('cat')
      }
      await open(86399999,'dog','?species=dog')
      await open(86400000,'dog')
      await p.waitForTimeout(750)
      assert.equal(await p.locator('#announceModal').isVisible(),false)
      await p.evaluate(()=>{localStorage.clear();sessionStorage.clear()})
      await open(0,'octopus','?fresh')
      await p.waitForTimeout(750)
      assert.equal(await p.locator('#announceModal').isVisible(),false)
      await p.evaluate(()=>document.querySelector('#changelogBtn').click())
      const latest=p.locator('#changelogList .changelog-entry').first()
      await latest.waitFor()
      const text=await latest.innerText()
      assert(text.includes('v5.2.0')&&text.includes('奶章鱼')&&!text.includes('灰度'))
      assert(text.includes(SPECIES_CATALOG.find(s=>s.id==='octopus').releasedAt.slice(0,10).replaceAll('-','.')))
      assert.deepEqual(errors,[])
      console.log(mobile?'mobile fallback':'desktop','PASS')
      await p.close()
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
