import test from 'node:test'
import assert from 'node:assert/strict'
import * as A from '../web/armory.js'

const restore = profile => JSON.parse(JSON.stringify(profile))
const bosses = ['abbot','widow','regent']
const roomReward = (s,room) => A.grant(s,{room,boss:room%4 ? null : bosses[room/4-1]})
const event = (s,overrides) => A.grant(s,{xp:0,silver:0,drops:0,runes:0,...overrides})

function expectReject(s,action) {
  const before = restore(s)
  assert.equal(action(),false)
  assert.deepEqual(s,before)
}

function bossVestige(s,boss) {
  for (let tries=0; tries<3; tries++) {
    const result = A.grant(s,{room:4,boss})
    const [first,second] = [...result.items,...result.autoSalvaged]
    assert.ok(first.rarity>=2)
    assert.ok(second.rarity>=1)
    if (first.rarity===4) {
      assert.equal(first.key,boss)
      assert.equal(s.bossPity[boss],0)
      return first
    }
  }
  assert.fail('Third boss clear must drop a Vestige')
}

test('starting kit exposes all weapons and agrees with the combat ABI',()=>{
  const s = A.createArmory()
  assert.deepEqual(A.stats(s),{
    weapon:0,hp:100,damage:22,armor:0,haste:0,crit:6,critDamage:160,stamina:100,
    regen:22,speed:6,stagger:0,dodge:0,parry:0,leap:0,echo:0,focus:0,flask:40,
    lifesteal:0,thorns:0,perks:0
  })
  assert.equal(A.points(s),1)
  assert.equal(s.bag.length,7)
  for (const item of s.bag) {
    expectReject(s,()=>A.salvage(s,item.id))
    expectReject(s,()=>A.toggleLock(s,item.id))
    assert.equal(A.salvageValue(item),0)
    assert.equal(A.reforgeCost(s,item.id),null)
  }
  for (const type of [1,2,0]) {
    const weapon = s.bag.find(item=>item.weapon===type)
    assert.ok(A.equip(s,weapon.id))
    assert.equal(A.stats(s).weapon,type)
    assert.equal(A.equipped(s,'weapon'),weapon)
    assert.ok(A.validArmory(restore(s)))
  }
  assert.deepEqual(A.statLines({hp:0,crit:2.3,parry:4,speed:0.1+0.2,invalid:1}),
    ['+2.3% crit chance','+4 ms parry window','+0.3 m/s move speed'])
})

test('first-room purchases, first boss timing and the level cap',()=>{
  const s = A.createArmory()
  expectReject(s,()=>A.upgrade(s,'weapon'))
  const first = roomReward(s,1)
  assert.equal(first.items.length,1)
  assert.equal(first.levels,1)
  assert.ok(s.silver>=A.upgradeCost(s,'weapon'))
  assert.ok(A.upgrade(s,'weapon'))
  assert.equal(A.stats(s).damage,23)
  assert.equal(roomReward(s,2).runes.length,1)
  roomReward(s,3)
  const fourth = roomReward(s,4)
  assert.equal(fourth.items.length,2)
  assert.equal(fourth.runes.length,1)
  assert.equal(s.level,4)
  for (let room=5;room<=12;room++) roomReward(s,room)
  assert.equal(s.level,6)
  const last = event(s,{xp:1e6})
  assert.ok(last.xp>0 && last.xp<1e6)
  assert.equal(s.level,A.MAX_LEVEL)
  assert.equal(A.points(s),A.MAX_LEVEL)
  assert.equal(s.xp,0)
  assert.equal(A.xpNext(s),0)
  assert.equal(roomReward(s,1).xp,0)
  assert.ok(A.validArmory(s))
})

test('seeded gear stream survives a full JSON reload between rooms',()=>{
  const left = A.createArmory(0)
  let right = A.createArmory(0)
  for (let room=1;room<=36;room++) {
    const key = 1+(room-1)%12
    const reward = roomReward(left,key)
    assert.deepEqual(roomReward(right,key),reward)
    const id = reward.items[0].id
    A.equip(left,id)
    A.equip(right,id)
    assert.equal(A.reforge(left,id),A.reforge(right,id))
    right = restore(right)
    assert.deepEqual(right,left)
    assert.ok(A.validArmory(right))
  }
  assert.notDeepEqual(A.grant(A.createArmory(1)),A.grant(A.createArmory(2)))
})

test('unforced drops rotate across the five slots, with bounded rarity droughts',()=>{
  for (let seed=0;seed<12;seed++) {
    const s = A.createArmory(seed)
    let streak=0
    for (let batch=0;batch<20;batch++) {
      const items = event(s,{drops:5}).items
      assert.deepEqual(new Set(items.map(i=>i.slot)),new Set(A.SLOTS))
      for (const item of items) {
        const worn = A.equipped(s,item.slot)
        assert.ok(item.key!==worn.key || item.rarity>worn.rarity)
        A.equip(s,item.id)
        streak = item.rarity>=2 ? 0 : streak+1
        assert.ok(streak<8)
        assert.equal(!!item.affix,item.rarity!==0)
      }
    }
    assert.ok(A.validArmory(s))
  }
})

test('the active weapon family gets extra weight while all three still drop',()=>{
  for (const weapon of [0,1,2]) {
    const s = A.createArmory(83)
    A.equip(s,weapon+1)
    const counts = [0,0,0]
    for (let i=0;i<4;i++) {
      for (const item of event(s,{slot:'weapon',drops:125}).items) counts[item.weapon]++
      A.salvageBulk(s,3)
    }
    assert.ok(counts.every(n=>n>80))
    assert.ok(counts[weapon]>215 && counts[weapon]<285)
  }
})

test('forced chests, min rarity and silver events respect the saved deck',()=>{
  const s = A.createArmory(42)
  const before = restore(s)
  assert.deepEqual(event(s,{silver:42}),
    {xp:0,silver:42,levels:0,items:[],runes:[],autoSalvaged:[]})
  assert.deepEqual(s,{...before,silver:42})
  const deck = restore(s.deck)
  const forced = event(s,{slot:'weapon',minRarity:3,drops:4})
  assert.ok(forced.items.every(i=>i.rarity===3 && i.slot==='weapon'))
  A.grant(s,{boss:'widow',slot:'helm'})
  assert.deepEqual(s.deck,deck)
  assert.equal(s.bossPity.widow,0)
  const endless = restore(s)
  assert.deepEqual(roomReward(s,11).silver+2,A.grant(endless,{room:2000}).silver)
})

test('each boss has its own charged drop and only the equipped Vestige applies',()=>{
  const s = A.createArmory(99)
  const charms = bosses.map(b=>bossVestige(s,b))
  event(s,{silver:300})
  for (const [i,item] of charms.entries()) {
    const before = restore(s)
    const preview = A.stats(s,item)
    assert.deepEqual(s,before)
    assert.equal(item.perk,i+9)
    assert.equal(preview.perks,1<<(i+9))
    assert.ok(A.equip(s,item.id))
    assert.deepEqual(A.stats(s),preview)
    const oldAffix = item.affix.name
    assert.ok(A.reforge(s,item.id))
    assert.notEqual(item.affix.name,oldAffix)
    assert.equal(A.stats(s).perks,1<<(i+9))
    assert.ok(A.validArmory(s))
  }
  assert.ok(A.equip(s,7))
  A.salvageBulk(s,4)
  assert.deepEqual(s.bag.filter(i=>!i.starter),charms)
})

test('per-slot forge previews always match after payment and persist on swap',()=>{
  const s = A.createArmory()
  event(s,{silver:100000})
  for (const slot of A.SLOTS) {
    let previous = 0
    for (let n=0;n<A.MAX_FORGE;n++) {
      const cost = A.upgradeCost(s,slot), before = s.silver
      const preview = A.forgeStats(s,slot,1)
      assert.ok(cost>previous)
      assert.notDeepEqual(A.forgeStats(s,slot),preview)
      assert.ok(A.upgrade(s,slot))
      assert.equal(s.silver,before-cost)
      assert.deepEqual(A.forgeStats(s,slot),preview)
      previous = cost
    }
    assert.equal(A.upgradeCost(s,slot),null)
    expectReject(s,()=>A.upgrade(s,slot))
    const max = A.forgeStats(s,slot)
    A.equip(s,event(s,{drops:1,slot}).items[0].id)
    assert.deepEqual(A.forgeStats(s,slot),max)
  }
  assert.ok(A.validArmory(s))
})

test('reforge changes just the prefix, charges once and honors locks',()=>{
  const s = A.createArmory(117)
  const item = event(s,{drops:1,minRarity:2}).items[0]
  const cost = A.reforgeCost(s,item.id)
  const original = restore(item)
  expectReject(s,()=>A.reforge(s,item.id))
  event(s,{silver:cost})
  assert.ok(A.toggleLock(s,item.id))
  assert.equal(A.reforgeCost(s,item.id),null)
  expectReject(s,()=>A.reforge(s,item.id))
  assert.ok(A.toggleLock(s,item.id))
  assert.ok(A.reforge(s,item.id))
  assert.notEqual(item.affix.name,original.affix.name)
  assert.deepEqual({...item,stats:original.stats,affix:original.affix},original)
  assert.equal(s.silver,0)
  assert.ok(A.validArmory(s))
})

test('salvage protects equipped items, locked items and all starters',()=>{
  const s = A.createArmory(136)
  const [worn,locked,other,...rest] = event(s,{drops:30,slot:'chest'}).items
  A.toggleLock(s,locked.id)
  A.equip(s,worn.id)
  expectReject(s,()=>A.salvage(s,worn.id))
  expectReject(s,()=>A.salvage(s,locked.id))
  assert.equal(A.salvage(s,other.id),A.salvageValue(other))
  assert.equal(A.salvageBulk(s),rest.filter(i=>i.rarity<=1).reduce((v,i)=>v+A.salvageValue(i),0))
  assert.equal(A.salvageBulk(s,3),rest.filter(i=>i.rarity>=2).reduce((v,i)=>v+A.salvageValue(i),0))
  assert.equal(A.salvageBulk(s),0)
  assert.equal(s.bag.length,9)
  assert.ok(s.bag.includes(worn) && s.bag.includes(locked))
  assert.ok(A.validArmory(s))
})

test('full inventory keeps missing Vestiges and auto-melts only new drops',()=>{
  const s = A.createArmory(21)
  event(s,{drops:A.MAX_BAG-s.bag.length})
  const full = restore(s.bag)
  const result = event(s,{drops:8,minRarity:1})
  assert.deepEqual(result.items,[])
  assert.equal(result.autoSalvaged.length,8)
  assert.equal(result.silver,result.autoSalvaged.reduce((v,i)=>v+A.salvageValue(i),0))
  assert.equal(s.silver,result.silver)
  for (const boss of bosses) {
    const item = bossVestige(s,boss)
    assert.ok(s.bag.includes(item))
    const duplicate = bossVestige(s,boss)
    assert.ok(!s.bag.includes(duplicate))
    assert.ok(A.validArmory(s))
  }
  assert.equal(s.bag.length,A.MAX_BAG+3)
  assert.deepEqual(s.bag.slice(0,A.MAX_BAG),full)
  const old = s.bag.at(-1)
  assert.equal(A.salvage(s,old.id),A.salvageValue(old))
  assert.ok(s.bag.includes(bossVestige(s,old.key)))
  assert.ok(A.validArmory(restore(s)))
})

test('rune resonance, rank thresholds and moves do not duplicate bonuses',()=>{
  const s = A.createArmory()
  assert.equal(A.runeRank(s,'tide'),1)
  assert.deepEqual(A.runeStats(s,'tide','charm'),{focus:8})
  assert.equal(A.runeRank(s,'wing'),0)
  expectReject(s,()=>A.socket(s,'boots','wing'))
  assert.ok(A.socket(s,'charm','tide'))
  assert.equal(A.stats(s).focus,8)
  assert.ok(A.socket(s,'weapon','tide'))
  assert.equal(s.slots.charm.rune,null)
  assert.equal(A.stats(s).focus,4)
  assert.ok(A.socket(s,'weapon',null))
  assert.equal(A.stats(s).focus,0)
  for (let copy=1;copy<=149;copy++) {
    const {runes:[id]} = event(s,{runes:1})
    assert.equal(A.runeRank(s,id),A.RUNE_THRESHOLDS.filter(n=>n<=s.runes[id]).length)
  }
  for (const {id} of A.RUNES) assert.equal(A.runeRank(s,id),4)
  assert.deepEqual(event(s,{runes:3}).runes,[])
  assert.equal(s.silver,72)
  assert.ok(A.validArmory(s))
})

test('talent prerequisites, either route to each keystone, free respec and bit 0',()=>{
  const s = A.createArmory()
  expectReject(s,()=>A.learn(s,'sun'))
  assert.ok(A.learn(s,'anvil'))
  expectReject(s,()=>A.learn(s,'anvil'))
  expectReject(s,()=>A.learn(s,'tempo'))
  roomReward(s,1)
  assert.ok(A.learn(s,'tempo'))
  assert.equal(A.stats(s).perks,1)
  event(s,{xp:1e6})
  assert.ok(A.respec(s))
  for (const path of [0,1,2]) {
    const nodes = A.TALENTS.filter(t=>t.path===path)
    for (const branch of [1,2]) {
      for (const i of [0,branch,branch+2,5]) assert.ok(A.learn(s,nodes[i].id))
      assert.equal(A.points(s),A.MAX_LEVEL-7)
      assert.ok(A.stats(s).perks & (1<<nodes[5].perk))
      assert.ok(A.validArmory(s))
      A.respec(s)
    }
    for (const node of nodes) assert.ok(A.learn(s,node.id))
    assert.equal(A.points(s),A.MAX_LEVEL-10)
    A.respec(s)
  }
  assert.equal(A.stats(s).perks,0)
  assert.deepEqual(A.stats(s),A.stats(A.createArmory()))
})

test('invalid commands are atomic and never advance random streams',()=>{
  const s = A.createArmory(74)
  for (const invalid of [null,[],42,{xp:-1},{silver:Infinity},{boss:'troll'},{minRarity:4},
      {slot:'__proto__'},{runes:257},{room:0},{drops:NaN},{drops:1.5}]) {
    expectReject(s,()=>A.grant(s,invalid))
  }
  expectReject(s,()=>A.learn(s,'constructor'))
  expectReject(s,()=>A.upgrade(s,'toString'))
  expectReject(s,()=>A.socket(s,'tide','tide'))
  expectReject(s,()=>A.toggleLock(s,888))
  expectReject(s,()=>A.equip(s,555))
  expectReject(s,()=>A.salvageBulk(s,-1))
})

test('invalid imported profiles are rejected without touching them',()=>{
  const source = A.createArmory()
  const drop = event(source,{drops:1,minRarity:1}).items[0]
  assert.equal(source.bag.at(-1),drop)
  for (const mutate of [
    s=>delete s.slots, s=>s.level=0, s=>s.xp=A.xpNext(s), s=>s.silver=-1,
    s=>s.rng=2**32, s=>s.nextId=drop.id, s=>s.talents=['anvil','tempo'],
    s=>s.talents=['glass'], s=>s.talents=['constructor'], s=>s.pity=8,
    s=>s.bag.shift(), s=>s.bag.push(s.bag[0]), s=>s.bag[0].starter=false,
    s=>s.bag.at(-1).name='<script>', s=>s.bag.at(-1).stats.damage=1e7,
    s=>s.bag.at(-1).affix.name='Unknown', s=>s.bag.at(-1).affix.stats={},
    s=>s.bag.at(-1).perk=10, s=>s.bag.at(-1).rarity=4,
    s=>s.slots.helm.id=2, s=>s.slots.weapon.rank=A.MAX_FORGE+1,
    s=>s.slots.weapon.rune='song', s=>s.slots.weapon.rune=s.slots.helm.rune='tide',
    s=>s.runes.tide=0, s=>s.runes.tide={toString:null}, s=>s.runes.comet=16, s=>s.deck=['chest','chest'],
    s=>s.bossPity.abbot=3
  ]) {
    const state = restore(source)
    mutate(state)
    const before = restore(state)
    assert.equal(A.validArmory(state),false,String(mutate))
    assert.deepEqual(state,before)
  }
  for (const bad of [undefined,null,{},[],0,'']) assert.equal(A.validArmory(bad),false)
})
