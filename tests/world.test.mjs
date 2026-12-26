import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {buildWorld,worldPalette} from '../web/world.js'

const sample={
  seed:0x39ABC431,rx:13,rz:15,
  gates:[-5,5].map(x=>({x,z:-15})),
  pillars:[{x:-5,z:-7,r:1.1},{x:5,z:-7,r:.74},{x:-6,z:6,r:.87},{x:6,z:6,r:.87}]
}

test('the four precincts build finite indexed geometry within the batch budget',()=>{
  for(let biome=0;biome<4;biome++){
    const world=buildWorld({...sample,biome,boss:biome===3})
    const scene=new Scene()
    scene.add(world.root)
    const objects=world.root.children
    assert.ok(objects.length<=17)
    const textures=new Set(),materials=new Set(),geometries=new Set()
    let triangles=0
    for(const mesh of objects){
      const {geometry,material}=mesh
      const {position,normal,uv,color}=geometry.attributes
      const count=position.count
      assert.ok(count>0)
      assert.ok(color)
      if(material.isMeshStandardMaterial)assert.ok(normal&&uv)
      if(material.map)assert.ok(uv)
      for(const attr of Object.values(geometry.attributes)){
        assert.equal(attr.count,count)
        assert.ok(attr.array.every(Number.isFinite),mesh.name)
      }
      assert.ok(geometry.index.array.every(index=>index>=0&&index<count))
      triangles+=geometry.index.count/3
      for(const texture of [material.map,material.normalMap]){
        if(texture)textures.add(texture)
      }
      geometries.add(geometry)
      materials.add(material)
    }
    assert.ok(triangles<150000,biome+' generated '+triangles+' triangles')
    const resources=new Set([...textures,...materials,...geometries])
    const disposals=new Set()
    for(const resource of resources)resource.addEventListener('dispose',()=>{
      assert.ok(!disposals.has(resource))
      disposals.add(resource)
    })
    world.update(3.6,1/60)
    world.dispose()
    world.dispose()
    assert.equal(scene.children.length,0)
    assert.equal(disposals.size,resources.size)
    for(const value of Object.values(worldPalette(biome)))assert.match(value,/^#[0-9a-f]{6}$/i)
  }
})

test('the walkway meets the combat plane and keeps entry and gates clear',()=>{
  const world=buildWorld({...sample,home:true,pillars:[]},{quality:0})
  const floor=world.root.getObjectByName('Precinct / floor')
  floor.geometry.computeBoundingBox()
  const {min,max}=floor.geometry.boundingBox
  assert.equal(max.y,0)
  assert.ok(min.x<=-sample.rx&&min.z<=-sample.rz&&max.x>=sample.rx&&max.z>=sample.rz)
  for(const mesh of world.root.children){
    if(!['stone','bronze','horizon'].some(k=>mesh.name==='Precinct / '+k))continue
    const pos=mesh.geometry.attributes.position
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
      if(y<.39||y>5.5)continue
      assert.ok(z<sample.rz||z>sample.rz+5||Math.abs(x)>5,'camera blocked behind entry')
      for(const gate of sample.gates){
        assert.ok(Math.abs(z-gate.z)>.27||Math.abs(x-gate.x)>1.5,'gate aperture blocked')
      }
    }
  }
  world.dispose()
})
