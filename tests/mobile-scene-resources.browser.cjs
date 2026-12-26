// 手机视口，业务接口全部拦截。参数可传入打包目录与 webkit。
const { chromium, webkit } = require('playwright')
const path = require('node:path'), assert = require('node:assert/strict')
const root = path.resolve(process.argv[2] || path.join(__dirname, '..'))
;(async () => {
  const browser = await (process.argv[3] === 'webkit' ? webkit.launch() : chromium.launch({ channel: 'chrome' }))
  try {
    const p = await browser.newPage({ viewport:{width:390, height:844}, isMobile:true, hasTouch:true, deviceScaleFactor:3 })
    const errors = []
    p.on('pageerror', e => errors.push(e.message))
    p.on('crash', () => errors.push('crash'))
    await p.route('**/*', r => {
      const u = new URL(r.request().url())
      if (u.origin !== 'https://test.invalid') return r.abort()
      if (u.pathname.startsWith('/api/')) return r.fulfill({json:{ok:true}})
      return r.fulfill({path:path.join(root, u.pathname.slice(1) || 'index.html')})
    })
    await p.addInitScript(() => {
      if (window !== top) return
      window.images = []
      window.Image = class extends Image {
        constructor(...args) { super(...args); images.push(this) }
      }
    })
    await p.goto('https://test.invalid/?species=dog')
    await p.tap('#enterGameBtn')
    const ready = id => p.waitForFunction(id => startupGate.hidden && stageLoading.hidden &&
      document.documentElement.dataset.habitat === id, id, {timeout:10000})
    async function select(id) {
      await p.evaluate(id => document.querySelector('#speciesDockTrack [data-species="'+id+'"]').click(), id)
      await ready(id)
    }
    await ready('dog')
    for (const id of ['dog','turtle']) {
      if (id === 'turtle') await select(id)
      const frame = p.frames().find(f => f.url().includes(id+'-panorama'))
      for (const h of [0, 90, 304]) {
        // 宿主收起、短暂变矮、恢复。比较最终显示的两个方向每个世界单位所占的 CSS 像素。
        await p.locator('dialog.panorama iframe').evaluate((el,h) => el.style.height=h+'px', h)
        await frame.waitForFunction(h => innerHeight === h, h)
        await frame.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
        if (!h) continue
        const ratio = await frame.evaluate(() => {
          const c = document.querySelector('canvas'), m = c.getContext('2d').getTransform()
          return m.a*c.clientWidth/c.width / (m.d*c.clientHeight/c.height)
        })
        assert(Math.abs(ratio - 1) < .005, id+' display ratio '+ratio)
        assert(await frame.evaluate(() => Number.isFinite(left)), id+' invalid camera')
      }
    }
    await select('chicken')
    await p.evaluate(() => { window.first = images.filter(i => (i.src.includes('/chicken-yard-day.webp') || i.src.includes('/chicken-hen.webp')) && i.naturalWidth) })
    assert(await p.evaluate(() => first.length > 0))
    await select('rabbit')
    await select('penguin')
    assert(await p.evaluate(() => first.every(i => !i.hasAttribute('src'))), 'inactive chicken textures retained')
    await select('chicken')
    await p.waitForFunction(() => first.every(i => i.naturalWidth > 0))
    assert.deepEqual(errors, [])
    console.log('PASS')
  } finally { await browser.close() }
})().catch(e => { console.error(e); process.exitCode = 1 })
