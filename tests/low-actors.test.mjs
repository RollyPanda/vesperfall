import test from 'node:test'
import assert from 'node:assert/strict'
import {ACTIONS,KINDS} from '../web/engine.js'
import {createLowActors} from '../web/low-actors.js'
import {lens} from '../web/low-paint.js'

const hero={id:0,x:0,y:0,z:0,dx:0,dz:-1,speed:0,forward:1,strafe:0,action:'idle',combo:0,phase:0}
const view=lens(hero,{x:0,z:-1},1280,800,0,0,60)
const base={role:0,weapon:0,tier:1,dye:0xb81932}

function draw(layer,b,look,t=1,project=view.project){
  const stack=[]
  const ctx={
    count:0,lines:0,hash:0,colors:new Set(),globalAlpha:1,alpha:1,
    save(){stack.push(this.globalAlpha)},
    restore(){this.globalAlpha=stack.pop()},
    moveTo(x,y){
      if(!Number.isFinite(x+y))assert.fail('Nonfinite projected vertex')
      this.hash=(Math.imul(this.hash,197)+(x*128|0)+(y*173|0))>>>0
    },
    lineTo(x,y){this.moveTo(x,y)},
    beginPath(){},closePath(){},
    stroke(){this.lines++;this.colors.add(this.strokeStyle)},
    fill(){this.count++;this.colors.add(this.fillStyle);this.alpha=Math.min(this.alpha,this.globalAlpha)}
  }
  const snapshot={...b}
  layer.draw(ctx,b,look,project,t)
  assert.deepEqual(b,snapshot,'drawing cannot change the combat state')
  assert.equal(stack.length,0)
  assert.equal(ctx.globalAlpha,1)
  for(const color of ctx.colors)assert.match(color,/^rgb\(\d+,\d+,\d+\)$/)
  return ctx
}

test('all fifteen equipment forms have distinct attack poses and valid projected facets',()=>{
  const layer=createLowActors(),silhouettes=new Set()
  for(let role=0;role<5;role++)for(let weapon=0;weapon<3;weapon++){
    const look={role,weapon,tier:3,dye:'#b81932'}
    const idle=draw(layer,hero,look)
    silhouettes.add(idle.hash)
    assert.ok(idle.count>90&&idle.count<350)
    assert.ok(idle.colors.size>24)
    for(const [k,action] of ACTIONS.entries()){
      const pose=draw(layer,{...hero,action,combo:k%3,speed:3,phase:.46,hit:.1,dx:1,dz:0},look,1+k/90)
      assert.ok(pose.count>60)
      assert.notEqual(pose.hash,idle.hash)
    }
  }
  assert.equal(silhouettes.size,15)
  assert.equal(layer.actors.size,1)
})

test('arrow nock moves back on charge and the projectile leaves the animated bow on release',()=>{
  const layer=createLowActors(),look={...base,role:2}
  draw(layer,hero,look)
  const {b}=layer.actors.get(0),rest=b.nock.position.z
  draw(layer,{...hero,action:'charge',phase:1},look,1.125)
  assert.ok(b.nock.position.z<rest-.4)
  assert.equal(b.arrow.scale.x,1)
  draw(layer,{...hero,action:'heavy',phase:.61},look,1.25)
  assert.ok(b.arrow.scale.x<.01)
  assert.ok(Math.abs(b.nock.position.z-rest)<1e-6)
})

test('all enemy rigs can wind up, attack and fall with no WebGL context',()=>{
  const layer=createLowActors()
  for(const [id,kind] of KINDS.entries()){
    if(['hero','urn','beacon'].includes(kind))continue
    const b={...hero,id,kind,dz:1,elite:true,phase:.54}
    const look=kind==='revenant'?{...base,role:2}:undefined
    const pattern=kind==='archer'||look?'arrow':'rush'
    const poses=new Set()
    for(const action of ['windup','attack','cast','stagger','die']){
      const shot=draw(layer,{...b,action,pattern},look)
      assert.ok(shot.count>45)
      poses.add(shot.hash)
    }
    assert.ok(poses.size>=4,kind)
    assert.ok(layer.actors.get(id).height>1)
  }
  layer.clear()
  assert.equal(layer.actors.size,0)
})

test('hidden meshes do not paint, ghost tint is isolated and swapping only a dye preserves geometry',()=>{
  const layer=createLowActors()
  const first=draw(layer,hero,base)
  const second=draw(layer,hero,{...base,dye:0x41c055})
  assert.equal(first.hash,second.hash)
  assert.notDeepEqual(first.colors,second.colors)
  const ghost=draw(layer,{...hero,id:99},base)
  assert.ok(ghost.alpha>0&&ghost.alpha<1)
  assert.notDeepEqual(ghost.colors,first.colors)
  const hidden=draw(layer,{...hero,z:12},base)
  assert.equal(hidden.count+hidden.lines,0)
})
