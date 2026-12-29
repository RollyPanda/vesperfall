// Seeded encounter graph. Scenery, offers, the combat RNG and the armory all use
// independent streams. A graphics setting or a long pause can't change loot.
import * as A from './armory.js'
import * as C from './classes.js'
import {MODES,affliction} from './peril.js'

export function random(seed){
  let s=seed|0
  return function(){
    s=s+0x6D2B79F5|0
    let x=Math.imul(s^s>>>15,1|s)
    x=x+Math.imul(x^x>>>7,61|x)^x
    return ((x^x>>>14)>>>0)/4294967296
  }
}
export function hash(...values){
  let h=0x811c9dc5
  for(const c of values.join('/'))h=Math.imul(h^c.charCodeAt(0),0x1000193)
  return (h>>>0)||1
}
export function pick(r,a){return a[Math.floor(r()*a.length)]}
export function shuffled(r,items){
  const a=items.slice()
  for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
  return a
}
export const BIOMES=['Moonfall Cloister','The Verdigris Choir','Cinder Reliquary','Astral Court']
export const BOSSES=['abbot','widow','regent']
export const ENEMIES={
  revenant:['The Unquiet Echo','A shape left by a previous defeat. It borrows your weapon and follows your last moves. At half health, escape the quake and watch the order reverse.'],
  guard:['Vigil Knight','The old guard still keeps the same watch. Parry the flash of steel or slip behind the sword.'],
  hound:['Rift Hound','A hungry shape sewn from broken cloaks. Step across its charge after the line stops turning.'],
  archer:['Vow Archer','Its arrows break on pillars. Aim your guard and parry to redirect the arrow.'],
  maul:['Bell Keeper','Break its posture with heavy blows. Dodge the full ring of a ground slam.'],
  seer:['Censer Seer','Keeps a safe distance and calls down stars. Close the gap with a leap.'],
  duelist:['Hushblade','A quick slash follows its lunge. Save a little stamina to guard on landing.'],
  abbot:['Iolan, the Bell Abbot','He hollowed out the great bell to bury the choir. Clear his shockwave at half health, then watch the ground.'],
  widow:['Naera, Widow of Glass','Her daughters sing inside the reliquary walls. Cross the spiral from a distance and turn the hunters against her.'],
  regent:['Veyr, the Last Regent','A thousand oaths bind the crown to an empty throne. His wide violet sweep cuts through guards. A broken stance gives you a moment to spend everything.'],
  urn:['Emberglass','A sword stroke will detonate the sealed fire, damaging only enemies.'],
  beacon:['Wardstone','The tether shields every foe from 45% of your damage. Smash the stone for health and focus.'],
  dummy:['Practice Effigy','An enchanted suit of armor that repairs itself between blows.']
}
export const ROUTES={
  entry:{name:'The First Seal',icon:'blade',label:'Cross the cloister',desc:'Clear the outer court and find a way inside.',color:'#8eddd9'},
  hunt:{name:'The Watch',icon:'blade',label:'Defeat the sentinels',desc:'A patrol carrying silver and equipment.',color:'#80d4e4'},
  horde:{name:'War Choir',icon:'crossed',label:'Survive the waves',desc:'Two waves of invaders. Earn extra experience and a second item.',color:'#f6a376'},
  elite:{name:'The Duel',icon:'crown',label:'Slay the champion',desc:'An elite carries a piece of Rare or better gear.',color:'#ffac66'},
  shrine:{name:'Blood Altar',icon:'heart',label:'Silence the altar guard',desc:'A blood offering can buy a second relic.',color:'#f68a98'},
  vault:{name:'Star Vault',icon:'star',label:'Open the sealed vault',desc:'Read the chimes to earn extra silver and a rune.',color:'#f6d486'},
  meteor:{name:'Starfall',icon:'comet',label:'Survive the falling stars',desc:'Unstable ground protects two powerful runes.',color:'#c6a0ff'},
  ward:{name:'Chain Chapel',icon:'gem',label:'Break the wardstone',desc:'Break the stone that shields the patrol. Receive a guaranteed rune.',color:'#82ecd5'},
  trader:{name:'Wayside Forge',icon:'anvil',label:'Meet the wandering smith',desc:'A quiet stop with a free repair and a choice of trades.',color:'#a1e7ac'},
  boss:{name:'Sovereign',icon:'crown',label:'Defeat the sovereign',desc:'A sovereign holds the next seal. Victory restores your flasks.',color:'#ffc774'},
  practice:{name:'The Rehearsal',icon:'blade',label:'Practice your technique',desc:'Face an effigy or summon a sparring partner.',color:'#80d4e4'},
}
export const CHAMBERS=[
  ['Steps of the Unsworn','The First Bell','Gloaming Walk','Chapel of Iron','The Crescent Stair','Nightjar Promenade'],
  ['The Sunken Aisle','Lily Court','Thornbound Walk','The Root Chapel','The Quiet Orchard','Choir of Rain'],
  ['The Crucible','Ashen Nave','Kiln of Saints','Bridge of Coals','The Ember Stair','Gilded Smokehouse'],
  ['Court of Mirrors','The Shattered Orrery','Meridian Walk','The Moonless Nave','Spindle of Night','The Crownless Seat']
]
export const BOSS_ROOMS=['The Hollow Belfry','The Glass Cathedral','Throne of the Eclipse']
export const OATHS=[
  {id:'iron',name:'Iron Silence',desc:'Begin each act with one flask.',reward:15},
  {id:'haste',name:'Quickening',desc:'Enemies act 18% faster.',reward:20},
  {id:'fury',name:'Unforgiven',desc:'Enemies hit 35% harder.',reward:25},
  {id:'eclipse',name:'Black Sun',desc:'Every battle has an extra elite.',reward:40},
]
export const DYES=[
  ['Oathred','#b81932','Your first oath.'],
  ['Sea Glass','#139f96','Defeat the Bell Abbot.'],
  ['Wisteria','#8742c9','Defeat the Widow of Glass.'],
  ['Kingsgold','#de9328','Defeat the Last Regent.'],
  ['Frost','#dfedff','Parry 25 blows.'],
  ['Raven','#17162a','Win a descent with at least two oaths.'],
  ['Night Orchid','#e242bc','Defeat your Unquiet Echo.']
]
// Run relics are additive with other relics, after permanent stat caps.
// Perks 0–11 live in the armory. 12–24 are implemented by the Rust arena.
export const RELICS=[
  ['storm','Storm Thread','bolt','Every third hit arcs to a second target within 6.5 m.',12],
  ['burn','Kilnheart','flame','Heavy blows and leaps ignite enemies for three seconds.',13],
  ['ice','Winter Vow','snow','Perfect parries slow nearby enemies for three seconds.',14],
  ['quiet','Quiet Knife','dodge','Dodge through a hit to trigger a blast and ready a riposte.',15],
  ['rose','Bloodrose','heart','Recover 3 health for each enemy killed.',16],
  ['twin','Twin Moons','echo','Every Echo swing throws a piercing blade of light.',17],
  ['pulse','Last Pulse','focus','Gain 80% more focus while below half health.',19],
  ['frost','Frost Bell','leap','Leap slams slow victims for three seconds.',20],
  ['iron','Iron Lung','shield','Landing a heavy attack restores 18 stamina.',21],
  ['pike','Penumbral Edge','glaive','Deal 28% more damage with melee hits beyond 2.9 m or bow shots beyond 9 m.',22],
  ['foot','Featherstep','dodge','Your first roll every 2.4 seconds can chain instantly.',23],
  ['glass','Broken Cathedral','gem','Enemies explode on death for 135% base damage.',24],
  ['dagger','Ichor Fang','blade','+13% crit chance and +22% crit damage.',null,{crit:13,critDamage:22}],
  ['shell','Ivory Shell','helm','+20 maximum health and +6% damage reduction.',null,{hp:20,armor:6}],
  ['star','Falling Star','comet','+60% leap damage and +22% posture damage.',null,{leap:60,stagger:22}],
  ['ink','Black Ink','echo','+45% Echo damage and +25% focus gain.',null,{echo:45,focus:25}],
  ['wind','Tailwind','boot','+14% attack speed and +0.5 m/s movement.',null,{haste:14,speed:0.5}],
  ['thirst','The Red Book','book','Heal for 2% of damage dealt. Flasks heal 10 more.',null,{lifesteal:2,flask:10}],
  ['aegis','Last Rampart','shield','+48 ms perfect parry window. Return 28% damage on a hit.',null,{parry:48,thorns:28}],
  ['bold','King’s Bargain','crown','+10 damage at the cost of 15 maximum health.',null,{damage:10,hp:-15}],
  ['purity','Wellwater','flask','Refill your flasks and carry an extra one each act.',null,null],
  ['rosewood','Redwood','tree','+25 stamina and +7 stamina per second.',null,{stamina:25,regen:7}]
].map(([id,name,icon,desc,perk,stats])=>({id,name,icon,desc,perk,stats}))
export const relic=id=>RELICS.find(r=>r.id===id)
export const WEAPON_ARTS=[
  ['Crosswind','Spin through nearby enemies. The cut repeats after a heartbeat.','wind'],
  ['Star Needle','Lunge and mark enemies for six seconds. Marked foes take 30% more damage.','glaive'],
  ['Earthsplitter','Slam the greatblade down for massive posture damage.','hammer']
]
export const MASTER_ARTS=[
  ['Starstep','Blink up to 4.8 m through enemies. A delayed blast hits where you started.','comet'],
  ['Prism Fan','Mark nearby enemies for six seconds. Fan out five piercing waves.','star'],
  ['Faultline','Stagger enemies up close. Four eruptions race ahead in a line.','flame']
]
export const MASTERY=[0,12,40,100,220,420]
export function weaponRank(kills){return MASTERY.filter(n=>kills>=n).length-1}
export const maxFlasks=run=>2+Number(run.relics.includes('purity'))-Number(run.oaths.includes('iron'))
export const cycleOf=depth=>1+(depth-1)%12
export const biomeOf=depth=>Math.floor((cycleOf(depth)-1)/3)
export const bossOf=depth=>depth%4===0?BOSSES[cycleOf(depth)/4-1]:null
export const rewardBonus=run=>OATHS.reduce((a,o)=>a+(run.oaths.includes(o.id)?o.reward:0),0)
// Arts are chosen per weapon class, independent of the equipped item.
// A temporary training loadout can try locked techniques without saving them.
export const masteryCount=(save,w)=>C.roleOf(save)?C.kills(save):save.book.mastery[w]
export const skilled=(save,w)=>masteryCount(save,w)>=MASTERY[1]
export function artChoice(save,w,trial){
  const slot=C.roleOf(save)?0:w
  if(trial)return trial[slot]===1?1:0
  return skilled(save,w)&&save.settings.arts?.[slot]===1?1:0
}
export function alternatives(save,w){
  return C.current(save).arts??[WEAPON_ARTS[w],MASTER_ARTS[w]]
}
export function technique(save,w,trial){
  return alternatives(save,w)[artChoice(save,w,trial)]
}
export function selectArt(save,w,choice,trial){
  if(!Number.isInteger(w)||w<0||w>2||![0,1].includes(choice))return false
  if(choice&&!trial&&!skilled(save,w))return false
  if(choice===artChoice(save,w,trial))return false
  const set=trial||(save.settings.arts??=[0,0,0])
  set[C.roleOf(save)?0:w]=choice
  return true
}
export function baseSheet(save,preview=null,trial=null){
  const s=C.modifyStats(save,A.stats(save.armory,preview),preview)
  const rank=weaponRank(save.book.mastery[s.weapon])
  s.damage+=rank*0.7;s.stagger+=rank*2
  if(artChoice(save,s.weapon,trial))s.perks|=1<<25
  return s
}
export const COMBAT_CAPS=Object.freeze({armor:60,crit:85})
export function sheet(save,preview=null){
  const s=baseSheet(save,preview)
  for(const id of save.run?.relics??[]){
    const r=relic(id)
    if(r?.perk!=null)s.perks|=1<<r.perk
    for(const [k,v] of Object.entries(r?.stats||{}))s[k]+=v
  }
  s.hp=Math.max(20,s.hp);s.armor=Math.min(COMBAT_CAPS.armor,s.armor);s.crit=Math.min(COMBAT_CAPS.crit,s.crit)
  return s
}
export function unlockedDyes(book){
  return [true,...BOSSES.map(b=>book.kills[b]>0),book.parries>=25,book.oathWin>=2,book.kills.revenant>0]
}
export function newSave(seed=1){
  return {version:1,armory:A.createArmory(seed),run:null,
    settings:{music:0.34,sound:0.64,muted:false,quality:1,sensitivity:1,shake:0.46,guide:true,
      numbers:true,tips:true,motion:true,mode:'normal',dye:0,invert:false,fov:60},
    book:{runs:0,wins:0,depth:0,kills:{},mastery:[0,0,0],parries:0,evades:0,crit:0,
      best:0,rooms:0,echo:0,relics:[],secrets:0,oathWin:0,medals:[],totalTime:0,fastest:0,lastRun:null}}
}
export function createRun(save,seed,oaths=[],mode='normal',daily=false){
  const r=save.run={seed:seed>>>0||1,depth:1,type:'entry',oaths:[...oaths],daily,mode,route:[],hp:0,energy:50,
    flasks:2,relics:[],claimed:false,pending:null,kills:0,parries:0,time:0,silver:0,rooms:0,secrets:0,won:false}
  if(!daily&&save.book.heirloom){
    r.relics.push(save.book.heirloom)
    delete save.book.heirloom
  }
  r.hp=sheet(save).hp;r.flasks=maxFlasks(r);save.book.runs++
  return r
}
export function routes(seed,next){
  if(bossOf(next))return ['boss','boss']
  if(next===1)return ['entry','entry']
  const rand=random(hash(seed,next,'paths'))
  if(next===2)return ['hunt',pick(rand,['ward','horde'])]
  if(next===3)return ['vault','elite']
  const hard=pick(rand,['ward','elite','meteor','horde'])
  const other=next%4===3?pick(rand,['trader','vault','shrine']):pick(rand,['hunt','shrine','hunt','vault'])
  return rand()>0.5?[other,hard]:[hard,other]
}
export function routeName(type,depth){
  return type==='boss'?ENEMIES[bossOf(depth)][0].split(',')[0]:ROUTES[type].name
}
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export function buildRoom(run){
  const {depth,type}=run
  const seed=hash(run.seed,depth,type)
  const rand=random(seed)
  const step=cycleOf(depth),biome=biomeOf(depth)
  const boss=bossOf(depth)
  const intro=type==='entry',practice=type==='practice'
  const home=intro||practice||['vault','trader'].includes(type)
  const rx=home?13:boss?15:12+Math.floor(rand()*4)
  const rz=home?15:boss?17:14+Math.floor(rand()*4)
  const startZ=rz-4.5
  const gates=routes(run.seed,depth+1).map((type,i)=>({type,curse:affliction(run.seed,run.mode,depth+1,type),x:i===0?-5:5,z:-rz}))
  const profile=MODES[run.mode]||MODES.normal
  const room={seed,depth,biome,type,home,practice,rx,rz,gates,startZ,boss,pillars:[],spawns:[],waves:[],
    curse:affliction(run.seed,run.mode,depth,type),
    name:boss?BOSS_ROOMS[step/4-1]:practice?'Hall of Measures':intro?'The First Seal':pick(rand,CHAMBERS[biome]),
    delay:intro?1.1:0.65,pace:practice?1:profile.pace*(run.oaths.includes('haste')?1.18:1),route:ROUTES[type]}
  if(!home){
    const shape=boss?0:Math.floor(rand()*5)
    const layouts=[
      [[0.74,-0.49],[0.74,0.35]],[[0.42,0.13],[0.68,-0.55]],
      [[0.68,-0.48],[0.66,0.46],[0.31,-0.08]],[[0.39,-0.35],[0.68,0.36]],
      [[0.52,-0.45],[0.51,0.43],[0.8,0]]
    ]
    for(const [x,z] of layouts[shape]){
      const r=0.68+rand()*0.29
      for(const sign of [-1,1])room.pillars.push({x:x*rx*sign,z:z*rz,r})
    }
  }
  room.interior=!boss&&!intro&&!practice&&(['ward','vault','shrine'].includes(type)||step===6||step===10)
  if(room.interior)room.pillars=[-4,4].flatMap(z=>[-4.6,4.6].map(x=>({x,z,r:.97})))
  const difficulty=practice?1:profile.power
  const loop=Math.floor((depth-1)/12)
  const hp=(1+(step-1)*0.042+loop*0.57)*(practice?1:profile.hp)
  const power=(1+(step-1)*0.039+loop*0.42)*difficulty*(run.oaths.includes('fury')?1.35:1)
  const unit=(kind,x,z,elite=false)=>({kind,x,z,elite,hp:hp*(intro||boss||practice?1:1.27+step*.012),power})
  const safe=(p,others)=>room.pillars.every(o=>distance(p,o)>o.r+1.35)&&others.every(o=>distance(p,o)>2.12)
  function place(kinds,elite=false){
    const group=[]
    for(const [i,k] of kinds.entries()){
      const ranged=['archer','seer'].includes(k)
      let u=unit(k,0,-5,elite&&i===0)
      for(let j=0;j<80;j++){
        u.x=(rand()*2-1)*(rx-2.4)
        u.z=ranged?-(0.3+rand()*0.47)*rz:rz*(rand()*0.89-0.53)
        if(safe(u,room.spawns.concat(group)))break
      }
      group.push(u)
    }
    return group
  }
  if(!run.claimed){
    if(intro){
      room.spawns=[unit('guard',-1.75,1.25),unit('guard',2.9,-3.7)]
      if(run.mode!=='story')room.spawns.push(unit('archer',-3.9,-8.2,run.mode==='abyss'))
    }else if(practice){
      room.spawns=[unit('dummy',0,3),unit('dummy',-3.7,0),unit('dummy',3.7,0)]
    }else if(boss){
      room.spawns.push(unit(boss,0,-3.8))
      if(run.mode!=='story'){
        const minion=step===4?'hound':step===8?'archer':'duelist'
        room.escort=[unit(minion,5,-rz+3.3,run.mode==='abyss')]
        if(['nightmare','abyss'].includes(run.mode))room.escort.push(unit('guard',-5,-rz+3.3))
      }
    }else if(!home){
      if(type==='ward')room.spawns.push(unit('beacon',0,-5.3))
      const frontline=step<4?['hound','guard','guard']:['maul','duelist','guard','hound']
      const rear=step<5?['archer']:['seer','archer']
      const count=step<4?3:step<9?4:5
      let party=[pick(rand,frontline),pick(rand,frontline),pick(rand,rear)]
      if(count>3)party.push(pick(rand,frontline))
      if(count>4)party.push(pick(rand,rear))
      if(type==='elite')party=[pick(rand,['maul','duelist']),pick(rand,frontline),...(step>5?[pick(rand,rear)]:[])]
      if(type==='horde'){
        party=['hound','guard',...(step>5?['hound']:[])]
        room.waves=[place([pick(rand,frontline),pick(rand,rear),'guard',...(step>7?['duelist']:[])])]
      }
      if(type==='shrine')party=['duelist','guard',...(step>4?['seer']:[])]
      if(run.mode!=='story'&&type!=='elite'&&type!=='horde')party.push(pick(rand,frontline))
      if(run.mode==='abyss')party.push(pick(rand,rear))
      room.spawns.push(...place(party,type==='elite'||run.mode==='abyss'||run.mode==='nightmare'&&step>=5))
    }
    if(run.oaths.includes('eclipse')&&!practice&&type!=='vault'&&type!=='trader')room.spawns.push(...place([pick(rand,['guard','hound','archer'])],true))
    if(!home&&!boss)room.spawns.push(...place(['urn','urn']))
    if(intro)room.spawns.push(unit('urn',3.8,-2.3))
  }
  room.sequence=shuffled(rand,[0,1,2])
  room.tones=[{x:-5,z:0},{x:0,z:-5},{x:5,z:0}]
  room.trapPower=power*13
  room.trapSpawn=()=>place(['guard','hound'])
  return room
}

export const MEDALS=[
  ['first','Wake the Bells','Clear your first chamber.','blade',s=>s.book.rooms>0],
  ['parry','The Perfect Note','Land a perfect parry.','shield',s=>s.book.parries>0],
  ['echo','Afterimage','Summon your first Echo.','echo',s=>s.book.echo>0],
  ['streak','Unbroken','Reach a 20 hit streak.','flame',s=>s.book.best>=20],
  ['vault','Ear for Stars','Open a vault without a wrong note.','star',s=>s.book.secrets>0],
  ['firstboss','The Broken Bell','Defeat the Bell Abbot.','crown',s=>s.book.kills.abbot>0],
  ['secondboss','Glass Rain','Defeat the Widow of Glass.','gem',s=>s.book.kills.widow>0],
  ['end','The Empty Seat','Finish the twelfth chamber.','eclipse',s=>s.book.wins>0],
  ['collect','Keeper of Echoes','Discover twelve different relics.','book',s=>s.book.relics.length>=12],
  ['smith','Master Smith','Temper a slot to +8.','anvil',s=>A.SLOTS.some(k=>s.armory.slots[k].rank>=8)],
  ['wander','Threefold','Get twelve kills with each weapon.','crossed',s=>s.book.mastery.every(n=>n>=12)],
  ['oath','Black Laurels','Win under two or more oaths.','crown',s=>s.book.oathWin>=2],
  ['abyss','And Still I Fall','Reach chamber 20 in Endless.','comet',s=>s.book.depth>=20],
  ['fast','Before Daybreak','Finish twelve chambers in ten minutes.','boot',s=>s.book.fastest>0&&s.book.fastest<600],
  ['mirror','The Other Side','Silence your Unquiet Echo.','echo',s=>s.book.kills.revenant>0],
  ['deep','Keeper of the Ways','Restore all three seals and escape the Hollow Ways.','portal',s=>s.book.labyrinths>0],
  ['lore','No Stone Unturned','Find every relic.','tree',s=>s.book.relics.length===RELICS.length],
]
export function medals(save){
  const fresh=[]
  for(const [id,name,,,test] of MEDALS){
    if(!save.book.medals.includes(id)&&test(save)){
      save.book.medals.push(id);fresh.push(name)
    }
  }
  return fresh
}
export function tally(){return {kills:{},parries:0,evades:0,crit:0,best:0,echo:0,time:0}}
export function logBattle(save,stats){
  const {book:b,run:r}=save
  const kills=Object.values(stats.kills).reduce((a,b)=>a+b,0)
  for(const [k,n] of Object.entries(stats.kills))b.kills[k]=(b.kills[k]||0)+n
  for(const f of ['parries','evades','crit','echo'])b[f]+=stats[f]
  b.totalTime+=stats.time;r.time+=stats.time
  b.mastery[sheet(save).weapon]+=kills
  b.best=Math.max(b.best,stats.best);b.depth=Math.max(b.depth,r.depth)
  r.kills+=kills;r.parries+=stats.parries
}
export function syncHealth(save,beforeMax){
  if(save.run){
    const max=sheet(save).hp
    save.run.hp=Math.max(1,Math.min(max,save.run.hp+max-beforeMax))
  }
}
export function rollRelics(run){
  const rand=random(hash(run.seed,run.depth,'relic',run.type))
  return shuffled(rand,RELICS.filter(r=>!run.relics.includes(r.id))).slice(0,3).map(r=>r.id)
}
export function claim(save,vitals,stats,secret=false){
  const {book:b,run:r,armory:a}=save
  if(!r||r.claimed||r.pending)return false
  const {type,depth}=r
  const boss=bossOf(depth),base=sheet(save)
  logBattle(save,stats)
  r.claimed=true;r.rooms++;b.rooms++
  if(secret){r.secrets++;b.secrets++}
  const profile=MODES[r.mode]||MODES.normal
  const curse=affliction(r.seed,r.mode,r.depth,r.type)
  const bonus=(1+rewardBonus(r)/100+(curse?.15:0))*profile.rewards
  const progress=Math.min(11,depth-1)
  const xp=Math.round((90+progress*4+(boss?105:0)+(type==='horde'?55:0))*bonus)
  const silver=Math.round((22+progress*2+(boss?54:0)+(secret?42:0))*bonus)
  const grant=A.grant(a,{room:depth,boss,xp,silver,
    drops:boss||type==='horde'?2:1,
    minRarity:type==='elite'?2:type==='shrine'||depth>12?1:0,
    runes:type==='meteor'?2:secret||type==='ward'?1:undefined})
  r.silver+=grant.silver
  r.hp=vitals.hp;r.energy=vitals.energy;r.flasks=vitals.flasks
  syncHealth(save,base.hp)
  const max=sheet(save).hp
  const heal=Math.round(max*(boss?.4:type==='trader'?.34:profile.heal))
  const healed=Math.max(0,Math.min(max-r.hp,heal))
  r.hp+=healed
  if(boss)r.flasks=maxFlasks(r)
  r.pending={xp:grant.xp,silver:grant.silver,levels:grant.levels,healed,secret,
    items:grant.items.map(it=>it.id),runes:grant.runes,salvage:grant.autoSalvaged.length,
    offered:rollRelics(r),picked:[],traded:false}
  if(depth===12&&!r.won){
    r.won=true;b.wins++
    b.oathWin=Math.max(b.oathWin,r.oaths.length)
    b.fastest=b.fastest?Math.min(r.time,b.fastest):r.time
  }
  return r.pending
}
export function pickRelic(save,id){
  const r=save.run,p=r?.pending
  if(!p||!p.offered.includes(id)||r.relics.includes(id))return false
  const price=p.picked.length?Math.ceil(sheet(save).hp*0.2):0
  if(price&&(p.excursion||r.type!=='shrine'||p.picked.length>=2||r.hp<=price))return false
  const before=sheet(save).hp
  r.relics.push(id)
  if(!save.book.relics.includes(id))save.book.relics.push(id)
  p.picked.push(id)
  syncHealth(save,before)
  r.hp=Math.max(1,r.hp-price)
  if(id==='purity')r.flasks=maxFlasks(r)
  return true
}
export const TRADES=[
  ['rune','Two rune fragments',40,10],
  ['cache','Rare equipment',64,11],
  ['elixir','Restore all health and focus',26,7],
]
export function trade(save,id){
  const r=save.run,p=r?.pending,a=save.armory
  if(!p||p.excursion||r.type!=='trader'||p.traded)return false
  const deal=TRADES.find(t=>t[0]===id)
  if(!deal||a.silver<deal[2])return false
  a.silver-=deal[2];p.traded=true
  if(id==='elixir'){r.hp=sheet(save).hp;r.energy=100}
  else{
    const g=A.grant(a,{room:r.depth,xp:0,silver:0,drops:id==='cache'?1:0,runes:id==='rune'?2:0,minRarity:2})
    p.items.push(...g.items.map(it=>it.id));p.runes.push(...g.runes);p.silver+=g.silver
  }
  return true
}
export function finishReward(save){
  const r=save.run
  if(!r?.pending||r.pending.offered.length&&!r.pending.picked.length)return false
  r.pending=null
  return true
}
export function advance(save,choice){
  const r=save.run
  if(!r?.claimed||r.pending||![0,1].includes(choice))return false
  if(r.excursion?.status==='inside')return false
  delete r.excursion
  r.route.push(r.type);r.depth++
  r.type=routes(r.seed,r.depth)[choice]
  r.claimed=false
  return r
}
export function summary(r,result){
  return {seed:r.seed,depth:r.depth,rooms:r.rooms,kills:r.kills,parries:r.parries,time:r.time,
    silver:r.silver,secrets:r.secrets,oaths:[...r.oaths],result}
}
// A failed fight keeps a small amount of experience for actual kills in
// this encounter. Successful rooms already pay the full chamber reward.
export function endRun(save,result='fallen',battle){
  if(!save.run)return false
  if(battle)logBattle(save,battle)
  save.book.lastRun=summary(save.run,result)
  if(battle&&result==='fallen'&&!save.run.claimed){
    const kills=Object.values(battle.kills).reduce((sum,n)=>sum+n,0)
    if(kills){
      const xp=Math.min(60,kills*12)
      const bonus=A.grant(save.armory,{xp,silver:0,drops:0,runes:0})
      if(bonus.xp)save.book.lastRun.keptXP=bonus.xp
    }
  }
  save.run=null
  return save.book.lastRun
}
