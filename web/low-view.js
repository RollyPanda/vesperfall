// Canvas 2D can still draw a perspective scene when a browser cannot
// provide WebGL 2. Physics, animation, hitboxes and the HUD are shared.
import {createLowActors} from './low-actors.js'
import {hex,lens,Painter} from './low-paint.js'
import {makeCourt,prop} from './low-world.js'
import {DYES} from './descent.js'
import {covered} from './threat.js'

const TAU=Math.PI*2
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
const violet='#e686ff',red='#ff644e',blue='#80fcff',gold='#ffcf74'
const shotTints=['#ffa64f','#ff5289',blue,'#c4fcff',gold,'#ff7157',violet,gold,'#81ffce','#8edfff']
const fieldTints=[violet,violet,blue,gold,'#7affad',violet,violet]

class Signals{
  rings=[]
  motes=[]
  sparks={burst:(x,y,z,c,n,s)=>this.burst(x,y,z,c,n,s)}
  clear(){this.rings.length=this.motes.length=0}
  ring(x,z,r,color,duration=.45,y=.11,half=Math.PI,heading=0){
    if(this.rings.length<64)this.rings.push({x,z,r,color:hex(color),duration,y,half,heading,t:0})
  }
  burst(x,y,z,c,n,speed){
    const color=hex(c)
    for(let i=0;i<Math.min(n,19)&&this.motes.length<180;i++){
      const a=i*2.399,v=(.38+.62*(i%5)/4)*speed
      this.motes.push({x,y,z,color,dx:Math.sin(a)*v,dz:Math.cos(a)*v,dy:1.1+(i%7)*.6,t:0})
    }
  }
  event(e,role){
    const {x,z,type,a,b,c,id}=e
    if(type==='swing'){
      if(c===8)this.ring(x,z,a,gold)
      else if(b>.01&&(role!==2||id!==0))this.ring(x,z,a,id?blue:c>=4?gold:blue,.25,.84,b,Math.atan2(e.dx,e.dz))
    }else if(type==='damage'||type==='hurt'||type==='kill'){
      this.burst(x,1,z,type==='hurt'?red:c?gold:blue,type==='kill'?16:8,3.5)
    }else if(type==='skill'||type==='heal'||type==='echo'||type==='phase'||type==='parry'||type==='mark'){
      const color=type==='heal'?'#7dffb6':type==='phase'?violet:type==='parry'?gold:blue
      this.ring(x,z,2.65,color)
      this.burst(x,.7,z,color,13,3.1)
    }else if(type==='burst')this.ring(x,z,a,id?violet:gold,.29)
    else if(type==='dodge'||type==='evade')this.burst(x,.5,z,blue,8,2.55)
  }
  draw(g,dt){
    const c=g.ctx,p=g.project
    this.rings=this.rings.filter(o=>{
      const f=(o.t+=dt)/o.duration
      if(f>=1||!Number.isFinite(o.r))return false
      c.globalAlpha=1-f
      const r=o.r*(.34+f*.66)
      g.arc(o.x,o.z,r,o.y,o.color+'22',o.color,2.6,o.heading,o.half)
      return true
    })
    this.motes=this.motes.filter(o=>{
      const t=o.t+=dt
      if(t>=.5)return false
      c.globalAlpha=1-t*2
      const q=k=>p(o.x+o.dx*k,o.y+o.dy*k-6*k*k,o.z+o.dz*k)
      g.line([q(t),q(t-.042)],o.color,2)
      return true
    })
    c.globalAlpha=1
  }
}

function warning(g,f){
  const {x,z,dx,dz,phase,pattern,range,arc,yaw}=f
  const p=g.project
  const hue=['nova','cleave','siphon','rain'].includes(pattern)?violet:red
  const fill=hue+(phase>.73?'79':'43')
  if(pattern==='arrow'||pattern==='rush'){
    const w=pattern==='arrow'?.34:arc
    const spot=(ahead,side)=>p(x+dx*ahead-dz*side,.081,z+dz*ahead+dx*side)
    g.face([spot(0,w),spot(0,-w),spot(range,-w),spot(range,w)],fill,hue,1.34)
    g.line([spot(phase*range,-w),spot(phase*range,w)],'#fff2c4',2)
  }else{
    const local=['rain','siphon','summon','spiral'].includes(pattern)
    const r=local?1.6:Math.min(7,range)
    const half=local?Math.PI:arc
    g.arc(x,z,r,.08,fill,hue,1.65,yaw,half)
    g.arc(x,z,Math.max(.1,r*phase),.09,hue+'29',hue,1.5,yaw,half)
  }
}

function projectile(g,s){
  const c=shotTints[s.kind]||gold,q=g.project
  const at=t=>q(s.x-s.dx*t,1.05,s.z-s.dz*t)
  g.line([at(0),at(s.kind===9?1.9:1.05)],c,2.7)
  g.line([at(.03),at(.44)],'#fff6e5',1.3)
  if(s.kind<7)g.gem(s.x,1.05,s.z,Math.max(.1,s.r),s.r,c,'#fff1dc',g.time*5)
  g.glow(s.x,1.05,s.z,s.r+.46,c,.66)
}

export class LowView{
  software=true
  autoScale=1
  zoom=0
  yaw=0
  pitch=0
  pain=0
  time=0
  constructor(input,options){
    this.input=input;this.options=options
    // A canvas that acquired WebGL cannot acquire a 2D context. Leave
    // pointer lock and listeners on the original and draw above it.
    const canvas=this.canvas=document.createElement('canvas')
    canvas.id='compat-world'
    canvas.setAttribute('aria-hidden','true')
    canvas.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none'
    const ctx=this.ctx=canvas.getContext('2d',{alpha:false})
    if(!ctx)throw Error('This browser cannot draw to a canvas.')
    this.painter=new Painter(ctx)
    this.fx=new Signals()
    this.figures=createLowActors()
    this.actors=this.figures.actors
    input.after(canvas)
    this.resize()
  }
  resize(){
    const w=this.w=this.input.clientWidth||innerWidth,h=this.h=this.input.clientHeight||innerHeight
    const cap=[770000,1300000,2100000][this.options.quality]
    const scale=Math.min(1.42,devicePixelRatio||1,Math.sqrt(cap/(w*h)))
    const c=this.canvas
    c.width=Math.round(w*scale);c.height=Math.round(h*scale)
    this.ctx.setTransform(c.width/w,0,0,c.height/h,0,0)
    this.ctx.lineJoin='round';this.ctx.lineCap='round'
  }
  enter(room,look){
    this.clear()
    this.room=room;this.outfit(look)
    this.court=makeCourt(room)
    this.yaw=0;this.pitch=0;this.pain=0
  }
  outfit(look){
    this.look={...look,dye:DYES[look.dye]?.[1]||'#b81932'}
  }
  clear(){
    this.figures.clear();this.fx.clear()
  }
  dispose(){this.clear();this.canvas.remove()}
  aim(x,y){
    const a=this.yaw+x*this.options.sensitivity
    this.yaw=Math.atan2(Math.sin(a),Math.cos(a))
    this.pitch=clamp(this.pitch+y*this.options.sensitivity*(this.options.invert?-1:1),-.15,.58)
  }
  direction(){return {x:Math.sin(this.yaw),z:-Math.cos(this.yaw)}}
  draw(d,s,dt){
    this.time+=dt
    const {w,h,room,ctx:c,painter:g,options,fx}=this
    const b=d.hero,items=[]
    Object.assign(this,lens(b,this.direction(),w,h,this.zoom,this.pitch,options.fov))
    const p=this.project
    const queue=(o,draw)=>{
      const m=p(o.x,1,o.z)
      if(m.depth>-.7)items.push({depth:m.depth,draw})
    }
    g.frame(this)
    this.court(g,d,s,queue,this.yaw)
    for(const a of d.zones){
      const tint=fieldTints[a.kind]||violet
      g.arc(a.x,a.z,a.r,.07,tint+'44',tint,2)
      g.arc(a.x,a.z,a.r*clamp(1-a.time/a.delay,.01,1),.075,tint+'38',tint,1.4)
    }
    const actor=f=>{
      const ally=f.id===0||f.id===99,rival=f.kind==='revenant'
      if(f.hp<=0&&f.id&&(f.elapsed>1.12||f.kind==='urn'||f.kind==='beacon'))return
      if(!ally&&covered(room,b,f))return
      const m=p(f.x,1,f.z)
      if(m.behind||Math.abs(m.x-w*.5)>w*.5+g.focal*2.9/m.depth)return
      if(f.action==='windup')warning(g,f)
      if(rival)g.arc(f.x,f.z,1.11,.12,'#f13deb28',f.enraged?red:violet,2)
      if(f.id===0&&['guard','charge','parry','echo'].includes(f.action))
        g.arc(f.x,f.z,1.1,.11,null,f.action==='charge'?gold:blue,2)
      if(f.id!==99)g.arc(f.x,f.z,(f.r||.42)*1.87,.05,'#0808129e',null,1,0,Math.PI,.72)
      if(f.kind==='urn'||f.kind==='beacon'){
        queue(f,()=>prop(g,f.x,f.z,f.kind,violet,true))
        return
      }
      const look=ally?this.look:rival?{...room.remnant,dye:'#7511a6'}:null
      queue(f,()=>{
        if(f.hp<=0&&f.id)c.globalAlpha=clamp((1.12-f.elapsed)*2.1,0,1)
        this.figures.draw(c,f,look,p,this.time)
        c.globalAlpha=1
        if(f.burn>0||f.slow>0||f.mark>0)g.glow(f.x,1.2,f.z,.9,f.burn>0?'#ff9b57':f.mark>0?violet:blue,.34)
      })
    }
    for(const f of d.foes)actor(f)
    if(d.ghost)actor(d.ghost)
    actor(b)
    for(const shot of d.shots)if(!covered(room,b,shot))queue(shot,()=>projectile(g,shot))
    for(const item of items.sort((a,b)=>b.depth-a.depth))item.draw()
    for(const e of d.events){
      fx.event(e,this.look.role)
      if(e.type==='hurt')this.pain=1
    }
    fx.draw(g,dt)
    this.pain=Math.max(0,this.pain-dt*3.1)
    const edge=c.createRadialGradient(w*.5,h*.46,h*.17,w*.5,h*.46,Math.hypot(w,h)*.54)
    edge.addColorStop(0,'#02041200')
    edge.addColorStop(1,this.pain>.12?'rgba(148,10,17,'+this.pain*.79+')':'#05051d9f')
    c.fillStyle=edge;c.fillRect(0,0,w,h)
  }
}
