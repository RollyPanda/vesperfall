// Damage, resilience, tempo, room recovery and the reward multiplier are
// selected together. Story is a low-pressure way to learn manual aim.
export const MODES={
  story:    {power:.68,hp:.86,pace:.96,heal:.12,rewards:1},
  normal:   {power:1.3,hp:1.23,pace:1.09,heal:.075,rewards:1},
  nightmare:{power:1.61,hp:1.45,pace:1.14,heal:.045,rewards:1.3},
  abyss:    {power:1.93,hp:1.68,pace:1.22,heal:0,rewards:1.6}
}

const curses=[
  {id:'pyre',name:'Funeral Pyres',icon:'flame',text:'Slain enemies erupt after a short delay.'},
  {id:'gallows',name:'The Gallows',icon:'crossed',text:'Rows of rifts cut across the floor. Step out of line.'},
  {id:'bells',name:'Death Knell',icon:'clock',text:'A bell marks your position three times. Keep moving.'}
]
export function affliction(seed,mode,depth,type){
  if(mode==='story'||depth<2||['practice','entry','trader','vault'].includes(type))return null
  if(type==='boss'&&mode!=='abyss')return null
  // Both gates have stable previews. Restoring a save never rerolls a curse.
  let n=(seed^Math.imul(2654435761,depth))>>>0
  for(const c of type)n=Math.imul(n^c.charCodeAt(0),16777619)>>>0
  n=(n^(n>>>16))>>>0
  if(mode==='normal'&&(depth<3||n%100>=46))return null
  if(mode==='nightmare'&&n%100>=75)return null
  return type==='boss'?curses[1+n%2]:curses[(n>>>9)%curses.length]
}

export function perilTick(g,alive,dt){
  const {stage:s,room:r,data:d}=g
  const h=d.hero
  // A single, telegraphed second-phase escort. Existing summons and
  // ground attacks keep the same rules as before.
  if(r.escort&&!s.mustering&&alive.some(f=>f.boss&&f.enraged)){
    s.mustering=1.85
    g.ui.notify('Reinforcements at the far gate',1800,'crossed')
    for(const f of r.escort)g.view.fx.ring(f.x,f.z,1.75,0xf67346,1.85)
  }
  if(s.mustering>0&&alive.some(f=>f.boss)){
    s.mustering-=dt
    if(s.mustering<=0){
      s.mustering=-1
      for(const f of r.escort)g.engine.spawn(f)
      g.audio.sfx('spawn')
    }
  }
  if(!r.curse||!alive.length)return
  const hazard=(x,z,radius,delay)=>{
    if(Math.abs(x)>r.rx-.4||Math.abs(z)>r.rz-.4)return
    g.engine.wasm.hazard(2,x,z,radius,r.trapPower,delay)
  }
  if(r.curse.id==='pyre'){
    for(const e of d.events)if(e.type==='kill'&&d.foes[e.id-1]?.enemy)hazard(e.x,e.z,2.35,1.08)
    return
  }
  s.nextCurse=(s.nextCurse??3.6)-dt
  if(s.nextCurse>0)return
  const count=s.curseBeats=(s.curseBeats||0)+1
  g.audio.sfx('wind')
  if(r.curse.id==='gallows'){
    const a=(count%4)*Math.PI/4
    for(let n=-3;n<=3;n++)hazard(h.x+Math.cos(a)*n*2.38,h.z+Math.sin(a)*n*2.38,1.61,1.28)
    s.nextCurse=5.2
  }else{
    hazard(h.x,h.z,1.97,1.11)
    s.nextCurse=count%3?.6:5.5
  }
}
