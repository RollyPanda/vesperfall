import {aftermath} from './world-remains.js'
import {weatherFloor} from './world-weathering.js'
import * as T from 'three'
import {Batch,origin,random,clamp,color,mix,mul,plus} from './world-masonry.js'
import {paletteMaterials,linearPalette,staticTint} from './world-materials.js'
import {gardens} from './world-gardens.js'
import {pavement} from './world-maze-paving.js'
import {ramparts} from './world-maze-walls.js'
import {city} from './world-maze-city.js'

// Pool lantern light and contact shadows at build time. The shadowed, cool
// paving near a wall makes it legible from above even on the low setting.
function shade(g){
  const {walls,rx,rz,lamps,p}=g
  return (c,[x,y,z],n)=>{
    if(y>5.4)return c
    let ao=.46+.54*clamp(.18+y*.41)
    if(y<1.15){
      let d=Math.min(rx-Math.abs(x),rz-Math.abs(z))
      for(const w of walls){
        const dx=Math.abs(w.x-x)-w.hx,dz=Math.abs(w.z-z)-w.hz
        if(dx<1.8&&dz<1.8)d=Math.min(d,Math.max(dx,dz))
      }
      ao=.26+.74*clamp(.86*y+.58*d)
    }
    let heat=0
    for(const [u,v,w] of lamps){
      const a=u-x,b=v-y,d=w-z,r=a*a+b*b+d*d
      if(r>12)continue
      heat+=((1-r/12)**3)*(.21+.79*clamp((a*n[0]+b*n[1]+d*n[2])/Math.sqrt(.06+r)))
    }
    return heat?plus(mul(c,ao),mul(p.fire,heat*.83)):mul(c,ao)
  }
}

export function buildMaze(room,{quality=1}={}){
  const {biome=0,seed=1}=room,high=quality>0
  const p=linearPalette(0),regional=linearPalette(biome)
  p.stone=color('#556689');p.trim=color('#99aac6');p.dark=color('#222846')
  p.fire=color('#ff782b');p.magic=color('#5ef4fd');p.fog=color('#303966')
  p.leaf=regional.leaf;p.bud=regional.bud;p.cloth=regional.cloth
  const paint=paletteMaterials(p,1,high)
  const g={...room,p,high,lamps:[]},keys=Object.keys(paint.materials)
  const tint=shade(g)
  for(const key of keys){
    const fn=key==='stone'||key==='floor'?tint:key==='horizon'?staticTint:null
    g[key]=new Batch(fn,key,high)
  }
  g.put=f=>{for(const key of keys)g[key].put(f)}
  for(const [i,build] of [ramparts,pavement,city,gardens].entries()){
    g.put(origin)
    g.rng=random((seed|0)^Math.imul(0x34d78421,i+1))
    // Trees frame the far terraces. Keep their roots outside the walls.
    if(build===gardens)build({...g,biome:0,rx:room.rx+1,rz:room.rz+1.5,high:false})
    else build(g,paint)
  }
  const relics=aftermath(g)
  weatherFloor(g,paint.materials.floor,relics)
  const root=new T.Group()
  root.name='Vesperfall / The Hollow Ways'
  for(const key of keys){
    const batch=g[key]
    if(!batch.indexCount)continue
    const mesh=new T.Mesh(batch.geometry(),paint.materials[key])
    mesh.name='Hollow Ways / '+key
    mesh.castShadow=key==='stone'
    mesh.receiveShadow=key==='floor'||key==='stone'||key==='bronze'
    mesh.matrixAutoUpdate=false
    root.add(mesh)
  }
  let disposed=false
  return {
    root,
    update(t){if(!disposed)paint.clock.value=t},
    dispose(){
      if(disposed)return
      disposed=true
      root.removeFromParent()
      for(const mesh of root.children)mesh.geometry.dispose()
      root.clear()
      paint.dispose()
    }
  }
}
