import {chromium} from 'playwright-core'
import {resolve} from 'node:path'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
await mkdir('tests/output',{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',headless:true,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
try{
  const errors=[]
  const page=await browser.newPage({offline:true,viewport:{width:+process.env.W||1440,height:+process.env.H||900}})
  page.setDefaultTimeout(30000)
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)})
  const shot=async name=>{
    await page.screenshot({path:'tests/output/'+(process.env.NAME||'')+name+'.png',animations:'disabled'})
    console.log(name, await page.evaluate(()=>[document.body.dataset.page,...[...document.querySelectorAll('.panel-inner,.kit-scroll,.talent-info,.grove')].map(i=>[i.className,i.clientWidth,i.scrollWidth,i.clientHeight,i.scrollHeight])]))
  }
  const click=async action=>page.locator('[data-act="'+action+'"]').first().click()
  const close=async()=>page.keyboard.press('Escape')
  const url=process.env.URL_GAME||'http://127.0.0.1:8137/'
  if(!process.env.URL_GAME)await page.route(url,r=>r.fulfill({path:resolve('dist/Vesperfall.html'),contentType:'text/html'}))
  else await page.context().setOffline(false)
  await page.goto(url)
  await page.evaluate(()=>document.fonts.ready)
  await shot('title')
  await click('armory');await shot('armory')
  await click('select:2');await click('equip:2')
  await click('armtab:talents');await shot('talents')
  await click('learn:anvil');await click('armtab:runes');await shot('runes')
  await click('socket:tide');await click('armtab:sheet');await shot('sheet')
  await click('armtab:arts');await shot('arts')
  await close();await click('journal');await shot('journal')
  await close();await click('practice');await shot('practice')
  await close();await click('custom');await shot('custom')
  await close();await click('options');await shot('settings')
  await click('page:data');await shot('save')
  await close();await page.reload();await click('armory');await shot('restored')
  assert.equal(await page.locator('[data-act="slot:weapon"] strong').innerText(),await page.locator('[data-act="select:2"] strong').innerText())
  assert.deepEqual(errors,[])
}finally{await browser.close()}
