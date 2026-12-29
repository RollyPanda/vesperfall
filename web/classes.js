// One active character plus up to four resting characters. The active armory
// remains at the original save paths so existing characters and runs load as
// Warriors without a conversion or a destructive reset.
import * as A from './armory.js'

const trait=(name,stats)=>({name,stats})
// Each set has two possible drops for each of the three armor slots. This
// groups existing patterns by their innate traits, independent of the affix.
export const ARMOR_SLOTS=['helm','chest','boots']
const familyByKey=new Map([
  ['h1','h4','c0','c2','b1','b5'], // guard
  ['h0','h3','c3','c4','b0','b4'], // assault
  ['h2','h5','c1','c5','b2','b3']  // Echo
].flatMap((keys,i)=>keys.map(key=>[key,i])))
const armorSets=(guard,defense,assault,offense,echo)=>[
  {name:guard,icon:'shield',bonuses:[{armor:2},defense]},
  {name:assault,icon:'wind',bonuses:[{haste:3},offense]},
  {name:echo,icon:'echo',bonuses:[{focus:4},{echo:5}]}
]
export const TIERS=[2,4,6]
export const ROLES=[
  {
    name:'Warrior',icon:'blade',color:'#eea36e',style:'Heavy assault',armor:'Vigil plate',
    sets:armorSets('Rampart',{thorns:5},'Vanguard',{stagger:5},'Moonfall'),
    weapons:A.WEAPONS,stats:{},title:'The last of the watch',
    story:'You held the western stair until the rain turned to ash. The banner still bears the names of those who stayed.',
    passive:['Breaker','Fully charged blows deal 35% more posture damage. Capitalize on a stagger with a crushing follow-up.'],
    power:['Warcry','Recover 30 stamina. Deal 25% more weapon damage for 6 seconds.','flame'],
    tactics:'Build a combo, break their guard and finish with a charged strike.',
    talents:[
      [trait('Iron Jaw',{hp:10}),trait('Savage Edge',{crit:4})],
      [trait('Hammer Arm',{stagger:17}),trait('Blood March',{regen:3,stamina:8})],
      [trait('Fallen Standard',{echo:24,focus:12}),trait('Red Comet',{leap:32,critDamage:14})]
    ]
  },
  {
    name:'Paladin',icon:'shield',color:'#ffda80',style:'Guard & counter',armor:'Votive plate',
    weapons:['Warhammer','Flanged Mace','Great Maul'],stats:{hp:12,armor:6,speed:-.48,haste:-4},
    starter:['Bellwarden','Saint’s Mercy','Cathedral Maul','Votive Helm','Votive Plate','Votive Greaves'],
    sets:armorSets('Sanctum',{thorns:5},'Templar',{stagger:5},'Vespers'),
    startLore:[
      'The belfry guard wore this hammer on a cord of red wool.',
      'A novice filed the burrs from every flange.',
      'Two stonecutters carried it up the nave. You carried it out.',
      'Candle wax fills the dents along the brow.',
      'The oath is etched inside, over your heart.',
      'Kneeling on stone has worn the gold away.'
    ],
    drops:{
      w0:['Rose Mallet','A silver rose on the hammer face leaves its mark in steel.'],
      w1:['Gatewarden','The crossbar catches a blade just above the knuckles.'],
      w2:['Penance','An iron hammer sized to fit the cracks in a prison wall.'],
      w3:['Matins','Strike once and the chapel bell answers from below.'],
      w4:['Quick Mass','The six thin flanges whistle through the air.'],
      w5:['Crook of Mercy','A curved guard turns a blow aside with a twist.'],
      w6:['Falling Saint','A winged figure dives headfirst down the haft.'],
      w7:['Choirmaster','Each rib of the mace sings a different note.'],
      w8:['Tithebreaker','The maul that opened the prince’s strongbox.'],
      w9:['Hearthstone','The head holds a brick from the first hospice.'],
      wa:['Great Peal','The monks swung this maul to ring the siege bell.'],
      wb:['Second Amen','A second handprint warms the wood below your own.'],
      h0:['Sunburst Helm','A thin band of shade cuts the noon glare.'],
      h1:['Almoner’s Helm','A sloping brow bears the scars of a dozen deflections.'],
      h2:['Cantor’s Crown','Hum a note and the gold band hums it back.'],
      h3:['Siege Visor','Its narrow slit frames a single point on the gate.'],
      h4:['Thorn Halo','The thorns point out, away from the penitent.'],
      h5:['Garnet Mitre','The gems above your temples beat with two pulses.'],
      c0:['Hospice Plate','The breastplate still bears a child’s tiny palm print.'],
      c1:['Chalice Mantle','A silver cup rests in a fold of warm wool.'],
      c2:['Rosewire Mail','Each little barb is shaped like a chapel spire.'],
      c3:['Seraph Plate','Gold wings unfold at the shoulders as you rise.'],
      c4:['Marching Cuirass','Seven sliding plates open with each breath.'],
      c5:['Antiphon','A choir of faces looks out from the polished steel.'],
      b0:['Courier Greaves','The first warning reached the city on these feet.'],
      b1:['Cloister Shoes','The soles slip neatly under a trailing robe.'],
      b2:['Comet Sabatons','The foundry melted a star to cast the heels.'],
      b3:['Organ Greaves','Wind passes through little pipes at the ankles.'],
      b4:['Procession Spurs','The honor guard kept pace with a double drum.'],
      b5:['Kneeler’s Iron','Broad steel plates protect the knees in prayer.']
    },
    title:'The keeper of broken vows',
    story:'Your order swore to protect the crown. Now the dead wear it, and the old vows demand a different kind of mercy.',
    passive:['Sanctuary','Guarding costs 30% less stamina. Perfect parries restore 4 HP. Heavy blows crush enemy posture.'],
    power:['Iron Vow','For 5 seconds, frontal hits deal 55% less and blocking is free. Dodge violet attacks.','shield'],
    arts:[['Shield Rush','Drive forward 3 m, bash enemies and force them back.','dodge'],
      ['Consecration','Place a seal 3 m ahead over a foe. Stand inside when it bursts to recover 12 HP.','star']],
    tactics:'Face incoming blows with your shield. Parry to heal and punish the opening with your hammer.',
    talents:[
      [trait('Iron Litany',{armor:3}),trait('Pilgrim’s Grip',{stamina:15})],
      [trait('Absolution',{parry:24}),trait('Tithe of Iron',{thorns:18})],
      [trait('Saint’s Blood',{flask:15,hp:8}),trait('Cathedral Bell',{stagger:20,focus:14})]
    ]
  },
  {
    name:'Archer',icon:'bow',color:'#90dfb0',style:'Ranged precision',armor:'Briar leather',
    weapons:['Hunting Bow','Shortbow','Longbow'],stats:{hp:-18,speed:.3,crit:3},
    starter:['Briarwood Bow','Fletchling','Old Yew','Briar Hood','Briar Leather','Briar Boots'],
    sets:armorSets('Hart',{dodge:5},'Falcon',{crit:2},'Nightjar'),
    startLore:[
      'You cut the stave from a hedge behind the watchtower.',
      'A small bow for following a hare through the brush.',
      'The pale stave bends under the weight of both hands.',
      'A strip of green linen shades the drawing eye.',
      'The bowstring has polished a line across the hide.',
      'Dried pine needles cling to the laces.'
    ],
    drops:{
      w0:['Kestrel Bow','A white feather at the grip stirs in the slightest wind.'],
      w1:['Warden’s Ash','A strip of elk horn guards the hand on the stave.'],
      w2:['Boar Hunter','The bowyer tested it against an oak door at fifty paces.'],
      w3:['Larksong','A second string rings in the valley after every shot.'],
      w4:['Swiftsnap','A short bend of hazel, strung with river silk.'],
      w5:['Fox in Ferns','The tips curl inward to clear the undergrowth.'],
      w6:['High Perch','Made for shooting down from the forest canopy.'],
      w7:['Cricket Bow','The string chirps in time with your pulse.'],
      w8:['Stag’s Bane','Two fine antler nocks hold a string as taut as wire.'],
      w9:['Deep Roots','Sap rises through the yew each spring.'],
      wa:['Siege Longbow','A full draw sends a shaft through both sides of a shield.'],
      wb:['Duskwing','At full draw, a second arrow takes shape in the shadow.'],
      h0:['Hawkeye Hood','A stiff brim keeps rain off your lashes.'],
      h1:['Buckskin Cap','A curve of horn above the ear catches a passing blade.'],
      h2:['Owlet Cowl','Fold back the ear flaps to hear mice beneath the snow.'],
      h3:['Goshawk Mask','A beak of black horn points down the arrow shaft.'],
      h4:['Bramble Hood','Burrs catch in the fingers of anyone who grabs the hood.'],
      h5:['Redwing Veil','A red feather brushes your skin with every heartbeat.'],
      c0:['Elkhide Vest','The hide is thickest over the ribs.'],
      c1:['Forager’s Coat','The waxed pockets still smell of mint and nettle.'],
      c2:['Hedge Leathers','Blackthorn spines bristle along the shoulders.'],
      c3:['Osprey Harness','The quiver stays level even on a steep descent.'],
      c4:['Pinewatch Jerkin','Soft laces give as you draw a breath.'],
      c5:['Starling Mantle','A thousand dark feathers take flight in the moonlight.'],
      b0:['Harefoot Boots','The heels barely touch the ground.'],
      b1:['Fawn Treads','Soft hide folds flat as you tumble under a branch.'],
      b2:['Diving Owl','A fall from the highest limb leaves two neat prints.'],
      b3:['Reed Walkers','The marsh patrol crossed the fen in one night.'],
      b4:['Kite Spurs','A short step sets the next arrow on its rest.'],
      b5:['Old Oak Boots','Bark scales turn the teeth of a hunting trap.']
    },
    title:'The eye of the dying forest',
    story:'The crows left the pines three nights before the bells fell silent. You followed them here with a quiver full of blackthorn.',
    passive:['Far Sight','Arrows traveling over 7 m deal 30% more damage. Fully drawn shots pierce. Lead moving targets.'],
    power:['Quickdraw','Increase your shooting and draw speed by 45% for 6 seconds.','bow'],
    arts:[['Scattershot','Loose five arrows in a fan. Catch a rush before it reaches you.','bow'],
      ['Pinion','Fire a piercing arrow that marks and slows its victims.','focus']],
    tactics:'Aim at chest height. Lead your shots and keep your distance. Hold a heavy shot to draw the bow.',
    talents:[
      [trait('Fletching',{haste:5}),trait('Fleetfoot',{speed:.32})],
      [trait('Hawk Eye',{crit:5}),trait('Running Draw',{regen:4,dodge:5})],
      [trait('Heartseeker',{critDamage:28}),trait('Ghost String',{echo:28,focus:10})]
    ]
  },
  {
    name:'Assassin',icon:'crossed',color:'#dcb0ff',style:'Flank & evade',armor:'Vesper silk',
    weapons:['Twin Daggers','Hook Knives','Twin Sabers'],stats:{hp:-16,speed:.45,haste:6,crit:4},
    starter:['Twin Thorns','Hook Knives','Dusk Sabers','Veil Mask','Vesper Silk','Silent Soles'],
    sets:armorSets('Black Silk',{dodge:5},'Widow',{critDamage:5},'Moth'),
    startLore:[
      'A pair of slim blades from the queen’s rose garden.',
      'The left hook still holds a thread of royal purple.',
      'Two dark curves of steel, drawn at the change of guard.',
      'You stitched the mouth closed yourself.',
      'The lining conceals a floor plan of the palace.',
      'Soft enough to cross the nursery at midnight.'
    ],
    drops:{
      w0:['Ivory Fangs','A red line on each point marks the depth of a heart.'],
      w1:['Crossguards','The guards lock together to catch a descending sword.'],
      w2:['Door Nails','Two square spikes prise apart the links in a mail shirt.'],
      w3:['Whisper Pair','Speak into one hilt and the other repeats the words.'],
      w4:['Shears','The twin hooks close like a tailor’s scissors.'],
      w5:['Cat’s Cradle','A thread between the blades turns a thrust aside.'],
      w6:['Rafter Hooks','A nick in each tip matches the beam over the throne.'],
      w7:['Quiet Hours','One knife marks the hour, the other the minute.'],
      w8:['King and Pawn','One saber draws the eye. The shorter one ends the game.'],
      w9:['Red Ribbons','Long silk ties bind both grips to your wrists.'],
      wa:['Twin Crescents','Heavy tips pull both blades down in a single arc.'],
      wb:['Mirror Guests','Two blades in your hands. Four in the looking glass.'],
      h0:['Spider Mask','Eight little lenses frame the gaps in a suit of armor.'],
      h1:['Silk Visor','Steel wires hidden in the seam deflect a knife.'],
      h2:['Luna Veil','The antennae tremble when the lamps go out.'],
      h3:['Bone Grin','A row of filed teeth smiles back at the guard.'],
      h4:['Needle Hood','A seamstress left her pins in the hem.'],
      h5:['Rouge Mask','The painted cheeks flush after a kill.'],
      c0:['Velvet Doublet','A second lining hides a palm of hammered steel.'],
      c1:['Apothecary Wrap','A vial of antidote rides beside each poison.'],
      c2:['Briar Shroud','A hand on your shoulder comes away bleeding.'],
      c3:['Wallrunner’s Vest','A silk sling keeps the blades close on the way down.'],
      c4:['Dancer’s Silks','Cut for a full turn on the narrowest balcony.'],
      c5:['Mothwing Cape','The eyes on the back blink just after you do.'],
      b0:['Silk Runners','From the ballroom to the roof in seven steps.'],
      b1:['Smoke Soles','The soft toe bends around a window ledge.'],
      b2:['Lampwick Boots','Black heels leave two sparks on the cobbles.'],
      b3:['Night Shift','Each sole holds a twist of bitter, fragrant leaf.'],
      b4:['Puppet Slippers','A tug on a thread and the dance begins again.'],
      b5:['Steel Stockings','A fine mesh of rings vanishes under the silk.']
    },
    title:'The shadow under the throne',
    story:'You remember every secret passage and every sleeping guard. Tonight someone else has your old orders.',
    passive:['Backstab','Strike from behind for 65% more damage. Fully charged attacks set enemies alight.'],
    power:['Shroud','Move 25% faster and roll through enemies without spending stamina for 5 seconds.','eclipse'],
    arts:[['Night Slip','Cut through your enemies with a 4 m dash. Turn back for a backstab.','wind'],
      ['Venom Fan','Throw three incendiary knives across a narrow arc.','flame']],
    tactics:'Strike across a flank, turn your aim and stab before they can face you.',
    talents:[
      [trait('Black Step',{dodge:10}),trait('Needlepoint',{crit:4})],
      [trait('Blood Silk',{lifesteal:1}),trait('Glass Edge',{critDamage:16,haste:3})],
      [trait('Midnight Veil',{focus:20,echo:18}),trait('Last Breath',{haste:8,regen:4})]
    ]
  },
  {
    name:'Lancer',icon:'glaive',color:'#95cdeb',style:'Reach & spacing',armor:'Drake lamellar',
    weapons:['Leaf Spear','Trident','War Lance'],stats:{hp:4,stamina:6,speed:-.08},
    starter:['Leaf Spear','Fork of Tides','War Lance','Drake Helm','Drake Lamellar','Drake Spurs'],
    sets:armorSets('Ironclad',{dodge:5},'Wyvern',{stagger:5},'Gale'),
    startLore:[
      'The point bears the stamp of the bridge patrol.',
      'Three prongs for spearing fish from the saddle.',
      'The shaft still bears the captain’s colors.',
      'The plume has dried crooked since the fall.',
      'River grit crunches between the scales.',
      'The rowels spin easily, even after all that water.'
    ],
    drops:{
      w0:['Heron Spear','The narrow head parts the water without a ripple.'],
      w1:['Bridgekeeper','A crosspiece below the point holds a sword at bay.'],
      w2:['Boar’s Tusk','A ridge along the blade splits a shield from rim to rim.'],
      w3:['Reed Singer','The hollow shaft sings in the high passes.'],
      w4:['Three Swifts','The tines dip and turn like birds over a stream.'],
      w5:['Toll Fork','The ferryman traded this weapon for passage inland.'],
      w6:['Storm Prongs','Lightning once struck all three tips at once.'],
      w7:['Stillwater','Three ripples meet beneath the middle tine.'],
      w8:['Drake’s Tooth','An old fracture marks the spot where the scale gave way.'],
      w9:['Last Standard','A fold of the banner cushions the lance rest.'],
      wa:['Bridgebreaker','The iron point holds a sliver of the keystone.'],
      wb:['Ghost Cavalry','Lower the lance and a hundred hooves answer.'],
      h0:['Wyrm Sallet','A slit between scales gives a clear view down the shaft.'],
      h1:['Gate Helm','The brow slopes like the roof of a watchtower.'],
      h2:['Windcrest','Even underground the horsehair streams behind you.'],
      h3:['Horned Visor','A charging drake once bent both horns flat.'],
      h4:['Pike Crown','A row of short spears protects the neck.'],
      h5:['Dawn Plume','The scarlet feathers grow darker on the march.'],
      c0:['Rider’s Lamellar','A band of iron holds the ribs tight in a fall.'],
      c1:['Rain Mantle','Water beads along the hem and runs into a silver flask.'],
      c2:['Spined Hauberk','Rows of hooked scales turn a grapple into a wound.'],
      c3:['Wing Harness','The shoulder straps spread wide as you leave the saddle.'],
      c4:['Chaser’s Mail','The scales lift and fall like the flanks of a racehorse.'],
      c5:['Cloud Cuirass','The metal reflects a rider on a pale horse.'],
      b0:['Coursing Spurs','The last relay rider wore these all the way to the sea.'],
      b1:['Saddle Boots','The soles slide free of a stirrup in a fall.'],
      b2:['Thunder Heels','The stones remember the weight of a cavalry charge.'],
      b3:['Pass Greaves','Warm fleece lines the steel for the long climb.'],
      b4:['Tourney Spurs','The crowd heard the jingle just before the first thrust.'],
      b5:['Knight’s Sabatons','A fallen mount left a hoofprint on the toe.']
    },
    title:'A rider without a mount',
    story:'The bridge took the entire cavalry. You climbed back up the cliff with your lance and the captain’s plume.',
    passive:['Killing Reach','Thrusts from beyond 2.8 m deal 40% more damage. Charge to drive through a line of enemies.'],
    power:['Long Guard','Gain 1.4 m of thrust reach and double thrust posture damage for 6 seconds.','glaive'],
    arts:[['Javelin','Hurl a spear that pierces and slows enemies in its path.','glaive'],
      ['Reaping Hook','Sweep a wide arc and drag enemies toward you.','wind']],
    tactics:'Retreat while thrusting. Keep enemies at the spearhead and line them up for charged attacks.',
    talents:[
      [trait('Footwork',{speed:.25}),trait('Grounded',{armor:3})],
      [trait('Impaler',{stagger:18}),trait('Pikewall',{stamina:12,parry:15})],
      [trait('Storm Vault',{leap:35,focus:10}),trait('Dragon Fang',{crit:6,critDamage:12})]
    ]
  }
]
export const roleOf=save=>save.role??0
export const current=save=>ROLES[roleOf(save)]
export const validRole=i=>Number.isInteger(i)&&i>=0&&i<ROLES.length
export const kills=save=>save.book.mastery.reduce((sum,n)=>sum+n,0)
export function kitOf(save,role){
  if(role!==roleOf(save))return save.roster?.[role]??null
  return {armory:save.armory,mastery:save.book.mastery,arts:save.settings.arts,dye:save.settings.dye}
}
export function switchRole(save,role){
  const old=roleOf(save)
  if(save.run||!validRole(role)||role===old)return false
  const roster=save.roster??=ROLES.map(()=>null)
  const next=roster[role]??{armory:A.createArmory((save.armory.rng^Math.imul(0x9e3779b1,role+1))>>>0||1),
    mastery:[0,0,0],dye:0}
  roster[old]=kitOf(save,old)
  roster[role]=null
  save.role=role;save.armory=next.armory
  save.book.mastery=next.mastery
  if(next.arts)save.settings.arts=next.arts
  else delete save.settings.arts
  save.settings.dye=next.dye
  return true
}
export function chooseTalent(save,tier,choice){
  if(!Number.isInteger(tier)||tier<0||tier>=TIERS.length||![0,1,2].includes(choice))return false
  const a=save.armory
  if(a.level<TIERS[tier]||(a.path?.[tier]??0)===choice)return false
  a.path??=[0,0,0];a.path[tier]=choice
  return true
}
export function validPath(armory){
  const p=armory?.path
  return p===undefined||(Array.isArray(p)&&p.length===3&&p.every((v,i)=>[0,1,2].includes(v)&&(!v||armory.level>=TIERS[i])))
}
export function pointsReady(a){return TIERS.filter((level,i)=>a.level>=level&&!a.path?.[i]).length}
export function armorSet(save,it){
  if(it?.starter||!ARMOR_SLOTS.includes(it?.slot))return null
  return current(save).sets[familyByKey.get(it.key)]??null
}
export function wornSets(save,preview=null){
  const counts=new Map()
  for(const slot of ARMOR_SLOTS){
    const it=preview?.slot===slot?preview:A.equipped(save.armory,slot)
    const set=armorSet(save,it)
    if(set)counts.set(set,(counts.get(set)||0)+1)
  }
  return counts
}
// Gear has first claim on the shared equipment cap in the sheet's source
// breakdown. Any remainder includes talents, class modifiers and run bonuses.
export function gearBonuses(save,preview=null){
  const totals={}
  const add=part=>{
    for(const [key,n] of Object.entries(part)){
      totals[key]=Math.min(A.STAT_CAPS[key]-A.BASE[key],Math.round(((totals[key]||0)+n)*100)/100)
    }
  }
  for(const slot of A.SLOTS)add(A.slotStats(save.armory,slot,preview))
  for(const [set,count] of wornSets(save,preview)){
    for(let i=0;i<count-1;i++)add(set.bonuses[i])
  }
  return totals
}
export function modifyStats(save,s,preview=null){
  const role=current(save)
  s.role=roleOf(save)
  function boost(stats,capped=false){
    for(const [k,v] of Object.entries(stats)){
      const n=Math.round((s[k]+v)*100)/100
      s[k]=capped?Math.min(A.STAT_CAPS[k],n):n
    }
  }
  // Apply both thresholds before class, mastery and run bonuses. Like runes
  // and affixes, set bonuses respect the permanent equipment ceilings.
  for(const [set,count] of wornSets(save,preview)){
    for(let i=0;i<count-1;i++)boost(set.bonuses[i],true)
  }
  boost(role.stats)
  // Ranks apply after the equipment ceilings. They still affect a fully forged kit.
  if(save.armory.skills)boost(A.skillBonuses(save.armory))
  for(const [i,n] of (save.armory.path||[]).entries())if(n)boost(role.talents[i][n-1].stats)
  return s
}
// The same immutable description feeds the full renderer, compatibility
// renderer and fitting room. Trying on an item never mutates the inventory.
export function appearance(save,preview=null){
  const a=save.armory,gear={}
  for(const slot of A.SLOTS){
    const item=preview?.slot===slot?preview:A.equipped(a,slot)
    const {rank,rune}=a.slots[slot]
    gear[slot]={key:item.key,rarity:item.rarity,rank,rune}
  }
  const weapon=preview?.slot==='weapon'?preview:A.equipped(a,'weapon')
  return {role:roleOf(save),weapon:weapon.weapon,dye:save.settings.dye,
    tier:Math.min(5,weapon.rarity+Math.floor(a.slots.weapon.rank/3)),gear}
}
// Class text is a view of the canonical item, never persisted to a save.
export function gear(save,it){
  const role=current(save)
  if(!role.starter||it.slot==='charm')return it
  if(it.starter){
    const i=Number(it.key[1])
    return {...it,name:role.starter[i],description:role.startLore[i]}
  }
  if(!Object.hasOwn(role.drops,it.key))return it
  const [name,description]=role.drops[it.key]
  return {...it,name,description}
}
