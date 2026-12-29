// Exercise the uninstrumented, single-file game. No exposed Game object or
// network requests. The late-game fixture enters via the normal import screen.
import {chromium} from 'playwright-core'
import {mkdir,readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import * as D from '../web/descent.js'
import * as C from '../web/classes.js'
import * as A from '../web/armory.js'
import {encode,decode} from '../web/save.js'

const out='tests/output/v12',url='http://127.0.0.1:8137/',low=!!process.env.NO_GL
await mkdir(out,{recursive:true})
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||'/usr/bin/chromium',
  args:['--disable-dev-shm-usage',low?'--disable-webgl':'--enable-unsafe-swiftshader']})
const page=await browser.newPage({offline:true,viewport:{width:1440,height:900},acceptDownloads:true})
page.setDefaultTimeout(45000)
const errors=[]
page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
await page.route('**/*',r=>r.request().url()===url?r.fulfill({path:'dist/Vesperfall.html',contentType:'text/html'}):r.abort())
const el=sel=>page.locator(sel)
const act=id=>el('[data-act="'+id+'"]')
const click=id=>act(id).first().click()
const key=k=>page.keyboard.press(k)
const tick=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
const points=async n=>assert.equal(await el('.points-available').innerText(),n+' skill point'+(n===1?'':'s'))
const stat=async(id,n)=>assert.equal(await el('[data-attribute="'+id+'"] .attribute-value strong').innerText(),n)
const canvas=()=>el('[data-portrait]')
const image=async(name)=>{
  await tick()
  assert.equal(await canvas().count(),1)
  const box=await canvas().boundingBox()
  const clip={x:Math.ceil(box.x+.1*box.width),y:Math.ceil(box.y+.12*box.height),
    width:Math.floor(box.width*.8),height:Math.floor(box.height*.81)}
  // Transparent corners expose the independently composited dial beneath.
  // Compare the rendered hero against a flat backing for exact pixel equality.
  const backing=await page.addStyleTag({content:'canvas[data-portrait]{background:#121c25!important}'})
  try{return await page.screenshot({clip,path:name?out+'/'+name+'.png':undefined})}
  finally{await backing.evaluate(n=>n.remove());await tick()}
}
const shot=async name=>{
  await page.mouse.move(2,2)
  await tick()
  await page.screenshot({path:out+'/'+(low?'fallback-':'')+name+'.png',animations:'disabled'})
}
const importSave=async s=>{
  assert.ok(decode(encode(s)))
  await click('options');await click('page:data')
  await el('#import-file').setInputFiles({name:'profile.json',mimeType:'application/json',buffer:Buffer.from(encode(s))})
  await click('confirm')
  await act('character').waitFor()
}
const backup=async()=>{
  await click('options');await click('page:data')
  const [dl]=await Promise.all([page.waitForEvent('download'),click('export')])
  const data=decode(await readFile(await dl.path(),'utf8'))
  await key('Escape')
  return data.save
}


async function layout(name,strict=true){
  const metrics=await page.evaluate(()=>{
    const checks=['.panel','.panel-inner','.career','.tabs','.character','.dais','.hero-frame','.regalia','.attribute-book',
      '.stat-scroll','.attribute','.change-rank','.rank-info','.sources','.fit-list','.fit-info','.fit-choices','.refund-note','.current-role','.welcome','.start-list']
    const overflow=[...document.querySelectorAll(checks.join(','))].filter(n=>n.scrollWidth>n.clientWidth+2)
      .map(n=>[n.className,n.clientWidth,n.scrollWidth])
    const box=sel=>document.querySelector(sel)?.getBoundingClientRect()
    const title=box('.welcome'),foot=box('.home-foot'),content=document.querySelector('.panel-inner')
    const sheet=box('.character'),actor=box('.portrait-stage'),controls=box('.ledger-link')
    return {overflow,extra:content?content.scrollHeight-content.clientHeight:0,
      overlap:title?Math.round(title.bottom-foot.top):0,top:title?.top??0,
      actor:actor?[actor.width,actor.height]:null,
      center:actor&&sheet?Math.round((actor.x+actor.width/2-sheet.x)/sheet.width*100):null,
      lastVisible:controls?controls.bottom<=innerHeight:true}
  })
  console.log(name,JSON.stringify(metrics))
  assert.deepEqual(metrics.overflow,[],name)
  assert.ok(metrics.overlap<=0&&metrics.top>=0,name+' title fit')
  if(strict&&metrics.actor){
    assert.ok(metrics.extra<=2&&metrics.lastVisible,name+' character fit')
    assert.ok(metrics.center>=41&&metrics.center<=57,name+' center')
    assert.ok(metrics.actor[0]>220&&metrics.actor[1]>280,name+' figure size')
  }
}

try{
  await page.goto(url);await page.evaluate(()=>document.fonts.ready)
  assert.equal(await page.evaluate(()=>typeof window.__game),'undefined')
  assert.equal(await el('.twilight').isVisible(),true)
  await layout('Fresh');await shot('title')
  await click('options');await click('page:picture');await click('toggle:motion')
  await key('Escape')
  assert.equal(await el('.twilight').isVisible(),false)
  await click('character')
  await points(2)
  assert.equal(await canvas().getAttribute('data-portrait'),low?'canvas':'webgl')
  await layout('Character');await shot('starter')
  const origin=await image()
  const box=await canvas().boundingBox()
  await page.mouse.move(box.x+box.width*.5,box.y+box.height*.6)
  await page.mouse.down()
  await page.mouse.move(box.x+box.width*.89,box.y+box.height*.53,{steps:3})
  await page.mouse.up()
  const angled=await image()
  assert.ok(!origin.equals(angled),'drag rotates')
  await click('invest:strength')
  await points(1);await stat('strength','22.5')
  assert.ok(angled.equals(await image()),'ranks preserve view')
  await click('invest:speed')
  await points(0);await stat('speed','6.08 m/s')
  assert.ok(await act('invest:defense').isDisabled())
  await click('refund:strength');await click('invest:vitality')
  await points(0);await stat('vitality','103')
  await page.reload()
  await key('u')
  await points(0);await stat('vitality','103');await stat('speed','6.08 m/s')
  await click('refund-all')
  await points(2);await stat('vitality','100');await stat('speed','6 m/s')
  await click('invest:defense')
  await stat('defense','1%')
  const untouched=await page.context().storageState()
  await click('fit:weapon')
  const sword=await image('sword-before')
  await click('try:2')
  const glaive=await image('glaive-before')
  assert.ok(!sword.equals(glaive),'weapon preview visible')
  assert.equal(await el('[data-preview]').count(),1)
  await key('Escape')
  assert.deepEqual(await page.context().storageState(),untouched,'preview never writes the inventory')
  assert.ok(sword.equals(await image('sword-after')),'cancel returns to the equipped sword')
  await click('fit:weapon');await click('try:2');await click('wear:2')
  assert.ok(glaive.equals(await image('glaive-after')),'equipped matches try-on')
  await click('records')
  assert.ok(await el('.sheet').isVisible())
  assert.ok(await el('.armor-sets').isVisible())
  await click('overview')
  await key('Escape')
  const saved=await backup()
  assert.equal(saved.armory.slots.weapon.id,2)
  assert.deepEqual(saved.armory.skills,{defense:1})
  await click('classes');await click('view-role:3');await click('pick-role:3')
  await key('u');await points(2);await stat('defense','0%')
  await click('invest:dexterity')
  await page.reload();await click('classes');await click('view-role:0');await click('pick-role:0')
  await click('character');await points(1);await stat('defense','1%')
  await key('u')
  console.log('PASS rotation, keyboard, refunds, old gear, try-on, role isolation and save persistence')


  const veteran=D.newSave(51)
  C.switchRole(veteran,1)
  const a=veteran.armory
  veteran.settings.motion=false;veteran.settings.muted=true
  veteran.book.parries=53;veteran.book.kills.abbot=1
  A.grant(a,{xp:1680,silver:2460,drops:48,runes:24,minRarity:2})
  for(const slot of A.SLOTS){
    const candidates=a.bag.filter(i=>i.slot===slot&&!i.starter).sort((x,y)=>y.rarity-x.rarity)
    assert.ok(A.equip(a,candidates[0].id))
    for(let i=0;i<(slot==='weapon'?6:3);i++)assert.ok(A.upgrade(a,slot))
  }
  A.socket(a,'charm','tide')
  for(const id of ['strength','strength','vitality','defense','defense','defense','endurance','speed','spirit','spirit','dexterity','endurance'])assert.ok(A.train(a,id))
  veteran.book.remnant={seed:887112,depth:3,weapon:1,role:1,tier:3,moves:[1,2,3],relics:[]}
  D.medals(veteran)
  await importSave(veteran)
  for(const [width,height] of [[1024,600],[1280,720],[900,550],[1440,900]]){
    await page.setViewportSize({width,height})
    await layout('Remnant '+width);await shot('title-'+width)
    await click('character')
    await layout('Veteran '+width)
    await shot('character-'+width)
    if(width!==1440){
      await click('records');await layout('Ledger '+width)
      await shot('ledger-'+width);await key('Escape')
    }
  }
  const previous=await image()
  await click('dye:1')
  assert.ok(!previous.equals(await image()),'dye changed the equipped model')
  await act('study:defense').hover()
  await shot('paladin')
  await click('fit:chest')
  const replacement=a.bag.find(i=>i.slot==='chest'&&i.starter)
  await click('try:'+replacement.id)
  await layout('Comparison')
  await shot('preview')
  const before=D.sheet(veteran),after=D.sheet(veteran,replacement)
  await stat('defense',after.armor+'%')
  await click('records')
  await layout('Ledger preview')
  await shot('ledger')
  assert.equal(await el('tr[data-stat]').count(),18)
  assert.equal(await el('tr[data-stat=armor] td:last-child em').innerText(),String(after.armor-before.armor))
  await key('Escape')
  assert.equal(await el('[data-preview]').count(),1)
  assert.notEqual(before.armor,after.armor)
  await click('wear:'+replacement.id)
  await stat('defense',after.armor+'%')
  await key('Escape')
  const actual=await backup()
  assert.equal(actual.settings.dye,1)
  assert.equal(actual.armory.slots.chest.id,replacement.id)
  assert.deepEqual(D.sheet(actual),after)
  assert.deepEqual(errors,[])
  console.log('PASS tall and compact layouts, wardrobe change, exact gear preview and import/export')
} catch(e){
  await page.screenshot({path:out+'/character-error.png'}).catch(()=>{})
  throw e
}finally{
  await browser.close()
}
