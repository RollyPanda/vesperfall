import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createActor} from '../web/actors.js'
import {ACTIONS,KINDS,PATTERNS} from '../web/engine.js'

const roster=KINDS.slice(0,KINDS.indexOf('urn'))

test('every combatant has a single weighted mesh with a valid skeleton and sockets',()=>{
  for(const [i,kind] of roster.entries()){
    const a=createActor({kind,biome:i%4,elite:i%2===1})
    try{
      const meshes=[]
      a.root.traverse(o=>{if(o.isMesh)meshes.push(o)})
      assert.deepEqual(meshes,[a.mesh],kind)
      assert.ok(a.mesh.isSkinnedMesh)
      const {geometry:g,skeleton}=a.mesh
      const {position,skinIndex,skinWeight}=g.attributes
      assert.ok(position.count<30000&&position.count>3000,kind)
      assert.equal(g.groups.length,0)
      assert.ok(skeleton.bones.length<40)
      assert.ok(a.tip.parent.isBone&&a.hilt.parent.isBone)
      for(const attribute of Object.values(g.attributes)){
        assert.equal(attribute.count,position.count)
        assert.ok(attribute.array.every(Number.isFinite))
      }
      for(let j=0;j<skinWeight.count;j++){
        const w=skinWeight.getX(j)+skinWeight.getY(j)
        if(Math.abs(w-1)>1e-5||skinIndex.getX(j)>=skeleton.bones.length||skinIndex.getY(j)>=skeleton.bones.length){
          assert.fail('Invalid skin binding on '+kind+' at vertex '+j)
        }
      }
    }finally{a.dispose()}
  }
})

test('socket trajectories agree with the Rust melee and landing windows',()=>{
  for(const weapon of [0,1,2]){
    const a=createActor({weapon,tier:5})
    try{
      const tip=new T.Vector3()
      for(const action of ['light','heavy'])for(const combo of [0,1,2]){
        a.update({action:'idle'},.016)
        a.update({action,phase:.4,combo,time:.6},.016)
        a.tip.getWorldPosition(tip)
        assert.ok(tip.z>1.9&&Math.abs(tip.x)<.41&&tip.y>.5&&tip.y<1.3,
          [weapon,action,combo,tip.toArray()].join(' '))
      }
      a.update({action:'leap',phase:.78,time:1},.016)
      a.tip.getWorldPosition(tip)
      assert.ok(tip.z>1.55&&tip.y>-.01&&tip.y<.24,tip.toArray().join(' '))
      a.root.rotation.y=Math.PI
      a.root.position.set(0,0,3)
      a.update({action:'light',phase:.4},.016)
      a.tip.getWorldPosition(tip)
      assert.ok(tip.z<1.1&&tip.z>.2)
    }finally{a.dispose()}
  }
})

test('animations stay finite for every action and enemy telegraph',()=>{
  const point=new T.Vector3()
  for(const kind of roster){
    const a=createActor({kind})
    const sample=state=>{
      a.update(state,1/60)
      a.root.updateMatrixWorld(true)
      a.mesh.skeleton.update()
      assert.ok(a.mesh.skeleton.boneMatrices.every(Number.isFinite))
      a.tip.getWorldPosition(point)
      assert.ok(Number.isFinite(point.length()))
    }
    try{
      for(const action of ACTIONS)for(const phase of [0,.15,.4,.71,1]){
        sample({time:2+phase,action,phase,speed:5.5,forward:-.8,strafe:.6})
      }
      for(const pattern of PATTERNS){
        const cast=['arrow','orbs','rain','fan','summon','spiral','siphon'].includes(pattern)
        for(const action of ['windup',cast?'cast':'attack','recover']){
          sample({action,pattern,phase:.15,time:3,hit:.74,enraged:true})
        }
      }
    }finally{a.dispose()}
  }
})

test('echo reuses geometry but owns its motion, material and lifetime',()=>{
  const knight=createActor({dye:0x802632})
  const echo=createActor({dye:'#802632',ghost:true})
  const other=createActor({dye:'#7056aa'})
  let releases=0
  knight.mesh.geometry.addEventListener('dispose',()=>releases++)
  try{
    assert.equal(knight.mesh.geometry,echo.mesh.geometry)
    assert.notEqual(knight.mesh.skeleton,echo.mesh.skeleton)
    assert.notEqual(knight.mesh.geometry,other.mesh.geometry)
    assert.equal(echo.mesh.material.transparent,true)
    assert.equal(echo.mesh.castShadow,false)
    const p=echo.tip.getWorldPosition(new T.Vector3())
    knight.update({action:'light',phase:.4,hit:1},1/60)
    assert.ok(knight.tip.getWorldPosition(new T.Vector3()).distanceTo(p)>1)
    assert.ok(echo.tip.getWorldPosition(new T.Vector3()).distanceTo(p)<.001)
    knight.dispose()
    assert.equal(releases,0)
    echo.dispose()
    assert.equal(releases,1)
  }finally{knight.dispose();echo.dispose();other.dispose()}
  assert.equal(releases,1)
})
