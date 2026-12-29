// Run after npm run build. All observations come from the actual release
// module, through the same engine adapter used by the game in the browser.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as A from '../web/armory.js'
import * as C from '../web/classes.js'
import * as D from '../web/descent.js'
import {Engine,KEY,TICK} from '../web/engine.js'
import {validSave} from '../web/save.js'

const path=new URL('../target/wasm32-unknown-unknown/release/vesperfall.wasm',import.meta.url)
const engine=await Engine.load(await readFile(path))
const near=(actual,expected,epsilon=.001)=>assert.ok(
  Math.abs(actual-expected)<=epsilon,`Observed ${actual}, expected ${expected} ± ${epsilon}`)
function start(stats,{target,seed=1,hp,focus=0}={}){
  const spawns=target?[{kind:target,x:0,z:-2}]:[]
  return engine.room({seed,rx:16,rz:16,startZ:0,delay:0,pillars:[],spawns},stats,hp,focus,2)
}
function tick(buttons=0,mz=0){
  engine.tick({mx:0,mz,dx:0,dz:-1,buttons})
  return engine.read()
}
function strike(stats,seed=1,echo=false){
  const d=start(stats,{seed,target:'dummy',focus:echo?100:0})
  for(let t=0;t<180;t++){
    tick(t===0?(echo?KEY.echo:KEY.light):0)
    const hit=d.events.find(e=>e.type==='damage')
    if(hit){
      assert.equal(hit.b,echo?3:0)
      return {damage:hit.a,critical:hit.c,ticks:t+1,focus:d.focus,
        stagger:d.foes[0].maxPoise-d.foes[0].poise}
    }
  }
  assert.fail('No first strike landed')
}
function guard(stats,blockAt=Infinity){
  const d=start(stats,{target:'guard',seed:1234567})
  for(let t=0;t<450;t++){
    tick(t>=blockAt?KEY.guard:0)
    const hit=d.events.find(e=>['hurt','parry','block'].includes(e.type))
    if(hit)return {result:hit.type,t,damage:d.hero.max-d.hero.hp}
  }
  assert.fail('Guard never swung')
}
function roll(stats){
  const d=start(stats),max=d.stamina
  tick(KEY.dodge)
  assert.equal(d.hero.action,'dodge')
  const cost=max-d.stamina
  for(let i=0;i<90&&d.stamina===max-cost;i++)tick()
  assert.ok(d.stamina>max-cost)
  const before=d.stamina
  for(let i=0;i<30;i++)tick()
  return {max,cost,regen:(d.stamina-before)/(30*TICK)}
}
function criticalRate(stats){
  // Sweep fixed seeds in pairs so a different attack cadence never changes
  // which random roll a character is tested against.
  const count=1024
  let crits=0
  for(let seed=1;seed<=count;seed++)crits+=strike(stats,seed).critical
  return 100*crits/count
}
for(const [role,{name}] of C.ROLES.entries()){
  const save=D.newSave(32)
  if(role)assert.ok(C.switchRole(save,role))
  const a=save.armory
  A.grant(a,{xp:1e6,drops:0,runes:0,silver:0})
  const build=(skill,ranks=A.MAX_RANK)=>{
    A.refundSkills(a)
    for(let n=0;n<ranks;n++)assert.ok(A.train(a,skill))
    return D.sheet(save)
  }
  const base=D.sheet(save),hit=strike(base)
  const force=strike(build('strength'))
  assert.equal(force.critical,0)
  assert.equal(hit.critical,0)
  assert.ok(force.damage>hit.damage)
  near(force.stagger,hit.stagger*1.15)

  const defense=build('defense'),blow=guard(base)
  assert.ok(guard(defense).damage<blow.damage)
  // Guard 200 ms early. With rank 10 the perfect parry window grows from
  // 195 to 215 ms, so the exact same input should now yield a counter.
  const early=blow.t-Math.round(.2/TICK)
  assert.equal(guard(base,early).result,'block')
  assert.equal(guard(defense,early).result,'parry')

  const normal=roll(base)
  for(let n=1;n<=A.MAX_RANK;n++){
    const vitality=build('vitality',n)
    const d=start(vitality,{hp:1})
    assert.equal(d.hero.max,base.hp+3*n)
    tick(KEY.drink)
    for(let i=0;i<120&&d.flasks===2;i++)tick()
    assert.equal(d.flasks,1)
    assert.equal(d.hero.hp-1,base.flask+n)

    const speed=build('speed',n)
    const moving=start(speed)
    for(let i=0;i<90;i++)tick(0,-1)
    near(moving.hero.speed,base.speed+.08*n)
    near(roll(speed).cost,normal.cost*(1-.01*n))
    const endurance=roll(build('endurance',n))
    assert.equal(endurance.max,normal.max+3*n)
    near(endurance.regen,base.regen+.6*n)
    const spirit=build('spirit',n)
    near(strike(spirit).focus,hit.focus*(1+.02*n))
    // Without recorded attacks an Echo has a 1.25x opening swing and
    // replays it at 86% power. Rounding occurs after Spirit scales the hit.
    assert.equal(strike(spirit,1,true).damage,Math.round(base.damage*1.25*.86*(1+.03*n)))
  }

  const dex=build('dexterity')
  assert.ok(strike(dex).ticks<hit.ticks)
  near(criticalRate(base),base.crit,.25)
  near(criticalRate(dex),base.crit+10,.25)
  assert.ok(A.refundSkills(a))
  assert.deepEqual(strike(D.sheet(save)),hit)
  console.log(`${name}: seven attributes, both effects and refund verified`)
}

// Stack real, reforged items with the Paladin's armor talent, the Sanctum
// set and Ivory Shell. This reaches the final combat cap at rank 9. Rank 10
// still contributes to the parry window and must never push DR above 60%.
const tank=D.newSave(32)
assert.ok(C.switchRole(tank,1))
const arm=tank.armory
A.grant(arm,{xp:1e6,silver:1e6,drops:120,runes:0,minRarity:3})
for(const key of ['w1','h1','c2','b5','t0']){
  const item=arm.bag.find(it=>it.key===key)
  assert.ok(item)
  for(let i=0;i<100&&item.affix.name!=='Riveted';i++)assert.ok(A.reforge(arm,item.id))
  assert.equal(item.affix.name,'Riveted')
  assert.ok(A.equip(arm,item.id))
}
for(let i=0;i<A.MAX_FORGE;i++)assert.ok(A.upgrade(arm,'chest'))
assert.ok(A.learn(arm,'stone')&&A.learn(arm,'iron')&&C.chooseTalent(tank,0,1))
D.createRun(tank,25)
tank.run.relics.push('shell')
for(let rank=0;rank<=10;rank++){
  if(rank)assert.ok(A.train(arm,'defense'))
  assert.ok(validSave(tank))
  const stats=D.sheet(tank)
  assert.equal(stats.armor,Math.min(60,51+rank))
  assert.equal(stats.parry,29+2*rank)
  // Exactly 100 incoming damage makes one percentage point observable,
  // even though normal attacks resolve to the nearest whole HP.
  const d=start(stats)
  engine.wasm.hazard(0,0,0,1,100,TICK)
  tick()
  assert.equal(d.hero.max-d.hero.hp,100-stats.armor)
}
console.log('Paladin full armor, set, talent and relic stack verified through the 60% cap')
