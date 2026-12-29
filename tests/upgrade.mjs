// Supply the original standalone release as the first argument. Both builds
// run offline on the same browser origin. Only public UI controls create saves.
import {chromium} from 'playwright-core'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {decode} from '../web/save.js'

assert.ok(process.argv[2],'Pass the path to a Vesperfall 1.0, 1.1 or 1.2 standalone HTML file')
const version=process.argv[3]??'1.0'
assert.ok(['1.0','1.1','1.2'].includes(version))
let html=await readFile(process.argv[2])
const release=await readFile('dist/Vesperfall.html')
assert.notDeepEqual(html,release)
const url='http://127.0.0.1:8137/'
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||'/usr/bin/chromium',
  args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
try{
  const page=await browser.newPage({offline:true,acceptDownloads:true,viewport:{width:1000,height:640}})
  page.setDefaultTimeout(120000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,220))})
  await page.route('**/*',r=>r.request().url()===url?
    r.fulfill({contentType:'text/html',body:html}):r.abort())
  const pick=id=>page.locator('[data-act="'+id+'"]').first().click()
  const pause=async enemies=>{
    await page.locator('body[data-page="play"]').waitFor()
    await page.locator('#objective').filter({hasText:enemies+' left'}).waitFor()
    await page.keyboard.press('Escape')
    await page.locator('body[data-page="pause"]').waitFor()
  }
  const backup=async()=>{
    await pick('options')
    await pick('page:data')
    const [dl]=await Promise.all([page.waitForEvent('download'),pick('export')])
    const file=await readFile(await dl.path(),'utf8')
    return decode(file).save
  }
  await page.goto(url)
  await pick('options')
  await pick('page:picture')
  await pick('choose:quality:0')
  await page.keyboard.press('Escape')
  await pick('armory')
  await pick('armtab:talents')
  await pick('learn:anvil')
  await page.keyboard.press('Escape')
  if(version==='1.2'){
    await pick('character')
    await pick('invest:speed')
    await pick('invest:strength')
    await page.keyboard.press('Escape')
  }
  await pick('begin')
  await pause(version==='1.0'?2:3)
  const old=await backup()
  assert.ok(old.armory.talents.includes('anvil'))
  assert.equal(old.role,undefined)
  assert.equal(old.run.depth,1)
  console.log('Created a '+version+' Warrior checkpoint with a learned talent')
  html=release
  await page.reload()
  await page.locator('[data-act="continue"]').waitFor()
  assert.match(await page.locator('.current-role').textContent(),/Warrior/)
  await pick('character')
  assert.match(await page.locator('.points-available').textContent(),version==='1.2'?/0 skill points/:/2 skill points/)
  await page.keyboard.press('Escape')
  await pick('continue')
  await pause(3)
  const current=await backup()
  assert.equal(current.role??0,0)
  assert.equal(current.run.seed,old.run.seed)
  assert.equal(current.run.depth,old.run.depth)
  assert.deepEqual(current.armory,old.armory)
  assert.deepEqual(current.book.mastery,old.book.mastery)
  assert.equal(current.settings.quality,old.settings.quality)
  assert.deepEqual(errors,[])
  console.log('PASS actual '+version+' to 1.3 upgrade with matching equipment, talent, mastery, graphics and active dungeon')
}finally{
  await browser.close()
}
