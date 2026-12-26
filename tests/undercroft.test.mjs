import test from 'node:test'
import assert from 'node:assert/strict'
import {Raycaster,Scene,Vector3} from 'three'
import {buildWorld} from '../web/world.js'

function crypt(rx,rz,quality,biome=0){
  const pillars=[-4,4].flatMap(z=>[-4.6,4.6].map(x=>({x,z,r:.97})))
  const gates=[-5,5].map(x=>({x,z:-rz}))
  const room={interior:true,seed:0xab43e9,biome,rx,rz,pillars,gates}
  return {world:buildWorld(room,{quality}),room}
}

test('the closed crypt has finite batched geometry and releases its resources',()=>{
  for(const quality of [0,1]){
    const {world}=crypt(15,17,quality,quality)
    const scene=new Scene();scene.add(world.root)
    assert.ok(world.root.children.length<=10)
    const remaining=new Set()
    let triangles=0
    for(const {geometry,material} of world.root.children){
      const {index,attributes}=geometry,count=attributes.position.count
      triangles+=index.count/3
      assert.ok(index.array.every(k=>k<count))
      if(material.map)assert.ok(attributes.uv)
      if(material.isMeshStandardMaterial)assert.ok(attributes.normal)
      for(const a of Object.values(attributes)){
        assert.equal(a.count,count)
        assert.ok(a.array.every(Number.isFinite))
      }
      for(const item of [geometry,material,material.map,material.normalMap]){
        if(!item||remaining.has(item))continue
        remaining.add(item)
        item.addEventListener('dispose',()=>assert.ok(remaining.delete(item)))
      }
    }
    assert.ok(triangles<(quality?125000:105000),'triangle count '+triangles)
    world.update(1.7,.016);world.dispose();world.dispose()
    assert.equal(scene.children.length,0)
    assert.equal(remaining.size,0)
  }
})

test('the crypt follows the combat floor and pillars and leaves both active gates clear',()=>{
  const {world,room}=crypt(12,14,0)
  const {rx,rz,gates,pillars}=room
  const floor=world.root.getObjectByName('Precinct / floor').geometry
  floor.computeBoundingBox()
  const {min,max}=floor.boundingBox
  assert.equal(max.y,0)
  assert.ok(min.x<=-rx&&max.x>=rx&&min.z<=-rz&&max.z>=rz)
  for(const mesh of world.root.children){
    if(mesh.material.transparent)continue
    const a=mesh.geometry.attributes.position
    for(let i=0;i<a.count;i++){
      const x=a.getX(i),z=a.getZ(i),y=a.getY(i)
      if(y<.38||y>7.41)continue
      for(const gate of gates){
        assert.ok(y>5.4||Math.abs(x-gate.x)>1.5||Math.abs(z-gate.z)>.45,'gate obstruction')
      }
      const wall=Math.abs(x)>rx||z< -rz||z>rz+1.14
      if(!wall)assert.ok(pillars.some(o=>Math.hypot(o.x-x,o.z-z)<=o.r+.096),mesh.name+' intrudes into the arena')
    }
  }
  world.dispose()
})

test('all nine roof bays and the four outer walls enclose the player',()=>{
  const {world}=crypt(13,15,1)
  const shell=['horizon','trim'].map(key=>world.root.getObjectByName('Precinct / '+key))
  world.root.updateMatrixWorld()
  const ray=new Raycaster()
  function distance(o,d){
    ray.set(new Vector3(...o),new Vector3(...d).normalize())
    return ray.intersectObjects(shell)[0]?.distance??Infinity
  }
  for(const x of [-9,0,9])for(const z of [-10,0,10]){
    const roof=distance([x,0,z],[0,1,0])
    assert.ok(roof>7.6&&roof<12.1,'ceiling height '+roof)
  }
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12
    const wall=distance([0,3,0],[Math.sin(a),0,Math.cos(a)])
    assert.ok(wall>12.9&&wall<28,'wall distance '+wall)
  }
  world.dispose()
})
