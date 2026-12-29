// Deterministic image comparison and analytical sample count. This measures
// the declared texture sampling work, not actual GPU time or cache traffic.
import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import {mkdir,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const root='tests/output/post-'+(process.argv[2]||'current')
await mkdir(root,{recursive:true})
const source=`
import {GameView} from './web/view.js'
import {newSave,createRun,buildRoom,sheet} from './web/descent.js'
import {Engine} from './web/engine.js'
import bytes from './target/wasm32-unknown-unknown/release/vesperfall.wasm'
const gamePromise=Engine.load(bytes)
window.measure=async ()=>{
  const game=await gamePromise
  document.body.innerHTML='<canvas style="display:block;position:fixed;inset:0;width:100%;height:100%"></canvas>'
  const s=newSave(35),run=createRun(s,55)
  const view=new GameView(document.querySelector('canvas'),s.settings),a=view.atmo
  const results=[]
  for(const [depth,quality] of [[1,1],[6,1],[12,1],[1,2],[1,0]]){
    let seed=12234
    Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
    run.depth=depth;run.type=depth===1?'entry':depth===6?'horde':'boss'
    const room=buildRoom(run)
    s.settings.quality=quality;view.resize()
    view.enter(room,{weapon:0,tier:2,dye:0})
    const d=game.room(room,sheet(s))
    view.time=5;view.life=0
    const stage={name:'fight'}
    view.draw(d,stage,1/60)
    view.draw(d,stage,1/60)
    const {width:w,height:h}=view.canvas
    const {calls,triangles}=view.renderer.info.render
    const split=!!a.lightField&&quality===1
    const n=split?a.lightField.width*a.lightField.height:w*h
    const u=a.end.uniforms,legacy=a.hdr&&u.shaft.value>.01
    const steps=a.hdr&&u.volume.value>0?(split?a.gather:a.end).defines.STEPS:0
    // Upper bound on post-process shader lookups. A foreground surface
    // can stop scattering before the ray takes any samples.
    const effects=15+(legacy?12:0)+(steps?1+2*steps:0)
    const base=1+Number(split)+(split&&u.cinematic.value?4:0)
    const reads=a.hdr?a.bloom.reduce((sum,b)=>sum+b.width*b.height*5,0)+n*effects+w*h*base:0
    results.push({depth,quality,w,h,calls,triangles,reads,legacy,steps,hdr:a.hdr,
      pixels:view.canvas.toDataURL('image/png').split(',')[1]})
  }
  view.dispose()
  return results
}`
const bundle=await build({stdin:{contents:source,resolveDir:process.cwd()},bundle:true,format:'iife',minify:true,
  write:false,loader:{'.wasm':'binary'}})
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',headless:true,
  args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
try{
  const page=await browser.newPage({offline:true,viewport:{width:768,height:432}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))})
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  const rows=await page.evaluate(()=>window.measure())
  for(const r of rows){
    const png=Buffer.from(r.pixels,'base64');delete r.pixels
    r.hash=createHash('sha256').update(png).digest('hex')
    await writeFile(root+'/'+r.depth+'-'+r.quality+'.png',png)
    console.log(r.depth,r.quality,r.reads,r.calls,r.hash.slice(0,8))
    assert.ok(png.length>8500)
    assert.ok(r.calls<160)
  }
  assert.deepEqual(errors,[])
  const record=JSON.stringify({browser:browser.version(),seed:55,resolution:[768,432],
    implementation:createHash('sha256').update(bundle.outputFiles[0].contents).digest('hex'),rows},null,2)
  await writeFile(root+'/report.json',record)
  await writeFile(root+'/report.sha256',createHash('sha256').update(record).digest('hex')+'  report.json\n')
}finally{await browser.close()}
