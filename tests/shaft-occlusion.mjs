// Isolate the scattering pass in an unlit black scene. The only possible
// illumination is the shaft. One barrier blocks the camera, a separate
// ceiling outside the frustum blocks only the key light.
import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import assert from 'node:assert/strict'

const source=`
import * as T from 'three'
import {Atmosphere} from './web/atmosphere.js'
window.testBeams=()=>{
  const renderer=new T.WebGLRenderer({antialias:false})
  const w=180,h=100
  renderer.setSize(w,h)
  const scene=new T.Scene(),a=new Atmosphere(renderer,scene)
  const camera=new T.PerspectiveCamera(6,w/h,.07,64)
  camera.position.set(-7.9,3,8)
  camera.updateMatrixWorld()
  const mat=new T.MeshBasicMaterial({color:0,fog:false,side:T.DoubleSide})
  const shape=new T.PlaneGeometry(50,50)
  const screen=new T.Mesh(shape,mat),ceiling=new T.Mesh(shape,mat)
  ceiling.position.set(-5,5,0)
  ceiling.rotation.x=Math.PI/2
  ceiling.castShadow=true
  scene.add(screen,ceiling)
  const gl=renderer.getContext(),px=new Uint8Array(w*h*4)
  const hero={x:0,y:0,z:0,hp:70,max:70}
  function sample(shafts,near,occlude){
    screen.position.set(-7.9,3,near?7:-12)
    ceiling.visible=occlude
    a.draw(camera,{hero},5,0,0,{shafts,motion:false})
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px)
    let sum=0
    for(let i=0;i<px.length;i+=4)sum+=px[i+2]
    return sum/(w*h)
  }
  const values=[]
  for(const quality of [1,2]){
    a.size(w,h,quality)
    if(!a.hdr)throw Error('An HDR WebGL 2 test device is required')
    a.biome({biome:0,rz:14})
    const off=sample(false,false,false)
    const open=sample(true,false,false)
    const near=sample(true,true,false)
    const shadow=sample(true,false,true)
    const reopened=sample(true,false,false)
    values.push({quality,off,open,near,shadow,reopened,error:gl.getError()})
  }
  a.dispose()
  shape.dispose()
  mat.dispose()
  renderer.dispose()
  return values
}
`
const code=await build({stdin:{contents:source,resolveDir:process.cwd()},bundle:true,format:'iife',write:false})
const chrome=process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':'/usr/bin/chromium'
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||chrome,
  args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
try{
  const errors=[]
  const page=await browser.newPage({offline:true})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))})
  await page.addScriptTag({content:code.outputFiles[0].text})
  const rows=await page.evaluate(()=>window.testBeams())
  console.table(rows)
  assert.deepEqual(errors,[])
  for(const r of rows){
    assert.equal(r.error,0)
    assert.ok(r.open>r.off+10,'Open aperture must illuminate the air')
    assert.ok(Math.abs(r.near-r.off)<.1,'No scattering through a near wall')
    assert.ok(Math.abs(r.shadow-r.off)<.5,'No scattering in the ceiling shadow')
    assert.ok(Math.abs(r.reopened-r.open)<.1,'Removing the ceiling restores the shaft')
  }
}finally{await browser.close()}
