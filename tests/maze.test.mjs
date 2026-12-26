import test from 'node:test'
import assert from 'node:assert/strict'
import * as D from '../web/descent.js'
import * as M from '../web/maze.js'
import {validSave,encode,decode,Vault} from '../web/save.js'
import {embark,tickMaze,mazeInteract,leaveMaze} from '../web/expedition.js'

function cleared(seed=1){
  const s=D.newSave(seed),r=D.createRun(s,seed)
  for(let i=0;i<2;i++){
    const p=D.claim(s,{hp:r.hp,energy:r.energy,flasks:r.flasks},D.tally())
    D.pickRelic(s,p.offered[0]);D.finishReward(s)
    if(!i)D.advance(s,0)
  }
  return s
}
test('1,000 mazes have connected, symmetric paths and matching collision walls',()=>{
  for(let seed=1;seed<=1000;seed++){
    const room=M.mazeRoom(seed,seed%4),seen=new Set([22])
    for(const id of seen)for(const n of room.links[id]){
      assert.ok(room.links[n].includes(id))
      seen.add(n)
    }
    assert.equal(seen.size,25)
    assert.equal(new Set([22,2,...room.seals,...room.patrols,room.secret]).size,9)
    for(let i=0;i<25;i++){
      const center=M.cellCenter(i)
      assert.equal(M.cellAt(center),i)
      for(const j of [i%5<4?i+1:-1,i<20?i+5:-1]){
        if(j<0)continue
        assert.equal(M.blocked(room,center,M.cellCenter(j),.48),!room.links[i].includes(j))
      }
    }
    for(const [i,cell] of room.seals.entries()){
      for(const f of M.guardians({oaths:['eclipse'],depth:11,mode:'nightmare'},room,cell,i,false)){
        assert.equal(M.cellAt(f),cell)
        assert.equal(M.blocked(room,M.cellCenter(cell),f,.7),false)
      }
    }
    if(seed<=100)assert.deepEqual(room,M.mazeRoom(seed,seed%4))
  }
})
test('an active expedition cannot be restarted or skipped by selecting a gate',()=>{
  const s=cleared(),r=s.run
  assert.ok(M.startMaze(r));assert.ok(validSave(s))
  assert.equal(M.startMaze(r),false);assert.equal(D.advance(s,1),false)
  r.excursion.visited.push(3,7)
  r.excursion.safeCell=3
  assert.deepEqual(M.excursionRoom(decode(encode(s)).save.run),M.excursionRoom(r))
  for(const bad of [{status:'invalid'},{seals:[1,1]},{patrols:[-1]},{visited:[]},{safeCell:24},{cache:1},{visited:[3,25]}]){
    const copy=structuredClone(s)
    Object.assign(copy.run.excursion,bad)
    assert.equal(decode(encode(copy)),null)
  }
  r.excursion={status:'retreated'}
  assert.equal(M.mayDelve(r),false)
  assert.ok(D.advance(s,1));assert.equal(r.excursion,undefined);assert.ok(validSave(s))
})
test('escape pays once, returns to the chamber and cannot borrow its altar or trader',()=>{
  const s=cleared(879),r=s.run,noop=()=>{}
  const g={save:s,run:r,stage:{},tally:D.tally(),stats:D.sheet(s),
    store(){assert.ok(validSave(s))},enter(){this.room=M.inMaze(r)?M.excursionRoom(r):D.buildRoom(r);return true},
    view:{fx:{ring:noop}},audio:{sfx:noop},ui:{notify:noop},soundscape:noop,
    engine:{wasm:{control:noop,vitals:noop},read:noop,spawn:noop},
    data:{hero:{x:0,z:20,hp:r.hp,max:r.hp},focus:50,flasks:1,foes:[]}}
  const move=id=>Object.assign(g.data.hero,M.cellCenter(id))
  assert.ok(embark(g))
  assert.equal(leaveMaze(g,true),false)
  for(const id of g.room.seals){
    move(id);mazeInteract(g)
    assert.equal(leaveMaze(g),false)
    tickMaze(g)
    assert.equal(r.excursion.safeCell,id)
  }
  move(2)
  assert.ok(mazeInteract(g))
  const before=structuredClone(s)
  assert.equal(leaveMaze(g,true),false)
  assert.deepEqual(s,before)
  const p=r.pending
  assert.equal(p.runes.length,2)
  assert.equal(s.armory.bag.find(it=>it.id===p.items[0]).rarity,3)
  assert.equal(s.book.labyrinths,1)
  assert.equal(r.excursion.status,'done')
  assert.ok(D.pickRelic(s,p.offered[0]))
  r.type='shrine'
  assert.equal(D.pickRelic(s,p.offered[1]),false)
  r.type='trader';p.traded=false
  assert.equal(D.trade(s,'rune'),false)
  r.type='hunt'
  assert.ok(D.finishReward(s));assert.ok(D.advance(s,0));assert.ok(validSave(s))
})
function fakeStorage(){
  const data=new Map()
  return {data,getItem:key=>data.get(key),setItem:(key,val)=>data.set(key,val)}
}
test('a damaged or failed write keeps the previous verified save recoverable',()=>{
  const st=fakeStorage(),v=new Vault(st),s=cleared()
  assert.ok(v.store(s))
  const first=structuredClone(s)
  M.startMaze(s.run);assert.ok(v.store(s))
  assert.deepEqual(new Vault(st).read(),s)
  st.data.set([...st.data.keys()][1],'broken')
  const next=new Vault(st)
  assert.deepEqual(next.read(),first);assert.ok(next.warning)
  st.setItem=()=>{throw Error('quota')}
  assert.equal(next.store(s),false)
  assert.deepEqual(new Vault(st).read(),first)
  assert.equal(next.take('{}'),null)
  assert.equal(next.take(encode({...s,version:8})),null)
})
test('unrecoverable saves stay untouched until an explicit valid import',()=>{
  const st=fakeStorage(),s=cleared()
  const v=new Vault(st)
  assert.ok(v.store(s));assert.ok(v.store(s))
  for(const k of st.data.keys())st.data.set(k,'corrupt')
  const fresh=new Vault(st)
  fresh.read();assert.equal(fresh.store(s),false)
  assert.deepEqual([...st.data.values()],['corrupt','corrupt'])
  assert.deepEqual(fresh.take(encode(s)),s)
  assert.deepEqual(new Vault(st).read(),s)
})
