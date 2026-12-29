// Isolated studio check. No game session, test build or server required.
// --gallery captures every weapon. NO_GL=1 exercises blocked WebGL.
import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const out='tests/output/portrait',noGL=!!process.env.NO_GL
await mkdir(out,{recursive:true})
const bundle=await build({stdin:{
  contents:"import {createPortrait} from './web/portrait.js';window.viewer=createPortrait()",
  resolveDir:process.cwd()
},bundle:true,write:false,format:'iife'})
const chrome=process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':'/usr/bin/chromium'
const browser=await chromium.launch({executablePath:process.env.CHROME||chrome,headless:true,
  args:[noGL?'--disable-webgl':'--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
try{
  const errors=[]
  const page=await browser.newPage({viewport:{width:440,height:540},offline:true})
  page.setDefaultTimeout(90000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))})
  await page.setContent('<style>body{margin:0;background:#080e18}div{position:relative;width:310px;height:400px;overflow:hidden;background:radial-gradient(ellipse at 50% 40%,#39536a,#111926 58%,#080d17 88%)}</style><div></div>')
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  const show=async(role,weapon=0,opts={},overrides={})=>{
    await page.evaluate(({role,weapon,opts,overrides})=>{
      const host=document.querySelector('div')
      const gear={}
      for(const [slot,key] of Object.entries({weapon:'s'+weapon,helm:'s3',chest:'s4',boots:'s5',charm:'s6'})){
        gear[slot]={key,rank:0,rarity:0,rune:null}
      }
      Object.assign(gear,overrides.gear)
      window.viewer.show(host,{role,weapon,dye:0,tier:0,...overrides,gear},{motion:false,...opts})
    },{role,weapon,opts,overrides})
    await wait()
  }
  const wait=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
  const shot=async name=>{
    const png=await page.locator('div').screenshot()
    if(name)await writeFile(out+'/'+name+'.png',png)
    return png
  }
  const kind=()=>page.locator('canvas').getAttribute('data-portrait')
  const ornate={
    weapon:{key:'w3',rank:4,rarity:4,rune:'cinder'},helm:{key:'h4',rank:3,rarity:3,rune:'sight'},
    chest:{key:'c2',rank:4,rarity:2,rune:'briar'},boots:{key:'b3',rank:1,rarity:2,rune:'wing'},
    charm:{key:'regent',rank:3,rarity:4,rune:'song'}
  }
  for(const software of noGL?[false]:[false,true]){
    const mode=noGL?'disabled':software?'canvas':'webgl'
    await show(0,0,{software})
    assert.equal(await kind(),noGL||software?'canvas':'webgl')
    const initial=await shot(mode+'-start')
    await page.mouse.move(145,155)
    await page.mouse.down()
    await page.mouse.move(313,178,{steps:3})
    await page.mouse.up()
    await wait()
    const side=await shot(mode+'-turn')
    assert.ok(!side.equals(initial),'drag changed view')
    await page.evaluate(()=>document.querySelector('div').replaceWith(document.createElement('div')))
    await show(0,0,{software})
    assert.equal(await page.locator('canvas').count(),1)
    assert.ok(side.equals(await shot(mode+'-remount')),'remount preserved view')
    await page.locator('canvas').press('Home')
    await page.locator('canvas').blur()
    await wait()
    assert.ok(initial.equals(await shot(mode+'-reset')),'Home restored view')
    await show(0,0,{software},{dye:1})
    assert.ok(!initial.equals(await shot(mode+'-dye')),'dye changed view')
    for(const [slot,item] of Object.entries(ornate)){
      await show(0,0,{software},{gear:{[slot]:item}})
      assert.ok(!initial.equals(await shot(mode+'-'+slot)),slot+' changed view')
    }
    await show(4,2,{software})
    await page.evaluate(()=>window.viewer.turn(Math.PI))
    await wait()
    await shot(mode+'-back')
    await page.evaluate(()=>document.querySelector('div').style.cssText='width:230px;height:285px')
    await wait()
    await shot(mode+'-small')
    await page.evaluate(()=>document.querySelector('div').removeAttribute('style'))
    await page.emulateMedia({reducedMotion:'reduce'})
    await show(1,1,{software,motion:true})
    const still=await shot()
    await page.waitForTimeout(270)
    assert.ok(still.equals(await shot()),'motion preference applies')
    await page.emulateMedia({reducedMotion:'no-preference'})
    await page.waitForTimeout(370)
    assert.ok(!still.equals(await shot()),'idle pose changed')
    if(process.argv.includes('--gallery')){
      for(let weapon=0;weapon<3;weapon++)for(let role=0;role<5;role++){
        await show(role,weapon,{software},{tier:weapon*2})
        await shot(mode+'-pose-'+weapon+'-'+role)
      }
      for(let role=0;role<5;role++){
        await show(role,0,{software},{tier:4,gear:ornate,dye:1})
        await shot(mode+'-kit-'+role)
      }
    }
    if(!software&&!noGL){
      await show(0,0,{software:true})
      assert.equal(await kind(),'canvas')
      await show(0,0)
      assert.equal(await kind(),'webgl')
      assert.ok(initial.equals(await shot()),'switching renderers restored view')
      await page.evaluate(()=>document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
      await page.locator('[data-portrait="canvas"]').waitFor()
      await wait()
      await shot('recovered')
    }
    await page.evaluate(()=>window.viewer.hide())
    assert.equal(await page.locator('canvas').count(),0)
    await page.evaluate(()=>window.viewer.dispose())
    console.log('PASS',mode,'drag, replacement, reset, dye, equipment, resize, reduced motion and disposal')
  }
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
}
