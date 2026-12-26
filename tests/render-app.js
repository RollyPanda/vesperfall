import {GameView} from '../web/view.js'
import {newSave,createRun,buildRoom,sheet} from '../web/descent.js'
import {Engine} from '../web/engine.js'
import bytes from '../target/wasm32-unknown-unknown/release/vesperfall.wasm'
async function main(){
  document.body.innerHTML='<canvas style="display:block;position:fixed;inset:0;width:100%;height:100%"></canvas>'
  const game=await Engine.load(bytes)
  const save=newSave(35)
  const view=new GameView(document.querySelector('canvas'),save.settings)
  const run=createRun(save,55)
  window.take=mode=>{
    const [scene,quality='1']=mode.split('-')
    const depth=+scene||1
    run.depth=depth;run.type=depth===1?'entry':depth%4===0?'boss':'horde'
    const room=buildRoom(run)
    view.options.quality=+quality;view.resize()
    view.enter(room,{weapon:0,tier:2,dye:0})
    if(scene==='combat')room.spawns=[{kind:'guard',x:.6,z:7.8},{kind:'maul',x:-2.2,z:5.1},{kind:'archer',x:3,z:1.6}]
    if(scene==='gates')room.spawns=[]
    const data=game.room(room,sheet(save))
    if(scene==='combat'){
      for(let i=0;i<171;i++)game.tick({mx:0,mz:0,dx:0,dz:-1,buttons:i>=150?1:0})
    }
    if(scene==='gates')game.wasm.control(0,0,-8)
    const stage={name:scene==='gates'?'gates':'fight'}
    const d=game.read()
    const t0=performance.now()
    view.draw(d,stage,1/60)
    d.events=[]
    view.draw(d,stage,1/60)
    return {ms:performance.now()-t0,draws:view.renderer.info.render.calls,tris:view.renderer.info.render.triangles,mem:view.renderer.info.memory}
  }
}
main()
