// Interactive graphics controls must preserve the live Rust encounter.
// Build the instrumented standalone page with node tools/build.mjs --test.
import {chromium} from 'playwright-core'
import {mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

const out='tests/output/lighting-menu'
const url='http://127.0.0.1:8137/'
const chrome=process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':'/usr/bin/chromium'
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||chrome,
  args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
try{
  await mkdir(out,{recursive:true})
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:768}})
  page.setDefaultTimeout(120000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,255))})
  await page.route(url,r=>r.fulfill({path:resolve('dist/Test.html'),contentType:'text/html'}))
  const button=id=>page.locator('[data-act="'+id+'"]').first()
  const click=id=>button(id).click()
  const esc=()=>page.keyboard.press('Escape')
  const shot=id=>page.screenshot({path:out+'/'+id+'.png',animations:'disabled'})
  const screen=name=>page.locator('body[data-page="'+name+'"]').waitFor()
  const preview=async()=>{
    await screen('lighting')
    await page.waitForFunction(()=>window.__game.ui.lightFrame===null)
    return page.evaluate(()=>{
      const g=window.__game,v=g.view,a=v.atmo,el=document.querySelector('.light-preview')
      const bounds=el.getBoundingClientRect()
      return {id:a.rig.id,volume:a.end.uniforms.volume.value,exposure:v.renderer.toneMappingExposure,
        hidden:document.querySelector('#hud').hidden,over:Math.max(el.scrollWidth-el.clientWidth,
          bounds.right-innerWidth,bounds.bottom-innerHeight,-bounds.top,-bounds.left)}
    })
  }
  const read=()=>page.evaluate(()=>{
    const g=window.__game,v=g.view
    return JSON.stringify([g.stage,g.data,g.run,g.kit.armory,v.yaw,v.pitch,v.zoom])
  })
  const settings=()=>page.evaluate(()=>window.__game.save.settings)
  await page.goto(url)
  await page.evaluate(async()=>{
    const g=window.__game
    g.manual=true;g.setOption('muted',true);g.setOption('quality',1)
    await g.newRun({seed:55})
  })
  await screen('play')
  await page.keyboard.down('w')
  await page.evaluate(()=>{
    const g=window.__game
    for(let i=0;i<56;i++)g.play(1/90,null,i===55)
  })
  await page.keyboard.up('w')
  const before=await read()
  await esc()
  await click('options')
  await click('page:picture')
  await shot('graphics')
  await click('lighting')
  const moon=await preview()
  assert.ok(moon.volume>0&&moon.id==='court-0'&&moon.hidden&&moon.over<=1,JSON.stringify(moon))
  await shot('moonlit')
  await click('toggle:shafts')
  assert.equal((await preview()).volume,0)
  await click('choose:lighting:classic')
  assert.equal((await preview()).id,'classic')
  assert.equal(await button('toggle:shafts').count(),0)
  await shot('classic')
  const brightness=page.locator('[data-opt="exposure"]')
  await brightness.press('ArrowRight')
  assert.equal((await preview()).exposure,1.05)
  await click('choose:lighting:moonlit')
  assert.equal((await preview()).volume,0)
  await click('toggle:shafts')
  assert.ok((await preview()).volume>0)
  for(const [width,height] of [[900,550],[768,480]]){
    await page.setViewportSize({width,height})
    await page.waitForFunction(w=>window.__game.view.w===w,width)
    const status=await preview()
    await shot('compact-'+width)
    assert.ok(status.over<=1,JSON.stringify(status))
  }
  await brightness.press('End')
  assert.equal((await preview()).exposure,1.5)
  await brightness.press('Home')
  assert.equal((await preview()).exposure,.7)
  await click('toggle:shafts')
  await click('choose:lighting:classic')
  await preview()
  assert.equal(await read(),before,'preview changed combat state')
  await click('back')
  await screen('options')
  await esc()
  await click('resume')
  await screen('play')
  assert.equal(await read(),before,'resume changed combat state')
  console.log('PASS live lighting switch, keyboard brightness, compact sizes and frozen combat')
  await page.reload()
  await page.evaluate(()=>window.__game.manual=true)
  const saved=await settings()
  assert.equal(saved.lighting,'classic')
  assert.equal(saved.exposure,.7)
  assert.equal(saved.shafts,false)
  await click('continue')
  await screen('play')
  await esc()
  await click('options')
  await click('page:picture')
  await click('lighting')
  const restored=await preview()
  assert.equal(restored.id,'classic')
  assert.equal(restored.exposure,.7)
  await esc()
  await screen('options')
  await click('choose:quality:0')
  await click('lighting')
  await click('choose:lighting:moonlit')
  assert.equal((await preview()).volume,0)
  assert.equal(await button('toggle:shafts').count(),0)
  const resumed=await read()
  await page.evaluate(()=>window.__game.view.renderer.getContext().getExtension('WEBGL_lose_context').loseContext())
  await screen('options')
  await page.locator('#compat-world').waitFor({state:'attached'})
  assert.equal(await button('lighting').count(),0)
  assert.equal(await read(),resumed,'context loss changed combat state')
  await esc()
  await click('resume')
  await screen('play')
  assert.deepEqual(errors,[])
  console.log('PASS saved options, Performance limits and context loss in preview')
}finally{await browser.close()}
