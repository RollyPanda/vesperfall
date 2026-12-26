// Headless playtest of the release combat build, game loop and progression.
// Node >=22.15. Run from the project root with node tests/descent-bots.mjs.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {registerHooks} from 'node:module'
import {parseArgs} from 'node:util'
import * as D from '../web/descent.js'
import * as A from '../web/armory.js'
import {Engine, KEY, TICK} from '../web/engine.js'
import {validSave} from '../web/save.js'

const wasm = await readFile(new URL('../target/wasm32-unknown-unknown/release/vesperfall.wasm',import.meta.url))
const engine = await Engine.load(wasm)
// Bypass browser-only imports and the bundler's WASM import. Instantiate the
// production Game prototype without constructing a renderer, UI or storage.
const hooks = registerHooks({
  resolve(name,context,next) {
    if (context.parentURL?.endsWith('/web/game.js') && /(?:\.wasm|\/(?:view|audio|interface|controls)\.js)$/.test(name)) {
      return {shortCircuit:true,url:'data:text/javascript,export default null;export class GameView{};export class Interface{};export class Controls{};export function createAudio(){}'}
    }
    return next(name,context)
  }
})
const {Game} = await import('../web/game.js')
hooks.deregister()
globalThis.requestAnimationFrame = callback=>queueMicrotask(callback)
const noop=()=>{}
function headless(save) {
  return Object.assign(Object.create(Game.prototype), {
    save,enginePromise:Promise.resolve(engine),stack:[],input:{release:noop},
    vault:{store(s){assert.ok(validSave(s),'invalid checkpoint');return true}},
    view:{resize:noop,enter:noop,draw:noop,clear:noop,outfit:noop,direction:()=>({x:0,z:-1}),
      fx:{ring:noop,sparks:{burst:noop}}},
    audio:{scene:noop,sfx:noop},
    ui:{show:noop,status:noop,clear:noop,notify:noop,arrival:noop,error:(msg,e)=>{throw e||Error(msg)}}
  })
}

function upgrade(arm,weapon) {
  for (const item of arm.bag) {
    if(item.slot==='weapon' && item.weapon!==weapon)continue
    const worn=A.equipped(arm,item.slot)
    if(!item.starter && (worn.starter || item.rarity>worn.rarity))A.equip(arm,item.id)
  }
  A.salvageBulk(arm,3)
  for(const id of ['anvil','glass','pursuit','stone','iron','vessel','vow','tempo','sentence','drift','mist','quake']) {
    if(!arm.talents.includes(id) && !A.learn(arm,id))break
  }
  for(const {slot,id} of A.RUNES) {
    if(A.runeRank(arm,id)>A.runeRank(arm,arm.slots[slot].rune))A.socket(arm,slot,id)
  }
  while(A.upgrade(arm,A.SLOTS.reduce((a,b)=>arm.slots[a].rank<=arm.slots[b].rank?a:b))){}
  return true
}

const relicOrder='thirst bold dagger shell wind star purity rose glass storm burn ink frost pike twin quiet aegis rosewood pulse ice foot iron'.split(' ')
function collect(g,style,weapon) {
  const {run:r}=g,p=r.pending
  assert.ok(r.claimed&&p)
  const offered = [...p.offered]
  if(style!=='light')offered.sort((a,b)=>relicOrder.indexOf(a)-relicOrder.indexOf(b))
  if(offered.length)assert.ok(g.pickRelic(offered[0]))
  if(style!=='light' && r.type==='trader')g.trade(r.hp<g.stats.hp*.75?'elixir':'cache')
  if(style!=='light' && r.type==='shrine' && offered.length>1 && r.hp>g.stats.hp*.82 && relicOrder.indexOf(offered[1])<9)assert.ok(g.pickRelic(offered[1]))
  g.finish()
  if(style!=='light')assert.ok(g.modify(arm=>upgrade(arm,weapon)))
  assert.equal(r.pending,null)
}

// Pursue the nearest target with lock-on. Sidestep close pillars blocking
// the path to avoid getting stuck on a column while chasing ranged enemies.
function approach(h,target,room) {
  const dist=D.distance(h,target)||1
  const dx=(target.x-h.x)/dist,dz=(target.z-h.z)/dist
  let mx=dx,mz=dz
  for(const o of room.pillars) {
    const x=o.x-h.x,z=o.z-h.z,along=x*dx+z*dz,side=z*dx-x*dz
    if(along>0 && along<Math.min(3,dist) && Math.abs(side)<o.r+.45){
      const sign=side<0?-1:1
      mx=dz*sign;mz=-dx*sign;break
    }
  }
  return {mx,mz,dx,dz,buttons:0,lock:target.id}
}

// Timings are estimated from the visible telegraph, polled at each decision.
// Simulated players miss some cues and vary the lead on each reaction.
const styles={
  light:   {interval:12},
  build:   {interval:12},
  active:  {interval:12,skills:true},
  react:   {interval:12,skills:true,notice:.60,jitter:.11},
  veteran: {interval:7,skills:true,notice:.90,jitter:.06}
}
function defense(d,i,style,rng) {
  const h=d.hero
  if(!style.notice || d.invul>.12 || d.stamina<2)return
  const lead=.18+(rng()-.5)*2*style.jitter
  const zone=d.zones.some(z=>[0,1,5,6].includes(z.kind) && z.time<lead+.09 && D.distance(z,h)<z.r+.5)
  const shot=d.shots.some(s=>{
    if([2,3,4].includes(s.kind))return false // wave, needle, reflected
    const x=h.x-s.x,z=h.z-s.z,along=x*s.dx+z*s.dz
    return along>0 && along<s.speed*lead+s.r+.4 && Math.abs(x*s.dz-z*s.dx)<s.r+.75
  })
  const attacker=d.foes.find(f=>{
    if(f.action!=='windup'||!f.phase||f.hp<=0||D.distance(h,f)>f.range+.7)return false
    if(['summon','rain','siphon'].includes(f.pattern))return false
    if(['arrow','fan','spiral','orbs'].includes(f.pattern)&&D.distance(h,f)>3)return false
    return f.elapsed*(1/f.phase-1)<lead
  })
  if(!(zone||attacker||shot) || rng()>style.notice)return
  const roll=zone || d.guardLock>0 || ['cleave','nova'].includes(attacker?.pattern)
  if(roll && !d.roll && d.stamina>=23)return {...i,mx:-i.dz,mz:i.dx,buttons:KEY.dodge}
  if(!zone)return {...i,lock:attacker?.id??i.lock,mx:0,mz:0,buttons:KEY.guard}
}

function decide(g,style,rng) {
  const d=g.data,h=d.hero
  const active=styles[style].skills
  const targets=d.foes.filter(f=>f.hp>0&&(f.enemy||f.kind==='beacon'))
  const score=f=>D.distance(h,f)-(active&&f.kind==='beacon'?7:0)
  const f=targets.sort((a,b)=>score(a)-score(b))[0]
  if(!f)return {mx:0,mz:0,dx:0,dz:-1,buttons:0}
  const i=approach(h,f,g.room)
  const defend=defense(d,i,styles[style],rng)
  if(defend)return defend
  const gap=D.distance(h,f)-f.r
  if(style==='light')i.buttons=KEY.light
  else if(d.flasks && h.hp<h.max*.53)i.buttons=KEY.drink
  else if(active && d.focus>=99.99 && !d.ghost && gap<7)i.buttons=KEY.echo
  else if(active && !d.leap && gap<9 && d.stamina>=18)i.buttons=KEY.leap
  else if(active && !d.skill && gap<4 && d.stamina>=20)i.buttons=KEY.skill
  else if(styles[style].notice && h.action==='charge' && d.charge<.9)i.buttons=KEY.heavy
  else if(styles[style].notice && f.action==='stagger' && f.phase<.45 && gap<3.5 && d.stamina>=40 && h.action!=='charge')i.buttons=KEY.heavy
  else if(gap<3.4)i.buttons=KEY.light
  return i
}

async function run(seed,mode,style,oaths=[],weapon=0,save=D.newSave(seed)) {
  save.settings.mode=mode
  const g=headless(save),route=D.random(D.hash(seed,'player')),rng=D.random(D.hash(seed,'reaction'))
  if(A.equipped(save.armory,'weapon').weapon!==weapon) {
    assert.ok(A.equip(save.armory,save.armory.bag.find(it=>it.weapon===weapon).id))
  }
  if(style!=='light')upgrade(save.armory,weapon)
  await g.newRun({seed,oaths})
  const battles=[]
  for(;;){
    const {room,run:r}=g
    const b={depth:r.depth,type:r.type,boss:room.boss,hpStart:r.hp,flasksStart:r.flasks,baseDamage:g.stats.damage,
      hurt:0,hits:0,parry:0,block:0,evade:0,echo:0,skill:0,phase:0,dodge:0,heavy:0,shatter:0,bossMoves:[]}
    let i,lastBossAction,lastContact=0
    for(let tick=0;!r.claimed&&!g.stage.dead;tick++) {
      if(tick>=90*120)throw Error(JSON.stringify({seed,mode,style,depth:r.depth,hero:g.data.hero,foes:g.data.foes.filter(f=>f.hp>0)}))
      if(g.stage.name==='puzzle' && g.stage.cue>=3 && tick%30===0){
        g.tone(room.sequence[g.stage.played.length])
        if(r.claimed)break
      }
      if(g.stage.name==='trader'){g.interact();break}
      if(tick%styles[style].interval===0){
        i=decide(g,style,rng)
        // When both sides mirror each other's sidesteps around a pillar,
        // pause the chase for 1.5s and let the opponent approach.
        if((tick-lastContact)%585>=450)i.mx=i.mz=0
      }
      g.play(TICK,i,false)
      if(room.boss) {
        // A point-blank rush can land before its "strike" effect is emitted.
        const boss=g.data.foes.find(f=>f.boss)
        if(boss.action!==lastBossAction && ['attack','cast'].includes(boss.action))b.bossMoves.push(boss.pattern)
        lastBossAction=boss.action
      }
      for(const e of g.data.events){
        if(e.type==='damage'||e.type==='hurt')lastContact=tick
        if(e.type==='hurt'){b.hurt+=e.a;b.hits++}
        else if(e.type==='swing'&&e.id===0&&Math.floor(e.c/4)===1)b.heavy++
        else if(Object.hasOwn(b,e.type))b[e.type]++
      }
    }
    b.time=g.tally.time
    b.hpAfterClear=g.data.hero.hp
    battles.push(b)
    if(g.stage.dead){
      for(let tick=0;tick<150&&g.screen==='play';tick++)g.play(TICK,i,false)
      assert.equal(g.screen,'result')
      break
    }
    b.flasksAfterClear=r.flasks
    collect(g,style,weapon)
    b.relics=[...r.relics]
    if(r.depth===12){
      assert.ok(r.won&&g.screen==='victory')
      g.retire('victory')
      break
    }
    await g.nextRoom(route()<.5?0:1)
  }
  assert.equal(save.run,null)
  const last=save.book.lastRun
  assert.equal(last.rooms,last.result==='victory'?12:last.depth-1)
  assert.equal(last.parries,battles.reduce((n,b)=>n+b.parry,0))
  assert.ok(Math.abs(last.time-battles.reduce((n,b)=>n+b.time,0))<1e-6)
  return {...last,mode,style,weapon:A.WEAPONS[weapon],level:save.armory.level,battles}
}

// Default is a small comparative suite. Supply filters to drill into one
// case or --json to inspect individual encounters. Repeats retain the armory.
const {values,positionals}=parseArgs({allowPositionals:true,options:{
  seed:{type:'string',default:'1'},mode:{type:'string'},style:{type:'string'},
  weapon:{type:'string'},oaths:{type:'string'},runs:{type:'string',default:'1'},json:{type:'boolean'}
}})
const n=Number(positionals[0]??8),start=Number(values.seed),repeat=Number(values.runs)
for(const x of [n,start,repeat])assert.ok(Number.isSafeInteger(x)&&x>0,'Expected a positive integer')
assert.ok(positionals.length<=1&&start+n*repeat-1<=0xffffffff)
const weapon=A.WEAPONS.findIndex(name=>name.toLowerCase()===(values.weapon??'sword').toLowerCase())
assert.ok(weapon>=0,'Choose sword, glaive or greatblade')
const oaths=values.oaths?values.oaths.split(','):[]
assert.ok(oaths.every(id=>D.OATHS.some(o=>o.id===id))&&oaths.length===new Set(oaths).size,'Invalid oaths')
const modes=['story','normal','nightmare']
const cases=[]
for(const mode of modes){
  for(const style of Object.keys(styles)){
    if((!values.mode||values.mode===mode)&&(!values.style||values.style===style))cases.push({mode,style,oaths})
  }
}
assert.ok(cases.length,'Unknown style or mode')
if(!values.mode&&!values.style&&!values.oaths){
  for(const style of ['active','react','veteran'])cases.push({mode:'nightmare',style,oaths:['eclipse','fury']})
}
function mean(arr,k) {
  return arr.length?+(arr.reduce((a,b)=>a+b[k],0)/arr.length).toFixed(1):null
}
const results=[],rows=[]
for(const {mode,style,oaths} of cases) {
  const profiles=Array.from({length:n},(_,j)=>D.newSave(start+j))
  for(let attempt=1;attempt<=repeat;attempt++){
    const runs=[]
    for(const [j,save] of profiles.entries()){
      const seed=start+j+(attempt-1)*n
      const result=await run(seed,mode,style,oaths,weapon,save)
      runs.push({...result,attempt})
    }
    results.push(...runs)
    const battles=runs.flatMap(r=>r.battles)
    const bosses=battles.filter(b=>b.boss)
    const victories=runs.filter(r=>r.result==='victory')
    rows.push({mode,style,oaths:oaths.join('+'),attempt,
      wins:victories.length+'/'+n,rooms:mean(runs,'rooms'),level:mean(runs,'level'),
      winSec:mean(victories,'time'),parries:mean(runs,'parries'),hits:mean(battles,'hits'),
      bossHits:mean(bosses,'hits'),bossSec:mean(bosses,'time'),
      bossMoves:mean(bosses.map(b=>b.bossMoves),'length')})
  }
}
if(values.json)console.log(JSON.stringify(results,null,2))
else {
  console.log(A.WEAPONS[weapon], '·', n, 'profiles starting at seed',start,'·',results.length,'runs')
  console.table(rows)
}
