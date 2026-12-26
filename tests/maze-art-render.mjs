// Run node tests/maze-art-render.mjs entry entry-1-1 exit middle side top entry-0
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

const source=`
import {GameView} from './web/view.js'
import {newSave} from './web/descent.js'
import {mazeRoom} from './web/maze.js'
document.body.innerHTML='<canvas style="display:block;position:fixed;inset:0;width:100%;height:100%"></canvas>'
const options=newSave(35).settings
const view=new GameView(document.querySelector('canvas'),options)
window.take=mode=>{
  const [scene,quality=1,seed=2,biome=0]=mode.split('-')
  options.quality=+quality
  view.resize()
  const room=mazeRoom(+seed,+biome)
  view.enter(room,{weapon:0,dye:0,tier:2})
  delete view.frame
  view.time=1.25
  const hero={id:0,x:0,z:20,y:0,dx:0,dz:-1,yaw:Math.PI,action:'idle',hp:100,max:100,r:.44}
  const move=(x,z,yaw=0)=>{
    hero.x=view.eye.x=x
    hero.z=view.eye.z=z
    hero.yaw=Math.PI-yaw
    view.yaw=yaw
  }
  if(scene==='exit'||scene==='locked')move(0,-19.76)
  if(scene==='side')move(-9,10,Math.PI*.435)
  if(scene==='middle')move(0,0,-.49)
  if(scene==='corner')move(-21,23.8,.48)
  if(scene==='reverse')move(2,-10,Math.PI)
  if(scene==='top')view.frame=()=>{
    view.camera.position.set(.01,50,20)
    view.camera.lookAt(0,0,0)
    view.camera.updateMatrixWorld()
  }
  const d={hero,foes:[],zones:[],shots:[],events:[],time:1.25}
  const stage={name:'maze',excursion:{seals:scene==='exit'?[0,1,2]:[],cache:false}}
  view.draw(d,stage,1/60)
  const info=view.renderer.info
  return {draws:info.render.calls,triangles:info.render.triangles,memory:info.memory}
}
`
const output=process.env.OUT||'tests/output'
await mkdir(output,{recursive:true})
const code=await build({stdin:{contents:source,resolveDir:process.cwd()},write:false,bundle:true,format:'iife'})
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',headless:true,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
try{
  const page=await browser.newPage({offline:true,viewport:{width:Number(process.env.W||1280),height:Number(process.env.H||720)}})
  const errors=[]
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,2500))}})
  page.on('pageerror',e=>{errors.push(e.stack);console.error(e.stack)})
  await page.addScriptTag({content:code.outputFiles[0].text})
  for(const mode of process.argv.slice(2)){
    console.log(mode,await page.evaluate(mode=>window.take(mode),mode))
    await page.screenshot({path:output+'/maze-art-'+mode+'.png'})
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
