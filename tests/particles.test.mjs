import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {Effects} from '../web/effects.js'
import {ParticleField} from '../web/particles.js'

const room={seed:17355,biome:0,rx:13,rz:15}
const event=(type,details={})=>Object.freeze({type,x:0,z:0,dx:0,dz:1,a:0,b:0,c:0,...details})
const slam=event('swing',{a:3.85,b:Math.PI,c:8})
const frame=(...events)=>Object.freeze({time:1,hero:{action:'idle'},foes:[],shots:[],zones:[],events:Object.freeze(events)})
const live=f=>f.mesh.geometry.instanceCount-f.airCount
const values=f=>f.data.array.slice(0,f.mesh.geometry.instanceCount*f.data.stride)

function field(t){
  const f=new ParticleField(new T.Group())
  t.after(()=>f.dispose())
  f.clear(room)
  return f
}

test('seeded weather varies by region and replays independently of combat bursts',t=>{
  const f=field(t)
  const capture=(details,scene=frame())=>{
    f.clear({...room,...details})
    f.update(scene,1/60)
    return values(f).slice(0,f.airCount*f.data.stride)
  }
  const calm=capture({})
  assert.deepEqual(capture({},frame(event('parry'),event('kill'))),calm)
  assert.notDeepEqual(capture({seed:56}),calm)
  const regions=[calm]
  for(const biome of [1,2,3]){
    const data=capture({biome})
    for(const other of regions)assert.notDeepEqual(data,other)
    regions.push(data)
  }
  const crypt=capture({interior:true})
  for(const other of regions)assert.notDeepEqual(crypt,other)
  assert.deepEqual(capture({interior:true,biome:2}),crypt)
  const strike=frame(event('damage'),slam)
  f.clear(room);f.update(strike,.045)
  const data=values(f)
  f.clear(room);f.update(strike,.045)
  assert.deepEqual(values(f),data)
})

test('quality switches cap one reused buffer and never resurrect discarded debris',t=>{
  const f=field(t),geo=f.mesh.geometry,array=f.data.array
  const burst=frame(...Array(16).fill(slam))
  assert.ok(geo.isInstancedBufferGeometry)
  assert.equal(f.mesh.material.depthWrite,false)
  for(const [quality,air,limit] of [[2,216,176],[0,40,48],[1,132,112]]){
    f.update(burst,.01,quality)
    assert.equal(f.mesh.geometry,geo)
    assert.equal(f.data.array,array)
    assert.equal(f.airCount,air)
    assert.equal(live(f),limit)
    const active=values(f)
    assert.ok(active.every(Number.isFinite))
    for(let i=f.data.stride-1;i<active.length;i+=f.data.stride)assert.ok(active[i]>=0&&active[i]<=1)
    assert.deepEqual(f.data.updateRanges,[{start:0,count:active.length}])
    f.update(frame(),.01,2)
    assert.equal(live(f),limit)
  }
  f.update(frame(),1.5,2)
  assert.equal(live(f),0)
  f.update(burst,.01)
  f.clear(room)
  assert.equal(geo.instanceCount,0)
  f.update(frame(),.01)
  assert.equal(live(f),0)
})

test('contact sparks deflect off the guard and attacks carry through their target',t=>{
  const f=field(t)
  function render(e){
    f.clear(room);f.update(frame(e),.06,2)
    return f.debris.slice(0,live(f))
  }
  const block=render(event('block')).length
  const parry=render(event('parry'))
  assert.ok(block>0&&parry.length>block)
  assert.ok(parry.every(p=>p.z<-.56&&p.vz<0))
  const light=render(event('damage',{a:15})).length
  const crit=render(event('damage',{a:15,c:1}))
  assert.ok(light>0&&crit.length>light)
  assert.ok(crit.every(p=>p.vz>0))
  const burn=render(event('damage',{dx:0,dz:0,a:5,b:5}))
  assert.ok(burn.length<light)
  assert.ok(burn.some(p=>p.vz>0)&&burn.some(p=>p.vz<0))
  assert.ok(render(event('burst',{b:1})).length>0)
  assert.equal(render(event('burst',{b:4})).length,0)
  assert.equal(render(event('strike',{a:0})).length,0)
  for(const attack of [slam,event('strike',{a:3}),event('strike',{a:6})]){
    const fragments=render(attack)
    assert.ok(fragments.some(p=>p.vy>1)&&fragments.some(p=>p.size>.25))
  }
})

test('landings disturb nearby air and fragments settle consistently across frame rates',t=>{
  const f=field(t)
  f.update(frame(),0)
  const [near,far]=f.air
  Object.assign(near,{x:1,y:1,z:-1})
  Object.assign(far,{x:0,y:6,z:0})
  f.update(frame(slam),0)
  assert.ok(near.vx>0&&near.vz<0&&near.lift>0)
  assert.deepEqual([far.vx,far.vz,far.lift],[0,0,0])
  const chip={...f.debris[0],vy:2.2,vx:2,spin:4}
  const dust=f.debris.find(p=>p.life>0&&p.size>.25)
  const simulate=(initial,hz)=>{
    const p={...initial}
    for(let i=0;i<hz;i++){
      f.advance(p,1/hz)
      assert.ok(p.y>=.048)
    }
    return p
  }
  for(const particle of [chip,dust]){
    const fast=simulate(particle,144),slow=simulate(particle,10)
    for(const key of ['x','y','z','angle','vx','vy','vz'])assert.ok(Math.abs(fast[key]-slow[key])<.005,key)
  }
  const settled=simulate(chip,30)
  assert.equal(settled.bounces,2)
  assert.deepEqual([settled.vx,settled.vy,settled.vz,settled.spin],[0,0,0,0])
  const cloud=simulate(dust,30)
  assert.ok(cloud.y>dust.y&&Math.abs(cloud.vx)<Math.abs(dust.vx))
})

test('game and OS motion settings remove optional particles while preserving combat cues',t=>{
  const fx=new Effects(new T.Group())
  t.after(()=>fx.dispose())
  fx.clear(room)
  const attack={...frame(event('parry')),foes:[{
    hp:1,action:'windup',pattern:'slash',x:0,z:1,phase:.72,yaw:0,arc:1,range:4
  }],shots:[{x:1,z:1,dx:0,dz:1,r:.2,kind:7}]}
  fx.quiet={matches:false}
  for(const [motion,os] of [[true,true],[false,false]]){
    fx.update(attack,.02)
    assert.ok(live(fx.field)>0)
    fx.quiet.matches=os
    const version=fx.field.data.version
    fx.update(attack,.02,0,{motion})
    assert.equal(fx.field.data.version,version)
    assert.equal(fx.field.mesh.geometry.instanceCount,0)
    assert.equal(fx.field.mesh.visible,false)
    assert.ok(fx.marks[0].visible&&fx.rings[0].visible&&fx.shots[0].visible)
    assert.ok(fx.marks[0].renderOrder>fx.field.mesh.renderOrder)
    assert.equal(fx.marks[0].material.uniforms.phase.value,.72)
    assert.ok(fx.sparks.count>0)
    fx.quiet.matches=false
    fx.update(frame(),.01)
    assert.equal(live(fx.field),0)
    assert.equal(fx.field.mesh.visible,true)
  }
})

test('spark compaction never skips a survivor and idle frames skip uploads',t=>{
  const fx=new Effects(new T.Group())
  t.after(()=>fx.dispose())
  const {sparks:s}=fx
  for(const [x,life] of [[1,.03],[2,.4],[3,.04],[4,.6]])s.add(x,1,0,0xffffff,.1,life,0,0,0)
  s.update(.1)
  assert.equal(s.count,2)
  assert.equal(s.geo.drawRange.count,2)
  const pos=s.geo.attributes.position
  assert.deepEqual([pos.getX(0),pos.getX(1)].sort(),[2,4])
  assert.deepEqual(pos.updateRanges,[{start:0,count:6}])
  const version=pos.version
  s.update(.6)
  assert.equal(s.geo.drawRange.count,0)
  assert.equal(s.dots.visible,false)
  assert.equal(pos.version,version)
  s.burst(0,1,1,0xff0000,s.max+83,1)
  s.update(.05)
  assert.equal(s.geo.drawRange.count,s.max)
  assert.ok(pos.array.every(Number.isFinite))
  fx.clear(room)
  assert.equal(s.geo.drawRange.count,0)
  assert.equal(s.count,0)
})

test('room changes reuse the scene and final disposal frees each geometry and material once',()=>{
  const root=new T.Group(),fx=new Effects(root)
  fx.clear(room)
  const scene={...frame(slam,event('swing',{a:1,b:.2})),zones:[{x:0,z:0,r:2,time:.3,delay:1,kind:2}],
    shots:[0,7].map(kind=>({x:1,z:1,dx:0,dz:1,r:.2,kind}))}
  fx.update(scene,.03)
  const objects=[...fx.root.children]
  const resources=new Set(objects.flatMap(m=>[m.material,m.geometry]))
  const counts=new Map()
  for(const r of resources)r.addEventListener('dispose',()=>counts.set(r,(counts.get(r)??0)+1))
  for(let biome=0;biome<=3;biome++){
    fx.clear({...room,biome})
    assert.ok(objects.every(m=>!m.visible))
    fx.update(scene,.03)
    assert.equal(fx.root.children.length,objects.length)
    assert.ok(objects.every(m=>m.parent===fx.root))
  }
  assert.equal(counts.size,0)
  fx.dispose()
  assert.equal(root.children.length,0)
  for(const r of resources)assert.equal(counts.get(r),1,r.type)
})
