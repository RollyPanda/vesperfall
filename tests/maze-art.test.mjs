import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Raycaster,Vector3} from 'three'
import {mazeRoom,cellCenter} from '../web/maze.js'
import {buildMaze} from '../web/world-maze.js'

test('Hollow Ways batches the densest layout and releases all its GPU resources',()=>{
  const room=mazeRoom(18,3)
  assert.equal(room.walls.length,16)
  for(const quality of [0,1]){
    const scene=new Scene(),maze=buildMaze(room,{quality})
    scene.add(maze.root)
    const pending=new Set()
    let triangles=0
    assert.ok(maze.root.children.length<=14)
    for(const {geometry,material} of maze.root.children){
      const {attributes,index}=geometry,n=attributes.position.count
      triangles+=index.count/3
      assert.ok(index.array.every(k=>k>=0&&k<n))
      if(material.map)assert.ok(attributes.uv)
      if(material.isMeshStandardMaterial)assert.ok(attributes.normal)
      for(const attr of Object.values(attributes)){
        assert.equal(attr.count,n)
        assert.ok(attr.array.every(Number.isFinite))
      }
      for(const resource of [material,geometry,material.map,material.normalMap]){
        if(!resource||pending.has(resource))continue
        pending.add(resource)
        resource.addEventListener('dispose',()=>assert.ok(pending.delete(resource)))
      }
    }
    assert.ok(triangles<(quality?150000:105000),'triangles '+triangles)
    maze.update(5,.016)
    maze.dispose();maze.dispose()
    assert.equal(scene.children.length,0)
    assert.equal(pending.size,0)
  }
})

test('all 25 courts have a continuous floor, free centers and exits matching the map',()=>{
  const room=mazeRoom(2,0),maze=buildMaze(room,{quality:0})
  const floor=maze.root.getObjectByName('Hollow Ways / floor')
  const stone=maze.root.getObjectByName('Hollow Ways / stone')
  maze.root.updateMatrixWorld()
  floor.geometry.computeBoundingBox()
  const {min,max}=floor.geometry.boundingBox
  assert.equal(min.x,-room.rx);assert.equal(min.z,-room.rz)
  assert.deepEqual(max.toArray(),[room.rx,0,room.rz])
  const ray=new Raycaster()
  for(let i=0;i<25;i++){
    const {x,z}=cellCenter(i)
    ray.set(new Vector3(x,1,z),new Vector3(0,-1,0))
    assert.ok(ray.intersectObject(floor)[0]?.distance<=1.06,'floor missing in court '+i)
    for(const [dx,dz,distance,neighbor] of [[1,0,4.5,i+1],[-1,0,4.5,i-1],[0,1,5,i+5],[0,-1,5,i-5]]){
      ray.set(new Vector3(x,1.25,z),new Vector3(dx,0,dz))
      const hit=ray.intersectObject(stone)[0]?.distance??Infinity
      assert.ok(hit>3,'stone inside court '+i)
      const open=room.links[i].includes(neighbor)
      assert.equal(hit>distance+.35,open,'court '+i+' toward '+neighbor)
    }
  }
  const vertices=stone.geometry.attributes.position
  for(let i=0;i<vertices.count;i++){
    const x=vertices.getX(i),y=vertices.getY(i),z=vertices.getZ(i)
    if(y>.36&&y<4.7&&Math.abs(x)<1.68)assert.ok(Math.abs(z+24.25)>.42,'portal obstructed')
  }
  maze.dispose()
})
