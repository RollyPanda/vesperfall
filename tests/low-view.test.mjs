import test from 'node:test'
import assert from 'node:assert/strict'
import {lens,Painter} from '../web/low-paint.js'
import {pointerDirection} from '../web/aim.js'

test('compatibility projection and manual aim agree at every quadrant, zoom and camera pitch',()=>{
  const hero={x:1.78,y:0,z:-7.1}
  for(const yaw of [-Math.PI,-1.57,-.4,0,.83,1.57,Math.PI]){
    const forward={x:Math.sin(yaw),z:-Math.cos(yaw)}
    for(const zoom of [-1.12,0,2.18])for(const pitch of [-.15,0,.52])for(const fov of [50,60,80]){
      const view=lens(hero,forward,1200,800,zoom,pitch,fov)
      for(const angle of [-1.1,-.51,0,.65,1.1]){
        const dx=Math.sin(yaw+angle),dz=-Math.cos(yaw+angle)
        const spot=view.project(hero.x+dx*3.6,1.05,hero.z+dz*3.6)
        assert.ok(!spot.behind)
        const a=pointerDirection(view.sight,forward,hero,{x:spot.x/1200,y:spot.y/800})
        assert.ok(a.x*dx+a.z*dz>.999999)
      }
    }
  }
})

test('a tile behind the eye never produces invalid Canvas coordinates',()=>{
  const coords=[]
  const record=(x,y)=>coords.push([x,y])
  const ctx={beginPath(){},lineTo:record,moveTo:record,closePath(){},fill(){}}
  const p=new Painter(ctx)
  p.frame({...lens({x:0,y:0,z:0},{x:0,z:-1},1200,800,0,0,60),w:1200,h:800})
  p.floor(0,0,10,18,0,'#282932')
  assert.ok(coords.length>=4&&coords.flat().every(Number.isFinite))
  coords.length=0
  p.floor(0,22,2,2,0,'#444')
  assert.equal(coords.length,0)
})
