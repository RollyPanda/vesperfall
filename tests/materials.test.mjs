import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createActor} from '../web/actors.js'
import {paletteMaterials,linearPalette} from '../web/world-materials.js'

// Apply the hooks to the actual Three shader so renamed chunks cannot silently
// disable a material feature after an engine update.
function shader(material){
  const {vertexShader,fragmentShader}=material.isMeshBasicMaterial?T.ShaderLib.basic:T.ShaderLib.standard
  const program={vertexShader,fragmentShader,uniforms:{}}
  material.onBeforeCompile(program)
  return program
}

function checkTile(texture,n){
  assert.ok(texture.isDataTexture&&texture.generateMipmaps)
  assert.equal(texture.colorSpace,T.NoColorSpace)
  assert.equal(texture.minFilter,T.LinearMipmapLinearFilter)
  assert.equal(texture.wrapS,T.RepeatWrapping)
  assert.equal(texture.wrapT,T.RepeatWrapping)
  const {width,height,data}=texture.image
  assert.deepEqual([width,height,data.length],[n,n,n*n*4])
  // A repeating tile has ordinary local variation at both joins. Check each
  // channel independently, including packed wear, thread and erosion masks.
  for(let c=0;c<4;c++){
    let dx=0,dy=0,seamX=0,seamY=0
    for(let y=0,k=c;y<n;y++)for(let x=0;x<n;x++,k+=4){
      if(x)dx+=Math.abs(data[k]-data[k-4])
      else seamX+=Math.abs(data[k]-data[k+4*(n-1)])
      if(y)dy+=Math.abs(data[k]-data[k-4*n])
      else seamY+=Math.abs(data[k]-data[k+4*n*(n-1)])
    }
    assert.ok(seamX*(n-1)<dx*2&&seamY*(n-1)<dy*2,'flat or discontinuous channel '+c)
  }
}

test('all five orders shade metal and cloth on their moving mesh with a single bind-pose tile',()=>{
  const heroes=Array.from({length:5},(_,role)=>createActor({role,tier:2}))
  try{
    const tile=shader(heroes[0].mesh.material).uniforms.forgeMap.value
    checkTile(tile,256)
    for(const {mesh,role} of heroes){
      const surface=mesh.geometry.getAttribute('aSurface')
      let plate=false,cloth=false
      for(let i=0;i<surface.count;i++){
        plate||=surface.getX(i)<.4&&surface.getY(i)>.55
        cloth||=surface.getX(i)>.73&&surface.getY(i)<.05
      }
      assert.ok(plate&&cloth,'missing surface for role '+role)
      const {uniforms,vertexShader,fragmentShader}=shader(mesh.material)
      assert.equal(uniforms.forgeMap.value,tile)
      assert.match(vertexShader,/vWorkshop\s*=\s*position;.*#include <skinning_vertex>/s)
      assert.match(fragmentShader,/texture2D\(forgeMap,/)
      assert.match(fragmentShader,/float roughnessFactor\s*=/)
      assert.match(fragmentShader,/float metalnessFactor\s*=/)
      assert.doesNotMatch(fragmentShader,/#include <normal_fragment_maps>/)
    }
  }finally{heroes.forEach(a=>a.dispose())}
})

test('shader variants share a lease and unrendered actors and echoes hold no GPU tile',()=>{
  const hero=createActor(),enemy=createActor({kind:'regent'})
  const unused=createActor(),echo=createActor({ghost:true})
  const tileOf=a=>shader(a.mesh.material).uniforms.forgeMap?.value
  const tile=tileOf(hero)
  let disposed=0
  tile.addEventListener('dispose',()=>disposed++)
  try{
    assert.equal(tileOf(echo),undefined)
    assert.equal(tileOf(enemy),tile)
    assert.equal(tileOf(hero),tile)
    hero.dispose()
    hero.dispose()
    assert.equal(disposed,0)
    enemy.dispose()
    assert.equal(disposed,1)
    const next=tileOf(unused)
    assert.notEqual(next,tile)
    assert.equal(next.image.data,tile.image.data)
  }finally{[hero,enemy,unused,echo].forEach(a=>a.dispose())}
})

test('stone relief and oxidized bronze share a tile with independent room lifetimes',()=>{
  const room=i=>paletteMaterials(linearPalette(i),i,true)
  const dry=room(0),garden=room(1),fast=paletteMaterials(linearPalette(1),1,false)
  try{
    checkTile(dry.map,512)
    checkTile(dry.relief,512)
    const data=dry.relief.image.data
    for(let i=0;i<data.length;i+=4){
      const x=data[i]/127.5-1,y=data[i+1]/127.5-1,z=data[i+2]/127.5-1
      if(z<=0||Math.abs(x*x+y*y+z*z-1)>.025)assert.fail('invalid normal at '+i/4)
    }
    for(const name of ['floor','stone','bronze']){
      const mat=garden.materials[name]
      assert.equal(mat.normalMap,garden.relief)
      assert.equal(fast.materials[name].normalMap,null)
      const {fragmentShader}=shader(mat)
      assert.equal(fragmentShader.match(/texture2D\(normalMap,/g)?.length,1)
      assert.doesNotMatch(fragmentShader,/#include <normal_fragment_maps>/)
    }
    const wet=garden.materials.floor,other=dry.materials.floor
    assert.notEqual(wet.customProgramCacheKey(),other.customProgramCacheKey())
    assert.equal(shader(wet).uniforms.worldTime,garden.clock)
    assert.match(shader(wet).fragmentShader,/vec2 rip\s*=/)
    for(const mat of [other,fast.materials.floor])assert.doesNotMatch(shader(mat).fragmentShader,/vec2 rip\s*=/)
    const released=[]
    for(const key of ['map','relief']){
      assert.notEqual(dry[key],garden[key])
      assert.equal(garden[key].image.data,dry[key].image.data)
      dry[key].addEventListener('dispose',()=>released.push(key))
      garden[key].addEventListener('dispose',()=>released.push('garden '+key))
    }
    dry.dispose()
    dry.dispose()
    assert.deepEqual(released.sort(),['map','relief'])
    garden.dispose()
    assert.deepEqual(released.sort(),['garden map','garden relief','map','relief'])
  }finally{[dry,garden,fast].forEach(p=>p.dispose())}
})
