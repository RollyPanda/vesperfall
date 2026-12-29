import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Vector3} from 'three'
import {createActor} from '../web/actors.js'
import {skin,softwareStudio} from '../web/portrait-software.js'

test('software portrait projects the same moving bones and weight blends as Three',()=>{
  const expected=new Vector3(),actual=new Vector3()
  for(let role=0;role<5;role++){
    const actor=createActor({role,weapon:role%3,gear:{helm:{key:'h2',rarity:3,rank:2}}})
    try{
      const {root,mesh}=actor
      actor.update({action:'portrait',time:1.5},.016)
      root.rotation.set(.068,role*.9-.81,0)
      root.position.x=.13
      root.updateMatrixWorld(true)
      const {position,skinWeight}=mesh.geometry.attributes
      const p=skin(mesh,new Float32Array(position.array.length))
      let blended=0
      for(let i=0;i<position.count;i+=37){
        if(skinWeight.getY(i))blended++
        mesh.getVertexPosition(i,expected).applyMatrix4(mesh.matrixWorld)
        actual.fromArray(p,3*i)
        assert.ok(actual.distanceTo(expected)<1e-5,'class '+role+', vertex '+i)
      }
      assert.ok(blended>0)
    }finally{actor.dispose()}
  }
})

test('software studio hides rear triangles in either winding, clears old pixels and resizes',()=>{
  let frame
  const context={
    createImageData:(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),
    putImageData:image=>{frame=image}
  }
  const canvas={width:32,height:32,getContext:()=>context}
  const draw=softwareStudio(canvas)
  const camera={top:.5,bottom:-.5}
  const positions=new Float32Array([
    -.18,-.18,1, .18,-.18,1, 0,.18,1,
    -.45,-.45,0, 0,.45,0, .45,-.45,0
  ])
  const attributes={
    position:{array:positions},skinIndex:{array:new Uint8Array(24)},
    skinWeight:{array:Uint8Array.from({length:24},(_,i)=>i%4?0:255)},
    color:{array:new Float32Array([0,1,0,0,1,0,0,1,0,1,0,0,1,0,0,1,0,0])},
    aSurface:{array:new Uint8Array(18)}
  }
  const mesh={geometry:{attributes},skeleton:{update(){},boneMatrices:new Matrix4().elements}}
  const pixel=(x,y)=>4*(y*frame.width+x)
  draw(mesh,camera)
  assert.equal(frame.data[pixel(0,0)+3],0)
  assert.ok(frame.data[pixel(16,16)+1]>frame.data[pixel(16,16)])
  assert.ok(frame.data[pixel(16,24)]>frame.data[pixel(16,24)+1])
  for(let i=0;i<positions.length;i+=3)positions[i]+=2
  draw(mesh,camera)
  assert.ok(frame.data.every(v=>v===0))
  canvas.width=64
  draw(mesh,camera)
  assert.equal(frame.width,64)
  assert.equal(frame.data.length,64*32*4)
})
