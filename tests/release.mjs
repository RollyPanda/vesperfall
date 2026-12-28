// Smoke test the actual shipped, minified file through a real loopback server.
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {readFile,mkdir} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'

const srv=spawn(process.execPath,['tools/play.mjs'],{stdio:['ignore','pipe','inherit']})
let browser
try{
  await mkdir('tests/output',{recursive:true})
  const ok=await Promise.race([once(srv.stdout,'data'),once(srv,'exit')])
  assert.match(String(ok[0]),/is running/)
  const url='http://127.0.0.1:8137/'
  const response=await fetch(url)
  const file=await readFile('dist/Vesperfall.html')
  assert.deepEqual(Buffer.from(await response.arrayBuffer()),file)
  assert.equal((await fetch(url+'package.json')).status,404)
  browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',headless:true,args:[process.env.NO_GL?'--disable-webgl':'--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage({viewport:{width:+process.env.W||900,height:+process.env.H||550}})
  const errors=[]
  page.setDefaultTimeout(90000)
  page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,250))})
  page.on('request',r=>{if(!r.url().startsWith(url)&&!r.url().startsWith('data:')&&!r.url().startsWith('blob:'))errors.push(r.url())})
  const click=action=>page.locator('[data-act="'+action+'"]').first().click()
  await page.goto(url)
  assert.equal(await page.evaluate(()=>window.__game),undefined)
  await click('options')
  await click('page:picture')
  await click('choose:quality:0')
  await page.keyboard.press('Escape')
  await click('begin')
  await page.locator('body[data-page="play"]').waitFor()
  await page.waitForFunction(()=>document.querySelector('#objective')?.innerText.includes('3 left'))
  console.log('Release running',await page.locator('#objective').textContent())
  await page.keyboard.press('KeyG')
  await page.waitForFunction(()=>parseInt(document.querySelector('#power span').textContent)>0)
  await page.keyboard.down('KeyW')
  await page.keyboard.press('KeyE')
  await page.waitForFunction(()=>parseInt(document.querySelector('#leap span').textContent)>0)
  await page.keyboard.up('KeyW')
  await page.keyboard.down('KeyJ')
  // The two guards close in on a player aiming north. The third opponent
  // shoots at range. It cannot be hit by holding the attack key.
  await page.waitForFunction(()=>/[12] left/.test(document.querySelector('#objective')?.innerText)||document.querySelector('#prompt')?.innerText.includes('Open reliquary'))
  console.log('Aimed kill',await page.locator('#objective').textContent())
  await page.keyboard.up('KeyJ')
  await page.keyboard.press('Escape')
  await page.locator('body[data-page="pause"]').waitFor()
  console.log('Fought with actual keyboard and paused')
  await page.reload()
  await page.locator('[data-act="continue"]').waitFor()
  await click('continue')
  await page.locator('body[data-page="play"], body[data-page="reward"]').waitFor()
  await page.screenshot({path:'tests/output/'+(process.env.NAME||'')+'release.png',animations:'disabled'})
  console.log('Reloaded successfully via localhost')
  assert.deepEqual(errors,[])
}finally{
  await browser?.close()
  srv.kill()
}
