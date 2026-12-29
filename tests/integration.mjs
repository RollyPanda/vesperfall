// Offline, deterministic browser checks. The test build exposes the clock and
// simulation to the harness. It is never copied into the downloadable game.
import {chromium} from 'playwright-core'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const errors=[]
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',headless:true,args:[process.env.NO_GL?'--disable-webgl':'--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
try{
  await mkdir('tests/output',{recursive:true})
  const page=await browser.newPage({offline:true,viewport:{width:+process.env.W||1280,height:+process.env.H||720}})
  page.setDefaultTimeout(60000)
  const url='http://127.0.0.1:8137/'
  await page.route(url,r=>r.fulfill({path:resolve('dist/Test.html'),contentType:'text/html'}))
  page.on('pageerror',e=>{console.error(e.stack);errors.push(e.message)})
  page.on('console',m=>{if(m.type()==='error'){console.warn(m.text().slice(0,800));errors.push(m.text().slice(0,90))}})
  const init=async()=>{
    await page.goto(url)
    await page.evaluate(q=>{const g=window.__game;g.manual=true;g.setOption('quality',q);g.setOption('muted',true)},Number(process.env.Q||1))
    await page.evaluate(()=>document.fonts.ready)
  }
  const shot=async name=>{
    const state=await page.evaluate(()=>{const g=window.__game,d=g.data,s=g.stage;return [g.screen,g.run?.depth,s?.name,Math.round(d?.hero.hp),d?.time?.toFixed(2),d?.foes.filter(f=>f.hp>0&&f.enemy).length]})
    console.log(name,state.join(' '))
    if(!process.env.NO_SHOTS)await page.screenshot({path:'tests/output/'+(process.env.NAME||'')+'game-'+name+'.png',animations:'disabled'})
  }
  const click=action=>page.locator('[data-act="'+action+'"]').first().click()
  const wait=async screen=>{
    await page.waitForFunction(s=>[s,'error'].includes(window.__game.screen),screen)
    const now=await page.evaluate(()=>window.__game.screen)
    assert.equal(now,screen)
  }
  await init()
  await click('begin');await wait('play')
  await shot('start')
  await page.keyboard.down('KeyW')
  await page.evaluate(()=>{const g=window.__game;for(let i=0;i<32;i++)g.play(1/60,null,false)})
  await page.keyboard.up('KeyW')
  await page.keyboard.press('Tab')
  await page.keyboard.press('KeyE')
  await page.evaluate(()=>{const g=window.__game;for(let i=0;i<19;i++)g.play(1/60,null,false);g.play(1/60)})
  await shot('leap')
  // Read-only during a live encounter. Closing must return to that exact fight.
  await page.keyboard.press('u');await wait('armory')
  assert.equal(await page.locator('[data-act="invest:strength"]').isDisabled(),true)
  await click('fit:weapon');await click('try:3')
  assert.equal(await page.locator('[data-act="wear:3"]').isDisabled(),true)
  await page.keyboard.press('Escape');await page.keyboard.press('Escape');await wait('play')
  assert.equal(await page.evaluate(()=>window.__game.stats.weapon),0)
  await page.mouse.move(650,400);await page.mouse.down()
  const ordinaryClear=()=>page.evaluate(()=>{
    const g=window.__game
    for(let i=0;i<2400&&g.stage.name==='fight'&&!g.stage.dead;i++){
      const h=g.data.hero,targets=g.data.foes.filter(f=>f.hp>0&&f.enemy)
      const t=targets.sort((a,b)=>Math.hypot(a.x-h.x,a.z-h.z)-Math.hypot(b.x-h.x,b.z-h.z))[0]
      const dx=(t?.x??0)-h.x,dz=(t?.z??0)-h.z,dist=Math.hypot(dx,dz)||1
      g.play(1/60,{dx:dx/dist,dz:dz/dist,mx:dist>2?dx/dist:0,mz:dist>2?dz/dist:0,buttons:1},false)
    }
    g.play(1/60)
    return g.stage.name
  })
  assert.equal(await ordinaryClear(),'loot')
  await page.mouse.up()
  await shot('loot')
  await page.keyboard.press('KeyF')
  await wait('reward')
  await shot('reward')
  assert.match(await page.locator('.rise-reward').innerText(),/\+2 skill points/)
  assert.equal(await page.locator('.reward header #toasts').count(),1)
  assert.equal(await page.locator('[data-notice=level]').count(),0)
  await click('character');await wait('armory')
  const actor=()=>page.evaluate(()=>{
    const g=window.__game
    return [g.data.hero.hp,g.data.hero.max,g.run.hp,g.stats.hp,g.stats.damage,g.kit.armory.level]
  })
  const [hp,max,runHP,,damage,level]=await actor()
  assert.equal(level,2)
  assert.match(await page.locator('.points-available').innerText(),/4 skill points/)
  await click('invest:vitality')
  const [hpAfter,newMax,newRun,newSheet]=await actor()
  assert.equal(newMax,max+3);assert.equal(newSheet,newMax)
  assert.ok(Math.abs(hpAfter-newRun)<1e-4)
  assert.ok(Math.abs((hpAfter-1)/(newMax-1)-(hp-1)/(max-1))<1e-5)
  await click('refund:vitality')
  assert.ok(Math.abs((await actor())[2]-runHP)<1e-6,'refund must not create free healing')
  await click('invest:strength')
  assert.equal((await actor())[4],damage+.5)
  await page.keyboard.press('Escape');await wait('reward')
  await click('armory')
  await click('upgrade:weapon')
  await click('armtab:talents')
  await click('learn:anvil')
  await page.keyboard.press('Escape')
  await page.locator('[data-act^="relic:"]').first().click()
  await click('accept')
  await wait('play')
  await page.evaluate(()=>window.__game.play(.016))
  await shot('gates')
  await page.keyboard.press('KeyM')
  await shot('map')
  await click('gate:0');await wait('play')
  await shot('second')
  const stored=await page.evaluate(()=>JSON.stringify(window.__game.save))
  await init()
  assert.equal(await page.evaluate(()=>JSON.stringify(window.__game.save)),stored)
  await click('continue');await wait('play')
  assert.equal(await page.evaluate(()=>window.__game.run.depth),2)
  await page.keyboard.press('Escape')
  await shot('pause')
  await click('resume')
  const result=await page.evaluate(()=>{
    const g=window.__game;g.stage.ready=false
    for(let i=0;i<9000&&g.screen==='play';i++)g.play(1/60,{mx:0,mz:0,dx:0,dz:-1,buttons:0},false)
    return [g.screen,g.save.run,g.save.book.lastRun?.result]
  })
  assert.deepEqual(result,['result',null,'fallen'])
  await shot('death')
  await click('title');await click('options');await click('page:data')
  const dl=page.waitForEvent('download')
  await click('export')
  const save=await dl
  const path=await save.path()
  await page.locator('#import-file').setInputFiles(path)
  await wait('confirm')
  await click('confirm')
  await wait('title')
  assert.equal(await page.evaluate(()=>window.__game.save.armory.slots.weapon.rank),1)
  assert.deepEqual(await page.evaluate(()=>window.__game.save.armory.skills),{strength:1})
  assert.deepEqual(errors,[])
  console.log('PASS offline combat, equipment, talents, gates, reload, death, save export and import')
}finally{await browser.close()}
