// Browser integration from Practice through a persistent mastery unlock.
// Only the accumulated 12-kill count is accelerated by the fixture.
import {chromium} from 'playwright-core'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',headless:true,
  args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
try{
  await mkdir('tests/output',{recursive:true})
  const page=await browser.newPage({offline:true,viewport:{width:+process.env.W||1280,height:+process.env.H||800}})
  page.setDefaultTimeout(60000)
  const errors=[]
  const url='http://127.0.0.1:8137/'
  await page.route(url,r=>r.fulfill({path:resolve('dist/Test.html'),contentType:'text/html'}))
  page.on('pageerror',err=>{errors.push(err.message);console.error(err.stack)})
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,250))})
  const init=async()=>{
    await page.goto(url)
    await page.evaluate(()=>{
      const g=window.__game;g.manual=true;g.setOption('muted',true)
      return document.fonts.ready
    })
  }
  const target=a=>page.locator('[data-act="'+a+'"]').first()
  const click=a=>target(a).click()
  const key=code=>page.keyboard.press(code)
  const shot=async id=>{
    await page.screenshot({path:'tests/output/arts-'+id+'.png',animations:'disabled'})
    assert.equal(await page.evaluate(()=>document.querySelector('.panel-inner')?.scrollWidth>document.querySelector('.panel-inner')?.clientWidth),false)
  }
  await init()
  await click('armory');await click('armtab:arts')
  await shot('locked')
  for(const n of [1,3,5])assert.equal(await target('tech:'+n).isDisabled(),true)
  await key('Escape')
  const character=await page.evaluate(()=>window.__game.save)
  await click('practice');await click('tier:max');await click('spar:dummy')
  await page.waitForSelector('body[data-page="play"]')
  assert.equal(await page.locator('#lv').textContent(),'18')
  await key('KeyT');await click('learn:anvil');await key('Escape')
  const names=['Starstep','Prism Fan','Faultline']
  for(let i=0;i<3;i++){
    await key('KeyI')
    if(i){
      await click('select:'+(i+1))
      await click('equip:'+(i+1))
    }
    await click('armtab:arts')
    await click('tech:'+(2*i+1))
    await key('Escape')
    assert.equal(await page.locator('#skill small').textContent(),names[i])
    await key('KeyR')
    const stats=await page.evaluate(i=>{
      const g=window.__game,z=g.data.hero.z
      let shots=0,zones=0
      for(let j=0;j<[36,32,48][i];j++){
        g.play(1/90,null,false)
        shots=Math.max(shots,g.data.shots.length)
        zones=Math.max(zones,g.data.zones.length)
      }
      g.play(1/60)
      return {z:z-g.data.hero.z,shots,zones,skill:g.data.skill,warning:g.vault.warning}
    },i)
    console.log(names[i],stats)
    assert.ok(stats.skill>5)
    assert.equal(stats.warning,'')
    if(i===0)assert.ok(stats.z>4)
    if(i===1)assert.equal(stats.shots,5)
    if(i===2)assert.equal(stats.zones,4)
    await shot(names[i].toLowerCase().replace(' ','-'))
    if(i<2){
      await key('KeyF')
      await click('spar:dummy')
      await page.waitForSelector('body[data-page="play"]')
    }
  }
  await key('KeyF');await shot('report')
  await click('tier:own');await click('spar:dummy')
  await page.waitForSelector('body[data-page="play"]')
  assert.equal(await page.locator('#lv').textContent(),'1')
  assert.equal(await page.locator('#skill small').textContent(),'Crosswind')
  assert.deepEqual(await page.evaluate(()=>window.__game.kit.armory),character.armory)
  await key('Escape');await click('title')
  assert.deepEqual(await page.evaluate(()=>window.__game.save),character)
  assert.equal(await page.evaluate(()=>window.__game.save.settings.arts),undefined)
  await page.evaluate(()=>{
    const g=window.__game
    g.save.book.mastery=[11,12,12];g.store()
  })
  await click('armory');await click('armtab:arts')
  assert.equal(await target('tech:1').isDisabled(),true)
  await click('tech:3');await click('tech:5')
  await click('armtab:kit');await click('select:3');await click('equip:3')
  await click('armtab:arts')
  await shot('unlocked')
  await init()
  await click('begin')
  await page.waitForSelector('body[data-page="play"]')
  assert.deepEqual(await page.evaluate(()=>window.__game.save.settings.arts),[0,1,1])
  assert.equal(await page.locator('#skill small').textContent(),'Faultline')
  await page.keyboard.down('KeyW');await page.evaluate(()=>window.__game.play(1/60,null,false));await page.keyboard.up('KeyW')
  await key('KeyI');await click('armtab:arts')
  assert.equal(await target('tech:4').isDisabled(),true)
  assert.deepEqual(errors,[])
  console.log('PASS all arts, training isolation, unlock milestones, reload and combat locks')
}finally{await browser.close()}
