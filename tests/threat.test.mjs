import assert from 'node:assert/strict'
import test from 'node:test'
import {TICK} from '../web/engine.js'
import {covered,shotTime,strikeTime,Threats} from '../web/threat.js'

const hero={x:0,z:0}
const room={pillars:[]}
const front={x:640,y:300,behind:false},hidden={x:640,y:300,behind:true}
const view={w:1280,h:720,direction:()=>({x:0,z:-1}),project:()=>hidden}
const foe={id:1,x:0,z:2,dx:0,dz:-1,hp:50,enemy:true,action:'windup',
  pattern:'slash',elapsed:.4,phase:.8,range:2.9,arc:1.19}
const arrow={x:0,z:4,dx:0,dz:-1,speed:13.7,r:.18,kind:0,age:.25}
const data={hero,shots:[],zones:[],events:[],invul:0,streak:0}
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' differs from '+b)
function frame(d=data,r=room,v=view,parry=0){
  const layer=new Threats()
  layer.begin(d,r,v,parry,false,false)
  return layer
}

test('melee timing includes the actual windup and the animation before contact',()=>{
  const hit=patch=>strikeTime({...foe,...patch},hero,[])
  close(hit({}),15*TICK) // 9 ticks of windup and 6 of attack
  close(hit({pattern:'riposte'}),17*TICK)
  close(hit({elapsed:.8}),24*TICK)
  close(hit({action:'attack',elapsed:2*TICK,phase:2*TICK/.43}),4*TICK)
  close(strikeTime({...foe,phase:0,elapsed:0},hero,[{type:'wind',id:1,b:.5}]),51*TICK)
  for(const patch of [{hp:0},{enemy:false},{z:3.4},{dz:1},{action:'attack',phase:.16},
    {action:'recover'},{action:'stagger'},{pattern:'summon'},{pattern:'rain'},{pattern:'siphon'}])
    assert.equal(hit(patch),Infinity)
})

test('rush warnings account for travel, sidestepping and the end of the charge',()=>{
  const rush={...foe,pattern:'rush',z:5,range:6.75,arc:.78}
  close(strikeTime(rush,hero,[]),29*TICK)
  assert.equal(strikeTime(rush,{x:1.2,z:0},[]),Infinity)
  assert.equal(strikeTime({...rush,action:'attack',elapsed:.3,phase:.3/.39},hero,[]),Infinity)
  close(strikeTime({...rush,action:'attack',elapsed:.1,phase:.1/.39,z:1},hero,[]),TICK)
})

test('the launch tick joins the projectile trajectory without an early NOW or a double alert',()=>{
  const fire={...foe,z:4,pattern:'arrow',action:'cast',phase:5*TICK/.43,elapsed:5*TICK}
  const shot={...arrow,z:fire.z-arrow.speed*TICK,age:TICK}
  close(strikeTime(fire,hero,[]),TICK+shotTime(shot,hero))
  const layer=frame({...data,shots:[shot]})
  layer.foe({...fire,phase:6*TICK/.43,elapsed:6*TICK},hidden)
  const marks=layer.finish()
  assert.equal(marks.length,1)
  assert.equal(marks[0].kind,'bow')
  assert.equal(marks[0].urgent,false)
  for(const kind of [2,3,4,7,8,9])assert.equal(shotTime({...shot,kind},hero),Infinity)
  for(const patch of [{dz:1},{x:.6},{age:2.9}])assert.equal(shotTime({...shot,...patch},hero),Infinity)
  for(const kind of [0,1,5,6])assert.ok(shotTime({...shot,kind},hero)<Infinity)
})

test('volley gaps are safe even when the hero is inside the overall cone',()=>{
  const fan={...foe,z:8,pattern:'fan',arc:.71}
  const offset=angle=>({...fan,dx:Math.sin(angle),dz:-Math.cos(angle)})
  assert.equal(strikeTime(offset(.355),hero,[]),Infinity)
  assert.ok(strikeTime(offset(.71),hero,[])<Infinity)
  assert.equal(strikeTime({...offset(.355),boss:true},hero,[]),Infinity)
  assert.ok(strikeTime({...offset(.71/3),boss:true},hero,[])<Infinity)
  assert.ok(strikeTime({...offset(Math.PI),pattern:'spiral'},hero,[])<Infinity)
})

test('hidden attackers and projectiles respect both Hollow Ways walls and columns',()=>{
  for(const r of [{...room,walls:[{x:0,z:1,hx:1,hz:.1}]},{pillars:[{x:0,z:1,r:.6}]}]){
    assert.ok(covered(r,hero,foe))
    assert.equal(covered(r,hero,{x:3,z:1}),false)
    assert.deepEqual(frame({...data,shots:[arrow]},r).finish(),[])
  }
  const corner={pillars:[{x:.66,z:1,r:.6}]}
  assert.equal(covered(corner,hero,arrow),false)
  assert.deepEqual(frame({...data,shots:[arrow]},corner).finish(),[])
})

test('front labels, rear warnings and side bearings follow camera yaw independently of aim',()=>{
  const layer=frame()
  assert.equal(layer.foe({...foe,z:-2,dz:1},front),'blade-now')
  assert.equal(layer.foe(foe,front),'')
  const marks=layer.finish()
  assert.equal(marks.length,1)
  close(marks[0].x,640)
  assert.ok(marks[0].y>360)
  close(Math.abs(marks[0].turn),Math.PI)
  layer.begin(data,room,{...view,direction:()=>({x:1,z:0})},0,false,false)
  layer.foe(foe,hidden)
  layer.foe({...foe,z:-2,dz:1},hidden)
  const [right,left]=layer.finish()
  assert.ok(right.x>640&&left.x<640)
  close(right.turn,Math.PI/2)
  close(left.turn,-Math.PI/2)
})

test('parry bonuses, unblockable attacks and invulnerability use distinct timing',()=>{
  const ahead={...foe,z:-2,dz:1,elapsed:.6}
  assert.equal(frame().foe(ahead,front),'blade')
  assert.equal(frame(data,room,view,48).foe(ahead,front),'blade-now')
  for(const pattern of ['nova','cleave'])assert.equal(frame().foe({...ahead,pattern},front),'dodge-now')
  const safe=frame({...data,invul:.4})
  safe.foe(foe,hidden)
  assert.deepEqual(safe.finish(),[])
})

test('only the soonest harmful field underfoot warns, regardless of caster location',()=>{
  const field={x:0,z:0,r:2,time:.22,kind:0}
  const zones=[field,{...field,time:.31,kind:6},{...field,time:.09,x:2.2,kind:5},
    ...[2,3,4].map(kind=>({...field,kind,time:.01}))]
  const marks=frame({...data,zones}).finish()
  assert.equal(marks.length,1)
  assert.ok(marks[0].floor&&marks[0].urgent)
  assert.equal(marks[0].kind,'dodge')
  close(marks[0].time,.22)
  assert.deepEqual(frame({...data,zones,hero:{x:-2.2,z:0}}).finish(),[])
})

test('crowds retain at most three separate bearings, ordered by impact and clear next frame',()=>{
  for(const [w,h] of [[1920,1080],[1280,720],[768,500],[390,760]]){
    const layer=frame(data,room,{...view,w,h})
    for(const [x,z,time] of [[0,2,.55],[.01,2,.1],[0,-2,.6],[2,0,.3],[-2,0,.2]])
      layer.add({x,z},'blade',time,hidden)
    const marks=layer.finish()
    assert.deepEqual(marks.map(m=>m.time),[.1,.2,.3])
    for(const m of marks){
      const pad=layer.size*.8
      assert.ok(m.x>pad&&m.y>pad&&m.x<w-pad&&m.y<h-pad)
    }
    const rear=marks[0].y
    layer.begin(data,room,{...view,w,h},0,true,true)
    layer.foe(foe,front)
    assert.ok(layer.finish()[0].y<rear)
    layer.begin(data,room,view,0,false,false)
    assert.deepEqual(layer.finish(),[])
  }
})
