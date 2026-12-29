// Exercise the actual downloaded page in a fresh profile. Default to the
// bundled loopback launcher. Use --file on systems allowing file navigation.
// Each run creates its own isolated Chromium profile and never reads user data.
import {chromium} from 'playwright-core'
import {mkdtemp,mkdir,readFile,rm} from 'node:fs/promises'
import {spawn,execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {tmpdir} from 'node:os'
import assert from 'node:assert/strict'
import {decode} from '../web/save.js'

const root=await mkdtemp(join(tmpdir(),'Vesperfall QA '))
const profile=join(root,'new profile'), file=join(root,'Vesperfall','Vesperfall.html')
const out=resolve('tests/output/standalone')
const direct=process.argv.includes('--file')
const quality=Number(process.env.QUALITY??0)
assert.ok([0,1,2].includes(quality))
const url=direct?pathToFileURL(file).href:'http://127.0.0.1:8137/'
const errors=[]
let context,page,server
const pick=id=>page.locator('[data-act="'+id+'"]').first().click()
const shot=id=>page.screenshot({path:join(out,id+'.png'),animations:'disabled'})
const enter=async(id)=>{
  await pick(id)
  await page.locator('body[data-page=play]').waitFor()
  await page.locator('#objective').filter({hasText:'3 left'}).waitFor()
  assert.match(await page.locator('.class-flag').textContent(),/Archer/)
  const low=!!process.env.NO_GL
  assert.equal(await page.locator('#compat-world').count(),low?1:0)
  assert.ok(await page.locator(low?'#compat-world':'#world').evaluate(c=>c.width>=400&&c.height>=300))
}
async function launch(){
  context=await chromium.launchPersistentContext(profile,{
    headless:true,executablePath:process.env.CHROME||'/usr/bin/chromium',
    args:[process.env.NO_GL?'--disable-webgl':'--enable-unsafe-swiftshader','--disable-dev-shm-usage'],
    offline:direct,acceptDownloads:true,viewport:{width:1088,height:680}
  })
  page=context.pages()[0]||await context.newPage()
  page.setDefaultTimeout(90000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240))})
  page.on('request',r=>{if(r.url()!==url&&!/^(data:|blob:)/.test(r.url()))errors.push(r.url())})
  await page.goto(url)
  await page.locator('[data-act=classes]').waitFor()
  assert.equal(await page.evaluate(()=>window.__game),undefined)
}
try{
  await mkdir(out,{recursive:true})
  execFileSync('unzip',['-q',resolve('../Vesperfall-Mac.zip'),'-d',root])
  assert.deepEqual(await readFile(file),await readFile('dist/Vesperfall.html'))
  assert.deepEqual(await readFile(file),await readFile('../Vesperfall.html'))
  if(!direct){
    server=spawn(join(root,'Vesperfall','Start.command'),['--no-open'],{stdio:['ignore','pipe','inherit']})
    const [ready]=await Promise.race([once(server.stdout,'data'),once(server,'exit')])
    assert.match(String(ready),/is running/)
    assert.deepEqual(Buffer.from(await (await fetch(url)).arrayBuffer()),await readFile(file))
  }
  await launch()
  await pick('classes')
  await pick('view-role:2')
  await pick('pick-role:2')
  await pick('character')
  await pick('invest:speed')
  await pick('invest:dexterity')
  await pick('fit:weapon');await pick('try:2');await pick('wear:2')
  await page.keyboard.press('Escape')
  await pick('options')
  await pick('page:picture')
  await pick('choose:quality:'+quality)
  await page.keyboard.press('Escape')
  await enter('begin')
  console.log('Loaded standalone, entered with Archer')
  await page.keyboard.press('g')
  await page.waitForFunction(()=>document.querySelector('#power')?.classList.contains('empowered'))
  await page.keyboard.press('e')
  await page.waitForFunction(()=>Number(document.querySelector('#leap span')?.textContent)>0)
  await shot('skyfall')
  await page.keyboard.press('Escape')
  await pick('options')
  await pick('page:data')
  const [dl]=await Promise.all([page.waitForEvent('download'),pick('export')])
  const json=await readFile(await dl.path(),'utf8')
  const {save}=decode(json)
  assert.equal(save.role,2)
  assert.deepEqual(save.armory.skills,{speed:1,dexterity:1})
  assert.equal(save.armory.slots.weapon.id,2)
  assert.equal(save.run.depth,1)
  assert.equal(save.settings.quality,quality)
  await context.close()
  console.log('Exported verified checkpoint. Closed browser.')
  await launch()
  assert.match(await page.locator('.current-role').textContent(),/Archer/)
  await page.keyboard.press('u')
  assert.match(await page.locator('.points-available').innerText(),/0 skill points/)
  assert.match(await page.locator('[data-attribute=speed] strong').innerText(),/6\.38 m\/s/)
  await page.keyboard.press('Escape')
  await enter('continue')
  await shot('restored')
  await page.reload()
  await page.locator('[data-act=continue]').waitFor()
  await pick('options')
  await pick('page:data')
  const [again]=await Promise.all([page.waitForEvent('download'),pick('export')])
  const restored=decode(await readFile(await again.path(),'utf8')).save
  assert.equal(restored.run.seed,save.run.seed)
  assert.deepEqual(restored.armory,save.armory)
  assert.equal(restored.role,save.role)
  assert.deepEqual(errors,[])
  console.log('PASS',direct?'file URL':'extracted ZIP and Start.command','ranks, equipped model, class power, leap, export, browser quit, reopen, continue and refresh')
}catch(e){
  if(page&&!page.isClosed())await shot('error').catch(()=>{})
  console.error(errors)
  throw e
}finally{
  await context?.close()
  server?.kill()
  await rm(root,{recursive:true,force:true})
}
