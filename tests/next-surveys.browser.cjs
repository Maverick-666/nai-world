const {chromium,webkit}=require('playwright'),path=require('node:path'),assert=require('node:assert/strict')
const root=path.resolve(process.argv[2])
;(async()=>{
 const b=await (process.argv[3]==='webkit'?webkit.launch():chromium.launch({channel:'chrome'}))
 try{
  for(const eligible of [false,true]){
   const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
   p.setDefaultTimeout(8000)
   const sent=[],errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   await p.route('**/*',r=>{
    const u=new URL(r.request().url())
    if(u.origin!=='https://test.invalid')return r.abort()
    if(u.pathname==='/api/v5-survey'){
     const data=r.request().postDataJSON()
     if(!data.check)sent.push(data)
     return r.fulfill({json:data.check?{eligible}:{choice:data.choice}})
    }
    if(u.pathname.startsWith('/api/'))return r.fulfill({json:{ok:true}})
    return r.fulfill({path:path.join(root,u.pathname.slice(1)||'index.html')})
   })
   await p.goto('https://test.invalid/?species=dog')
   await p.tap('#enterGameBtn')
   await p.waitForFunction(()=>startupGate.hidden&&stageLoading.hidden)
   await p.evaluate(()=>localStorage.setItem('nai_world_bookmark_prompt_v2','1'))
   await p.tap('#aboutBtn')
   const check=p.waitForResponse(r=>r.url().endsWith('/api/v5-survey'))
   await p.tap('#aboutTabSurvey')
   await check
   if(eligible)await p.waitForSelector('[data-open="return_v51"]')
   const id=eligible?'return_v51':'performance_v51'
   assert.equal(await p.isVisible('[data-open="return_v51"]'),eligible)
   await p.tap('[data-open="'+id+'"]')
   const form=p.locator('#'+id)
   const tick=v=>form.locator('label').filter({has:p.locator('input[value="'+v+'"]')}).tap()
   await tick(eligible?'company':'smooth')
   assert(await form.locator('select').isHidden())
   if(!eligible)assert(await form.locator('textarea').isHidden())
   assert.equal(await p.locator('[data-open="lag_v5"]').count(),0)
   await tick(eligible?'challenge':'crash')
   await form.locator('select').selectOption(eligible?'quick':'switch')
   await tick(eligible?'visit':'smooth')
   assert.equal(await form.locator('select').inputValue(),'')
   await tick(eligible?'challenge':'crash')
   await form.locator('select').selectOption(eligible?'quick':'switch')
   await form.locator('button[type=submit]').tap()
   await p.waitForFunction(id=>document.getElementById(id).innerText.includes('谢谢'),id)
   assert.deepEqual(sent.map(s=>[s.survey,s.choice,s.detail]),[[id,eligible?'challenge':'crash',eligible?'quick':'switch']])
   assert.deepEqual(errors,[])
   console.log(id,'PASS')
   await p.close()
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
