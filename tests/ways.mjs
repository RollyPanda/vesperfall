// Walk through a real browser maze on connected paths. Only the pre-maze
// cleared chamber is a fixture. Movement, damage, loot and checkpoints use
// the release game systems. Requires node tools/build.mjs --test.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {mkdir} from 'node:fs/promises'

const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',headless:true,
  args:[process.env.NO_GL?'--disable-webgl':'--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
try{
  const page=await browser.newPage({offline:true,viewport:{width:1360,height:840}})
  const errors=[]
  page.on('pageerror',e=>{console.error(e.stack);errors.push(e.message)})
  page.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,300));errors.push(m.text().slice(0,100))}})
  page.setDefaultTimeout(45000)
  const url='http://127.0.0.1:8137/'
  await page.route(url,r=>r.fulfill({path:resolve('dist/Test.html'),contentType:'text/html'}))
  const click=act=>page.locator('[data-act="'+act+'"]').first().click()
  const key=code=>page.keyboard.press(code)
  const screen=async s=>{
    await page.waitForFunction(s=>[s,'error'].includes(window.__game.screen),s)
    assert.equal(await page.evaluate(()=>window.__game.screen),s)
  }
  async function init(){
    await page.goto(url)
    await page.evaluate(q=>{
      const g=window.__game
      g.manual=true
      if(!g.save.run){g.setOption('muted',true);g.setOption('quality',q);g.setOption('mode','story')}
    },+(process.env.Q||1))
    await page.evaluate(()=>document.fonts.ready)
  }
  await mkdir('tests/output',{recursive:true})
  const shot=async name=>{
    if(process.env.NO_SHOTS)return
    await page.screenshot({path:'tests/output/'+(process.env.NAME||'')+'ways-'+name+'.png',animations:'disabled'})
  }
  const state=()=>page.evaluate(()=>{
    const g=window.__game,q=g.run?.excursion
    return {q,hp:g.data.hero.hp,depth:g.run?.depth,stage:g.stage.name,screen:g.screen,
      silver:g.save.armory.silver,warning:g.vault.warning,skirmish:g.stage.skirmish}
  })
  // 90 Hz fixed steps. Route via adjacent cell centres even when a retreating
  // enemy turns a corner. No damage, position or cooldown overrides.
  async function walk(goal){
    const result=await page.evaluate(goal=>{
      const g=window.__game,room=g.room
      const cell=p=>Math.floor((p.x+22.5)/9)+5*Math.floor((p.z+25)/10)
      const centre=i=>({x:(i%5-2)*9,z:(Math.floor(i/5)-2)*10})
      function paths(a,b){
        if(a===b)return [a]
        const seen=new Set([a]),queue=[[a]]
        for(const path of queue)for(const id of room.links[path.at(-1)])if(!seen.has(id)){
          const full=[...path,id]
          if(id===b)return full
          queue.push(full);seen.add(id)
        }
        throw Error('Unreachable objective')
      }
      let nodes=[],last=null
      for(let i=0;i<20000;i++){
        const d=g.data,h=d.hero,s=g.stage
        if(s.dead)throw Error('Died in transit at '+cell(h))
        const len=p=>Math.hypot(h.x-p.x,h.z-p.z)
        const f=d.foes.filter(f=>f.enemy&&f.hp>0).sort((a,b)=>len(a)-len(b))[0]
        const target=f?cell(f):goal
        if(target===null&&!s.skirmish)break
        if(last!==target){nodes=paths(cell(h),target);last=target}
        while(nodes.length&&len(centre(nodes[0]))<.55)nodes.shift()
        if(!f&&nodes.length===0&&!s.skirmish)break
        const direct=f&&(cell(h)===target||room.links[cell(h)].includes(target))
        const p=direct?f:centre(nodes[0]??target),r=len(p)||1,dx=(p.x-h.x)/r,dz=(p.z-h.z)/r
        let buttons=0
        if(f&&direct){
          if(d.flasks&&h.hp<h.max*.6)buttons=64
          else if(d.focus>=100&&!d.ghost)buttons=32
          else if(!d.leap&&r>3.8&&r<8&&d.stamina>=18)buttons=16
          else if(!d.skill&&r<4&&d.stamina>=20)buttons=256
          else if(r<3.65)buttons=1
        }
        if(!f&&d.flasks&&h.hp<h.max*.58)buttons=64
        const move=direct&&r<1.75?0:1
        g.play(1/90,{mx:dx*move,mz:dz*move,dx,dz,buttons,camX:dx,camZ:dz},false)
        if(i===19999)throw Error('Stuck '+JSON.stringify({goal,nodes,h,f,stage:s.name}))
      }
      if(g.view.eye)Object.assign(g.view.eye,{x:g.data.hero.x,z:g.data.hero.z})
      g.view.yaw=0;g.view.camDist=4.5
      g.play(.016)
      return {cell:cell(g.data.hero),hp:g.data.hero.hp,seq:g.vault.seq,warning:g.vault.warning}
    },goal)
    console.log('Travel',goal,result)
    if(goal!==null)assert.equal(result.cell,goal)
    assert.equal(result.warning,'')
  }
  await init()
  await page.evaluate(async seed=>{
    const g=window.__game
    await g.newRun({seed})
    Object.assign(g.run,{depth:2,route:['entry'],type:'hunt',claimed:true,rooms:2})
    g.store()
    await g.enter()
  },Number(process.env.SEED||1321))
  await key('KeyM');await shot('route')
  await click('delve');await screen('play')
  assert.equal((await state()).stage,'maze')
  const room=await page.evaluate(()=>{const g=window.__game;g.play(.016);return g.room})
  await shot('entrance')
  await key('KeyM')
  assert.equal(await page.locator('.maze-plan').count(),1)
  await shot('map');await key('KeyM')
  await walk(room.secret)
  await key('KeyF')
  assert.equal((await state()).q.cache,true)
  for(let i=0;i<3;i++){
    await walk(room.seals[i])
    await key('KeyF')
    assert.equal((await state()).skirmish.id,i)
    if(i===0){
      await page.evaluate(()=>{const g=window.__game;for(let i=0;i<53;i++)g.play(1/60,null,false);g.play(1/60)})
      await shot('guardians');await key('KeyM')
      assert.ok(await page.locator('[data-act="retreat"]').isDisabled())
      await key('KeyM')
    }
    await walk(null)
    const before=await state()
    assert.equal(before.q.seals.length,i+1)
    if(i===0){
      await init()
      await click('continue');await screen('play')
      const after=await state()
      assert.deepEqual(after.q,before.q)
      assert.equal(after.silver,before.silver)
      assert.equal(after.hp,before.hp)
      await shot('restored')
    }
  }
  await walk(2);await shot('escape')
  await key('KeyF');await screen('reward')
  await shot('reward')
  const payout=await page.evaluate(()=>{const g=window.__game;return [g.run.pending.excursion,g.run.pending.runes.length,g.save.book.labyrinths,g.save.book.medals.includes('deep'),g.vault.warning]})
  assert.deepEqual(payout,[true,2,1,true,''])
  await key('Digit1')
  await click('accept');await screen('play')
  await key('KeyM')
  assert.equal(await page.locator('[data-act=delve]').count(),0)
  await click('gate:0');await screen('play')
  const last=await state()
  assert.equal(last.depth,3);assert.equal(last.q,undefined)
  assert.equal(last.warning,'')
  assert.deepEqual(errors,[])
  console.log('PASS travel, cache, keepers, reload, arch, relic and next chamber')
}finally{await browser.close()}
