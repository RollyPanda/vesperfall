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
  const page=await browser.newPage({offline:true,viewport:{width:+process.env.W||1170,height:+process.env.H||750}})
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
    const state=await page.evaluate(()=>{const g=window.__game,d=g.engine?.data,s=g.stage;return [g.screen,g.run?.depth,s?.name,d?Math.round(d.hero.hp):"",d?.time?.toFixed(2),d?.foes.filter(f=>f.hp>0&&f.enemy).length]})
    console.log(name,state.join(' '))
    if(!process.env.NO_SHOTS)await page.screenshot({path:'tests/output/'+(process.env.NAME||'')+'echo-'+name+'.png',animations:'disabled'})
  }
  const click=action=>page.locator('[data-act="'+action+'"]').first().click()
  const wait=async screen=>{
    await page.waitForFunction(s=>[s,'error'].includes(window.__game.screen),screen)
    const now=await page.evaluate(()=>window.__game.screen)
    assert.equal(now,screen)
  }
  await init()
  await page.evaluate(async()=>{
    const g=window.__game
    g.setOption('mode','story')
    await g.newRun({seed:5863})
    // Give the test hero some lost relics to recover after the duel.
    g.run.relics=['storm','burn','twin'];g.save.book.relics=[...g.run.relics]
    g.run.trace=[0,1,3,4]
    g.rebuild()
    for(let i=0;i<9600&&g.screen==='play';i++)
      g.play(1/90,{mx:0,mz:0,dx:0,dz:-1,buttons:i===0?16:i===134?8:0},false)
  })
  await wait('result')
  await shot('loss')
  const remnant=await page.evaluate(()=>window.__game.save.book.remnant)
  assert.deepEqual(remnant.moves,[0,1,3,4,2,6])
  await init()
  await shot('title')
  await click('mirror')
  await shot('sequence')
  await click('challenge');await wait('play')
  await shot('start')
  const fight=async (win,toPhase=false)=>page.evaluate(({win,toPhase})=>{
    const g=window.__game
    for(let j=0;j<9000&&g.screen==='play';j++){
      const d=g.data,h=d.hero,f=d.foes[0],dist=Math.hypot(f.x-h.x,f.z-h.z)||1
      const dx=(f.x-h.x)/dist,dz=(f.z-h.z)/dist
      const step=win&&dist>1.8?1:0
      const buttons=!win?0:d.flasks&&h.hp<46?64:d.focus>=100&&!d.ghost?32:
        d.leap===0&&d.stamina>=18&&dist>3.8&&dist<8?16:d.skill===0&&dist<4&&d.stamina>=20?256:dist<3.5?1:0
      g.stage.ready=false
      g.play(1/90,{mx:step*dx,mz:step*dz,dx,dz,buttons,camX:dx,camZ:dz},false)
      if(toPhase&&f.enraged){
        if(g.view.eye)Object.assign(g.view.eye,{x:h.x,z:h.z})
        g.view.yaw=Math.atan2(dx,-dz);g.view.camDist=5
        g.play(1/60);break
      }
    }
    return [g.screen,g.save.book.kills.revenant,g.vault.warning]
  },{win,toPhase})
  await page.keyboard.press('KeyM');await wait('mirror')
  await page.keyboard.press('KeyM');await wait('play')
  assert.deepEqual(await fight(false),['aftermath',undefined,''])
  assert.deepEqual(await page.evaluate(()=>window.__game.save.book.remnant),remnant)
  await click('challenge');await wait('play')
  assert.deepEqual(await fight(true,true),['play',undefined,''])
  await shot('reversal')
  assert.deepEqual(await fight(true),['aftermath',1,''])
  await click('inherit:storm')
  await shot('won')
  await init()
  const b=await page.evaluate(()=>window.__game.save.book)
  assert.equal(b.heirloom,'storm');assert.equal(b.remnant,undefined)
  assert.equal(await page.locator('[data-act=mirror]').count(),0)
  await click('begin');await wait('play')
  assert.deepEqual(await page.evaluate(()=>window.__game.run.relics),['storm'])
  assert.equal(await page.evaluate(()=>window.__game.save.book.heirloom),undefined)
  assert.deepEqual(errors,[])
  console.log('PASS duel profile, reload, loss, retry, phase reversal, victory, inheritance')
}finally{await browser.close()}
