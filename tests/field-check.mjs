// Offline integration checks for the 3D camera, projected danger and class Echo.
// Run after node tools/build.mjs --test. The clock is manual. Attacks and
// hazard timing come from the same Rust simulation as the playable release.
import assert from 'node:assert/strict'
import {mkdir,readFile} from 'node:fs/promises'
import {chromium} from 'playwright-core'

const out='tests/output/field'
await mkdir(out,{recursive:true})
const html=await readFile('dist/Test.html')
const url='http://127.0.0.1:8137/'
const browser=await chromium.launch({
  executablePath:process.env.CHROME||'/usr/bin/chromium',headless:true,
  args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']
})
const page=await browser.newPage({offline:true,viewport:{width:1280,height:800}})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,220))})
page.setDefaultTimeout(90000)
await page.route('**/*',r=>r.request().url()===url?
  r.fulfill({contentType:'text/html',body:html}):r.abort())
const click=act=>page.locator('[data-act="'+act+'"]').first().click()
const shot=name=>page.screenshot({path:out+'/'+name+'.png',animations:'disabled'})
const screen=async wanted=>{
  await page.waitForFunction(s=>[s,'error'].includes(window.__game.screen),wanted)
  assert.equal(await page.evaluate(()=>window.__game.screen),wanted)
}
const load=async()=>{
  await page.goto(url)
  await page.evaluate(()=>{
    const g=window.__game
    g.manual=true
    if(!g.save.book.remnant){
      g.setOption('muted',true)
      g.setOption('quality',0)
      g.setOption('motion',false)
      g.setOption('shake',0)
    }
    return document.fonts.ready
  })
}
const steps=n=>page.evaluate(n=>{
  const g=window.__game
  for(let i=0;i<n&&g.screen==='play';i++)g.play(1/90,null,i===n-1)
},n)

// A 0.45 m gap between the Archer and the wall squeezes the camera boom.
// Project with the actual camera matrix and check the reticle against it,
// independently of the nominal heading used by movement and the leap.
const checkRay=async preview=>{
  const result=await page.evaluate(preview=>{
    const g=window.__game,v=g.view,h=g.data.hero,d=v.direction()
    const eye=v.camera.getWorldDirection(v.camera.position.clone())
    const sight=eye.x*d.x+eye.z*d.z
    const far=preview?5.8:11,height=preview?.2:1.05
    const p=t=>v.project(h.x+d.x*t,height,h.z+d.z*t)
    const a=p(0),b=p(far)
    const dot=document.querySelector('#hud .reticle')
    const r=dot.getBoundingClientRect()
    const x=r.left+r.width/2,y=r.top+r.height/2
    const miss=Math.abs((x-a.x)*(b.y-a.y)-(y-a.y)*(b.x-a.x))/Math.hypot(b.x-a.x,b.y-a.y)
    const gapToPrompt=document.querySelector('#prompt').getBoundingClientRect().top-v.project(h.x,1.05,h.z).y
    return {sight,miss,far:b.y/v.h,y:y/v.h,visible:!dot.hidden&&x>0&&x<v.w,gapToPrompt,
      beyond:dot.classList.contains('beyond'),ring:document.querySelector('#land-ring').getAttribute('d'),
      pitch:v.sight.pitch,gap:v.camDist}
  },preview)
  assert.ok(result.gap<.5&&result.pitch<Math.PI/2&&result.sight>.1,'the actual camera must point forward')
  assert.ok(result.far<.11,'fixture must put the intended point above the usable viewport')
  assert.ok(result.visible&&result.y>=.109&&result.y<.12,'reticle stays in frame')
  assert.ok(result.gapToPrompt>16,'the Archer should remain above the map prompt near the wall')
  assert.ok(result.miss<.1,'reticle must stay on the projected aim ray')
  assert.equal(result.beyond,preview,'only the clipped landing gets a chevron')
  if(preview)assert.match(result.ring,/^M[-0-9.]+ [-0-9.]+L/)
  else assert.equal(result.ring,'')
}

// Stop on live windup phases before and inside the parry window. The same
// pose is rechecked against a test occluder without altering enemy AI.
const wind=phase=>page.evaluate(phase=>{
  const g=window.__game
  g.stage.ready=false
  for(let i=0;i<500;i++){
    g.play(1/90,null,false)
    const f=g.data.foes[0]
    if(f?.action==='windup'&&f.phase>=phase){
      g.play(1/90)
      return {pattern:f.pattern,z:f.z-g.data.hero.z}
    }
  }
  throw Error('No windup in fixture')
},phase)
const marks=()=>page.locator('#world-labels .threat').evaluateAll(els=>els.map(m=>{
  const r=m.getBoundingClientRect(),style=getComputedStyle(m)
  return {rear:r.y+r.height/2>innerHeight*.5,
    floor:m.classList.contains('floor'),violet:m.classList.contains('violet'),
    urgent:m.classList.contains('urgent'),label:m.innerText.trim(),
    fill:style.backgroundImage,edge:style.getPropertyValue('--edge'),
    visible:r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&r.width>=30,
    wait:Number(m.style.getPropertyValue('--wait'))}
}))
const readSave=()=>page.evaluate(()=>window.__game.save)

try{
  await load()
  await click('classes')
  await click('view-role:2')
  await click('pick-role:2')
  await page.evaluate(async()=>{
    const g=window.__game
    // A cleared second chamber with a real, seeded maze and collision map.
    await g.newRun({seed:1321})
    Object.assign(g.run,{depth:2,route:['entry'],type:'hunt',claimed:true,rooms:2,
      excursion:{status:'inside',safeCell:17,seals:[],visited:[22,17],patrols:[],cache:false}})
    g.store()
    await g.enter()
    const w=g.room.walls.find(w=>w.x===0&&w.z===15)
    g.engine.wasm.control(0,0,w.z-w.hz-.45)
    g.engine.read()
    g.view.aim(0,.58)
    g.input.release()
    g.play(1/90)
  })
  await checkRay(false)
  await shot('wall-aim')
  const offAxis=await page.evaluate(()=>{
    const g=window.__game,h=g.data.hero
    return g.view.project(h.x+1.8,1.05,h.z-1.2)
  })
  await page.mouse.move(offAxis.x,offAxis.y)
  const aim=await page.evaluate(()=>window.__game.input.sample(1/90))
  assert.ok(aim.dx>.8&&Math.abs(aim.camX)<.001,'mouse aim and camera should diverge')
  await page.keyboard.down('Tab')
  await steps(1)
  await checkRay(true)
  await shot('wall-landing')
  await page.keyboard.up('Tab')
  const start=await page.evaluate(()=>window.__game.data.hero)
  await page.keyboard.press('e')
  await steps(92)
  const end=await page.evaluate(()=>window.__game.data.hero)
  assert.ok(Math.abs(start.x-end.x)<.01&&Math.abs(start.z-end.z-5.8)<.01,'E must follow camera despite off-axis aim')
  console.log('PASS compressed camera, clipped reticle, mouse/Tab projection and 5.8 m camera leap')

  await page.evaluate(()=>{
    const g=window.__game,h=g.data.hero
    g.view.aim(0,-.58)
    g.input.release()
    g.engine.spawn({kind:'guard',x:h.x-1.1,z:h.z+1.6})
  })
  const f=await wind(.25)
  assert.ok(f.z>0&&f.pattern==='slash')
  const early=await marks()
  assert.equal(early.length,1)
  assert.ok(early[0].visible&&early[0].rear&&!early[0].urgent&&!early[0].violet)
  assert.equal(early[0].label,'')
  await shot('rear-guard')
  const hidden=await page.evaluate(()=>{
    const g=window.__game,h=g.data.hero,f=g.data.foes[0]
    g.room.pillars.push({x:(f.x+h.x)/2,z:(f.z+h.z)/2,r:.3})
    g.ui.live.paintWorld(g.data,g.stage)
    const hidden=!document.querySelector('#world-labels .threat')
    g.room.pillars.pop()
    g.ui.live.paintWorld(g.data,g.stage)
    return hidden
  })
  assert.ok(hidden,'cover must suppress an incoming melee warning')
  assert.deepEqual(await marks(),early)
  await page.setViewportSize({width:720,height:500})
  await page.evaluate(()=>window.__game.resize())
  await wind(.87)
  const late=await marks()
  assert.equal(late.length,1)
  assert.ok(late[0].rear&&late[0].visible&&late[0].urgent&&late[0].wait<early[0].wait)
  assert.equal(late[0].label,'NOW')
  await shot('rear-urgent')
  await steps(38)
  assert.deepEqual(await marks(),[],'impact clears the rear warning')
  await page.evaluate(()=>{
    const g=window.__game,h=g.data.hero
    g.engine.wasm.control(2,2,0)
    g.engine.wasm.hazard(2,h.x,h.z,1.7,5,.28)
    g.engine.wasm.hazard(2,h.x+4,h.z,1,5,.25)
    g.play(1/90)
  })
  const floor=await marks()
  assert.equal(floor.length,1,'the remote rift is safe')
  assert.ok(floor[0].floor&&floor[0].urgent&&floor[0].violet&&floor[0].visible)
  assert.equal(floor[0].label,'ROLL')
  await shot('floor')
  // A .violet class alone is insufficient if the base crimson rule has
  // greater specificity. Test the colors resolved by the browser.
  assert.notEqual(floor[0].fill,late[0].fill,'ROLL needs a distinct violet background')
  assert.notEqual(floor[0].edge,late[0].edge,'ROLL needs a distinct violet outline')
  await steps(35)
  assert.deepEqual(await marks(),[],'expired rifts must clear')
  console.log('PASS live rear and urgent warnings, cover, narrow window, ground blast and expiry')

  // Lose a real run as Archer with a strike and power in the trace. The next
  // living hero is a Lancer. Neither dying in the duel nor retrying can
  // overwrite the old Archer or spend the Lancer’s resources.
  await page.setViewportSize({width:1280,height:800})
  await page.evaluate(async()=>{
    const g=window.__game
    g.retire()
    await g.newRun({seed:5863})
  })
  await page.keyboard.press('j')
  await steps(60)
  await page.keyboard.press('g')
  await steps(9000)
  await screen('result')
  const fallen=(await readSave()).book.remnant
  assert.equal(fallen.role,2)
  assert.deepEqual(fallen.moves,[0,7])
  await load()
  await click('classes')
  await click('view-role:4')
  await click('pick-role:4')
  const before=await readSave()
  assert.equal(before.role,4)
  assert.deepEqual(before.book.remnant,fallen)
  await click('mirror')
  assert.match(await page.locator('.reflection').innerText(),/Archer/i)
  await click('challenge')
  await screen('play')
  const first=await wind(.75)
  assert.equal(first.pattern,'arrow')
  const actors=await page.evaluate(()=>{
    const g=window.__game,f=g.data.foes[0],v=g.view
    return {hero:v.actors.get(0).role,rival:v.actors.get(f.id).role,
      aura:v.fx.marks.some(m=>m.visible&&m.material.uniforms.mode.value===3&&
        Math.hypot(m.position.x-f.x,m.position.z-f.z)<.001&&Math.abs(m.scale.x-2.22)<.001)}
  })
  assert.deepEqual(actors,{hero:4,rival:2,aura:true})
  await shot('mirror-draw')
  const fired=await page.evaluate(()=>{
    const g=window.__game
    for(let i=0;i<120;i++){
      g.play(1/90,null,false)
      if(g.data.shots[0]?.age>.18){
        g.play(1/90)
        const s=g.data.shots[0],f=g.data.foes[0]
        return s.kind===0&&g.view.fx.shots[0]?.visible&&Math.hypot(s.x-f.x,s.z-f.z)>1
      }
    }
    return false
  })
  assert.ok(fired,'fallen Archer must release a moving hostile arrow')
  await shot('mirror-arrow')
  await steps(9000)
  await screen('aftermath')
  assert.deepEqual(await readSave(),before)
  await click('challenge')
  await screen('play')
  assert.equal((await wind(.35)).pattern,'arrow')
  assert.deepEqual(await readSave(),before)
  await load()
  // JSON saves omit unset optional fields such as arts on new characters.
  assert.deepEqual(await readSave(),JSON.parse(JSON.stringify(before)),'both heroes survive reload')
  assert.deepEqual(errors,[])
  console.log('PASS fallen Archer bow, projectile and aura, independent Lancer, safe loss and retry')
}catch(e){
  console.error(errors,await page.evaluate(()=>{
    const g=window.__game
    return [g?.screen,g?.stage?.name,g?.engine?.data.hero,g?.engine?.data.foes[0],g?.vault.warning]
  }).catch(()=>null))
  await shot('error').catch(()=>{})
  throw e
}finally{await browser.close()}
