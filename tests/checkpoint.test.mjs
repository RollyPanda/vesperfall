import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {Vault,decode,encode} from '../web/save.js'
import * as D from '../web/descent.js'
import * as A from '../web/armory.js'

// Game imports an esbuild binary. These checks supply the combat snapshot
// directly so npm test also works before the first wasm32 build.
const hooks=registerHooks({
  resolve(name,ctx,next){
    if(name.endsWith('/vesperfall.wasm'))return {shortCircuit:true,url:'data:text/javascript,export default null'}
    return next(name,ctx)
  }
})
const {Game}=await import('../web/game.js').finally(()=>hooks.deregister())

function storage(){
  const data=new Map()
  return {data,getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}
}

test('a stale tab cannot overwrite a newer descent, even by changing a setting',()=>{
  const st=storage(),first=new Vault(st),second=new Vault(st),s=D.newSave(17)
  assert.ok(first.store(s))
  const stale=second.read()
  D.createRun(s,238)
  assert.ok(first.store(s))
  const before=new Map(st.data)
  stale.settings.muted=true
  assert.equal(second.store(stale),false)
  assert.ok(second.warning)
  assert.deepEqual(st.data,before)
  assert.deepEqual(new Vault(st).read(),s)
  // A confirmed import is an intentional replacement. Its revision must
  // supersede every stored revision, including those this tab never saw.
  assert.deepEqual(second.take(encode(stale)),stale)
  assert.deepEqual(new Vault(st).read(),stale)
})

test('a failed import write leaves the saved character intact and warns the player',()=>{
  const st=storage(),v=new Vault(st),s=D.newSave(11),imported=D.newSave(99)
  assert.ok(v.store(s))
  D.createRun(imported,3389)
  st.setItem=()=>{throw Error('quota')}
  const session=v.take(encode(imported))
  assert.deepEqual(session,imported)
  assert.match(v.warning,/export|session|closing/i)
  assert.deepEqual(new Vault(st).read(),s)
  assert.deepEqual(decode(encode(session)).save,imported)
})

test('alternating general and class talents cannot farm health across reloads',()=>{
  const st=storage(),save=D.newSave(15)
  save.armory.level=2
  D.createRun(save,31).hp=70
  const g=Object.assign(Object.create(Game.prototype),{
    save,vault:new Vault(st),ui:{notify(){}},audio:{sfx(){}}
  })
  for(let i=0;i<50;i++){
    assert.ok(g.modify(a=>A.learn(a,'stone')))
    assert.ok(g.setPath(0,1))
    assert.equal(g.stats.hp,119)
    assert.ok(Math.abs(g.run.hp-(1+69/99*118))<1e-8)
    assert.ok(g.modify(A.respec))
    assert.ok(g.setPath(0,0))
    assert.equal(g.stats.hp,100)
    assert.ok(Math.abs(g.run.hp-70)<1e-8)
    assert.equal(g.vault.warning,'')
  }
  const restored=new Vault(st).read()
  assert.ok(Math.abs(restored.run.hp-70)<1e-8)
  assert.deepEqual(restored,g.save)
})

for(const name of ['loot','gates']){
  test('flasks and focus used at '+name+' persist before advancing',()=>{
    const save=D.newSave(7),r=D.createRun(save,55)
    const p=D.claim(save,{hp:31,energy:100,flasks:2},D.tally())
    if(name==='gates'){
      const id=p.offered.find(id=>!D.relic(id).stats?.hp&&id!=='purity')
      assert.ok(D.pickRelic(save,id));assert.ok(D.finishReward(save))
    }
    const st=storage(),vault=new Vault(st)
    assert.equal(r.hp,39) // Normal rounds 7.5% of 100 HP to 8.
    const d={hero:{hp:r.hp,max:100,speed:0},flasks:2,focus:100,streak:0,events:[]}
    const g=Object.assign(Object.create(Game.prototype),{
      save,vault,tally:D.tally(),stage:{name,age:0},engine:{data:d},
      ui:{notify(){}},audio:{sfx(){}}
    })
    g.store()
    const vitals=()=>{const {hp,flasks,energy}=new Vault(st).read().run;return [hp,flasks,energy]}
    assert.deepEqual(vitals(),[39,2,100])
    d.hero.hp=79;d.flasks=1
    g.progress(1/90)
    assert.deepEqual(vitals(),[79,1,100])
    d.focus=0
    g.progress(1/90)
    assert.deepEqual(vitals(),[79,1,0])
    const seq=vault.seq
    for(let i=0;i<90;i++)g.progress(1/90)
    assert.equal(vault.seq,seq,'unchanged snapshots should not write every frame')
    assert.equal(r.pending!==null,name==='loot')
  })
}

test('a long Endless descent survives capped levels, saturated loot and exhausted relics',()=>{
  let save=D.newSave(90)
  D.createRun(save,901,D.OATHS.map(o=>o.id),'nightmare')
  for(let i=1;i<=180;i++){
    const r=save.run
    assert.equal(r.depth,i)
    const p=D.claim(save,{hp:r.hp,energy:50,flasks:1},D.tally())
    if(p.offered.length)assert.ok(D.pickRelic(save,p.offered[0]))
    assert.ok(D.finishReward(save))
    if(i%12===0){
      const loaded=decode(encode(save,i))
      assert.deepEqual(loaded.save,save)
      save=loaded.save
    }
    assert.ok(D.advance(save,i%2))
  }
  assert.equal(save.armory.level,A.MAX_LEVEL)
  assert.ok(save.armory.bag.length>=A.MAX_BAG)
  assert.equal(save.run.relics.length,D.RELICS.length)
  assert.equal(save.book.wins,1)
  assert.ok(D.endRun(save,'fallen',D.tally()))
  assert.deepEqual(decode(encode(save)).save,save)
})
