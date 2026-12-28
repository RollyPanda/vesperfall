import test from 'node:test'
import assert from 'node:assert/strict'
import * as D from '../web/descent.js'
import * as A from '../web/armory.js'
import * as E from '../web/echo.js'
import {encode,decode,validSave} from '../web/save.js'

function fallen(weapon,actions){
  const s=D.newSave(4667)
  if(weapon)A.equip(s.armory,s.armory.bag.find(it=>it.weapon===weapon).id)
  const r=D.createRun(s,765)
  r.trace=actions.slice()
  r.relics=['dagger','burn','rose','purity'];s.book.relics=r.relics.slice()
  E.capture(s);D.endRun(s,'fallen')
  return s
}
test('combat trace records six resolved player actions, ignoring ghost attacks and hit feedback',()=>{
  const r={}
  const act=(type,c,id=0)=>E.remember(r,{type,id,c})
  act('swing',1);act('swing',2);act('swing',4);act('swing',8)
  act('swing',8,99);act('damage',1);act('swing',18);act('parry',0,4);act('echo');act('dodge')
  assert.deepEqual(r.trace,[1,2,3,4,5,6])
  const encoded=E.encodeMoves(r.trace)
  for(const [i,move] of r.trace.entries())assert.equal((encoded>>(3*i))&7,move)
})
test('a valid duel survives round-trip and does not follow subsequent weapon changes',()=>{
  for(let weapon=0;weapon<3;weapon++){
    const s=fallen(weapon,[1,0,0,2,2,3])
    assert.ok(validSave(s))
    const f=s.book.remnant
    assert.equal(f.weapon,weapon)
    assert.deepEqual(f.relics,['burn','rose','purity'])
    A.equip(s.armory,s.armory.bag.find(it=>it.weapon===(weapon+1)%3).id)
    const g={save:decode(encode(s)).save,enter:(training,dueling)=>dueling&&!training,audio:{sfx(){}}}
    assert.ok(E.challenge(g))
    const room=E.mirrorRoom(g.duelRun,g.save.book.remnant)
    assert.equal(room.boss,'revenant')
    assert.equal(room.spawns.length,1)
    assert.ok(Number.isFinite(room.spawns[0].hp))
    assert.equal(room.remnant.weapon,weapon)
    assert.equal(g.save.run,null)
    assert.equal(g.duelRun.flasks,1)
  }
})
test('victory grants rewards exactly once and the inherited relic skips daily runs',()=>{
  const s=fallen(0,[]),before=s.armory.silver
  assert.ok(E.collect(s))
  D.medals(s)
  assert.ok(s.armory.silver>before)
  assert.ok(s.book.medals.includes('mirror'))
  assert.equal(A.points(s.armory),1)
  assert.equal(D.unlockedDyes(s.book).at(-1),true)
  const snapshot=structuredClone(s)
  assert.equal(E.collect(s),false)
  assert.deepEqual(s,snapshot)
  assert.equal(s.book.heirloom,'purity')
  D.createRun(s,23,[],'normal',true)
  assert.deepEqual(s.run.relics,[])
  assert.ok(validSave(s))
  D.endRun(s,'retired')
  D.createRun(s,24)
  assert.deepEqual(s.run.relics,['purity'])
  assert.equal(s.run.flasks,3)
  assert.equal(s.book.heirloom,undefined)
  assert.ok(validSave(s))
  D.endRun(s,'retired')
  D.createRun(s,25)
  assert.deepEqual(s.run.relics,[])
})
test('untrusted profiles cannot inject arbitrary move names or unsupported relics into views',()=>{
  const s=fallen(2,[])
  for(const patch of [{moves:[1,0,8]},{moves:[1,1,1,1,1,1,1]},{weapon:3},{depth:0},{tier:7},{relics:['invalid']}]){
    const bad=structuredClone(s);Object.assign(bad.book.remnant,patch)
    assert.equal(decode(encode(bad)),null)
  }
  s.book.heirloom='invalid'
  assert.equal(validSave(s),false)
})
test('legacy version 1 profiles without duel data remain playable',()=>{
  const old=D.newSave(1)
  assert.deepEqual(decode(encode(old)).save,old)
  D.createRun(old,899)
  assert.deepEqual(decode(encode(old)).save,old)
})

test('a class power uses the eighth action slot once and preserves legacy records',()=>{
  const r={trace:[0,1,2,3,4,5]}
  for(const e of [{type:'skill',id:0,a:2},{type:'skill',id:2,a:3},{type:'skill',id:0,a:3}])E.remember(r,e)
  assert.deepEqual(r.trace,[1,2,3,4,5,7])
  const s=fallen(1,r.trace)
  s.book.remnant.role=2
  const {save}=decode(encode(s,6))
  assert.equal(save.book.remnant.role,2)
  assert.equal(E.encodeMoves(save.book.remnant.moves)>>>15,7)
  delete save.book.remnant.role
  assert.ok(validSave(save))
  save.book.remnant.role=5
  assert.ok(!validSave(save))
})
