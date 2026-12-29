// A rendering failure should leave the active Rust encounter and its save intact.
import {chromium} from 'playwright-core'
import {mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

const url='http://127.0.0.1:8137/',out='tests/output/display'
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||'/usr/bin/chromium',
  args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
try{
  await mkdir(out,{recursive:true})
  const page=await browser.newPage({offline:true,viewport:{width:1088,height:680}})
  page.setDefaultTimeout(95000)
  const errors=[]
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,210))})
  page.on('pageerror',e=>errors.push(e.message))
  await page.route(url,r=>r.fulfill({path:resolve('dist/Test.html'),contentType:'text/html'}))
  const pick=id=>page.locator('[data-act="'+id+'"]').first().click()
  const shot=id=>page.screenshot({path:out+'/'+id+'.png',animations:'disabled'})
  const mode=async low=>{
    assert.equal(await page.locator('#compat-world').count(),low?1:0)
    assert.equal(await page.evaluate(()=>!!window.__game.view.software),low)
  }
  const read=()=>page.evaluate(()=>{
    const g=window.__game,d=g.data
    return {role:g.kit.role??0,hp:d.hero.hp,x:d.hero.x,z:d.hero.z,stamina:d.stamina,elapsed:d.time,
      yaw:g.view.yaw,charge:d.charge,power:d.power,depth:g.run.depth,run:g.run.seed,foes:d.foes.map(f=>[f.id,f.hp,f.z])}
  })
  const step=n=>page.evaluate(n=>{
    const g=window.__game
    for(let i=0;i<n;i++)g.play(1/90,null,i===n-1)
  },n)
  await page.goto(url)
  await page.evaluate(async()=>{
    const g=window.__game
    g.manual=true;g.setOption('muted',true);g.setOption('quality',0)
    g.setRole(4)
    await g.newRun({seed:42})
    g.view.yaw=-.153
  })
  await mode(false)
  const geometry=()=>page.evaluate(()=>window.__game.view.actors.get(0)?.mesh.geometry.uuid)
  const initial=await geometry()
  assert.ok(initial)
  await page.keyboard.press('u')
  await pick('invest:vitality')
  assert.equal(await geometry(),initial,'ranks only update combat stats')
  await pick('fit:weapon');await pick('try:3')
  assert.equal(await geometry(),initial,'fitting uses an isolated hero')
  await pick('wear:3')
  await page.keyboard.press('u');await step(1)
  const rearmed=await geometry()
  assert.ok(rearmed&&rearmed!==initial,'gear refreshes the dungeon rig')
  assert.deepEqual(await page.evaluate(()=>{
    const g=window.__game
    return [g.stats.weapon,g.view.look.gear.weapon.key,g.data.hero.max,g.view.actors.get(0).role]
  }),[2,'s2',107,4])
  await page.keyboard.down('w')
  await page.keyboard.press('g')
  await step(45)
  await page.keyboard.up('w')
  const before=await read()
  assert.ok(before.power>0&&before.elapsed>.45)
  await shot('normal')
  await page.keyboard.press('Escape')
  await pick('options')
  await pick('page:picture')
  await pick('toggle:software')
  await mode(true)
  assert.deepEqual(await read(),before)
  await page.keyboard.press('Escape')
  await pick('resume')
  await step(1)
  await shot('compatibility')
  const afterStep=await read()
  await page.keyboard.press('Escape')
  await pick('options')
  await pick('page:picture')
  await pick('toggle:software')
  await mode(false)
  assert.deepEqual(await read(),afterStep)
  await page.keyboard.press('Escape')
  await pick('resume')
  const lost=await page.evaluate(()=>{
    const gl=window.__game.view.renderer.getContext()
    const ext=gl.getExtension('WEBGL_lose_context')
    if(!ext)return false
    ext.loseContext()
    return true
  })
  assert.ok(lost,'test device must allow simulated loss')
  await page.locator('body[data-page=pause]').waitFor()
  await mode(true)
  assert.deepEqual(await read(),afterStep)
  await pick('resume')
  await page.keyboard.press('e')
  await step(80)
  const recovered=await read()
  assert.ok(recovered.z<before.z-4.8)
  assert.equal(recovered.run,before.run)
  assert.equal(recovered.role,before.role)
  await shot('recovered')
  // During play the cover has display:none and its canvas sleeps. It must
  // measure the new aspect ratio after the title is visible again.
  await page.setViewportSize({width:1280,height:750})
  await page.keyboard.press('Escape')
  await pick('title')
  const twilight=page.locator('.twilight')
  await twilight.waitFor()
  assert.equal(await twilight.evaluate(c=>c.height),750)
  await page.emulateMedia({reducedMotion:'reduce'})
  await twilight.waitFor({state:'hidden'})
  await page.waitForFunction(()=>!document.body.classList.contains('motion'))
  await pick('character')
  assert.equal(await page.locator('[data-portrait]').getAttribute('data-portrait'),'canvas')
  assert.equal(await page.locator('.astrolabe').evaluate(n=>getComputedStyle(n).animationName),'none')
  assert.deepEqual(errors,[])
  console.log('PASS preserving the active encounter across manual renderer changes and simulated WebGL loss')
}finally{
  await browser.close()
}
