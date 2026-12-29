// Use the real Rust + WebGL game and its menus, advancing fights with a
// fixed-clock controller. No edits to inventory, HP, mastery or outcomes.
import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import {resolve} from 'node:path'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const train=process.argv.includes('--train')
const url='http://127.0.0.1:8137/'
const controller=await build({stdin:{contents:`
  import {styles,decide} from './tests/battle-policy.mjs'
  import {hash,random} from './web/descent.js'
  window.encounter=()=>{
    const g=window.__game,r=g.run
    const rng=random(hash(r.seed,r.depth,'reaction'))
    let i,tick=0,last=0
    const type=r.type
    for(;tick<90*120&&!r.claimed&&!g.stage.dead;tick++){
      if(g.stage.name==='trader'||g.stage.name==='puzzle'&&g.stage.cue>=3)break
      if(tick%styles.veteran.interval===0){
        i=decide(g,'veteran',rng)
        if((tick-last)%585>=450)i.mx=i.mz=0
      }
      g.play(1/90,i,false)
      for(const e of g.data.events)if(['damage','hurt'].includes(e.type))last=tick
    }
    if(g.stage.dead||tick>=90*120)throw Error('Stopped in chamber '+r.depth+' at '+tick+' ticks')
    return {type,depth:r.depth,ticks:tick,stage:g.stage.name,boss:g.room.boss,
      notes:type==='vault'?g.room.sequence:[],warning:g.vault.warning}
  }`,resolveDir:process.cwd()},bundle:true,format:'iife',write:false})
await mkdir('tests/output',{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',headless:true,
  args:[process.env.NO_GL?'--disable-webgl':'--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
try{
  const page=await browser.newPage({offline:true,viewport:{width:1024,height:640}})
  const errors=[]
  page.setDefaultTimeout(90000)
  page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240))})
  await page.route(url,r=>r.fulfill({path:resolve('dist/Test.html'),contentType:'text/html'}))
  const init=async()=>{
    await page.goto(url)
    await page.evaluate(()=>{window.__game.manual=true;return document.fonts.ready})
    await page.addScriptTag({content:controller.outputFiles[0].text})
  }
  const target=a=>page.locator('[data-act="'+a+'"]').first()
  const click=a=>target(a).click()
  const key=k=>page.keyboard.press(k)
  const ready=name=>page.waitForSelector('body[data-page="'+name+'"]')
  const shot=name=>page.screenshot({path:'tests/output/'+(process.env.NAME||'')+'campaign-'+name+'.png',animations:'disabled'})
  const stats=()=>page.evaluate(()=>{
    const g=window.__game,r=g.run,b=g.save.book,a=g.save.armory
    return {depth:r.depth,claimed:r.claimed,type:r.type,won:r.won,mastery:b.mastery[0],
      level:a.level,xp:a.xp,skills:a.skills,rank:a.slots.weapon.rank,art:g.save.settings.arts?.[0],wins:b.wins,secrets:b.secrets,
      warning:g.vault.warning,kills:r.kills,flasks:r.flasks,hp:r.hp,relics:r.relics,pending:r.pending}
  })
  let reloads=0
  const restore=async name=>{
    const before=await stats()
    await init()
    await click('continue');await ready(name)
    assert.deepEqual(await stats(),before)
    reloads++
  }
  // Exercise the whole reward loop without granting XP or calling train()
  // directly. The untrained route stays available as a combat baseline.
  const order=['vitality','strength','speed','dexterity','defense','endurance','spirit']
  const career=()=>page.evaluate(()=>{
    const g=window.__game,a=g.kit.armory
    return {level:a.level,xp:a.xp,skills:a.skills||{},talents:a.talents,stats:g.stats,
      maxHP:g.engine?.data.hero.max,hp:g.run?.hp}
  })
  let spent=0
  const invest=async (screen,levels)=>{
    const before=await career()
    assert.equal(before.level*2-spent,levels*2)
    await key('KeyU');await ready('armory')
    const points=async()=>(await page.locator('.points-available').innerText()).trim().toLowerCase()
    assert.equal(await points(),levels*2+' skill points')
    while(spent<before.level*2){
      const id=order[spent%order.length],old=await career()
      await click('invest:'+id)
      const after=await career()
      assert.equal(after.skills[id],(old.skills[id]||0)+1)
      assert.deepEqual(after.talents,before.talents)
      assert.equal(after.xp,before.xp)
      assert.equal(after.level,before.level)
      assert.equal(Object.keys(old.stats).filter(k=>old.stats[k]!==after.stats[k]).length,2)
      assert.equal(await page.locator('[data-attribute="'+id+'"] .lit').count(),after.skills[id])
      if(screen==='reward'){
        assert.ok(Math.abs(after.maxHP-after.stats.hp)<0.01)
        const fraction=s=>(s.hp-1)/(s.stats.hp-1)
        assert.ok(Math.abs(fraction(old)-fraction(after))<1e-5)
      }
      spent++
    }
    assert.equal(await points(),'0 skill points')
    assert.equal(await page.locator('.change-rank.invest:enabled').count(),0)
    await click('records')
    assert.equal(await page.locator('tr[data-stat]').count(),18)
    await click('overview');await key('Escape');await ready(screen)
    if(screen==='reward'){
      const snapshot=await career()
      await restore(screen)
      assert.deepEqual(await career(),snapshot)
    }
    console.log('  Level',before.level,'·',spent,'ranks trained through Character')
  }
  await init()
  await click('options');await click('choose:mode:story')
  await click('page:picture');await click('choose:quality:0')
  await click('page:sound');await click('toggle:muted')
  await key('Escape')
  await click('armory');await click('armtab:talents');await click('learn:anvil')
  await key('Escape')
  if(train)await invest('title',1)
  // Seed 15 visits the bells, all three bosses, a blood altar and the smith.
  await page.evaluate(()=>window.__game.newRun({seed:15}))
  const route='entry hunt vault boss meteor ward horde boss hunt shrine trader boss'.split(' ')
  const bosses=[]
  let learned=false
  for(let index=0;index<route.length;index++){
    const depth=index+1,type=route[index]
    await ready('play')
    assert.equal(await page.locator('#compat-world').count(),process.env.NO_GL?1:0)
    if(train&&depth===1){
      // Start the fight before opening Character. No mid-fight respecs.
      await page.evaluate(()=>window.__game.play(1/90,{mx:0,mz:1,dx:0,dz:1,buttons:0},false))
      await key('KeyU');await ready('armory')
      assert.equal(await page.locator('.change-rank:enabled').count(),0)
      assert.equal(await target('refund-all').isEnabled(),false)
      await key('Escape');await ready('play')
    }
    const encounter=await page.evaluate(()=>window.encounter())
    console.log(depth,type,encounter.stage,encounter.ticks)
    assert.equal(encounter.type,type)
    assert.equal(encounter.depth,depth)
    assert.equal(encounter.warning,'')
    if(encounter.boss)bosses.push(encounter.boss)
    for(const n of encounter.notes)await key('Digit'+(n+1))
    await key('KeyF');await ready('reward')
    const s=await stats()
    assert.equal(s.claimed,true)
    assert.equal(s.mastery,s.kills)
    assert.equal(s.warning,'')
    if(train&&s.pending.levels){
      const banner=await page.locator('.rise-reward').innerText()
      assert.ok(banner.toLowerCase().includes('+'+(2*s.pending.levels)+' skill points'))
      if(depth===1)await shot('level')
      await invest('reward',s.pending.levels)
    }
    if(type==='vault')assert.equal(s.secrets,1)
    if(type==='trader')await click('trade:cache')
    if(depth===4)await restore('reward')
    // A reload before committing a reward must keep the same offer.
    const preference='thirst bold dagger shell wind star purity rose glass storm burn ink frost pike twin quiet aegis rosewood pulse ice foot iron'.split(' ')
    const relic=s.pending.offered.sort((a,b)=>preference.indexOf(a)-preference.indexOf(b))[0]
    await click('relic:'+relic)
    if(depth===8)await restore('reward')
    await click('accept')
    if(depth===12)break
    await ready('play')
    if(!learned&&s.mastery>=12){
      await key('KeyI');await click('armtab:arts');await click('tech:1')
      await key('Escape')
      learned=true
      assert.equal(await page.locator('#skill small').textContent(),'Starstep')
    }
    if(depth<=6){
      await key('KeyI')
      if(await target('upgrade:weapon').isEnabled())await click('upgrade:weapon')
      await key('Escape')
    }
    await key('KeyM');await ready('map')
    if(depth===5)await shot('route')
    const gate=await page.evaluate(t=>window.__game.room.gates.findIndex(a=>a.type===t),route[depth])
    assert.ok(gate>=0)
    await click('gate:'+gate)
  }
  await ready('victory')
  const victory=await stats()
  assert.ok(learned&&victory.art===1&&victory.rank>0&&victory.won)
  assert.equal(victory.wins,1)
  assert.equal(victory.relics.length,12)
  assert.deepEqual(bosses,['abbot','widow','regent'])
  await shot('victory')
  await restore('victory')
  await click('gate:0');await ready('play')
  const more=await stats()
  assert.equal(more.depth,13)
  assert.equal(more.wins,1)
  assert.deepEqual(more.relics,victory.relics)
  assert.equal(more.warning,'')
  await restore('play')
  assert.equal(await page.locator('#skill small').textContent(),'Starstep')
  if(train){
    const final=await career()
    assert.equal(Object.keys(final.skills).length,order.length)
    assert.equal(Object.values(final.skills).reduce((sum,r)=>sum+r,0),2*final.level)
    assert.equal(await page.locator('#lv').textContent(),String(final.level))
    assert.equal(await page.locator('#available').textContent(),'')
    console.log('PASS',spent,'points spent across all seven attributes, preserved into Endless')
  }
  assert.deepEqual(errors,[])
  console.log('PASS 12 chambers, mastery, vault, forge, trader, 3 bosses,',reloads,'reloads, victory and Endless')
}finally{await browser.close()}
