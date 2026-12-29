import {aftermath} from './world-remains.js'
import {weatherFloor} from './world-weathering.js'
import * as THREE from 'three'
import {Batch,origin,random,clamp,mul,plus} from './world-masonry.js'
import {paletteMaterials,linearPalette,staticTint} from './world-materials.js'
import {arcade,sconceSites} from './world-arcade.js'
import {walkway} from './world-floor.js'
import {scatter} from './world-scatter.js'
import {skyline} from './world-skyline.js'
import {gardens} from './world-gardens.js'
import {undercroft} from './world-undercroft.js'

export {worldPalette} from './world-materials.js'

function stoneTint(g){
  const {rx,rz,p,pillars,lamps}=g
  // Baked contact and pools of brazier light keep the light count fixed.
  return (c,[x,y,z],n)=>{
    if(y>5.1||y<-.67)return c
    const edge=Math.min(rx+.53-Math.abs(x),rz+.56-Math.abs(z))
    let light=.23+.77*clamp((y+.28)/1.12+.72*clamp((edge+.21)/1.64))
    let heat=0
    if(y<1.17)for(const a of pillars){
      const dx=x-a.x,dz=z-a.z,dist2=dx*dx+dz*dz
      if(dist2>(1.62+a.r)**2)continue
      const d=Math.sqrt(dist2)-a.r
      light*=1-clamp(1-y*.86)*clamp((1.62-d)*.59)*.63
    }
    for(const lamp of lamps){
      const dx=lamp.o[0]-x,dz=lamp.o[2]-z,dy=1.68-y
      const q=dx*dx+dy*dy+dz*dz
      if(q>=17)continue
      const incident=.27+.73*clamp((dx*n[0]+dy*n[1]+dz*n[2])/Math.sqrt(q+.036))
      heat+=Math.max(0,1-q/17)**2*incident*1.24
    }
    if(!heat)return mul(c,light)
    return plus(mul(c,light),mul(p.fire,heat*.65))
  }
}
/**
 * Build the static art for one chamber in world coordinates. Gameplay owns
 * the bounds, pillar hits, portals, sky and lights. No renderer singleton,
 * external assets, canvas textures or global animation callbacks are needed.
 */
export function buildWorld(room={},opts={}){
  const {biome=0,rx=13,rz=15,pillars=[],seed=1,boss=false,home=false}=room
  const gates=room.gates??[-5,5].map(x=>({x,z:-rz}))
  const p=linearPalette(biome), high=opts.quality!==0
  const paint=paletteMaterials(p,biome,high)
  const g={rx,rz,pillars,seed,boss,home,gates,biome,p,high,interior:!!room.interior,lamps:sconceSites({rx,rz})}
  const tint=stoneTint(g)
  const shade={floor:tint,stone:tint,horizon:staticTint}
  const keys=[...Object.keys(paint.materials),'seal','sealGlow']
  for(const key of keys)g[key]=new Batch(shade[key],key,high)
  g.put=frame=>{
    for(const key of keys)if(key!=='seal'&&key!=='sealGlow')g[key].put(frame)
  }
  // Separate random streams keep architectural landmarks stable across
  // quality levels even as foliage, debris and skyline density change.
  const generators=room.interior?[undercroft]:[walkway,arcade,skyline,gardens]
  for(const [i,generate] of generators.entries()){
    g.put(origin)
    g.rng=random((seed|0)^Math.imul(0x4B984AC5,i+1))
    generate(g,paint)
  }
  const relics=aftermath(g)
  if(!room.interior)scatter(g,relics)
  weatherFloor(g,paint.materials.floor,relics)
  const root=new THREE.Group()
  root.name='Vesperfall / precinct '+biome
  const meshes={}
  let seal
  for(const key of keys){
    const batch=g[key]
    if(!batch.indexCount)continue
    const material=paint.materials[key==='seal'?'light':key==='sealGlow'?'halo':key]
    const mesh=new THREE.Mesh(batch.geometry(),material)
    mesh.name='Precinct / '+key
    mesh.receiveShadow=key==='floor'||key==='stone'||key==='bronze'
    mesh.castShadow=key==='stone'
    if(key==='seal'||key==='sealGlow'){
      mesh.position.set(...g.sunPosition)
      if(key==='seal')seal=mesh
    }
    mesh.updateMatrix()
    mesh.matrixAutoUpdate=false
    root.add(mesh)
    meshes[key]=mesh
  }
  let disposed=false
  return {
    root,
    update(time,dt,camera,player){
      if(disposed)return
      paint.clock.value=time
      if(seal){
        seal.rotation.z=time*(boss?.065:.026)
        seal.updateMatrix()
      }
    },
    dispose(){
      if(disposed)return
      disposed=true
      root.removeFromParent()
      for(const mesh of Object.values(meshes))mesh.geometry.dispose()
      root.clear()
      paint.dispose()
    }
  }
}
