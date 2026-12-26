// The first voice is relative to D2, the other voices to D3. Open chords
// leave the upper middle frequencies for the melody and combat warnings.
const voicings={
  d:[0,0,7,15], b:[-4,0,8,15], f:[3,-2,7,15], c:[-2,2,5,10],
  g:[5,0,8,17], a:[-5,-2,7,14], A:[-5,-1,7,14], E:[1,1,8,17],
  G:[5,2,9,12], e:[2,2,8,12], s:[0,2,7,12], C:[-2,0,5,14]
}

// Each line is one bar. Triples are eighth-note position, semitones above
// D4 and length. The descending second in bar one recurs at each gate.
const pieces=[
  {
    name:'A candle in the west',tempo:70,shift:0,lead:'lyre',progression:'dbfCgbAs',
    melody:[
      [0,0,2,2,7,2,4,14,3,7,12,1],
      [0,15,4,5,12,2,7,8,1],
      [0,7,3,3,3,1,4,10,3],
      [1,5,1,2,7,2,4,2,4],
      [0,5,2,2,8,2,4,12,3,7,10,1],
      [0,8,3,3,7,1,4,3,3],
      [0,2,2,2,7,2,4,11,3,7,14,1],
      [0,12,6]
    ]
  },
  {
    name:'The gate of evensong',tempo:85,shift:0,lead:'bell',progression:'dcbgdfeA',
    melody:[
      [0,12,3,3,14,1,4,15,3],
      [2,10,3,5,7,1,6,5,2],
      [0,3,2,2,7,1,3,8,3,6,12,2],
      [0,5,5],
      [1,0,1,2,7,2,4,12,4],
      [0,15,3,3,14,1,4,10,3],
      [0,8,3,3,5,1,4,2,3,7,0,1],
      [0,-1,4,6,7,2]
    ]
  },
  {
    name:'Orchard under glass',tempo:81,shift:5,lead:'reed',progression:'sGfcGbad',
    melody:[
      [1,7,2,3,12,1,4,14,3,7,12,1],
      [0,9,3,3,7,1,4,5,2,6,2,2],
      [0,3,4,5,7,1,6,10,2],
      [0,14,4,4,12,1,5,10,2],
      [1,17,2,3,14,1,4,12,4],
      [0,15,2,2,12,2,4,8,3],
      [0,7,3,3,10,1,4,14,2,6,10,2],
      [0,12,6]
    ]
  },
  {
    name:'Furnace procession',tempo:94,shift:-2,lead:'horn',progression:'dEdbgEAd',
    melody:[
      [0,0,3,3,0,1,4,7,3],
      [0,8,4,5,5,2],
      [0,7,3,3,3,2,6,0,2],
      [0,-4,5,6,3,2],
      [0,5,2,3,5,2,5,8,1,6,12,2],
      [1,8,2,3,5,1,4,1,3],
      [0,-1,2,2,2,1,3,7,4],
      [0,0,6]
    ]
  },
  {
    name:'The long eclipse',tempo:77,shift:3,lead:'glass',progression:'bgdCsfaA',
    melody:[
      [0,15,2,2,12,1,4,8,4],
      [0,5,4,5,12,3],
      [0,7,2,2,14,2,4,15,3,7,14,1],
      [0,10,5],
      [1,12,1,2,7,2,4,14,3],
      [0,15,3,4,19,3],
      [0,14,3,3,12,1,4,10,3,7,7,1],
      [0,11,4,5,14,2]
    ]
  },
  {
    name:'The chapter of wolves',tempo:108,shift:0,lead:'horn',progression:'dbEAdgEA',
    melody:[
      [0,0,2,3,7,2,6,12,2],
      [0,15,3,3,12,2,6,8,2],
      [0,5,3,3,1,1,4,5,3],
      [0,7,5,6,11,2],
      [0,12,2,2,7,1,3,3,2,6,0,2],
      [0,5,3,3,8,1,4,12,3],
      [1,13,2,3,8,1,4,5,2,6,1,2],
      [0,-1,4,4,7,2,6,11,2]
    ]
  }
]
const plucks=[
  [0,1,2,3,2,1,3,1],
  [1,2,3,1,0,2,3,2],
  [3,1,2,0,3,2,1,2],
  [0,2,1,3,2,3,0,1]
]
export function pieceFor(scene){
  return pieces[scene.menu?0:scene.boss?5:1+scene.biome]
}
export function transpose(scene){
  const p=pieceFor(scene)
  return p===pieces[5]?[0,5,-2,3][scene.biome]:p.shift
}

export function scoreBar(scene,bar){
  const piece=pieceFor(scene)
  const {tempo,lead,progression,melody}=piece
  const shift=transpose(scene)
  const b=bar%8,phrase=Math.floor(bar/8),section=phrase%4
  const boss=!!scene.boss&&!scene.menu
  const forge=scene.biome===2&&!scene.menu
  const tick=30/tempo
  const notes=[]
  let state=(41771*bar+137*(tempo+3))|1
  const variation=()=>{
    state^=state<<13;state^=state>>>17;state^=state<<5
    return state/2147483648
  }
  function add(name,at,pitch,units,gain,pan=0,lane='score'){
    if(name==='bow'&&pitch<43)name='bass'
    if(name==='horn'&&pitch>53)name='brass'
    if(name==='choir'&&pitch>63)name='soprano'
    if(name==='drum'&&pitch>43||name==='frame'&&pitch>53||
       name==='pulse'&&pitch>57||name==='lyre'&&pitch>79)pitch-=12
    const drift=variation()
    notes.push({
      name,time:Math.max(0,at*tick+drift*.011),pitch:pitch+drift*.034,
      length:units*tick,gain:gain*(1+variation()*.08),pan,lane
    })
  }
  const [low,tenor,alto,top]=voicings[progression[b]]
  const bass=38+low+shift,voice=50+shift
  const rest=section===2&&b<4
  const crest=section===1||section===3||boss
  const bell=scene.menu||scene.biome===0||scene.biome===3
  // A slow shared breath between bars. Sustained notes overlap on purpose.
  add('bow',0,bass,9,.235,-.11)
  add('bow',.08,voice+tenor,8.5,.16,.29)
  add(crest?'choir':'bow',.24,voice+alto,8.34,.13,-.37)
  if(!rest&&(!scene.menu||bar>0)){
    add('choir',.04,voice+top,9.2,crest ? .154:.107,.16)
  }
  if(b===7||b===3||boss&&b%2===0){
    add('horn',.18,bass+12,crest?6.55:4.8,.113,.24)
  }
  if(b%2===0)add('wind',0,55+variation()*2,16,.103,variation()*.41)
  if(forge&&b%2===1)add('ember',1,56,13,.23,variation()*.51)
  if((b===6||boss&&b===2)&&!rest)add('swell',5,61,3.5,.083,-.34)
  // The same phrase passes from a pluck to the reed or solo bell. The third
  // pass leaves a space for the harp and a high answer above the harmony.
  let solo=lead
  if(section===1)solo=lead==='horn'?'choir':lead==='reed'?'lyre':'reed'
  if(section===3&&lead!=='horn')solo=bell?'glass':'bell'
  if(!rest){
    const line=melody[b]
    const weight={horn:.182,glass:.089,bell:.138,lyre:.221,reed:.113,choir:.168}[solo]
    for(let i=0;i<line.length;i+=3){
      const [at,interval,length]=line.slice(i,i+3)
      const octave=solo==='horn'?-12:0
      const plucked=['lyre','bell','glass'].includes(solo)
      const duration=plucked?length+3.2:length+.71
      add(solo,at,62+shift+interval+octave,duration,weight*(at===0?1.12:1),-.16)
      if(crest&&i===0&&b%2===0){
        add(boss?'bell':'lyre',at+.09,62+shift+interval,length+2,.114,.42)
      }
      if(section===3&&length>=3&&b%2===1){
        add('lyre',at+1.5,voice+alto+12,2.5,.11,.34)
      }
    }
  }else{
    add(bell?'glass':'reed',1.5,voice+top+12,4.5,.082,-.33)
  }
  const harmony=[voice+tenor,voice+alto,voice+top,voice+alto+12]
  const pattern=plucks[(phrase+b)%4]
  const beats=rest||scene.biome===1&&!scene.menu ? [0,1,2,3,4,5,6,7] :
    scene.menu&&bar<8 ? [1.5,4,6.5] : [0,1,3,4.5,6]
  if(!boss||section===2){
    for(const at of beats){
      const note=harmony[pattern[Math.floor(at)]]
      add('lyre',at,note,3.3,rest ? .139:.096,at%2===0?-.46:.48)
    }
  }
  if(scene.menu){
    if(b===0||b===4)add('bell',0,74+shift,7,.104,.24)
    if(section!==0&&b%2===0)add('drum',0,bass,4,.153,0)
  }else{
    // March accents displace the bass on 3 + 3 + 2. This layer is mixed
    // independently, so combat can enter or leave without restarting a bar.
    for(let i=0;i<8;i++){
      const accent=i===0||i===3||i===6
      if(!accent&&!boss&&rest)continue
      const pitch=i===7||i===4 ? voice+alto : i===2||i===5 ? voice+tenor : bass+12
      add('pulse',i,pitch,1.2,accent ? .203:.113,i%2 ? .22:-.22,'battle')
      if(boss&&!accent&&b%2===1)add('pulse',i+.5,voice+tenor,.72,.09,.34,'battle')
    }
    add('drum',0,bass,4,.43,0,'battle')
    add('drum',3,bass+7,3,.264,.18,'battle')
    add('frame',6,bass+12,2,.301,-.32,'battle')
    if(b%2===1){
      add('drum',4.5,bass,3,.234,-.17,'battle')
      if(boss||b===7)add('frame',7.5,bass+12,1,.191,.29,'battle')
    }
    if(forge||boss){
      add(forge?'anvil':'frame',b%2?2:4,forge?55:44,3,forge ? .125:.238,.41,'battle')
      if(b%2===1)add('thunder',6.2,63,8,.128,-.35,'battle')
    }
    if(boss||crest){
      add('horn',b%2?3:0,bass,3.36,boss ? .233:.147,-.17,'battle')
      add('choir',b%2?3:0,voice+top,4.22,.127,.34,'battle')
    }
  }
  return {notes:notes.sort((a,b)=>a.time-b.time), duration:tick*8}
}
