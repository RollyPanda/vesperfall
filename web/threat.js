import {TICK} from './engine.js'
import {blocked} from './maze.js'

// These are presentation estimates for the hero's current position. Recheck
// each snapshot so moving out of a lane or interrupting a cast cancels the tell.
const HERO=.4,LOOKAHEAD=1
const glyph={slash:'blade',crush:'blade',riposte:'blade',rush:'blade',cleave:'dodge',nova:'dodge',
  arrow:'bow',orbs:'bow',fan:'bow',spiral:'bow'}
const life=[3,3.5,0,0,0,3.8,4] // Bolt in types.rs. Friendly shots have no warning.
const ticks=seconds=>Math.ceil(seconds/TICK-1e-5)*TICK
const byImpact=(a,b)=>a.time-b.time||Number(b.kind==='dodge')-Number(a.kind==='dodge')

export function covered(room,a,b,pad=0){
  if(blocked(room,a,b,pad))return true
  const x=b.x-a.x,z=b.z-a.z,length=Math.max(.00001,x*x+z*z)
  for(const p of room.pillars){
    const dx=p.x-a.x,dz=p.z-a.z,t=Math.max(0,Math.min(1,(dx*x+dz*z)/length))
    if((dx-x*t)**2+(dz-z*t)**2<(p.r+pad)**2)return true
  }
  return false
}

// First contact along a ray, including the projectile's width.
function entry(along,side,radius){
  const chord=radius*radius-side*side
  if(chord<=0||along<=0)return Infinity
  return Math.max(0,along-Math.sqrt(chord))
}

export function shotTime(s,h){
  if(!life[s.kind]||s.speed<=0)return Infinity
  const x=h.x-s.x,z=h.z-s.z
  const time=ticks(entry(x*s.dx+z*s.dz,x*s.dz-z*s.dx,s.r+HERO)/s.speed)
  return s.age+time<life[s.kind]?time:Infinity
}

export function strikeTime(f,h,events){
  const kind=glyph[f.pattern],wind=f.action==='windup'
  if(!kind||!f.enemy||f.hp<=0||(!wind&&f.action!=='attack'&&f.action!=='cast'))return Infinity
  // The snapshot's elapsed/phase includes haste, slows and the windup floor.
  // On the first tick only, the wind event supplies the duration instead.
  let wait=0
  if(wind){
    if(f.phase>0)wait=ticks(f.elapsed*(1/f.phase-1))
    else wait=ticks(events.find(e=>e.type==='wind'&&e.id===f.id)?.b??Infinity)
  }
  const x=h.x-f.x,z=h.z-f.z,along=x*f.dx+z*f.dz,side=x*f.dz-z*f.dx
  const elapsed=wind?0:f.elapsed
  if(f.pattern==='rush'){
    // enemy.rs tests contact *before* each step, until 84% of the lunge.
    const duration=.39*.84,speed=(f.range-.63)/duration
    const hit=ticks(entry(along,side,f.arc+.38)/speed)+TICK
    return elapsed+hit<duration?wait+hit:Infinity
  }
  if(!wind&&f.phase>=.15)return Infinity
  const release=wait+ticks(.15*(f.pattern==='riposte'?.56:.43))-elapsed
  const distance=Math.hypot(x,z)
  if(kind!=='bow')return distance<f.range+HERO&&along>=distance*Math.cos(f.arc)?release:Infinity

  // Only the nearest ray in the volley can be first to hit. After launch,
  // shotTime uses actual projectile positions and directions, including homing.
  let speed=13.7,r=.18,spread=0,step=1
  if(f.pattern==='fan'){speed=11.8;r=.27;spread=f.arc;step=spread/(f.boss?3:1)}
  if(f.pattern==='orbs'){speed=8.2;r=f.boss?.43:.32;spread=.56;step=spread/(f.enraged?2:1)}
  if(f.pattern==='spiral'){speed=9.8;r=.27;spread=Math.PI;step=2*Math.PI/(f.enraged?20:14)}
  const angle=Math.atan2(side,along)
  const miss=angle-Math.max(-spread,Math.min(spread,Math.round(angle/step)*step))
  const travel=entry(distance*Math.cos(miss),distance*Math.sin(miss),HERO+r)
  // The first projectile update runs on the release tick.
  return release+Math.max(0,ticks(travel/speed)-TICK)
}

// Reuse the short candidate list and its records across frames. Nothing in
// this layer feeds back into the camera, movement or targeting.
export class Threats{
  pool=[]
  marks=[]
  begin(data,room,view,parry,cue,prompt){
    this.data=data;this.room=room;this.view=view
    this.forward=view.direction()
    this.parry=.195+parry*.001
    this.marks.length=0
    const {w,h}=view
    this.size=Math.max(32,Math.min(52,w*.033,h*.056))
    // Leave the pools, radar, chain and bottom controls clear. Pull the
    // rear point up when the charge/riposte cue or a prompt occupies it.
    const em=Math.max(11,Math.min(21,w*.0105,h*.0182))
    this.inset=Math.min(w*.21,Math.max(w*.078,this.size*(data.streak>2?3.35:1.55)))
    this.top=Math.max(w<=730?.36*h:.21*h,this.size*3)
    const clearance=prompt?(w<=730?15:11.5):7.5
    const limit=Math.min(cue?.75*h-2.6*em:.83*h,.97*h-clearance*em)
    this.bottom=Math.max(.55*h,limit-this.size*.85)
  }
  add(source,kind,time,point){
    const {hero,invul}=this.data,{w,h}=this.view,a=this.forward
    if(!(time>0&&time<Infinity)||time<invul)return ''
    const urgent=time<=(kind==='dodge'?.32:this.parry)
    let x=w/2,y=h*.59,turn=0
    if(source){
      const dx=source.x-hero.x,dz=source.z-hero.z
      const right=dz*a.x-dx*a.z,ahead=dx*a.x+dz*a.z
      // The camera boom can see over an enemy behind the player. Keep that
      // attack on the rear arc even if its nameplate still projects on screen.
      if(ahead>0&&!point.behind&&point.x>42&&point.x<w-42&&point.y>46&&point.y<h*.8)
        return urgent?kind+'-now':kind
      const length=Math.hypot(right,ahead)||1
      x+=right/length*(w/2-this.inset)
      y=h/2-ahead/length*(ahead>0?h/2-this.top:this.bottom-h/2)
      turn=Math.atan2(right,ahead)
    }
    if(time>LOOKAHEAD)return ''
    const m=this.pool[this.marks.length]??={}
    m.x=x;m.y=y;m.turn=turn;m.kind=kind;m.time=time;m.urgent=urgent;m.floor=!source
    this.marks.push(m)
    return ''
  }
  foe(f,point){
    return this.add(f,glyph[f.pattern],strikeTime(f,this.data.hero,this.data.events),point)
  }
  finish(){
    const {hero,shots,zones}=this.data
    for(const s of shots){
      const time=shotTime(s,hero)
      if(time<=LOOKAHEAD&&!covered(this.room,hero,s,s.r*.7))
        this.add(s,'bow',time,this.view.project(s.x,1.05,s.z))
    }
    // Rain and siphon damage comes from the ground, even if their caster is
    // gone. Never use a ground warning to disclose that caster's location.
    for(const a of zones){
      if(a.kind!==0&&a.kind!==1&&a.kind!==5&&a.kind!==6)continue
      if(a.time<=LOOKAHEAD&&(a.x-hero.x)**2+(a.z-hero.z)**2<(a.r+.18)**2)
        this.add(null,'dodge',a.time)
    }
    this.marks.sort(byImpact)
    let n=0
    outer:for(const m of this.marks){
      for(let j=0;j<n;j++){
        const p=this.marks[j]
        if((p.x-m.x)**2+(p.y-m.y)**2<(this.size*1.7)**2)continue outer
      }
      this.marks[n++]=m
      if(n===3)break
    }
    this.marks.length=n
    return this.marks
  }
}
