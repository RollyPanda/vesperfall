import assert from 'node:assert/strict'
import test from 'node:test'
import * as D from '../web/descent.js'
import * as A from '../web/armory.js'
import {validSave,encode,decode} from '../web/save.js'

const artBit=1<<25
const item=(s,w)=>s.armory.bag.find(i=>i.weapon===w)
const hits=n=>({...D.tally(),kills:{[Object.keys(D.ENEMIES)[0]]:n}})

for(let w=0;w<3;w++)test(A.WEAPONS[w]+' mastery unlocks exactly at twelve credited kills',()=>{
  const s=D.newSave(135)
  A.equip(s.armory,item(s,w).id)
  D.createRun(s,657)
  const base=D.sheet(s)
  D.logBattle(s,hits(11))
  assert.equal(D.artChoice(s,w),0)
  assert.equal(D.selectArt(s,w,1),false)
  assert.equal(s.settings.arts,undefined)
  assert.equal(D.sheet(s).perks&artBit,0)
  D.logBattle(s,hits(1))
  assert.equal(D.skilled(s,w),true)
  assert.equal(D.skilled(s,(w+1)%3),false)
  assert.equal(D.technique(s,w),D.WEAPON_ARTS[w])
  assert.ok(D.selectArt(s,w,1))
  assert.equal(D.selectArt(s,w,1),false)
  const updated=D.sheet(s)
  assert.equal(updated.damage,base.damage+.7)
  assert.equal(updated.stagger,base.stagger+2)
  assert.equal(updated.perks,base.perks|artBit)
  assert.equal(D.sheet(s,item(s,(w+1)%3)).perks&artBit,0)
  const restored=decode(encode(s,14)).save
  assert.equal(D.technique(restored,w),D.MASTER_ARTS[w])
  assert.deepEqual(D.sheet(restored),updated)
  A.equip(restored.armory,item(restored,(w+1)%3).id)
  assert.equal(D.sheet(restored).perks&artBit,0)
  A.equip(restored.armory,item(restored,w).id)
  assert.equal(D.sheet(restored).perks&artBit,artBit)
  assert.ok(D.selectArt(restored,w,0))
  assert.equal(D.sheet(restored).perks,base.perks)
})

test('trial techniques can override both locked and learned slots without altering the profile',()=>{
  const s=D.newSave(91)
  s.book.mastery=[0,13,18]
  s.settings.arts=[0,1,0]
  const initial=encode(s),trial=s.settings.arts.slice()
  for(let i=0;i<3;i++){
    const on=1-s.settings.arts[i]
    assert.ok(D.selectArt(s,i,on,trial))
    assert.equal(D.artChoice(s,i,trial),on)
    assert.equal(D.technique(s,i,trial),on?D.MASTER_ARTS[i]:D.WEAPON_ARTS[i])
    assert.equal(!!(D.baseSheet(s,item(s,i),trial).perks&artBit),!!on)
  }
  assert.equal(encode(s),initial)
})

test('legacy profiles use the original arts and imports reject invalid or unearned selections',()=>{
  const s=D.newSave(88)
  assert.equal(decode(encode(s)).save.settings.arts,undefined)
  for(const args of [[-1,1],[3,0],[.5,0],[1,true],[2,-1],['0',0]])assert.equal(D.selectArt(s,...args),false)
  assert.equal(s.settings.arts,undefined)
  for(const choices of [null,{},0,'111',[],[1],[0,0,0,0],[0,-1,0],[0,'0',0],[true,0,0],[0,2,0],[0,1,0]]){
    s.settings.arts=choices
    assert.equal(validSave(s),false,JSON.stringify(choices))
    assert.equal(decode(encode(s)),null)
  }
  s.settings.arts=[0,0,0]
  assert.ok(validSave(s))
})
