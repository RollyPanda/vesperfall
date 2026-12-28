import {GameView} from './view.js'
import {LowView} from './low-view.js'

function release(view){
  // A lost GPU context may also reject attempts to free old targets.
  try{view?.dispose()}catch(error){console.warn('Renderer cleanup',error)}
}

// Only the view is swapped. Never instantiate a second Rust world, award
// rewards, change the loadout, or advance the clock on a graphics change.
export function prepareView(g,keepPose=false){
  const prior=g.view,o=g.save.settings
  const pose=keepPose&&prior?{pitch:prior.pitch,yaw:prior.yaw,zoom:prior.zoom}:null
  const enter=view=>{
    view.options=o
    view.enter(g.room,g.look)
    view.resize()
    if(pose)Object.assign(view,pose)
    return view
  }
  const low=o.software||g.graphicsFailed
  if(!low){
    let view=prior?.software?null:prior
    try{
      if(!view){
        if(!g.canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'}))
          throw Error('WebGL 2 unavailable')
        view=new GameView(g.canvas,o)
      }
      g.view=enter(view)
      if(view!==prior)release(prior)
      return
    }catch(error){
      console.warn('Switching to compatibility graphics',error)
      if(view!==prior)release(view)
      g.graphicsFailed=true
    }
  }
  const view=prior?.software?prior:new LowView(g.canvas,o)
  g.view=enter(view)
  if(view!==prior)release(prior)
}

export function drawScene(g,dt){
  try{
    g.view.draw(g.data,g.stage,dt)
  }catch(error){
    if(g.view.software)throw error
    console.warn('Recovering the scene with compatibility graphics',error)
    g.graphicsFailed=true
    prepareView(g,true)
    g.view.draw(g.data,g.stage,dt)
  }
  if(g.graphicsFailed&&!g.warnedGraphics&&!g.loading){
    g.warnedGraphics=true
    g.ui.notify('Using compatibility graphics. Your progress is safe.',4600)
  }
}
