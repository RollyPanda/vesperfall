import {KEY} from '../web/engine.js'
import {distance} from '../web/descent.js'

// Pursue the nearest target with lock-on. Sidestep close pillars blocking
// the path to avoid getting stuck on a column while chasing ranged enemies.
function approach(h,target,room) {
  const dist=distance(h,target)||1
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
export const styles={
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
  const zone=d.zones.some(z=>[0,1,5,6].includes(z.kind) && z.time<lead+.09 && distance(z,h)<z.r+.5)
  const shot=d.shots.some(s=>{
    if([2,3,4].includes(s.kind))return false // wave, needle, reflected
    const x=h.x-s.x,z=h.z-s.z,along=x*s.dx+z*s.dz
    return along>0 && along<s.speed*lead+s.r+.4 && Math.abs(x*s.dz-z*s.dx)<s.r+.75
  })
  const attacker=d.foes.find(f=>{
    if(f.action!=='windup'||!f.phase||f.hp<=0||distance(h,f)>f.range+.7)return false
    if(['summon','rain','siphon'].includes(f.pattern))return false
    if(['arrow','fan','spiral','orbs'].includes(f.pattern)&&distance(h,f)>3)return false
    return f.elapsed*(1/f.phase-1)<lead
  })
  if(!(zone||attacker||shot) || rng()>style.notice)return
  const roll=zone || d.guardLock>0 || ['cleave','nova'].includes(attacker?.pattern)
  if(roll && !d.roll && d.stamina>=23)return {...i,mx:-i.dz,mz:i.dx,buttons:KEY.dodge}
  if(!zone)return {...i,lock:attacker?.id??i.lock,mx:0,mz:0,buttons:KEY.guard}
}

export function decide(g,style,rng) {
  const d=g.data,h=d.hero
  const active=styles[style].skills
  const targets=d.foes.filter(f=>f.hp>0&&(f.enemy||f.kind==='beacon'))
  const score=f=>distance(h,f)-(active&&f.kind==='beacon'?7:0)
  const f=targets.sort((a,b)=>score(a)-score(b))[0]
  if(!f)return {mx:0,mz:0,dx:0,dz:-1,buttons:0}
  const i=approach(h,f,g.room)
  const defend=defense(d,i,styles[style],rng)
  if(defend)return defend
  const gap=distance(h,f)-f.r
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
