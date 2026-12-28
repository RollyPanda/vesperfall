// Import a five-character fixture and play through the shipped Armory UI.
import assert from 'node:assert/strict'
import {mkdir,readFile} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import * as A from '../web/armory.js'
import * as C from '../web/classes.js'
import * as D from '../web/descent.js'
import {encode,decode} from '../web/save.js'

const save=D.newSave(28)
save.settings.motion=false
save.settings.muted=true
// Make the Archer first. Her ten rolls contain both Hart and Falcon.
for(const id of [2,0,1,3,4]){
  assert.ok(C.switchRole(save,id))
  save.armory.level=id+4
  save.book.mastery=[id,2*id,3*id]
  A.grant(save.armory,{drops:id===2?10:id,xp:0,minRarity:1})
}
C.switchRole(save,2)
const out='tests/output/loadout',url='http://127.0.0.1:8137/'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||'/usr/bin/chromium'})
const page=await browser.newPage({offline:true,viewport:{width:1440,height:900}})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
await page.route(url,r=>r.fulfill({path:'dist/Vesperfall.html',contentType:'text/html'}))
const action=id=>page.locator('[data-act="'+id+'"]')
const click=id=>action(id).first().click()
const shot=async name=>{
  const oversize=await page.locator('.panel,.panel-inner,.armor-sets,.detail,.tabs,.set-row,.role-info')
    .evaluateAll(nodes=>nodes.filter(n=>n.scrollWidth>n.clientWidth+2).map(n=>n.className))
  await page.screenshot({animations:'disabled',path:out+'/'+name+'.png'})
  assert.deepEqual(oversize,[],name)
}
const change=async(key,pattern,proof)=>{
  const it=save.armory.bag.find(i=>i.key===key)
  const before=D.sheet(save),next=D.sheet(save,it)
  await click('setview')
  await click('setpiece:'+it.id)
  assert.equal(await page.locator('.item-show h3').textContent(),C.gear(save,it).name)
  assert.match(await page.locator('.set-preview').textContent(),pattern)
  const differences=Object.keys(A.STAT_LABELS).flatMap(k=>{
    const n=Number((next[k]-before[k]).toFixed(2))
    return n?[(n>0?'+':'')+n+A.STAT_UNITS[k]+' '+A.STAT_LABELS[k]]:[]
  })
  assert.deepEqual(await page.locator('.changes span').allTextContents(),differences)
  if(proof)await shot(proof)
  await click('equip:'+it.id)
  assert.ok(A.equip(save.armory,it.id))
  assert.ok(await action('equip:'+it.id).isDisabled())
}
try{
  await page.goto(url)
  await click('options');await click('page:data')
  await page.locator('#import-file').setInputFiles({name:'loadout.json',mimeType:'application/json',buffer:Buffer.from(encode(save))})
  await click('confirm')
  await click('armory')
  await change('h4',/0 → 1/)
  await change('c0',/1 → 2/)
  await change('b1',/2 → 3/,'third-piece')
  assert.match(await action('setview').textContent(),/Hart set · 3\/3/)
  await click('setview')
  assert.equal(await page.locator('.set-pieces .worn').count(),3)
  assert.equal(await page.locator('.set-bonuses .active').count(),2)
  await shot('complete-set')
  await click('armtab:kit')
  await change('b4',/Hart 3 → 2/)
  await change('c3',/Falcon set\s+1 → 2.*Hart 2 → 1/s,'switch-sets')
  await click('armtab:discipline')
  for(const i of [0,1,2,5]){
    await click('path:'+i)
    assert.ok(C.chooseTalent(save,i>>1,(i%2)+1))
  }
  assert.equal(await action('path:0').getAttribute('aria-pressed'),'false')
  await shot('class-talents')
  await click('armtab:arts')
  await click('tech:1')
  assert.ok(D.selectArt(save,0,1))
  for(const form of [0,1,2]){
    if(form){
      const it=save.armory.bag.find(i=>i.starter&&i.weapon===form)
      await click('armtab:kit');await click('slot:weapon')
      await click('select:'+it.id);await click('equip:'+it.id)
      assert.ok(A.equip(save.armory,it.id))
      await click('armtab:arts')
    }
    assert.equal(await action('tech:'+(2*form+1)).getAttribute('aria-pressed'),'true')
  }
  await page.keyboard.press('Escape')
  await page.reload()
  await page.setViewportSize({width:1024,height:600})
  for(const id of [4,0,3,1,2]){
    await click('classes')
    await click('view-role:'+id)
    assert.equal(await page.locator('.role-info h2').textContent(),C.ROLES[id].name)
    if(id===4)await shot('small-gallery')
    await click('pick-role:'+id)
    assert.ok(C.switchRole(save,id))
    await click('armory')
    await click('setview')
    assert.match(await page.locator('.armor-sets').textContent(),new RegExp(C.current(save).sets[0].name))
    if(id===2){
      assert.equal(await page.locator('.set-pieces .worn').count(),3)
      await shot('small-sets')
    }
    await page.keyboard.press('Escape')
  }
  await click('options');await click('page:data')
  const [dl]=await Promise.all([page.waitForEvent('download'),click('export')])
  const restored=decode(await readFile(await dl.path(),'utf8')).save
  // Serialization omits unused optional properties on resting characters.
  const expected=JSON.parse(JSON.stringify(save))
  for(const id of C.ROLES.keys())assert.deepEqual(C.kitOf(restored,id),C.kitOf(expected,id))
  assert.deepEqual(errors,[])
  console.log('PASS equipment, 2- and 3-piece sets, net previews, talents, five profiles and export')
}catch(e){
  await page.screenshot({path:out+'/error.png'})
  console.error(errors)
  throw e
}finally{await browser.close()}
