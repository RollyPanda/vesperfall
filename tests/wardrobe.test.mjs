import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createActor} from '../web/actors.js'
import {createLowActors} from '../web/low-actors.js'
import {lens} from '../web/low-paint.js'
import {appearance,ROLES} from '../web/classes.js'
import {DYES,newSave} from '../web/descent.js'
import * as A from '../web/armory.js'

function look(s,preview){
  const gear=appearance(s,preview)
  return {...gear,dye:DYES[gear.dye][1]}
}

test('trying on a drop shares its eventual worn mesh, while rarity, forge, rune and dye change its finish',()=>{
  const s=newSave(12)
  const [item]=A.grant(s.armory,{slot:'helm',minRarity:2}).items
  const before=structuredClone(s)
  const actors=[]
  const figure=options=>{
    const a=createActor(options)
    actors.push(a)
    return a.mesh.geometry
  }
  let released=0
  try{
    const starter=figure(look(s))
    const preview=figure(look(s,item))
    preview.addEventListener('dispose',()=>released++)
    assert.deepEqual(s,before)
    assert.ok(starter!==preview)
    assert.ok(A.equip(s.armory,item.id))
    const echo=figure({...look(s),ghost:true})
    assert.ok(preview===echo)
    const common=figure(look(s,{...item,rarity:0}))
    assert.ok(A.upgrade(s.armory,'helm'))
    const forged=figure(look(s))
    assert.ok(A.socket(s.armory,'helm','tide'))
    const socketed=figure(look(s))
    s.settings.dye=1
    const dyed=figure(look(s))
    for(const [a,b] of [[common,preview],[preview,forged],[forged,socketed],[socketed,dyed]]){
      assert.ok(a!==b)
      assert.deepEqual(a.attributes.position.array,b.attributes.position.array)
      const colors=a.attributes.color.array
      assert.ok(colors.some((n,i)=>n!==b.attributes.color.array[i]))
    }
    actors[1].dispose()
    assert.equal(released,0)
    actors[2].dispose()
    assert.equal(released,1)
  }finally{for(const a of actors)a.dispose()}
  assert.equal(released,1)
})

// Compare the actual vertex positions attached to the chosen bone, so a
// cache-key change or a different dye alone cannot satisfy a silhouette test.
function shape(actor,name){
  const {geometry:g,skeleton}=actor.mesh
  const {position,skinIndex}=g.attributes
  const bone=skeleton.bones.findIndex(b=>b.name===name)
  assert.ok(bone>=0,name)
  const points=[]
  for(let i=0;i<position.count;i++)if(skinIndex.getX(i)===bone){
    points.push(position.getX(i),position.getY(i),position.getZ(i))
  }
  assert.ok(points.length>0)
  return Buffer.from(Float32Array.from(points).buffer)
}

test('every drop changes the geometry at its slot, independently of the other slots',()=>{
  const s=newSave(6)
  s.armory=A.createArmory(6)
  A.grant(s.armory,{drops:140,minRarity:1})
  const items=[...new Map(s.armory.bag.map(i=>[i.key,i])).values()]
  assert.equal(items.length,43)
  for(const key of ['abbot','widow','regent'])items.push({slot:'charm',key,rarity:4})
  const bones={weapon:'hand-1',helm:'head',chest:'plate1',boots:'shin1',charm:'hips'}
  const original=createActor(look(s))
  try{
    for(const [slot,bone] of Object.entries(bones)){
      const seen=[]
      for(const item of items.filter(it=>it.slot===slot)){
        // Hold the global weapon tier fixed to isolate the item's own shape.
        const actor=createActor({...look(s,item),tier:0})
        try{
          const profile=shape(actor,bone)
          assert.ok(!seen.some(other=>profile.equals(other)),item.key)
          seen.push(profile)
          const other=slot==='helm'?'shin1':'head'
          assert.ok(shape(actor,other).equals(shape(original,other)),item.key)
        }finally{actor.dispose()}
      }
    }
  }finally{original.dispose()}
})

// High-detail options with double claws, barbed shoulders and a boss bell.
function suit(role,weapon){
  const item=(key,rarity=3)=>({key,rarity,rank:A.MAX_FORGE,rune:null})
  return {role,weapon,tier:5,dye:DYES[0][1],gear:{
    weapon:item('w'+(weapon*4).toString(12)),helm:item('h4'),chest:item('c2'),
    boots:item('b5'),charm:item('abbot',4)
  }}
}

test('a full loadout fits one skinned draw and keeps all fifteen forms on their original combat sockets',()=>{
  for(const role of ROLES.keys())for(const weapon of A.WEAPONS.keys()){
    const options=suit(role,weapon)
    const plain=createActor({...options,gear:null}),worn=createActor(options)
    try{
      const {geometry:g,skeleton}=worn.mesh
      assert.equal(g.groups.length,0)
      assert.ok(g.attributes.position.count<30000)
      assert.equal(skeleton.bones.length,plain.mesh.skeleton.bones.length)
      for(const attr of Object.values(g.attributes))assert.ok(attr.array.every(Number.isFinite))
      for(const action of ['portrait','light','heavy','leap']){
        const state={action,phase:.4,combo:1,time:2}
        plain.update(state,1/60)
        worn.update(state,1/60)
        for(const slot of ['tip','hilt']){
          const a=plain[slot].getWorldPosition(new Vector3())
          const b=worn[slot].getWorldPosition(new Vector3())
          assert.ok(a.distanceTo(b)<1e-6,[role,weapon,action,slot].join(' '))
        }
      }
    }finally{plain.dispose();worn.dispose()}
  }
})

test('compatibility mode refreshes equipment in place and stays within its projection budget',()=>{
  const layer=createLowActors()
  const player={id:0,x:0,y:0,z:0,dx:0,dz:-1,action:'idle',phase:0}
  const view=lens(player,{x:0,z:-1},1280,800,0,0,60)
  const ctx={
    save(){},restore(){},beginPath(){},closePath(){},moveTo(){},lineTo(){},stroke(){},
    fill(){this.colors.push(this.fillStyle);assert.match(this.fillStyle,/^rgb\(\d+,\d+,\d+\)$/)}
  }
  const draw=options=>{
    ctx.colors=[]
    layer.draw(ctx,player,options,view.project,1)
    assert.ok(ctx.colors.length>90&&ctx.colors.length<350)
    return layer.actors.get(0)
  }
  for(const role of ROLES.keys()){
    const options=suit(role,1)
    const actor=draw(options)
    assert.ok(draw(structuredClone(options))===actor)
    for(const slot of A.SLOTS){
      const worn=draw(options)
      const colors=ctx.colors
      const other=structuredClone(options)
      delete other.gear[slot]
      assert.ok(draw(other)!==worn)
      assert.notDeepEqual(ctx.colors,colors,slot)
    }
    assert.equal(layer.actors.size,1)
  }
  layer.clear()
  assert.equal(layer.actors.size,0)
})
