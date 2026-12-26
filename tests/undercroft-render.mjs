// From the project root, run node tests/undercroft-render.mjs entry side gates combat vault entry-0
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const source=`
import {GameView} from './web/view.js'
import {newSave,createRun,buildRoom,sheet} from './web/descent.js'
import {Engine} from './web/engine.js'
import bytes from './target/wasm32-unknown-unknown/release/vesperfall.wasm'
async function main(){
  document.body.innerHTML='<canvas style="display:block;position:fixed;inset:0;width:100%;height:100%"></canvas>'
  const game=await Engine.load(bytes),save=newSave(35)
  const view=new GameView(document.querySelector('canvas'),save.settings),run=createRun(save,55)
  window.take=(mode)=>{
    const [scene,quality='1',depth='2']=mode.split('-')
    run.depth=Number(depth);run.type='ward'
    const room=buildRoom(run)
    if(!room.interior)throw Error('Expected an interior')
    view.options.quality=+quality;view.resize();view.enter(room,{weapon:0,tier:2,dye:0})
    delete view.frame
    if(scene==='combat')room.spawns=[{kind:'guard',x:.6,z:7.8},{kind:'maul',x:-2.2,z:5.1},{kind:'archer',x:3,z:1.6}]
    else if(scene!=='entry')room.spawns=[]
    game.room(room,sheet(save))
    if(scene==='combat')for(let i=0;i<171;i++)game.tick({mx:0,mz:0,dx:0,dz:-1,buttons:i>=150?1:0})
    const d=game.read()
    function move(x,z,yaw){d.hero.x=view.eye.x=x;d.hero.z=view.eye.z=z;view.yaw=yaw}
    if(scene==='gates')move(0,-room.rz+5,0)
    if(scene==='side')move(0,0,Math.PI/2)
    if(scene==='reverse')move(1,-6.4,Math.PI)
    if(scene==='corner')move(-room.rx+2,room.rz-1.5,.63)
    if(scene==='pillar')move(2.83,3.11,.47)
    if(scene==='apse')move(0,-room.rz+6.5,0)
    if(scene==='vault'||scene==='apse'){
      view.frame=()=>{
        view.camera.position.set(0,1.73,scene==='vault'?6:-room.rz+6)
        view.camera.rotation.set(scene==='vault'?.73:.48,0,0,'YXZ')
        view.camera.updateMatrixWorld()
      }
    }
    const stage={name:scene==='gates'?'gates':'fight'}
    view.draw(d,stage,1/60);d.events=[];view.draw(d,stage,1/60)
    return {draws:view.renderer.info.render.calls,tris:view.renderer.info.render.triangles,mem:view.renderer.info.memory}
  }
}
main()`
const output='tests/output'
await mkdir(output,{recursive:true})
const result=await build({stdin:{contents:source,resolveDir:process.cwd()},write:false,bundle:true,format:'iife',loader:{'.wasm':'binary'}})
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',headless:true,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
try{
  const page=await browser.newPage({offline:true,viewport:{width:Number(process.env.W||1280),height:Number(process.env.H||720)}})
  const errors=[]
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,3000))}})
  page.on('pageerror',e=>{errors.push(e.stack);console.error(e.stack)})
  await page.addScriptTag({content:result.outputFiles[0].text})
  await page.waitForFunction(()=>window.take)
  for(const mode of process.argv.slice(2)){
    console.log(mode,await page.evaluate(mode=>window.take(mode),mode))
    await page.screenshot({path:output+'/undercroft-'+mode+'.png'})
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
