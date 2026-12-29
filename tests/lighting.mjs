// Offline WebGL checks for the same room with different light and camera settings.
// Run after the WASM build. Use --gallery for all four courts and a second camera.
import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const out='tests/output/'+(process.env.NAME||'lighting')
await mkdir(out,{recursive:true})
const code=`
import {GameView} from './web/view.js'
import {newSave,createRun,buildRoom,sheet} from './web/descent.js'
import {mazeRoom} from './web/maze.js'
import {appearance} from './web/classes.js'
import {Engine} from './web/engine.js'
import wasm from './target/wasm32-unknown-unknown/release/vesperfall.wasm'
const engine=Engine.load(wasm),save=newSave(35),run=createRun(save,55),o=save.settings
document.body.innerHTML='<canvas style="display:block;position:fixed;inset:0;width:100%;height:100%"></canvas>'
const view=new GameView(document.querySelector('canvas'),o),atmo=view.atmo
const seen=new Set()
let data,last
window.inspect=async function({depth=1,q=1,shafts=true,lighting='moonlit',exposure=1,angle=0}){
  const game=await engine
  const state=[depth,q,angle].join('/')
  Object.assign(o,{quality:q,lighting,exposure,shafts})
  if(last!==state){
    view.resize()
    run.depth=depth||2;run.type=depth===1?'entry':depth%4===0?'boss':'horde'
    const room=depth?buildRoom(run):mazeRoom(7,0)
    view.enter(room,appearance(save))
    data=game.room(room,sheet(save))
    view.time=3;view.pitch=angle===1?-.15:0
    if(angle===1){
      // Include the pavilions past the parapet. This raised view is
      // for inspection only. Standard samples use the gameplay camera.
      view.camera.position.set(5,2.18,10)
      view.camera.lookAt(-1,4,-11)
      view.camera.updateMatrixWorld()
      view.frame=()=>{}
    }else delete view.frame
    view.draw(data,depth?{name:'fight'}:{name:'maze',excursion:{seals:[],cache:false}},1/60)
    last=state
  }
  atmo.draw(view.camera,data,view.time,0,0,o)
  const gl=view.renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
  const px=new Uint8Array(w*h*4)
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px)
  let mean=0,crush=0,white=0,peak=0,diff=0
  const key=state+'-'+lighting+'-'+exposure
  for(let i=0;i<px.length;i+=4){
    const l=.2126*px[i]+.7152*px[i+1]+.0722*px[i+2]
    mean+=l;peak=Math.max(peak,l)
    if(l<7)crush++
    if(l>249)white++
    if(window.prior?.key===key)diff+=Math.abs(px[i+2]-window.prior.px[i+2])
  }
  window.prior={key,px}
  const n=w*h
  const u=atmo.end.uniforms
  for(const m of atmo.maps.values())if(!seen.has(m)){
    seen.add(m);m.addEventListener('dispose',()=>seen.delete(m))
  }
  return {w,h,mean:mean/n,crush:crush/n,white:white/n,peak,diff:diff/n,
    id:atmo.rig.id,exposure:view.renderer.toneMappingExposure,hdr:atmo.hdr,
    volume:u.volume.value,depth:!!u.sceneZ.value,shadow:!!u.lightZ.value,maps:seen.size,
    calls:view.renderer.info.render.calls,error:gl.getError(),
    image:view.canvas.toDataURL().split(',')[1]}
}
window.done=()=>{view.dispose();return seen.size}
`
const bundle=await build({stdin:{contents:code,resolveDir:process.cwd()},bundle:true,write:false,format:'iife',loader:{'.wasm':'binary'}})
const chrome=process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':'/usr/bin/chromium'
const browser=await chromium.launch({executablePath:process.env.CHROME||chrome,headless:true,
  args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
try{
  const page=await browser.newPage({offline:true,viewport:{width:+process.env.W||896,height:+process.env.H||504}})
  const errors=[],records=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',m=>{if(m.type()==='error'||/GL_INVALID|WebGL: INVALID/.test(m.text())){errors.push(m.text());console.error(m.text().slice(0,600))}})
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  const capture=async(label,input)=>{
    const r=await page.evaluate(args=>window.inspect(args),input)
    await writeFile(out+'/'+label+'.png',Buffer.from(r.image,'base64'))
    delete r.image
    console.log(label,r.id,r.mean.toFixed(1),'black',r.crush.toFixed(3),'hot',r.white.toFixed(3),'Δ',r.diff.toFixed(3),r.calls,'calls')
    assert.deepEqual(errors,[])
    assert.equal(r.error,0)
    assert.ok(r.maps<=2&&r.calls<160)
    assert.ok(r.mean>22&&r.mean<149&&r.crush<.35&&r.white<.04&&r.peak>130)
    assert.equal(r.exposure,(input.exposure??1)*(r.hdr||input.lighting==='classic'?1:.91))
    assert.equal(r.depth,r.hdr)
    if(r.hdr)assert.ok(r.shadow)
    assert.equal(r.volume>0,r.hdr&&input.lighting!=='classic'&&input.shafts!==false)
    records.push({label,input,...r})
    return r
  }
  const moon=await capture('court',{})
  const off=await capture('court-off',{shafts:false})
  if(moon.hdr)assert.ok(off.diff>.08,'projected light must change visible pixels')
  await capture('classic',{lighting:'classic'})
  const bright=await capture('brighter',{exposure:1.35})
  assert.ok(bright.mean>moon.mean+2,'exposure must raise scene luminance')
  await capture('crypt',{depth:6})
  const crypt=await capture('crypt-off',{depth:6,shafts:false})
  if(crypt.hdr)assert.ok(crypt.diff>.08,'visible stained-glass lighting')
  await capture('astral',{depth:12,q:2})
  await capture('fast',{q:0})
  await capture('maze',{depth:0})
  if(process.argv.includes('--gallery')){
    for(const [label,depth] of [['cloister',1],['garden',4],['vault',6],['forge',8],['sanctum',12]]){
      await capture(label+'-high',{depth,q:2})
      await capture(label+'-vista',{depth,q:2,angle:1})
    }
  }
  assert.equal(await page.evaluate(()=>window.done()),0)
  assert.deepEqual(errors,[])
  await writeFile(out+'/report.json',JSON.stringify({browser:browser.version(),records},null,2))
  console.log('PASS lighting, exposure, quality switches, shadow maps and disposal')
}finally{await browser.close()}
