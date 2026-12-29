// Vesperfall • permanent RPG layer. See docs/armory.md for the public contract.
// No ambient clock, random globals, storage, DOM, or simulation callbacks here.
// The profile's small RNG is exclusively for equipment. Dust and hit effects must
// never advance this stream.
function freeze(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    for (const v of Object.values(o)) freeze(v)
    Object.freeze(o)
  }
  return o
}

export const SLOTS = freeze(['weapon','helm','chest','boots','charm'])
export const WEAPONS = freeze(['Sword','Glaive','Greatblade'])
export const RARITIES = freeze(['Iron','Tempered','Rare','Exalted','Vestige'])
export const RARITY_COLORS = freeze(['#c5cdd9','#87e4bf','#77cfff','#dba5ff','#ffcf75'])
export const PATHS = freeze(['Ember','Bastion','Veil'])
export const MAX_LEVEL = 18
export const MAX_BAG = 150
const FORGE_COSTS = [20,36,60,90,135,210,325,480,700,1000,1450,2200]
export const MAX_FORGE = FORGE_COSTS.length
const MELT_VALUES = [8,14,26,52,88]
const REFORGE_COSTS = [null,18,32,58,86]
const MAX_SILVER = 999999999
const PROFILE_VERSION = 1
const BOSSES = ['abbot','widow','regent']

// Label, unit, base, soft-build ceiling. Combat may still layer run bonuses.
// Decimals are permitted on all stats, notably speed, regen and life steal.
const fields = {
  hp:         ['max HP',             '',   100, 215],
  damage:     ['damage',             '',    22,  48],
  armor:      ['damage reduction',   '%',    0,  36],
  haste:      ['attack speed',       '%',    0,  32],
  crit:       ['crit chance',        '%',    6,  45],
  critDamage: ['crit damage',        '%',  160, 245],
  stamina:    ['stamina',            '',   100, 185],
  regen:      ['stamina regen',      '/s',  22,  45],
  speed:      ['move speed',         ' m/s',6, 7.6],
  stagger:    ['posture damage',     '%',    0,  95],
  dodge:      ['roll cost reduction','%',    0,  50],
  parry:      ['parry window',       ' ms',  0,  85],
  leap:       ['leap damage',        '%',    0, 130],
  echo:       ['Echo damage',        '%',    0, 120],
  focus:      ['focus gain',         '%',    0,  80],
  flask:      ['flask healing',      '',    40,  80],
  lifesteal:  ['life steal',         '%',    0,   4],
  thorns:     ['damage returned',    '%',    0, 100],
}
const fieldColumn = i => freeze(Object.fromEntries(Object.keys(fields).map(k=>[k,fields[k][i]])))
export const STAT_LABELS = fieldColumn(0)
export const STAT_UNITS = fieldColumn(1)
export const STAT_CAPS = fieldColumn(3)
export const BASE = fieldColumn(2)

function add(out, bonuses, factor=1) {
  for (const k in bonuses) {
    const v = bonuses[k] * factor
    if (v) out[k] = Math.round(((out[k] || 0) + v) * 100) / 100
  }
  return out
}
export function statLines(bonuses) {
  return Object.keys(bonuses).filter(k=>Object.hasOwn(fields,k) && bonuses[k]).map(k=>{
    const value = Math.round(bonuses[k] * 100) / 100
    return (value>0?'+':'') + value + STAT_UNITS[k] + ' ' + STAT_LABELS[k]
  })
}

// Rank purchases are permanent per character. The budget is derived from
// level so a pre-1.2 save immediately receives its full allotment, even if
// several levels were earned before the character last visited this menu.
export const POINTS_PER_LEVEL=2
export const MAX_RANK=10
export const ATTRIBUTES=freeze([
  {id:'strength',name:'Strength',icon:'blade',field:'damage',color:'#f39d74',effect:{damage:.5,stagger:1.5}},
  {id:'defense',name:'Defense',icon:'shield',field:'armor',color:'#90c8ff',effect:{armor:1,parry:2}},
  {id:'vitality',name:'Vitality',icon:'heart',field:'hp',color:'#ff9299',effect:{hp:3,flask:1}},
  {id:'speed',name:'Speed',icon:'wind',field:'speed',color:'#71ddd7',effect:{speed:.08,dodge:1}},
  {id:'dexterity',name:'Dexterity',icon:'bow',field:'crit',color:'#f0c584',effect:{crit:1,haste:1}},
  {id:'endurance',name:'Endurance',icon:'bolt',field:'stamina',color:'#a1d892',effect:{stamina:3,regen:.6}},
  {id:'spirit',name:'Spirit',icon:'echo',field:'focus',color:'#cdadff',effect:{focus:2,echo:3}}
])
export const rankOf=(s,id)=>s.skills?.[id]??0
export const spentPoints=s=>ATTRIBUTES.reduce((sum,{id})=>sum+rankOf(s,id),0)
export const skillPoints=s=>s.level*POINTS_PER_LEVEL-spentPoints(s)
function validSkills(s){
  if(s.skills===undefined)return true
  return record(s.skills)&&Object.entries(s.skills).every(([id,n])=>
    ATTRIBUTES.some(a=>a.id===id)&&inRange(n,1,MAX_RANK))&&skillPoints(s)>=0
}
export function train(s,id,amount=1){
  if(!ATTRIBUTES.some(a=>a.id===id)||![-1,1].includes(amount))return false
  const rank=rankOf(s,id)+amount
  if(rank>MAX_RANK||rank<0||(amount>0&&skillPoints(s)<1))return false
  if(rank)(s.skills??={})[id]=rank
  else {
    delete s.skills[id]
    if(!Object.keys(s.skills).length)delete s.skills
  }
  return true
}
export function refundSkills(s){
  if(!spentPoints(s))return false
  delete s.skills
  return true
}
export function skillBonuses(s){
  const out={}
  if(s.skills)for(const {id,effect} of ATTRIBUTES)add(out,effect,rankOf(s,id))
  return out
}
// Equipment, forge work and runes share a source in the attribute readout.
// Keep roll and socket logic here so comparisons agree with the equipped kit.
export function slotStats(s,slot,preview=null){
  const item=preview?.slot===slot?preview:equipped(s,slot)
  const result=add({},item.stats)
  add(result,forgeStats(s,slot))
  return add(result,runeStats(s,s.slots[slot].rune,slot))
}

// The bit indices are part of the Wasm ABI, independent of UI ordering.
export const PERKS = freeze([
  'Land the third light strike to recover 12 stamina.',
  'A fully charged heavy sends out a piercing wave.',
  'Deal 25% more damage to staggered foes.',
  'A perfect parry restores 4 HP.',
  'Roll through enemies.',
  'Your leap strikes again after 0.6 seconds.',
  'Casting Echo refills your stamina.',
  'Your Echo replays two more attacks.',
  'Survive a lethal hit at 1 HP once per room.',
  'Perfect parries blast nearby foes.',
  'Rolling fires a needle along your aim.',
  'Your third light swing casts a ghost slash.',
])

function talent(id,name,path,tier,requires,stats,perk=null) {
  return {
    id, name, path, tier, requires, cost:[1,1,2,3][tier], stats, perk,
    description: [statLines(stats).join(' · '),PERKS[perk]].filter(Boolean).join('. ')
  }
}
export const TALENTS = freeze([
  talent('anvil','First Spark',0,0,[],{damage:1,stagger:6}),
  talent('tempo','Quick Measure',0,1,['anvil'],{},0),
  talent('glass','Glass Edge',0,1,['anvil'],{crit:5,critDamage:14}),
  talent('sentence','Final Word',0,2,['tempo'],{},2),
  talent('pursuit','Wildfire',0,2,['glass'],{haste:9,stagger:8}),
  talent('sun','Red Horizon',0,3,['sentence','pursuit'],{},1),

  talent('stone','Foundation',1,0,[],{hp:9,armor:1}),
  talent('alms','Mercy',1,1,['stone'],{},3),
  talent('iron','Iron Prayer',1,1,['stone'],{armor:3,thorns:16}),
  talent('watch','Night Watch',1,2,['alms'],{parry:28,stagger:12}),
  talent('vessel','Deep Vessel',1,2,['iron'],{flask:12,hp:10}),
  talent('vow','Last Vow',1,3,['watch','vessel'],{},8),

  talent('drift','Soft Step',2,0,[],{stamina:8,dodge:5}),
  talent('mist','Through Mist',2,1,['drift'],{},4),
  talent('choir','Inner Choir',2,1,['drift'],{focus:12,echo:8}),
  talent('quake','Aftershock',2,2,['mist'],{},5),
  talent('breath','Second Breath',2,2,['choir'],{},6),
  talent('refrain','Long Refrain',2,3,['quake','breath'],{},7),
])
const talentById = new Map(TALENTS.map(t=>[t.id,t]))
export function points(s) {
  return s.level - s.talents.reduce((n,id)=>n+talentById.get(id).cost,0)
}
export function canLearn(s,id) {
  const node = talentById.get(id)
  return !!node && !s.talents.includes(id) && points(s) >= node.cost &&
    (!node.requires.length || node.requires.some(p=>s.talents.includes(p)))
}
export function learn(s,id) {
  if (!canLearn(s,id)) return false
  s.talents.push(id)
  return true
}
export function respec(s) {
  if (!s.talents.length) return false
  s.talents.length=0
  return true
}

// Matching a rune's preferred metal grants one extra effective rank. Runes
// never bind to individual items, so a fresh drop is immediately testable.
export const RUNE_THRESHOLDS = freeze([1,3,7,15])
export const RUNES = freeze([
  {id:'cinder', name:'Cinder',   slot:'weapon',stats:{haste:2}},
  {id:'fault',  name:'Fault',    slot:'weapon',stats:{stagger:5}},
  {id:'sight',  name:'Hawkeye',  slot:'helm',  stats:{crit:2}},
  {id:'glass',  name:'Glass',    slot:'helm',  stats:{parry:6}},
  {id:'heart',  name:'Heartwood',slot:'chest', stats:{hp:3}},
  {id:'briar',  name:'Briar',    slot:'chest', stats:{thorns:6}},
  {id:'wing',   name:'Pinion',   slot:'boots', stats:{dodge:3}},
  {id:'comet',  name:'Comet',    slot:'boots', stats:{leap:5}},
  {id:'song',   name:'Chorus',   slot:'charm', stats:{echo:5}},
  {id:'tide',   name:'Tide',     slot:'charm', stats:{focus:4}},
])
const runeById = new Map(RUNES.map(r=>[r.id,r]))
export function runeRank(s,id) {
  if (!runeById.has(id)) return 0
  return RUNE_THRESHOLDS.filter(n=>s.runes[id]>=n).length
}
export function runeStats(s,id,slot) {
  const rank = runeRank(s,id)
  if (!rank) return {}
  const rune = runeById.get(id)
  return add({},rune.stats,rank+Number(rune.slot===slot))
}
export function socket(s,slot,id) {
  if (!SLOTS.includes(slot) || s.slots[slot].rune===id) return false
  if (id!==null) {
    if (!runeRank(s,id)) return false
    for (const k of SLOTS) if (s.slots[k].rune===id) s.slots[k].rune = null
  }
  s.slots[slot].rune = id
  return true
}

function pattern(key,slot,name,description,stats={},weapon=null,perk=null) {
  return {key,slot,name,description,stats,weapon,perk}
}
const starters = [
  pattern('s0','weapon','Watch Sword','For taking the oath, and keeping it.',{},0),
  pattern('s1','weapon','Gate Glaive','The sentries stood two abreast to keep the gates.',{},1),
  pattern('s2','weapon','Old Greatblade','Battered flat on the edge of the world.',{},2),
  pattern('s3','helm','Iron Sallet','A bent visor. One good hinge.'),
  pattern('s4','chest','Vigil Plate','The maker left a thumbprint above your heart.'),
  pattern('s5','boots','Pilgrim Boots','Dust from a road that no longer exists.'),
  pattern('s6','charm','Copper Bell','Its clapper was lost on the climb.'),
]
const patterns = [
  // Each weapon family has a fast, a defensive, a heavy and an Echo variant.
  pattern('w0','weapon','Thorn Psalm','A slender blade inscribed with the names of thirteen roses.',{crit:4},0),
  pattern('w1','weapon','Hearthkeeper','A line of firelight runs along the fuller.',{parry:14,armor:1},0),
  pattern('w2','weapon','The Verdict','No hilt jewels. No signature. Only a date.',{stagger:12},0),
  pattern('w3','weapon','Raincall','A choir answers each turn of the wrist.',{echo:9,focus:3},0),
  pattern('w4','weapon','Swallowtail','Red tassels dance at the narrow tip.',{haste:4},1),
  pattern('w5','weapon','White Heron','The court fencers trained on wet tiles.',{dodge:6,parry:8},1),
  pattern('w6','weapon','Starfisher','This hook once dragged a fallen star from the bay.',{leap:15},1),
  pattern('w7','weapon','Thread of Night','A second blade flickers half a beat behind.',{focus:9},1),
  pattern('w8','weapon','Crownsplitter','Three dents along the edge fit a royal coronet.',{critDamage:16,crit:2},2),
  pattern('w9','weapon','Reliquary','A tiny brass box ticks inside the pommel.',{hp:6,regen:1},2),
  pattern('wa','weapon','Bellhammer','The clapper of a war bell, beaten to an edge.',{stagger:9,leap:5},2),
  pattern('wb','weapon','Pale Twin','Your reflection draws this blade first.',{echo:13},2),

  pattern('h0','helm','Kestrel Visor','Slits of amber glass keep the sun at your shoulder.',{crit:3}),
  pattern('h1','helm','Moon Sallet','The silver ridge turns aside the lightest touch.',{parry:15}),
  pattern('h2','helm','Veil of Moths','Something brushes your cheek when you close your eyes.',{focus:7}),
  pattern('h3','helm','Quarry Mask','Basalt dust still cakes the grille.',{stagger:9}),
  pattern('h4','helm','Thistle Crown','To lower your head in a crowd was an act of war.',{thorns:12}),
  pattern('h5','helm','Roseglass Hood','Through the red lenses you can almost see the old city.',{lifesteal:0.4}),

  pattern('c0','chest','Seawall Plate','The tide took the harbor. The sentry held.',{hp:8}),
  pattern('c1','chest','Lantern Coat','The wick at the collar never burns down.',{flask:6}),
  pattern('c2','chest','Wire Mantle','Barbs hide among the gold embroidery.',{thorns:14}),
  pattern('c3','chest','Crane Harness','Worn by the masons who raised the high arches.',{leap:12}),
  pattern('c4','chest','Breathing Mail','Every ring holds a pocket of mountain air.',{regen:2}),
  pattern('c5','chest','Mirror Cuirass','Polished on the inside.',{echo:8,focus:2}),

  pattern('b0','boots','Lynx Treads','Each step lands where your shadow was.',{speed:0.24}),
  pattern('b1','boots','Chapel Slippers','Two hundred steps to prayer, and all of them silent.',{dodge:8}),
  pattern('b2','boots','Meteor Spurs','Star iron bites into the stone on landing.',{leap:14}),
  pattern('b3','boots','Wind Greaves','Hollow ribs sing as you run.',{regen:2}),
  pattern('b4','boots','Duelist Straps','Worn smooth under the ball of each foot.',{haste:3}),
  pattern('b5','boots','Iron Anchor','The diver climbed out still wearing these.',{armor:2}),

  pattern('t0','charm','Carmine Locket','A warm pulse against your chest.',{lifesteal:0.5}),
  pattern('t1','charm','Silver Tuning Fork','Both prongs vibrate in a voice you know.',{echo:12}),
  pattern('t2','charm','Wax Seal','An unbroken promise to someone long gone.',{flask:7}),
  pattern('t3','charm','Tin Hourglass','The sand climbs as the enemy draws back.',{parry:18}),
  pattern('t4','charm','Ashen Coin','Both faces bear the same skull.',{critDamage:20}),
  pattern('t5','charm','Wolf Tooth','Drilled through the root and strung on a gut cord.',{stagger:8,damage:1}),
]
const vestiges = [
  pattern('abbot','charm','Tongue of Brass','The last sermon of the silent tower.',{parry:16},null,9),
  pattern('widow','charm','Silken Spindle','The thread winds tighter when you stagger.',{dodge:7},null,10),
  pattern('regent','charm','The Unseen Heir','A small handprint in the royal wax.',{echo:10},null,11),
]
const patternByKey = new Map([...starters,...patterns,...vestiges].map(p=>[p.key,p]))
const pool = Object.fromEntries(SLOTS.map(k=>[k,patterns.filter(p=>p.slot===k)]))

// The affix is the only volatile property in a reforge. It cannot roll the
// same name twice in a row, and the next possible outcomes are inspectable.
export const AFFIXES = freeze([
  {name:'Serrated',stats:{damage:1}},
  {name:'Fleet',stats:{speed:0.12,dodge:2}},
  {name:'Keen',stats:{crit:2}},
  {name:'Savage',stats:{critDamage:9}},
  {name:'Honed',stats:{haste:2}},
  {name:'Resounding',stats:{echo:6}},
  {name:'Dawnlit',stats:{flask:3}},
  {name:'Hollow',stats:{focus:5}},
  {name:'Stalwart',stats:{hp:5}},
  {name:'Riveted',stats:{armor:1,stamina:2}},
  {name:'Patient',stats:{parry:7}},
  {name:'Jagged',stats:{thorns:8}},
  {name:'Vampiric',stats:{lifesteal:0.3}},
  {name:'Falling',stats:{leap:8}},
  {name:'Unbroken',stats:{stamina:3,regen:0.6}},
  {name:'Ruinous',stats:{stagger:6}},
])
const affixByName = new Map(AFFIXES.map(a=>[a.name,a]))
const primary = {weapon:{damage:1},helm:{hp:2},chest:{armor:2},boots:{stamina:3},charm:{crit:1}}
function makeItem(id,base,rarity,prefix,starter=false) {
  const {key,slot,name,description,weapon,perk} = base
  const affix = prefix ? {name:prefix.name,stats:add({},prefix.stats,Math.min(3,rarity))} : null
  const stats = {...base.stats}
  if (!starter) add(stats,primary[slot],1+Math.min(3,rarity))
  if (affix) add(stats,affix.stats)
  return {id,key,slot,name,description,weapon,perk,rarity,stats,affix,starter,locked:false}
}

export function createArmory(seed=1) {
  const bag = starters.map((base,i)=>makeItem(i+1,base,0,null,true))
  return {
    version:PROFILE_VERSION, rng:seed>>>0, nextId:bag.length+1,
    level:1, xp:0, silver:0, bag,
    slots:Object.fromEntries(SLOTS.map(k=>[k,{id:bag.find(item=>item.slot===k).id,rank:0,rune:null}])),
    talents:[], runes:Object.fromEntries(RUNES.map(r=>[r.id,Number(r.id==='tide')])),
    deck:[], pity:0, bossPity:Object.fromEntries(BOSSES.map(k=>[k,0])),
  }
}

// Mulberry32 saves its entire stream position in one unsigned word.
function next(s) {
  let z = s.rng = (s.rng + 0x6d2b79f5) >>> 0
  z = Math.imul(z ^ z >>> 15, z | 1)
  z ^= z + Math.imul(z ^ z >>> 7, z | 61)
  return ((z ^ z >>> 14) >>> 0) / 4294967296
}
const pick = (s,options) => options[Math.floor(next(s)*options.length)]
const itemById = (s,id) => s.bag.find(item=>item.id===id)
const inRange = (value,lo,hi) => Number.isSafeInteger(value) && value>=lo && value<=hi

export function equipped(s,slot) {
  return SLOTS.includes(slot) ? itemById(s,s.slots[slot].id) : null
}
export function equip(s,id) {
  const item = itemById(s,id)
  if (!item || s.slots[item.slot].id===id) return false
  s.slots[item.slot].id = id
  return true
}
export function toggleLock(s,id) {
  const item = itemById(s,id)
  if (!item || item.starter) return false
  item.locked = !item.locked
  return true
}
export function salvageValue(item) {
  return !item || item.starter ? 0 : MELT_VALUES[item.rarity]
}
function canMelt(s,item) {
  return !item.starter && !item.locked && s.slots[item.slot].id!==item.id
}
export function salvage(s,id) {
  const i = s.bag.findIndex(item=>item.id===id)
  if (i<0 || !canMelt(s,s.bag[i])) return false
  const silver = salvageValue(s.bag[i])
  if (s.silver + silver > MAX_SILVER) return false
  s.bag.splice(i,1)
  s.silver += silver
  return silver
}
export function salvageBulk(s,maxRarity=1) {
  if (!inRange(maxRarity,0,4)) return false
  const before = s.silver
  for (let i=s.bag.length-1; i>=0; --i) {
    const item = s.bag[i]
    if (item.rarity>maxRarity || item.rarity===4 || !canMelt(s,item)) continue
    const silver = salvageValue(item)
    if (s.silver + silver > MAX_SILVER) continue
    s.silver += silver
    s.bag.splice(i,1)
  }
  return s.silver - before
}
export function upgradeCost(s,slot) {
  return SLOTS.includes(slot) ? FORGE_COSTS[s.slots[slot].rank] ?? null : null
}
export function upgrade(s,slot) {
  const cost = upgradeCost(s,slot)
  if (cost===null || cost>s.silver) return false
  s.silver -= cost
  s.slots[slot].rank++
  return true
}
export function forgeStats(s,slot,extra=0) {
  if (!SLOTS.includes(slot) || !Number.isSafeInteger(extra)) return {}
  const rank = Math.max(0,Math.min(MAX_FORGE,s.slots[slot].rank+extra))
  const pairs = Math.floor(rank/2), trios = Math.floor(rank/3)
  switch (slot) {
    case 'weapon':return add({},{damage:rank-pairs,stagger:pairs*2})
    case 'helm':  return add({},{hp:rank,parry:trios*5})
    case 'chest': return add({},{hp:rank+pairs,armor:pairs})
    case 'boots': return add({},{stamina:rank*2,speed:trios*0.08})
    case 'charm': return add({},{focus:rank,flask:pairs*2})
  }
}
export function reforgeCost(s,id) {
  const item = itemById(s,id)
  return item?.affix && !item.locked ? REFORGE_COSTS[item.rarity] : null
}
export function reforge(s,id) {
  const cost = reforgeCost(s,id)
  if (cost===null || cost>s.silver) return false
  const item = itemById(s,id)
  const prefix = pick(s,AFFIXES.filter(a=>a.name!==item.affix.name))
  Object.assign(item,makeItem(id,patternByKey.get(item.key),item.rarity,prefix))
  s.silver -= cost
  return true
}

export function stats(s,previewItem=null) {
  const out = {...BASE,weapon:0,perks:0}
  for (const slot of SLOTS) {
    const item = previewItem?.slot===slot ? previewItem : equipped(s,slot)
    add(out,slotStats(s,slot,previewItem))
    if (item.weapon!==null) out.weapon = item.weapon
    if (item.perk!==null) out.perks |= 1 << item.perk
  }
  for (const id of s.talents) {
    const {stats,perk} = talentById.get(id)
    add(out,stats)
    if (perk!==null) out.perks |= 1 << perk
  }
  for (const key in BASE) out[key] = Math.min(STAT_CAPS[key],out[key])
  return out
}

export function xpNext(s) {
  const n = s.level-1
  return s.level>=MAX_LEVEL ? 0 : 90 + 55*n + 10*n*n
}
function awardXp(s,amount) {
  while (amount && s.level<MAX_LEVEL) {
    const remaining = xpNext(s)-s.xp
    if (amount<remaining) {
      s.xp += amount
      return 0
    }
    amount -= remaining
    s.level++
    s.xp = 0
  }
  return amount
}

// Randomize within a five-slot cycle. Forced rewards and Vestiges do not
// consume a slot, so a streak of helmets cannot starve the player of weapons.
function nextSlot(s) {
  if (!s.deck.length) s.deck = [...SLOTS]
  return s.deck.splice(Math.floor(next(s)*s.deck.length),1)[0]
}
function drawItem(s,depth,boss,minRarity,slot) {
  const id = s.nextId++
  if (boss && (!slot || slot==='charm')) {
    if (s.bossPity[boss]===2 || next(s)<0.3) {
      s.bossPity[boss] = 0
      s.pity = 0
      return makeItem(id,patternByKey.get(boss),4,pick(s,AFFIXES))
    }
    s.bossPity[boss]++
  }
  slot ??= nextSlot(s)
  const luck = s.level-1, roll = next(s)
  const rarity = Math.max(minRarity,
    roll<0.02 + depth*0.004 + luck*0.001 ? 3 :
    s.pity===7 || roll<0.09 + depth*0.017 + luck*0.003 ? 2 :
    roll<0.55 + depth*0.019 + luck*0.005 ? 1 : 0)
  s.pity = rarity>=2 ? 0 : s.pity+1

  // Let players chase a better copy of a favorite weapon by wielding it.
  // The active family gets double weight, leaving both other types in play.
  const worn = equipped(s,slot)
  let choices = pool[slot]
  if (worn.rarity>=rarity) choices = choices.filter(p=>p.key!==worn.key)
  if (slot==='weapon') choices = choices.concat(choices.filter(p=>p.weapon===worn.weapon))
  return makeItem(id,pick(s,choices),rarity,rarity ? pick(s,AFFIXES) : null)
}

// Validate a whole payout before consuming random numbers. Event rewards can
// specify zero for every channel they don't need. Returns net amounts received.
export function grant(s,options={}) {
  if (!options || typeof options!=='object' || Array.isArray(options)) return false
  const {room=1,boss=null,minRarity=0,slot=null} = options
  if (!inRange(room,1,Number.MAX_SAFE_INTEGER) || !inRange(minRarity,0,3) ||
      (boss!==null && boss!==false && !BOSSES.includes(boss)) ||
      (slot!==null && !SLOTS.includes(slot))) return false
  const depth = Math.min(11,room-1)
  const {
    xp=90 + 4*depth + (boss ? 105 : 0),
    silver=22 + 2*depth + (boss ? 54 : 0),
    drops=boss ? 2 : 1, runes
  } = options
  if (!inRange(xp,0,Number.MAX_SAFE_INTEGER) || !inRange(silver,0,MAX_SILVER) ||
      !inRange(drops,0,256) || !Number.isSafeInteger(s.nextId+drops) ||
      (runes!==undefined && !inRange(runes,0,256))) return false

  const oldLevel = s.level, oldSilver = s.silver
  const gained = xp-awardXp(s,xp)
  const items = [], autoSalvaged = [], shards = []
  let purse = silver
  for (let i=0; i<drops; i++) {
    const minimum = boss ? Math.max(minRarity,i===0 ? 2 : 1) : minRarity
    const item = drawItem(s,depth,i===0 && boss,minimum,slot)
    // Keep the only copy of each boss relic even if it overflows the bag.
    const missing = item.rarity===4 && !s.bag.some(other=>other.key===item.key)
    if (s.bag.length>=MAX_BAG && !missing) {
      autoSalvaged.push(item)
      purse += salvageValue(item)
    } else {
      s.bag.push(item)
      items.push(item)
    }
  }
  const count = runes ?? (boss || room===2 || next(s)<0.18 ? 1 : 0)
  for (let i=0; i<count; ++i) {
    const options = RUNES.filter(r=>s.runes[r.id]<RUNE_THRESHOLDS.at(-1))
    if (!options.length) {
      purse += 24
      continue
    }
    const {id} = pick(s,options)
    s.runes[id]++
    shards.push(id)
  }
  s.silver = Math.min(MAX_SILVER,s.silver+purse)
  return {
    xp:gained, silver:s.silver-oldSilver, levels:s.level-oldLevel,
    items, runes:shards, autoSalvaged,
  }
}

// Import boundary for parsed JSON. Recompute item text, stats and flags from
// their template so corrupted display strings cannot reach a menu or combat.
function record(v) {
  return v!==null && typeof v==='object' && !Array.isArray(v)
}
function matches(actual,canonical) {
  if (actual===canonical) return true
  if (!record(actual) || !record(canonical) ||
      Object.keys(actual).length!==Object.keys(canonical).length) return false
  for (const k of Object.keys(canonical)) {
    if (!Object.hasOwn(actual,k) || !matches(actual[k],canonical[k])) return false
  }
  return true
}
function validItem(item,nextId) {
  if (!record(item) || !inRange(item.id,1,nextId-1) ||
      !inRange(item.rarity,0,4) || typeof item.locked!=='boolean') return false
  const base = patternByKey.get(item.key)
  if (!base) return false
  const starter = item.id<=starters.length
  if (starter) {
    if (base!==starters[item.id-1] || item.rarity!==0 || item.locked) return false
  } else if (starters.includes(base) || (item.rarity===4)!==vestiges.includes(base)) return false
  const prefix = affixByName.get(item.affix?.name)
  if (!!item.rarity!==!!prefix) return false
  const canonical = makeItem(item.id,base,item.rarity,prefix,starter)
  canonical.locked = item.locked
  return matches(item,canonical)
}
function validList(list,max) {
  return Array.isArray(list) && list.length<=max && new Set(list).size===list.length
}
export function validArmory(s) {
  if (!record(s) || s.version!==PROFILE_VERSION || !inRange(s.rng,0,0xffffffff) ||
      !inRange(s.nextId,starters.length+1,Number.MAX_SAFE_INTEGER) ||
      !inRange(s.level,1,MAX_LEVEL) || !inRange(s.xp,0,Math.max(0,xpNext(s)-1)) ||
      !inRange(s.silver,0,MAX_SILVER) || !inRange(s.pity,0,7) ||
      !validList(s.deck,SLOTS.length) || !s.deck.every(k=>SLOTS.includes(k)) ||
      !record(s.bossPity) || !BOSSES.every(k=>inRange(s.bossPity[k],0,2))) return false

  if (!Array.isArray(s.bag) || s.bag.length>MAX_BAG+BOSSES.length ||
      !record(s.slots) || !record(s.runes) || s.runes.tide===0 ||
      !RUNES.every(r=>inRange(s.runes[r.id],0,RUNE_THRESHOLDS.at(-1)))) return false
  const ids = new Set(), relics = new Set(), socketed = new Set()
  for (const item of s.bag) {
    if (!validItem(item,s.nextId) || ids.has(item.id)) return false
    ids.add(item.id)
    if (item.rarity===4) relics.add(item.key)
  }
  if (s.bag.length>MAX_BAG+relics.size || !starters.every((_,i)=>ids.has(i+1))) return false
  for (const slot of SLOTS) {
    const cell = s.slots[slot]
    if (!record(cell) || !inRange(cell.rank,0,MAX_FORGE) ||
        itemById(s,cell.id)?.slot!==slot) return false
    if (cell.rune!==null) {
      if (!runeRank(s,cell.rune) || socketed.has(cell.rune)) return false
      socketed.add(cell.rune)
    }
  }

  if (!validList(s.talents,TALENTS.length)) return false
  for (const id of s.talents) {
    const node = talentById.get(id)
    if (!node || (node.requires.length && !node.requires.some(k=>s.talents.includes(k)))) return false
  }
  return points(s)>=0&&validSkills(s)
}
