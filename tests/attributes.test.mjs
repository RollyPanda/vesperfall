import test from 'node:test'
import assert from 'node:assert/strict'
import * as A from '../web/armory.js'
import * as C from '../web/classes.js'
import * as D from '../web/descent.js'
import {createHall} from '../web/training.js'
import {validSave,encode,decode} from '../web/save.js'
import {character,characterEvent,comparison,fitting,sources,ledger} from '../web/character.js'

const copy=s=>decode(encode(s)).save
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' ≠ '+y)
const xp=(a,n)=>A.grant(a,{xp:n,silver:0,runes:0,drops:0})
const loss=kills=>({...D.tally(),kills})
const sheetView=(kit,extra={})=>({kit,mutable:true,modify:fn=>fn(kit.armory),audio:{sfx(){}},
  get stats(){return D.sheet(kit)},...extra})

test('level one, an old character and an ascended character receive the full skill budget exactly once',()=>{
  const s=D.newSave(),a=s.armory
  assert.equal(A.skillPoints(a),2)
  assert.equal(A.points(a),1)
  assert.ok(A.train(a,'speed'))
  assert.ok(A.train(a,'defense'))
  assert.equal(A.skillPoints(a),0)
  assert.equal(A.points(a),1)
  const before=structuredClone(a)
  for(const [id,amount] of [['speed',1],['spirit',-1],['speed',2],['hp',1],['toString',1],['speed',0]]){
    assert.equal(A.train(a,id,amount),false)
    assert.deepEqual(a,before)
  }
  assert.equal(xp(a,89).levels,0)
  assert.equal(xp(a,1).levels,1)
  assert.equal(A.skillPoints(a),2)
  assert.equal(A.points(a),2)
  assert.equal(C.pointsReady(a),1)
  assert.ok(A.learn(a,'anvil'))
  assert.equal(A.skillPoints(a),2)
  assert.equal(xp(a,999999).levels,16)
  assert.equal(A.skillPoints(a),34)
  assert.equal(xp(a,100).xp,0)
  assert.equal(A.skillPoints(a),34)
  assert.deepEqual(copy(s),s)
  const legacy=copy(s)
  delete legacy.armory.skills
  assert.equal(A.skillPoints(copy(legacy).armory),36)
  assert.ok(A.refundSkills(a))
  assert.equal(A.refundSkills(a),false)
  assert.deepEqual(s,legacy)
  for(let i=1;i<=10;i++)assert.ok(A.train(a,'strength'))
  assert.equal(A.train(a,'strength'),false)
  assert.equal(A.rankOf(a,'strength'),A.MAX_RANK)
  for(let i=0;i<10;i++)assert.ok(A.train(a,'strength',-1))
  assert.deepEqual(s,legacy)
})

test('all seven rank choices affect both published combat values for every class and round-trip',()=>{
  const effects={strength:{damage:.5,stagger:1.5},defense:{armor:1,parry:2},vitality:{hp:3,flask:1},
    speed:{speed:.08,dodge:1},dexterity:{crit:1,haste:1},endurance:{stamina:3,regen:.6},spirit:{focus:2,echo:3}}
  assert.deepEqual(A.ATTRIBUTES.map(a=>a.id),Object.keys(effects))
  for(const role of C.ROLES.keys()){
    const s=D.newSave(27)
    if(role)C.switchRole(s,role)
    xp(s.armory,999999)
    const baseline=D.sheet(s)
    for(const [id,boost] of Object.entries(effects)){
      for(let i=1;i<=10;i++){
        assert.ok(A.train(s.armory,id))
        const row=D.sheet(s)
        for(const k of Object.keys(A.STAT_LABELS))near(row[k],baseline[k]+(boost[k]||0)*i)
      }
      assert.deepEqual(D.sheet(copy(s)),D.sheet(s))
      assert.ok(A.refundSkills(s.armory))
      assert.deepEqual(D.sheet(s),baseline)
    }
  }
})

test('point balances and ranks stay with the active or dormant character and never escape practice',()=>{
  const s=D.newSave(874)
  for(let i=0;i<5;i++){
    if(i)assert.ok(C.switchRole(s,i))
    const id=A.ATTRIBUTES[i].id
    assert.equal(A.skillPoints(s.armory),2)
    s.armory.level=1+i
    for(let j=0;j<=i;j++)assert.ok(A.train(s.armory,id))
  }
  const back=copy(s)
  for(let i=0;i<5;i++){
    assert.ok(C.switchRole(back,i))
    assert.deepEqual(back.armory.skills,{[A.ATTRIBUTES[i].id]:1+i})
    assert.equal(A.skillPoints(back.armory),1+i)
    const hall=createHall(back,true,(i+1)%5)
    assert.equal(hall.kit.armory.level,18)
    A.refundSkills(hall.kit.armory)
    assert.ok(A.train(hall.kit.armory,'spirit'))
    assert.equal(A.skillPoints(hall.kit.armory),35)
  }
  assert.deepEqual(back,s)
  assert.deepEqual(copy(back),copy(s))
})


test('invalid ranks never load, including those on characters in the roster',()=>{
  const s=D.newSave()
  C.switchRole(s,1)
  for(const skills of [null,false,[],2,'1',{speed:-1},{speed:0},{speed:3},{strength:'2'},{dexterity:.2},
    {spirit:2,speed:1},{damage:1},{__invalid__:1},JSON.parse('{"__proto__":2}'),{constructor:1}]){
    for(const active of [true,false]){
      const clone=copy(s)
      const a=active?clone.armory:clone.roster[0].armory
      a.skills=skills
      assert.equal(validSave(clone),false)
      assert.equal(decode(encode(clone)),null)
    }
  }
  s.armory.level=18
  s.armory.skills={strength:11}
  assert.equal(validSave(s),false)
  s.armory.skills={strength:10,vitality:10,defense:10,speed:6}
  assert.ok(validSave(s))
  s.armory.skills.speed++
  assert.equal(validSave(s),false)
})

test('a failed chamber grants one bounded kill reward, without replay, loot or RNG use',()=>{
  for(const kills of [0,1,3,5,11]){
    const s=D.newSave(5),a=s.armory
    D.createRun(s,7)
    xp(a,85)
    const expected=structuredClone(a),earned=Math.min(60,kills*12)
    xp(expected,earned)
    const result=D.endRun(s,'fallen',loss({guard:kills}))
    assert.equal(result.keptXP??0,earned)
    assert.equal(s.book.mastery[0],kills)
    assert.equal(D.endRun(s,'fallen',loss({guard:kills})),false)
    assert.deepEqual(copy(s).armory,expected)
    assert.equal(A.skillPoints(a),kills?4:2)
  }
  const s=D.newSave(5)
  D.createRun(s,9)
  D.endRun(s,'retired',loss({guard:2}))
  assert.equal(s.armory.xp,0)
  D.createRun(s,13)
  const payout=D.claim(s,{hp:73,energy:30,flasks:2},loss({guard:3}))
  assert.equal(payout.levels,1)
  assert.equal(A.skillPoints(s.armory),4)
  const claimed=copy(s)
  assert.equal(D.claim(claimed,{},loss({guard:3})),false)
  D.endRun(claimed,'fallen',loss({guard:3}))
  assert.deepEqual(claimed.armory,s.armory)
  assert.equal(claimed.book.lastRun.keptXP,undefined)
  xp(s.armory,999999)
  D.endRun(s,'retired')
  D.createRun(s,14)
  D.endRun(s,'fallen',loss({guard:3}))
  assert.equal(s.book.lastRun.keptXP,undefined)
  assert.ok(validSave(s))
})

test('each slot credits the actual forge, rune, affix and set before class and rank modifiers',()=>{
  const save=D.newSave(28)
  C.switchRole(save,2)
  const a=save.armory
  A.grant(a,{drops:10,xp:1000,minRarity:1})
  for(const key of ['h4','c0','b1']){
    const it=a.bag.find(i=>i.key===key)
    assert.ok(A.equip(a,it.id))
    a.slots[it.slot].rank=5
  }
  A.socket(a,'charm','tide')
  const baseline=D.sheet(save),gear=C.gearBonuses(save)
  for(const k of Object.keys(A.STAT_LABELS)){
    near(baseline[k],A.BASE[k]+(C.current(save).stats[k]||0)+(gear[k]||0))
  }
  near(gear.focus,(a.bag.filter(it=>it.id===a.slots[it.slot].id).reduce((n,it)=>n+(it.stats.focus||0),0))+8)
  const preview=a.bag.find(i=>i.key==='b4')
  const before=copy(save)
  const fittingStats=D.sheet(save,preview)
  const afterGear=C.gearBonuses(save,preview)
  A.train(a,'speed');A.train(a,'strength')
  assert.deepEqual(C.gearBonuses(save,preview),afterGear)
  near(D.sheet(save,preview).damage,fittingStats.damage+.5)
  near(D.sheet(save,preview).speed,fittingStats.speed+.08)
  A.refundSkills(a)
  assert.deepEqual(copy(save),before)
  A.equip(a,preview.id)
  assert.deepEqual(C.gearBonuses(save),afterGear)
  assert.deepEqual(D.sheet(save),fittingStats)
})


test('try-on is non-destructive, visible in combat comparisons and safe in read-only mode',()=>{
  const s=D.newSave(100)
  A.grant(s.armory,{drops:1,xp:0,slot:'weapon',minRarity:2})
  D.createRun(s,812)
  s.run.relics=['shell','wind']
  const candidate=s.armory.bag.at(-1)
  const original=copy(s)
  const g=sheetView(s,{mutable:false,modify:()=>false})
  const ui={g,params:{tab:'sheet'},refresh(){},notify(){}}
  const act=(name,id)=>assert.ok(characterEvent(ui,name,String(id)))
  act('fit','weapon');act('try',candidate.id)
  assert.equal(fitting(g,ui.params),candidate)
  assert.match(character(g,ui.params),/data-preview/)
  assert.match(character(g,ui.params),/data-act="invest:strength" disabled/)
  assert.match(character(g,ui.params),/data-act="wear:\d+"[^>]*disabled/)
  assert.deepEqual(comparison(g,candidate),D.sheet(s,candidate))
  assert.notDeepEqual(C.appearance(s),C.appearance(s,candidate))
  act('wear',candidate.id);act('invest','strength')
  assert.deepEqual(s,original)
  Object.assign(g,{mutable:true,modify:fn=>fn(s.armory)})
  act('wear',candidate.id)
  assert.deepEqual(g.stats,D.sheet(original,candidate))
  assert.deepEqual(C.appearance(s),C.appearance(original,candidate))
  assert.deepEqual(ui.params,{tab:'sheet'})
  act('invest','vitality')
  assert.equal(g.stats.hp,D.sheet(original,candidate).hp+3)
  act('refund-all')
  assert.equal(s.armory.skills,undefined)
  const hall=createHall(s,true)
  const training=sheetView(hall.kit,{training:true,trial:hall.arts})
  assert.deepEqual(comparison(training,candidate),D.baseSheet(hall.kit,candidate,hall.arts))
  assert.equal(training.stats.hp+20,D.sheet(s).hp+A.forgeStats(hall.kit.armory,'helm').hp+A.forgeStats(hall.kit.armory,'chest').hp)
})

test('all eighteen ledger rows add up, including mastery, mixed ranks, relics and a proposed swap',()=>{
  for(let role=0;role<C.ROLES.length;role++){
    const save=D.newSave(800+role)
    if(role)C.switchRole(save,role)
    const a=save.armory
    A.grant(a,{xp:99999,room:8,drops:18,minRarity:2,runes:12})
    for(const slot of A.SLOTS){
      const it=a.bag.find(i=>!i.starter&&i.slot===slot)
      A.equip(a,it.id)
      a.slots[slot].rank=9
    }
    for(const {id} of A.ATTRIBUTES)for(let i=0;i<5;i++)A.train(a,id)
    A.learn(a,'anvil');A.socket(a,'charm','tide')
    C.chooseTalent(save,0,1)
    save.book.mastery=[24,12,64]
    D.createRun(save,300)
    save.run.relics=['shell','wind','ink']
    const g=sheetView(save)
    for(const item of [null,...a.bag]){
      const readout=sources(g,item)
      assert.equal(Object.keys(readout).length,18)
      const bare=structuredClone(save)
      A.refundSkills(bare.armory)
      const plain=D.sheet(bare,item),complete=D.sheet(save,item)
      for(const [k,r] of Object.entries(readout)){
        near(r.base,A.BASE[k]+(C.current(save).stats[k]||0))
        near(r.total,complete[k]);near(r.skills,complete[k]-plain[k])
        near(r.total,r.base+r.worn+r.skills+r.other)
      }
      assert.equal(ledger(g,item).match(/data-stat=/g).length,18)
    }
  }
})
