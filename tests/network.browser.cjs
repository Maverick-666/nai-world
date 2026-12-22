// 独立打包目录。模拟桌面快慢线路、首图失败与灰度测速，不访问业务接口。
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path'),fs=require('node:fs')
const root=path.resolve(process.argv[2])
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  for(const mode of ['fast','weak','fallback']){
   const p=await browser.newPage({viewport:{width:1280,height:850}})
   const paths=[],errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   await p.addInitScript(mode=>Object.defineProperty(navigator,'connection',{value:{downlink:mode==='fast'?10:1}}),mode)
   await p.route('**/*',r=>{
    const url=new URL(r.request().url())
    if(url.origin!=='https://test.invalid')return r.abort()
    if(url.pathname.startsWith('/api/'))return r.fulfill({json:{ok:true}})
    paths.push(url.pathname)
    if(mode==='fallback'&&url.pathname.endsWith('/light-v51/d1c710107e276e7a.webp'))return r.abort()
    return r.fulfill({path:path.join(root,url.pathname.slice(1)||'index.html')})
   })
   await p.goto('https://test.invalid/?species=dog')
   await p.click('#enterGameBtn')
   await p.waitForFunction(()=>startupGate.hidden&&stageLoading.hidden)
   assert.equal(paths.some(s=>s.includes('/light-v51/')),mode!=='fast')
   const full='/assets/images/panorama/d1c710107e276e7a.webp'
   assert.equal(paths.includes(full),mode!=='weak')
   assert(!paths.some(s=>s.includes('octopus-bay')))
   if(mode==='weak'){
    const frame=p.frames().find(f=>f.url().includes('dog-panorama'))
    await frame.waitForFunction(src=>art[0].detail?.src.endsWith(src)&&art[0].detail.naturalWidth>0,full,{timeout:8000})
   }
   assert.deepEqual(errors,[])
   console.log(mode,'PASS')
   await p.close()
  }
  if(!fs.existsSync(path.join(root,'network-check.html')))return
  const p=await browser.newPage({viewport:{width:360,height:760}})
  const requests=[]
  await p.route('**/*',r=>{
   const name=new URL(r.request().url()).pathname
   if(name==='/network-check')return r.fulfill({path:path.join(root,'network-check.html')})
   requests.push(name)
   if(name==='/js/octopus-panorama')return r.abort()
   return r.fulfill({path:path.join(root,name.slice(1)||'index.html')})
  })
  await p.goto('https://test.invalid/network-check')
  await p.selectOption('#rounds','1')
  await p.click('#start')
  await p.waitForFunction(()=>!document.querySelector('#save').disabled)
  assert.equal(requests.length,8)
  assert(!requests.some(s=>s.startsWith('/api/')))
  assert.equal(await p.evaluate(()=>document.body.scrollWidth<=innerWidth),true)
  const download=p.waitForEvent('download')
  await p.click('#save')
  const rows=JSON.parse(fs.readFileSync(await (await download).path()))
  assert.equal(rows.length,8)
  assert.equal(rows.filter(r=>r.error).length,2)
  console.log('diagnostics PASS')
 }finally{await browser.close()}
})()
